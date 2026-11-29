import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { admin, asJwt, closeAll, DEMO_IDS, env, reset, roles } from './helpers';

const { yorgelis, gemela, analista } = DEMO_IDS;
const denied = { code: '42501' };
beforeAll(reset);
afterAll(closeAll);

describe('compliance segregado', () => {
  const tables = ['risk_flags', 'ros_status'];
  it.each(['pc_belo_mock', 'pc_user_agent', 'pc_console'] as const)('%s no lee compliance', async (r) => {
    for (const t of tables) await expect(roles[r].unsafe(`select * from compliance.${t}`)).rejects.toMatchObject(denied);
  });
  it('ni la usuaria ni el analista lo leen con su JWT', async () => {
    for (const t of tables) {
      await expect(asJwt(yorgelis, (tx) => tx.unsafe(`select * from compliance.${t}`))).rejects.toMatchObject(denied);
      await expect(asJwt(analista, (tx) => tx.unsafe(`select * from compliance.${t}`), 'analyst')).rejects.toMatchObject(denied);
    }
  });
  it.each(['anon', 'service_role'])('%s tampoco', async (r) => {
    await expect(admin.begin(async (tx) => { await tx.unsafe(`set local role ${r}`); return tx.unsafe('select * from compliance.ros_status'); })).rejects.toMatchObject(denied);
  });
  it('PostgREST no expone el esquema, ni con service role', async () => {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/ros_status`, {
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Accept-Profile': 'compliance' },
    });
    expect(res.status).toBe(406);
  });
  it('solo pc_compliance entra, y no ve nada más', async () => {
    expect(await roles.pc_compliance`select status from compliance.ros_status`).toHaveLength(1);
    await expect(roles.pc_compliance`select * from public.cases`).rejects.toMatchObject(denied);
  });
});

describe('aislamiento entre usuarias', () => {
  it.each(['users', 'accounts', 'movements', 'savings_goals', 'holds'])('%s: solo lo propio', async (t) => {
    const owner = t === 'users' ? 'id' : 'user_id';
    const rows = await asJwt(yorgelis, (tx) => tx.unsafe(`select ${owner} as owner from public.${t}`));
    expect(rows.length).toBeGreaterThan(0);
    expect(new Set(rows.map((r) => r['owner']))).toEqual(new Set([yorgelis]));
  });
  it('anon no lee nada', async () => {
    await expect(admin.begin(async (tx) => { await tx.unsafe('set local role anon'); return tx`select * from public.movements`; })).rejects.toMatchObject(denied);
  });
  it('la usuaria no ve casos ni auditoría; el analista sí', async () => {
    for (const t of ['cases', 'case_events']) {
      expect(await asJwt(gemela, (tx) => tx.unsafe(`select * from public.${t}`))).toHaveLength(0);
      expect((await asJwt(analista, (tx) => tx.unsafe(`select * from public.${t}`), 'analyst')).length).toBeGreaterThan(0);
    }
    for (const t of ['approval_codes', 'audit_log', 'demo_events']) {
      await expect(asJwt(gemela, (tx) => tx.unsafe(`select * from public.${t}`))).rejects.toMatchObject(denied);
    }
  });
  it('un rol inventado en user_metadata no da acceso', async () => {
    const claims = JSON.stringify({ sub: yorgelis, role: 'authenticated', user_metadata: { role: 'analyst' } });
    const rows = await admin.begin(async (tx) => {
      await tx`select set_config('request.jwt.claims', ${claims}, true)`;
      await tx.unsafe('set local role authenticated');
      return tx`select id from public.cases`;
    });
    expect(rows).toHaveLength(0);
  });
});

describe('la usuaria no puede cambiar estados', () => {
  it.each([
    `update public.holds set status = 'released'`,
    `update public.accounts set balance_available = 9999`,
    `update public.income_sources set status = 'accepted'`,
    `insert into public.income_sources (user_id, type, payer_name, periodicity, status) values ('${yorgelis}', 'client', 'X Y', 'monthly', 'accepted')`,
    `insert into public.trusted_contacts (user_id, name, name_normalized, origin, status) values ('${yorgelis}', 'X', 'x', 'file', 'active')`,
    `select public.decide_case('${DEMO_IDS.case(2)}', '${analista}', 'approved', '123456', null)`,
    `select public.issue_approval_code('${DEMO_IDS.case(2)}', '${analista}', 'approved', '123456')`,
    `select demo.reset()`,
  ])('%s', async (q) => {
    await expect(asJwt(yorgelis, (tx) => tx.unsafe(q))).rejects.toMatchObject(denied);
  });
  it('ni a nombre de otra', async () => {
    await expect(asJwt(yorgelis, (tx) => tx`insert into public.income_sources (user_id, type, payer_name, periodicity) values (${gemela}, 'client', 'X Y', 'monthly')`)).rejects.toMatchObject(denied);
  });
  it('un analista tampoco libera con su JWT', async () => {
    await expect(asJwt(analista, (tx) => tx`select public.decide_case(${DEMO_IDS.case(2)}, ${analista}, 'approved', '123456', null)`, 'analyst')).rejects.toMatchObject(denied);
  });
  it('quien emite el código no decide y quien decide no emite', async () => {
    await expect(roles.pc_console`select public.decide_case(${DEMO_IDS.case(2)}, ${analista}, 'approved', '123456', null)`).rejects.toMatchObject(denied);
    await expect(roles.pc_belo_mock`select public.issue_approval_code(${DEMO_IDS.case(2)}, ${analista}, 'approved', '123456')`).rejects.toMatchObject(denied);
  });
});

describe('columnas que lee la usuaria', () => {
  /** Foto exacta. Una columna, vista o tabla nueva rompe este test: hay que decidir si la usuaria la puede ver. */
  const USER_COLUMNS: Record<string, string> = {
    accounts: 'balance_available balance_held created_at currency id user_id',
    document_public_view: 'created_at extraction_status id kind linked_hold_id linked_income_source_id mime sha256 storage_path user_id',
    fx_cache: 'as_of fetched_at pair source value',
    hold_public_view: 'amount created_at currency eta_minutes id missing_item movement_id public_category released_at required_docs status',
    holds: 'created_at eta_minutes id in_review_at income_type missing_item more_info_at movement_id public_category rejected_at released_at required_docs status submitted_at user_id',
    income_sources: 'amount_expected created_at currency declaration_transcript id payer_country payer_name periodicity purpose relationship source_document_id status type updated_at user_id valid_from valid_to',
    movements: 'account_id amount counterparty_country counterparty_name currency direction id income_source_id occurred_at rail status user_id',
    notifications: 'channels code fields id message_id read_at related_entity rendered_sms sent_at user_id',
    save_suggestions: 'amount created_at decided_at id movement_id percent status user_id',
    savings_goals: 'balance created_at currency id name updated_at user_id',
    transfers: 'amount beneficiary created_at currency id kind quote simulated source_movement_id status user_approved_at user_id',
    trusted_contacts: 'country created_at id income_source_id name name_normalized origin status user_id',
    users: 'city country_of_origin created_at demo_alias display_name id id_doc_type is_synthetic',
    verifications: 'created_at flags id input_len input_sha256 matched_notification_id user_id verdict',
  };
  /** Grant compartido con la analista, pero ninguna fila para la usuaria. */
  const ANALYST_ONLY = ['case_events', 'cases', 'documents'];
  const FUNCTIONS = ['apply_remittance', 'apply_savings', 'create_income_source', 'document_locked', 'is_analyst', 'mark_notice_read',
    'owns_document', 'pending_save_suggestion', 'replace_income_source'];
  const readable = async (role: string) => {
    const rows = await admin`select c.relname as t, string_agg(a.attname, ' ' order by a.attname::text collate "C") as cols
      from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid
     where n.nspname not in ('pg_catalog', 'information_schema', 'auth', 'storage', 'realtime', 'extensions', 'graphql', 'vault', 'net', 'cron', 'pg_toast')
       and n.nspname !~ '^(pg_|supabase_|_)' and has_schema_privilege(${role}, n.oid, 'usage')
       and c.relkind in ('r', 'v', 'm', 'p', 'f') and a.attnum > 0 and not a.attisdropped
       and has_column_privilege(${role}, c.oid, a.attnum, 'select') group by 1 order by 1`;
    return Object.fromEntries(rows.map((r) => [r['t'] as string, r['cols'] as string]));
  };
  const newDoc = async (user: string, sha: string) => {
    const [d] = await admin`insert into public.documents (user_id, storage_path, mime, sha256, kind, extraction, extraction_status, injection_suspected, model)
      values (${user}, ${`${user}/${sha}.pdf`}, 'application/pdf', ${sha.repeat(64)}, 'contract', '{"injection_suspected":true}', 'done', true, 'x')
      on conflict (user_id, sha256) do update set model = 'x' returning id`;
    return String(d?.['id']);
  };

  it('foto exacta de columnas y tablas', async () => {
    const all = await readable('authenticated');
    const user = Object.fromEntries(Object.entries(all).filter(([t]) => !ANALYST_ONLY.includes(t)));
    expect(user).toEqual(USER_COLUMNS);
    expect(Object.keys(all).sort()).toEqual([...Object.keys(USER_COLUMNS), ...ANALYST_ONLY].sort());
    expect(await readable('anon')).toEqual({});
  });
  it('lo de solo analista no tiene política de fila para la usuaria', async () => {
    const rows = await admin`select tablename, qual from pg_policies where schemaname = 'public' and cmd in ('SELECT', 'ALL')
      and roles && array['authenticated', 'public']::name[] and tablename = any (${ANALYST_ONLY})`;
    expect(rows.map((r) => r['tablename']).sort()).toEqual(ANALYST_ONLY);
    for (const r of rows) expect(String(r['qual']).replace(/\s+/g, ' ')).toBe('( SELECT is_analyst() AS is_analyst)');
  });
  it('funciones que puede llamar con su JWT', async () => {
    const rows = await admin`select distinct p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'demo', 'compliance', 'private_notify') and has_function_privilege('authenticated', p.oid, 'execute') order by 1`;
    expect(rows.map((r) => r['proname'])).toEqual(FUNCTIONS);
  });
  it('la lectura de la IA: cero filas para ella por SQL y por PostgREST; la analista la sigue leyendo', async () => {
    const id = await newDoc(yorgelis, 'e');
    const [src] = await admin`insert into public.income_sources (user_id, type, payer_name, periodicity, source_document_id)
      values (${yorgelis}, 'client', 'X Y', 'monthly', ${id}) returning id`;
    expect(await asJwt(yorgelis, (tx) => tx`select injection_suspected, extraction, model from public.documents`)).toHaveLength(0);
    const seen = await asJwt(analista, (tx) => tx`select injection_suspected from public.documents where id = ${id}`, 'analyst');
    expect(seen).toEqual([{ injection_suspected: true }]);

    const anon = process.env['SUPABASE_ANON_KEY'] ?? '';
    const client = createClient(env.SUPABASE_URL, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await client.auth.signInWithPassword({ email: 'yorgelis.demo@plataclara.test', password: env.DEMO_USER_PASSWORD });
    expect(error).toBeNull();
    expect((await client.from('documents').select('*')).data).toEqual([]);
    const embedded = await client.from('income_sources').select('id, documents!income_sources_source_document_id_fkey(extraction, injection_suspected)').eq('id', src?.['id'] as string);
    expect(embedded.data).toEqual([{ id: src?.['id'], documents: null }]);
    const own = await client.from('document_public_view').select('*').eq('id', id);
    expect(own.data).toEqual([expect.objectContaining({ id, extraction_status: 'done' })]);
    expect(Object.keys((own.data as object[])[0] ?? {}).sort().join(' ')).toBe(USER_COLUMNS['document_public_view']);
    expect((await client.from('document_public_view').select('injection_suspected')).error).not.toBeNull();
    expect((await client.from('movements').select('scenario_tag')).error?.code).toBe('42501');
  });
  it('la vista es solo de lo propio y no admite escritura; los ayudantes no responden por otra', async () => {
    const mine = await newDoc(yorgelis, 'e');
    const other = await newDoc(gemela, 'f');
    const rows = await asJwt(yorgelis, (tx) => tx`select id, user_id from public.document_public_view`);
    expect(rows.map((r) => r['id'])).toContain(mine);
    expect(new Set(rows.map((r) => r['user_id']))).toEqual(new Set([yorgelis]));
    expect(await asJwt(analista, (tx) => tx`select id from public.document_public_view`, 'analyst')).toHaveLength(0);
    for (const q of [`delete from public.document_public_view`, `update public.document_public_view set kind = 'other'`, `delete from public.documents`]) {
      await expect(asJwt(yorgelis, (tx) => tx.unsafe(q))).rejects.toMatchObject(denied);
    }
    for (const r of ['anon', 'service_role']) {
      await expect(admin.begin(async (tx) => { await tx.unsafe(`set local role ${r}`); return tx`select * from public.document_public_view`; })).rejects.toMatchObject(denied);
    }
    const ask = async (who: string) =>
      (await asJwt(who, (tx) => tx`select public.owns_document(${mine}) as o, public.document_locked(${`${yorgelis}/e.pdf`}) as l`))[0];
    expect(await ask(yorgelis)).toEqual({ o: true, l: true });
    expect(await ask(gemela)).toEqual({ o: false, l: false });
    const insert = (doc: string) => asJwt(yorgelis, (tx) => tx`insert into public.income_sources (user_id, type, payer_name, periodicity, source_document_id)
      values (${yorgelis}, 'client', 'X Y', 'monthly', ${doc})`);
    await insert(mine);
    for (const d of [other, DEMO_IDS.case(9)]) await expect(insert(d)).rejects.toMatchObject(denied);
  });
  it('mobile_documents: solo el servidor y solo de la usuaria pedida', async () => {
    const mine = await newDoc(yorgelis, 'e');
    const q = (u: string) => roles.pc_console`select id, extraction from public.mobile_documents(${u}, ${[mine]}::uuid[], null)`;
    expect(await q(yorgelis)).toEqual([{ id: mine, extraction: { injection_suspected: true } }]);
    expect(await q(gemela)).toHaveLength(0);
    const sql = `select * from public.mobile_documents('${yorgelis}', '{}', null)`;
    await expect(asJwt(yorgelis, (tx) => tx.unsafe(sql))).rejects.toMatchObject(denied);
    await expect(asJwt(analista, (tx) => tx.unsafe(sql), 'analyst')).rejects.toMatchObject(denied);
    for (const r of ['pc_user_agent', 'pc_belo_mock', 'pc_compliance'] as const) await expect(roles[r].unsafe(sql)).rejects.toMatchObject(denied);
  });
  it('la TRM inventada no se lee', async () => {
    const [fx] = await admin`select source from public.fx_cache`;
    expect(await asJwt(yorgelis, (tx) => tx`select 1 from public.fx_cache`)).toHaveLength(fx?.['source'] === 'placeholder' ? 0 : 1);
  });
});

describe('reglas de datos', () => {
  it('no existe usuaria no sintética', async () => {
    await expect(admin`update public.users set is_synthetic = false where id = ${yorgelis}`).rejects.toMatchObject({ code: '23514' });
  });
  it('case_events es de solo inserción, incluso para administración', async () => {
    await expect(admin`update public.case_events set payload = '{}'`).rejects.toMatchObject(denied);
    await expect(admin`delete from public.case_events`).rejects.toMatchObject(denied);
  });
  it('toda tabla de public y compliance tiene RLS', async () => {
    const off = await admin`select n.nspname, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname in ('public', 'compliance') and c.relkind = 'r' and not c.relrowsecurity`;
    expect(off).toHaveLength(0);
  });
  it('ninguna función de public es ejecutable por anon', async () => {
    const open = await admin`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'demo') and has_function_privilege('anon', p.oid, 'execute')`;
    expect(open.map((r) => r['proname'])).toEqual([]);
  });
  it('los buckets son privados', async () => {
    const b = await admin`select id, public from storage.buckets order by id`;
    expect(b.map((r) => [r['id'], r['public']])).toEqual([['documents', false], ['synthetic-seed', false]]);
  });
});
