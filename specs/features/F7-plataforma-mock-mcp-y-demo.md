# F7 · Plataforma: mock MCP de Belo, datos sintéticos y modo demo

> Prioridad **P0** · Superficie: backend (`packages/belo-mcp`, `packages/ai/cache`, `supabase/`, `synthetic/`) · En demo: no se ve, habilita todo
> Es la base: F1–F6 y F8 dependen de F7. Se construye en el bloque 1 del plan.

## 1. Objetivo

Tener un entorno 100 % sintético y reproducible que imita a Belo por MCP, se resetea en segundos y corre la demo de 3 minutos sin depender de internet (salvo Supabase) ni de la suerte.

| Ángulo / criterio | Cómo lo mueve |
|---|---|
| Viabilidad de implementación (20 %) | Tools `belo_*` con contrato propuesto + adaptador `mock|live` → camino claro a piloto |
| Viabilidad técnica (20 %) | Demo robusta: caché de IA, seed, eventos disparables |
| Reglas del reto | Cero datos reales, `BELO_ADAPTER=mock` siempre en la demo |

## 2. Alcance

**Entra (P0)**
- Monorepo pnpm + Turborepo con `apps/mobile`, `apps/ops`, `packages/{core,ai,belo-mcp,notify}`.
- Servidor MCP `belo-mcp` con `@modelcontextprotocol/sdk`: 4 tools de lectura/preview que imitan las del MCP real + 4 tools propuestas de casos.
- `BeloPort` (interfaz) con `MockBeloAdapter` (habla con el servidor MCP mock) y `LiveBeloAdapter` (stub que lanza `NOT_ENABLED`).
- Migraciones Supabase (`public`, `compliance`), RLS base, seed de Yorgelis, gemela, analista y casos de relleno.
- `synthetic/`: generador y archivos de contratos, facturas, chats, SMS falsos.
- Modo demo: `DEMO_MODE=seed`, caché de IA por hash, eventos disparables (pago entrante, retención, SMS falso, reset), panel oculto en la app y `/demo` en la consola.
- `.env.example` completo, README con tabla **Real vs Simulado**, `docs/mcp-contract.md`, `docs/demo-script.md`.

**No entra**
- Conexión real a Belo (`LiveBeloAdapter` no implementa llamadas).
- Autenticación OAuth del MCP (el mock usa un token estático de servicio).
- Despliegue del MCP como servicio público.

## 3. Historias de usuario

**H7.1 — Presentador: reset en un comando**
- Dado cualquier estado, cuando corro `pnpm demo:reset` (o toco "Reiniciar demo" en `/demo`), entonces en < 10 s la base queda en el estado inicial del guion: Yorgelis sin expediente, hold sembrado con `created_at = now() - 3h10m`, gemela en revisión, avisos de bienvenida, Alcancía en 0.

**H7.2 — Presentador: disparar eventos**
- Dado `DEMO_MODE=seed`, cuando hago long-press de 2 s sobre el logo en la app, entonces aparece el panel oculto con: "Pago de Carla (pagador inesperado)", "Retener pago de Brightline", "SMS falso", "Usar contrato demo", "Dictado demo".
- Cuando toco un evento, entonces ocurre en el backend en < 1 s y la app lo recibe por Realtime.
- Dado `DEMO_MODE` vacío, entonces el gesto no hace nada y los endpoints `/api/demo/*` responden 404.

**H7.3 — Equipo: la demo no depende de la red**
- Dado `DEMO_MODE=seed` y sin acceso a `api.anthropic.com`, cuando se recorre todo el guion con los archivos sembrados, entonces todas las respuestas de IA salen de la caché (`cache_hit = true`).
- Dado un input sin caché y sin red, entonces se usa el fallback definido en cada feature (formulario vacío, tips fijos, "Resumen no disponible") y nunca se cuelga la UI.

**H7.4 — Belo (lector del repo): ver el camino a producción**
- Dado `docs/mcp-contract.md`, cuando lo leo, entonces veo para cada tool propuesta: propósito, esquema de entrada/salida, permisos, qué **no** expone (señales de riesgo) y cómo se mapea a un piloto en modo sombra 30/60/90.

**H7.5 — Desarrollador: probar el MCP desde un cliente**
- Dado `pnpm --filter belo-mcp start:stdio`, cuando lo conecto a un cliente MCP (Inspector), entonces lista las 8 tools con sus esquemas y responden con datos sintéticos.

## 4. Pantallas (solo modo demo)

| Superficie | Pantalla | Contenido |
|---|---|---|
| App, `app/demo.tsx` (modal) | Panel oculto | 5 botones de eventos + estado de caché (hits/misses) + `MSG_DEMO_BANNER` |
| App, global | Banner fino | `MSG_DEMO_BANNER` "Demo: todos los datos son ficticios." |
| Consola, `/demo` | Panel de control | Reset, eventos, interruptor ROS (F3), panel "SMS recibidos" (F4), panel "dispositivo del analista" (F3), contador de llamadas IA y cache hits |

Estados: botón en curso (spinner), éxito (check 1 s), error (toast con código).

## 5. Modelo de datos (base para todas las features)

Tablas del SPEC con las columnas comunes; el detalle de cada una está en su feature.

| Tabla | Columnas base | Feature dueña |
|---|---|---|
| `public.users` | id (= auth.users.id), display_name, country_of_origin, id_doc_type ('PPT'), city, is_synthetic bool default true check (is_synthetic), demo_alias, created_at | F7 |
| `public.accounts` | id, user_id, currency ('USD','COP'), balance_available, balance_held, created_at | F7 |
| `public.movements` | id, account_id, user_id, direction ('in','out'), amount, currency, counterparty_name, counterparty_country, rail ('ach','wire','p2p','internal','sim_local'), status ('available','held','completed'), occurred_at, scenario_tag | F7 |
| `public.income_sources`, `trusted_contacts`, `documents` | ver F1 | F1 |
| `public.holds` | ver F2 | F2 |
| `public.cases`, `case_events` | ver F3 | F3 |
| `public.notifications` | ver F4 | F4 |
| `public.savings_goals`, `transfers` | ver F5 | F5 |
| `compliance.risk_flags`, `ros_status` | ver F6 | F6 |
| `public.audit_log` (propuesta) | ver F6 | F6 |
| `public.fx_cache` (propuesta) | pair, value, as_of, source, fetched_at | F5 |
| `public.demo_events` (propuesta) | id, type, payload, created_at, triggered_by | F7 |

**RLS base**: todas las tablas `public.*` con RLS activado; política por defecto `user_id = auth.uid()`; analista por `app_metadata.role`. `users.is_synthetic` con check `= true`: no puede existir una usuaria no sintética.

**Storage**: bucket privado `documents`; bucket privado `synthetic-seed` (lectura solo service role) para los archivos que el seed copia.

## 6. API y contratos

### 6.1 `BeloPort` (`packages/belo-mcp/port.ts`)
```ts
interface BeloPort {
  getBalances(userRef): Promise<Balance[]>
  listTransactions(userRef, q: { from?: IsoDate; to?: IsoDate; limit?: number }): Promise<Tx[]>
  getTransaction(userRef, id): Promise<Tx>
  previewTransfer(userRef, req: PreviewReq): Promise<Preview>
  getHoldStatus(userRef, txId): Promise<HoldStatusPublic>
  submitCaseDocs(userRef, req: SubmitReq): Promise<{ case_id: string; status: 'received' }>
  caseDecision(analystCtx, req: DecisionReq): Promise<{ hold_status: HoldStatus }>
  getCaseTimeline(userRef | analystCtx, caseOrHoldId): Promise<PublicStep[]>
}
createBeloPort(): BeloPort  // lee BELO_ADAPTER; si DEMO_MODE=seed y BELO_ADAPTER!=='mock' → lanza al arrancar
```

### 6.2 Tools MCP (`belo-mcp`)
Cada tool declara `inputSchema` desde Zod (`zod-to-json-schema`) y valida su salida.

| Tool | Entrada | Salida | Notas |
|---|---|---|---|
| `belo_get_balances` | `{ user_ref }` | `{ balances: [{currency, available, held}] }` | imita lectura real |
| `belo_list_transactions` | `{ user_ref, from?, to?, limit≤50 }` | `{ transactions: Tx[] }` | `Tx` sin campos de riesgo |
| `belo_get_transaction` | `{ user_ref, transaction_id }` | `Tx` | |
| `belo_preview_transfer` | `{ user_ref, from_currency, to_currency, amount, destination:{country} }` | `{ preview_id, rate, fee, receive_amount, expires_at, simulated:true }` | **solo preview**; no hay tool de ejecución |
| `belo_get_hold_status` *(propuesta)* | `{ user_ref, transaction_id }` | `HoldStatusPublic` (= `HoldPublicView` de F2) | sin motivo ni señales |
| `belo_submit_case_docs` *(propuesta)* | `{ user_ref, hold_id, document_refs[], declaration_ref? }` | `{ case_id, status:'received' }` | |
| `belo_case_decision` *(propuesta)* | `{ case_id, decision, analyst_id, approval_code, requested_doc? }` | `{ hold_status }` | exige código humano; error `APPROVAL_REQUIRED` |
| `belo_get_case_timeline` *(propuesta)* | `{ case_id \| hold_id }` | `{ steps: [{step, at}] }` | solo pasos públicos |

Errores normalizados: `NOT_FOUND`, `FORBIDDEN`, `APPROVAL_REQUIRED`, `INVALID_INPUT`, `NOT_ENABLED` (live).

**Transporte**: en Vercel el API usa el servidor MCP **en proceso** (`InMemoryTransport` del SDK) para no levantar subprocesos; en local también se expone por `stdio` para Inspector/clientes MCP.

**Backend del mock**: las tools leen/escriben Supabase con un rol de servicio propio `pc_belo_mock` (sin acceso a `compliance`).

### 6.3 Endpoints de demo (`apps/ops/app/api/demo/*`, solo `DEMO_MODE=seed` + header `x-demo-key`)
```ts
// POST /api/demo/events
Req = z.discriminatedUnion('type', [
  z.object({ type: z.literal('incoming_payment'), scenario: z.enum(['carla_unexpected','brightline_monthly','brother_rent']) }),
  z.object({ type: z.literal('hold'), scenario: z.literal('brightline_nov') }),
  z.object({ type: z.literal('fake_sms'), scenario: z.enum(['llave_bloqueada','acepta_transferencia','whatsapp_soporte','codigo_robado']) }),
  z.object({ type: z.literal('reset') }),
])
Res = z.object({ ok: z.literal(true), event_id: Uuid })

// GET /api/demo/status
Res = z.object({ ai_calls: z.number(), cache_hits: z.number(), cache_misses: z.number(), adapter: z.literal('mock') })
```

### 6.4 Variables de entorno (`.env.example`)
| Variable | Ejemplo | Nota |
|---|---|---|
| `ANTHROPIC_API_KEY` | `sk-ant-...` | vacío permitido en demo con caché |
| `ANTHROPIC_MODEL` | (definir al construir) | configurable |
| `BELO_ADAPTER` | `mock` | `live` no implementado |
| `DEMO_MODE` | `seed` | vacío en producción |
| `DEMO_KEY` | aleatorio | header `x-demo-key` |
| `AI_CACHE_MODE` | `read` | propuesta: `read` / `record` / `off` |
| `NOTICE_HMAC_SECRET` | 32 bytes aleatorios | F4 |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | | service role solo en seed/scripts |
| `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | | app |
| `TRM_SOURCE_URL` | (verificar) | F5 |

## 7. IA: caché de modo demo

`packages/ai/cache.ts`:
```
key = sha256(task | prompt_version | ANTHROPIC_MODEL | canonical_input_hash)
  canonical_input_hash:
    documento → sha256 de bytes
    texto     → sha256(normalize(texto))   // minúsculas, sin tildes, sin puntuación, espacios colapsados
    caso      → sha256(JSON canónico con ids reemplazados por posiciones)
store = archivos JSON en packages/ai/cache/{task}/{key}.json (versionados en git) + espejo opcional en Supabase
modo read   → hit: devolver; miss: si hay red y API key → llamar y NO escribir; si no → fallback de la feature
modo record → llamar siempre y escribir
match aproximado (solo DEMO_MODE=seed, solo tareas de texto): si no hay hit exacto, buscar entre
  las entradas sembradas de esa tarea la de mayor similitud (Jaro-Winkler sobre texto normalizado ≥ 0,88)
```
Cada respuesta cacheada se vuelve a validar con su esquema Zod al leerla. `audit_log.cache_hit = true`.

Script `pnpm ai:warm` recorre `synthetic/` y el guion, en modo `record`, para regenerar la caché cuando cambia un prompt o el modelo.

## 8. Reglas y cumplimiento

| Regla | Aplicación | Verificación |
|---|---|---|
| Cero datos reales | `users.is_synthetic` check; todos los archivos en `synthetic/` con marca "FICTICIO" en el pie | Test de seed; revisión visual |
| No conectar Belo real | `BELO_ADAPTER=mock` forzado si `DEMO_MODE=seed`; `LiveBeloAdapter` sin implementación | Test de config |
| No exponer riesgo por MCP | Ninguna tool devuelve campos de `compliance`; esquemas `.strict()` | Test de esquemas MCP |
| Ningún agente mueve plata | No existe tool de ejecución de transferencias; `belo_case_decision` con código | Test: listado de tools |
| Demo sin internet salvo Supabase | Caché + TRM en caché + notificación local | Ensayo en modo avión con hotspot solo para Supabase (o Supabase local) |
| Sin secretos | `.env.example` sin valores reales; gitleaks | CI |
| Datos de pitch honestos | README "Real vs Simulado" | Revisión |

### Tabla Real vs Simulado (para el README)
| Pieza | Real | Simulado |
|---|---|---|
| App móvil Expo, consola Next.js, Supabase, Realtime | ✓ | |
| IA (Claude) extrayendo, armando casos, marcando banderas | ✓ (con caché en demo) | |
| Tests en CI | ✓ | |
| TRM | ✓ dato público (en caché) | |
| Saldos, movimientos, retenciones, Alcancía, envíos, cotización VES | | ✓ |
| MCP de Belo | | ✓ (mock con contrato propuesto) |
| SMS, ROS, analista, usuarias | | ✓ |

## 9. Datos sintéticos y seed

| Escenario (`supabase/seed/`) | Contenido |
|---|---|
| `00_base.sql` | Analista, Yorgelis, gemela, 3 usuarias de relleno; cuentas USD/COP |
| `10_yorgelis_history.sql` | 6 meses de ingresos aprobados (US$450 cliente + US$100 hermano) para F8, con fuentes `accepted` |
| `20_demo_start.sql` | Estado del guion: expediente vacío para la parte en vivo, hold `brightline_nov` sembrado hace 3h10m (ver contradicción con F8 en Preguntas) |
| `30_twin.sql` | Gemela con caso en revisión, `ros_status='none'` |
| `40_fillers.sql` | Casos de relleno para la bandeja |
| `synthetic/generate.ts` | Genera PDFs (pdf-lib) desde plantillas JSON: contratos, facturas, desprendibles; imágenes de chats; todo con pie "DOCUMENTO FICTICIO – Plata Clara demo" |

Personas sintéticas: Yorgelis (persona del SPEC), Luis (hermano, Chile), Carmen (mamá, Maracaibo), Brightline Studio LLC (Miami), Carla Méndez (socia). Ninguna basada en personas reales.

## 10. Pruebas

| Tipo | Caso | Esperado |
|---|---|---|
| Unit | `createBeloPort` con `DEMO_MODE=seed` y `BELO_ADAPTER=live` | lanza al arrancar |
| Unit | Cada tool MCP: entrada inválida | `INVALID_INPUT` |
| Unit | `belo_case_decision` sin código | `APPROVAL_REQUIRED` |
| Unit | Listado de tools | exactamente 8, ninguna de ejecución de transferencia |
| Unit | Caché: hit exacto, hit aproximado, miss sin red | respuesta / respuesta / fallback |
| Unit | Respuesta cacheada que ya no cumple el esquema | se descarta y se trata como miss |
| Integración | `demo:reset` dos veces seguidas | mismo estado (idempotente) |
| Integración | `/api/demo/*` sin `DEMO_MODE` | 404 |
| Integración | Recorrido del guion con red bloqueada (salvo Supabase) | 0 llamadas a la API de Anthropic |
| Manual | MCP Inspector conectado por stdio | 8 tools visibles |

## 11. Rol en la demo

No aparece en pantalla, pero sostiene cada segundo:
| Momento | Qué aporta F7 | Plan B |
|---|---|---|
| Antes de empezar | `demo:reset` y verificación `/api/demo/status` (adapter mock, caché ok) | Video de respaldo |
| 0:15–0:45 | Caché de contrato y dictado | Botones "Usar contrato demo" / "Dictado demo" |
| 0:45 | Evento `incoming_payment: carla_unexpected` | Repetir evento |
| 1:05 | Hold sembrado hace 3h10m | Evento `hold` |
| 2:05 | Evento `fake_sms` | Texto en portapapeles |
| Slide de integración | `docs/mcp-contract.md` | — |

## 12. Tareas de implementación

| # | Tarea | Resp. | h |
|---|---|---|---|
| 1 | Monorepo pnpm + Turborepo + tsconfig estricto + ESLint compartido | Joen | 2,5 |
| 2 | Supabase: proyecto, migraciones base, RLS base, buckets | Joen | 3 |
| 3 | `belo-mcp`: servidor, 8 tools, esquemas Zod, transporte in-memory + stdio | Joen | 5 |
| 4 | `BeloPort` + adaptadores mock/live | Joen | 1,5 |
| 5 | Seeds y `demo:reset` | Joen | 3 |
| 6 | `synthetic/generate.ts` + plantillas | Joen + Adriana (contenido) | 4 |
| 7 | Caché de IA + `ai:warm` + match aproximado | Joen | 3 |
| 8 | Endpoints `/api/demo/*` + panel oculto app + `/demo` consola | Joen | 3 |
| 9 | `.env.example`, README (Real vs Simulado), `docs/mcp-contract.md` | Joen + Adriana | 3 |
| 10 | `docs/demo-script.md` + ensayos cronometrados | Adriana | 3 |
| 11 | Workflow CI base | Joen | 1,5 |
| | **Total** | | **≈ 32,5 h** |

## 13. Preguntas abiertas

1. **"Imitan las del MCP real"**: no tenemos la lista pública de tools del MCP de Belo; los nombres `belo_get_balances` etc. son supuestos. Confirmar en el kickoff (pregunta 3 del SPEC) y decir "imitan" solo si se confirma.
2. **Expo Go vs dev build**: `expo-speech-recognition` y el push remoto en Android no funcionan en Expo Go. El SPEC dice "Expo Go / dev build". Recomendación: dev build para la demo.
3. **Sin internet salvo Supabase** vs push de Expo, Claude y TRM: resuelto con notificación local, caché y TRM en caché. Si se usa Supabase cloud, igual se necesita red; ¿Supabase local en la laptop + teléfono en la misma red?
4. **Caché por hash de documento** no sirve para fotos tomadas en vivo; usamos archivos de galería y match aproximado para dictados. Confirmar que se narra honestamente.
5. **Hold sembrado 3 h antes** para que el reloj marque "3 h 12 min": es un dato preparado, no un tiempo real del escenario. Decirlo en el pitch.
6. **F8 vs inicio de la demo**: F8 necesita 6 meses de ingresos aprobados de Yorgelis, pero la demo empieza con su expediente vacío (F1 lo crea en vivo). Propuesta: el historial de 6 meses usa fuentes `accepted` en un escenario aparte (`f8_history`) o se muestra solo en la slide.
7. `AI_CACHE_MODE`, `audit_log`, `fx_cache`, `demo_events`, `approval_codes`, `verifications` no están en el SPEC. Son propuestas; validar antes de migrar.
8. Vercel + servidor MCP: el SDK en proceso funciona; si se quiere un MCP HTTP separado (streamable HTTP), ¿dónde se despliega?
