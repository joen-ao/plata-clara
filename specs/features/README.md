# Specs por feature — Plata Clara

Fuente de verdad: [`../SPEC.md`](../SPEC.md). Estos specs bajan cada feature a algo implementable; si algo choca con el SPEC, manda el SPEC y la duda queda en "Preguntas abiertas" del spec afectado.

## Índice

| ID | Spec | Prioridad | Superficie | En demo | Estimación |
|---|---|---|---|---|---|
| F1 | [Expediente de fondos](F1-expediente-de-fondos.md) | P0 | App + API | 0:15–1:05 | ≈ 29,5 h |
| F2 | [Destrabe + reloj del caso](F2-destrabe-y-reloj.md) | P0 | App + API | 1:05–1:50 | ≈ 24 h |
| F3 | [Consola del analista](F3-consola-analista.md) | P0 | Web | 1:30–2:05 | ≈ 27 h |
| F4 | [Sello "¿Esto es de Belo?"](F4-sello-esto-es-de-belo.md) | P0 | App + backend | 2:05–2:35 | ≈ 23,5 h |
| F5 | [Usar la plata](F5-usar-la-plata.md) | P1 | App | 2:35–2:55 | ≈ 18 h (+3 h P2) |
| F6 | [Escudo legal y calidad](F6-escudo-legal-y-calidad.md) | P0 | Backend + CI | 1:50–2:05 | ≈ 32,5 h |
| F7 | [Plataforma: mock MCP y demo](F7-plataforma-mock-mcp-y-demo.md) | P0 | Backend | habilita todo | ≈ 32,5 h |
| F8 | [Historial de ingresos](F8-historial-ingresos.md) | P2 | App | slide / 1 pantalla | ≈ 7 h |
| | **Total** | | | | **≈ 194 h** |

## Dependencias

```
            F7 Plataforma (monorepo, Supabase, mock MCP, seed, caché, modo demo)
             │
            F6 Escudo (catálogo, renderMessage, segregación compliance, guarda de salida)
             │
     ┌───────┼──────────────┬──────────────┐
     F1      F4             │              │
 Expediente  Sello ◄────────┼── avisos ────┤
     │        ▲             │              │
     ▼        │             │              │
     F2 ──────┤ (MSG_CASE_RELEASED)        │
  Destrabe ◄──┼──► F3 Consola (decisión, ROS demo)
     │        │
     ▼        │
     F5 Usar la plata ──► F8 Historial (lee movimientos liberados + fuentes aceptadas)
```

| Feature | Necesita antes | Contrato que consume |
|---|---|---|
| F1 | F7, F6 | `renderMessage`, `documents`, caché IA, `notify.send` (F4) para pagador inesperado |
| F2 | F1, F6, F7 | `IncomeExtraction` (F1), `HoldPublicView`, `belo_get_hold_status`, `belo_submit_case_docs` |
| F3 | F2, F7 | `cases`, `case_events`, `belo_case_decision`, `compliance.ros_status` |
| F4 | F6, F7 | catálogo, `NOTICE_HMAC_SECRET`; la usan F1, F2/F3 y F5 |
| F5 | F3 (plata liberada), F7 | `belo_preview_transfer`, TRM en caché |
| F6 | F7 (seed de gemela, Supabase local en CI) | todos los esquemas de respuesta móvil |
| F8 | F1, F3, F7 | `movements.income_source_id`, fuentes `accepted` |

## Orden de implementación recomendado

Alineado con los bloques del plan del SPEC (§11).

| Bloque | Joen | Adriana | Salida verificable |
|---|---|---|---|
| 1 | F7: monorepo, migraciones base, RLS, `belo-mcp` (8 tools), `BeloPort`, seed, `demo:reset` | Guion, persona, wireframes app y consola; contenido de documentos sintéticos | `pnpm demo:reset` funciona; Inspector lista 8 tools |
| 2 | F6 núcleo (catálogo, codegen, `renderMessage`, guarda de salida, `compliance` + RLS) → F1 (extracción, voz, pagador inesperado) | Microcopy del catálogo v1; UI F1 y F2 | Contrato → formulario prellenado desde caché |
| 3 | F2 (holds, coherencia, reloj, Realtime) → F3 (bandeja, detalle, decisión con código, ROS) | UI consola, facturas sintéticas | Tramo 1:05–2:05 de punta a punta |
| 4 | F4 (registro HMAC, `notify.send`, verificador, banderas) | UI F4, SMS falsos, wordlist | Tramo 2:05–2:35 |
| 5 | F5 liviano + F6 pruebas (indistinguibilidad, red-team, evals) | UI F5, tarjeta familiar, dataset de evals, deck | CI con todos los jobs |
| 6 | Caché caliente (`ai:warm`), README, CI verde, ensayo en modo avión; F8 solo si sobra | Video de respaldo, ensayos, slide F8 | Guion completo en < 3:00 tres veces seguidas |

### Si no alcanza el tiempo (≈ 194 h vs. lo que dan 2 personas en pocos días)

La suma supera con creces lo que caben en una hackathon, sobre todo del lado técnico (≈ 145 h son de Joen). Cortes sugeridos, en este orden, sin tocar las reglas:

1. F8 → solo slide (−6 h).
2. F5 → sin primera vez guiada, sin biometría, sin hoja de compartir en vivo (−5 h).
3. F6 → indistinguibilidad solo en payload (la capa de pantalla se reemplaza por la prueba en vivo con el celular) y evals con 15 documentos (−6 h).
4. F4 → sin TTS, sin `verifications`, banderas solo determinísticas + IA en caché (−4 h).
5. F1 → venta y salario solo en esquema (la demo usa cliente y familiar) (−3 h).
6. F3 → sin `approval_codes` en tabla (código en memoria con TTL), sin casos de relleno extra (−2 h).
7. F7 → MCP solo en proceso (sin stdio/Inspector) (−1 h).

Nada de esto toca lo que el jurado ve en los momentos 1–4 ni las garantías legales.

## Convenciones compartidas

- **Catálogo** (F6): todo texto para la usuaria es un ID. Prefijos: `MSG_FILE_*`, `MSG_PAYER_*` (F1); `MSG_HOLD_*`, `MSG_DOC_*`, `MSG_CASE_*`, `DOC_*`, `HOLD_CAT_*` (F2); `MSG_NOTICE*`, `MSG_PUSH_*`, `MSG_SMS_*`, `MSG_VERIFY_*`, `FLAG_*`, `TIP_*` (F4); `MSG_SAVE_*`, `MSG_SEND_*`, `MSG_TRM_*`, `CARD_*` (F5); `MSG_HISTORY_*` (F8); generales `MSG_GENERIC_ERROR`, `MSG_OFFLINE`, `MSG_GUARD_DEFLECT`, `MSG_DEMO_BANNER` (F6).
- **Esquemas Zod** en `packages/core/schemas/*`; respuestas móviles con `.strict()`.
- **IA**: un solo cliente (`packages/ai/client.ts`), `ANTHROPIC_MODEL`, tool-use forzado, `temperature: 0`, caché por hash, registro en `audit_log`/`case_events`.
- **Roles**: usuaria (JWT `authenticated`), analista (`app_metadata.role = 'analyst'`), mock de Belo (`pc_belo_mock`), consola con acceso a `compliance` solo en la ruta de demo.
- **Datos**: todo en `synthetic/` y `supabase/seed/`; documentos con pie "DOCUMENTO FICTICIO".
- **Responsables**: Joen = técnico; Adriana = diseño, contenido, pitch.

## Tablas propuestas que no están en el modelo del SPEC

Se necesitan para cumplir reglas del propio SPEC; validar antes de migrar.

| Tabla | Para qué | Spec |
|---|---|---|
| `public.audit_log` | El SPEC exige registrar toda llamada a IA en "`case_events`/`audit_log`", pero no la define | F6, F7 |
| `public.approval_codes` | Código de 6 dígitos de un solo uso para el analista | F3 |
| `public.verifications` | Rate limit y métricas del verificador sin guardar el texto | F4 |
| `public.save_suggestions` | No repetir la sugerencia de ahorro | F5 |
| `public.fx_cache` | TRM en caché para correr sin internet | F5, F7 |
| `public.demo_events` | Trazabilidad de eventos disparados en la demo | F7 |
| `public.hold_public_view` (vista) | Única lectura de retenciones para la app | F2 |
| `public.income_history_monthly` (vista) | Historial | F8 |
| Columna `movements.income_source_id` | Asociar pagos a fuentes (pagador inesperado, historial) | F1, F8 |
