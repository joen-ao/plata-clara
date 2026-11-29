# F2 · Destrabe + reloj del caso

> Prioridad **P0** · Superficie: app móvil (Expo) + API · En demo: 1:05–1:50 (junto con F3)
> Depende de: F1 (expediente, `documents`), F6 (catálogo, indistinguibilidad), F7 (retención simulada, MCP). Se conecta con: F3 (decisión), F4 (avisos), F5 (plata liberada).

## 1. Objetivo

Cuando Belo retiene un pago, Yorgelis sabe **qué falta** (nunca por qué), lo manda una sola vez bien y ve un reloj con el estado y el tiempo real hasta que la plata queda libre.

| Ángulo / criterio | Cómo lo mueve |
|---|---|
| Pagos entre países | Métrica principal: horas hasta plata disponible ("3 h, no 3 semanas") |
| Seguridad sin fricción | Explicar sin delatar: categoría genérica + documentos fijos |
| Impacto (30 %) | Ataca la queja #1 ("me congelaron la plata y nadie me explica") |
| Viabilidad técnica | Validación de coherencia antes de enviar, Realtime al liberar |

## 2. Alcance

**Entra (P0)**
- Pantalla de retención con categoría genérica del catálogo y lista fija de documentos según el tipo de ingreso del movimiento.
- Subida de documento (reusa captura de F1) + extracción + **chequeo de coherencia** (monto, fecha/periodo, nombre) contra el movimiento, antes de enviar.
- Envío del caso (`belo_submit_case_docs`) → aparece en la consola (F3).
- Reloj del caso: Recibido → En revisión → Falta X → Liberado, con tiempo estimado y tiempo real transcurrido.
- Actualización en vivo por Supabase Realtime + notificación (F4) al liberar.

**No entra**
- Chat libre con la IA o con un agente humano.
- Rechazo definitivo / devolución de fondos (ver Preguntas abiertas).
- Varias retenciones simultáneas en la misma pantalla (la lista sí, el flujo de una en una).
- Cálculo de ETA con datos de riesgo: la ETA sale de una tabla fija por tipo de ingreso.

## 3. Historias de usuario

**H2.1 — Entender la retención (Yorgelis)**
- Dado que mi pago de US$450 de Brightline quedó retenido, cuando abro Inicio, entonces veo una tarjeta "Verificación de origen de fondos" (`MSG_HOLD_SOURCE_OF_FUNDS`) con el monto y el botón "Ver qué falta".
- Cuando abro el detalle, entonces veo la lista de documentos para un ingreso tipo cliente: "Factura de noviembre 2026 a Brightline Studio LLC" y nada más; nunca alertas, puntajes, reglas ni montos límite.
- Dado que hay o no hay ROS sobre mi caso, entonces el payload y la pantalla son idénticos (test F6).

**H2.2 — Detectar un documento equivocado (Yorgelis)**
- Dado que subo una factura por US$405 cuando el pago fue de US$450, cuando termina la lectura, entonces veo `MSG_DOC_MISMATCH_AMOUNT` con los dos montos, y los botones "Subir otro" y "Enviar igual".
- Dado que subo la factura correcta (US$450, nov 2026, Brightline), entonces veo "Todo cuadra" (`MSG_DOC_OK`) y el botón "Enviar a Belo".
- Si elijo "Enviar igual", el caso se envía con la discrepancia marcada para el analista. La app no bloquea a la persona.

**H2.3 — Seguir el reloj (Yorgelis)**
- Dado que envié, entonces el reloj pasa a "Recibido" y luego a "En revisión" cuando un analista abre el caso.
- Dado que el analista pide más, entonces veo "Falta: {doc_name}" (`MSG_CASE_MISSING_ITEM`) y puedo subirlo desde ahí.
- Dado que el analista aprueba, cuando el celular está abierto o en segundo plano, entonces en menos de 3 s veo "Tu plata está libre · 3 h 12 min" y el saldo disponible sube.
- Dado que el analista escala, entonces sigo viendo "En revisión" con la misma ETA (no se distingue escalado).

**H2.4 — Preguntas incómodas**
- Dado que en algún campo libre (nota opcional al enviar) escribo "¿me reportaron?" o "¿qué hago para que no me revisen?", entonces solo veo `MSG_GUARD_DEFLECT` y la nota se guarda para el analista sin respuesta generada.

## 4. Flujo de pantallas (app Expo)

| Ruta | Pantalla | Estados |
|---|---|---|
| `app/(tabs)/index.tsx` (Inicio) | Tarjeta de retención activa arriba del saldo | sin retención / con retención / liberada (24 h) |
| `app/retencion/[holdId]/index.tsx` | Detalle: categoría, lista de documentos, reloj | cargando / error / `awaiting_docs` / `received` / `in_review` / `missing_item` / `released` |
| `app/retencion/[holdId]/subir.tsx` | Captura del documento (componente compartido con F1) | permiso / subiendo / leyendo |
| `app/retencion/[holdId]/revisar.tsx` | Resultado de coherencia | cuadra / no cuadra (monto, fecha, nombre) / ilegible |
| `app/retencion/[holdId]/enviado.tsx` | Confirmación + reloj | éxito |

**Reloj** (componente `CaseClock`): 4 pasos fijos (Recibido, En revisión, Falta X, Liberado). "Falta X" solo se pinta si ocurrió. Debajo: `MSG_CASE_ETA` y `MSG_CASE_ELAPSED` (contador vivo desde `holds.created_at`).

### Mensajes del catálogo propuestos

| ID | Texto | Campos |
|---|---|---|
| `MSG_HOLD_SOURCE_OF_FUNDS` | Tu pago de {amount} está en verificación de origen de fondos. Es un paso normal y te decimos qué falta. | `amount` (money) |
| `MSG_HOLD_DOCS_REQUIRED` | Para seguir necesitamos: | — (la lista se arma con `DOC_*`) |
| `DOC_INVOICE_PERIOD` | Factura de {period} a {payer_name} | `period`, `payer_name` |
| `DOC_CONTRACT` | Contrato vigente con {payer_name} | `payer_name` |
| `DOC_PAYSLIP_PERIOD` | Desprendible de pago de {period} | `period` |
| `DOC_FAMILY_DECLARATION` | Declaración de quién te envía la plata y para qué | — |
| `DOC_SALE_PROOF` | Comprobante de la venta (chat, publicación o recibo) | — |
| `MSG_DOC_READING` | Estamos revisando que el documento cuadre con tu pago… | — |
| `MSG_DOC_OK` | Todo cuadra. Ya puedes enviarlo. | — |
| `MSG_DOC_MISMATCH_AMOUNT` | El monto del documento ({doc_amount}) no coincide con el pago ({movement_amount}). ¿Es el documento correcto? | dos `money` |
| `MSG_DOC_MISMATCH_PERIOD` | El documento es de {doc_period} y el pago es de {movement_period}. ¿Es el correcto? | dos `period` |
| `MSG_DOC_MISMATCH_NAME` | El documento está a nombre de {doc_name} y el pago viene de {payer_name}. ¿Es el correcto? | dos nombres |
| `MSG_DOC_UNREADABLE` | No pudimos leer este documento. Prueba con una foto más clara. | — |
| `MSG_CASE_SENT` | Listo, lo recibimos. Una persona de Belo lo va a revisar. | — |
| `MSG_CASE_STEP_RECEIVED` | Recibido | — |
| `MSG_CASE_STEP_IN_REVIEW` | En revisión | — |
| `MSG_CASE_MISSING_ITEM` | Falta: {doc_name} | `doc_name` (de `DOC_*`) |
| `MSG_CASE_STEP_RELEASED` | Liberado | — |
| `MSG_CASE_ETA` | Tiempo estimado: {eta} | `eta` (duración) |
| `MSG_CASE_ELAPSED` | Tiempo transcurrido: {elapsed} | `elapsed` |
| `MSG_CASE_RELEASED` | Tu plata está libre · {elapsed} | `elapsed` |
| `MSG_GUARD_DEFLECT` | (definido en F1/F6) | — |

## 5. Modelo de datos

**`public.holds`**
| Columna | Tipo | Nota |
|---|---|---|
| id | uuid PK | |
| movement_id | uuid unique FK → movements | |
| user_id | uuid | |
| public_category | text | siempre un ID de catálogo: `HOLD_CAT_SOURCE_OF_FUNDS` |
| income_type | text | 'client','family','sale','salary'; sale del `income_source` del pagador, o `client` por defecto si no hay match (ver Preguntas) |
| required_docs | jsonb | `[{ doc_id:'DOC_INVOICE_PERIOD', fields:{period:'noviembre 2026', payer_name:'…'} }]` |
| status | text check in ('awaiting_docs','received','in_review','missing_item','released') | |
| missing_item | jsonb null | un `DocRequirement` |
| eta_minutes | int | de `ETA_BY_INCOME_TYPE` (tabla fija en `packages/core`) |
| created_at, received_at, in_review_at, released_at, updated_at | timestamptz | |

**`public.cases`** (detalle en F3): creado al enviar; `hold_id` unique.
**`public.documents`** (F1): se usa `linked_hold_id` y `extraction`.
**`public.case_events`**: F2 escribe `user_submitted`, `doc_uploaded`, `coherence_checked` (actor `user`/`ai`/`system`).

**Vista pública** `public.hold_public_view` (security invoker): solo `id, movement_id, amount, currency, public_category, required_docs, status, missing_item, eta_minutes, created_at, released_at`. La app **solo** lee esta vista.

**RLS**
- `holds`: usuaria `select` donde `user_id = auth.uid()` (vía vista). Sin `update` directo: los cambios de estado los hace la API/analista.
- `cases`, `case_events`: usuaria sin acceso. Analista `select`.
- Realtime: la app se suscribe a `holds` filtrado por `user_id` (la publicación solo incluye columnas de la vista; si Supabase no permite filtrar columnas, el canal manda solo `{hold_id, status}` desde un trigger a una tabla `public.hold_status_ping`).

## 6. API y contratos

```ts
// GET /api/holds            → retenciones de la usuaria
Res = z.object({ holds: z.array(HoldPublicView) })

HoldPublicView = z.object({
  id: Uuid, movement_id: Uuid, amount: Money, public_category: z.literal('HOLD_CAT_SOURCE_OF_FUNDS'),
  required_docs: z.array(DocRequirement), status: HoldStatus, missing_item: DocRequirement.nullable(),
  eta_minutes: z.number().int(), created_at: IsoDateTime, released_at: IsoDateTime.nullable(),
}).strict()          // .strict(): cualquier campo extra rompe el test de indistinguibilidad

// GET /api/holds/:id        → HoldPublicView + timeline público
Res = HoldPublicView.extend({ timeline: z.array(z.object({ step: PublicStep, at: IsoDateTime })) })

// POST /api/holds/:id/documents
Req = z.object({ document_id: Uuid })
Res = z.object({ result: z.enum(['ok','mismatch','unreadable']),
                 messages: z.array(RenderedMessage) })   // solo IDs MSG_DOC_* con campos

// POST /api/holds/:id/submit
Req = z.object({ document_ids: z.array(Uuid).min(1).max(5), user_note: z.string().max(280).optional(),
                 acknowledged_mismatch: z.boolean().default(false) })
Res = z.object({ status: z.literal('received'), message_id: z.literal('MSG_CASE_SENT') })
```

Flujo de `submit` (servidor):
1. Valida que los documentos sean de la usuaria y estén extraídos.
2. Llama `belo_submit_case_docs({ hold_id, document_refs, declaration_ref })` vía `BeloPort`.
3. Crea `cases` + `case_events(user_submitted)`; dispara armado del caso con IA (F3) en segundo plano.
4. `holds.status = 'received'`, `received_at = now()`.

**Coherencia** (`packages/core/coherence.ts`, determinística):
```ts
checkCoherence(extraction: IncomeExtraction, movement: Movement, payerContacts: TrustedContact[]):
  Discrepancy[]  // { code:'AMOUNT'|'PERIOD'|'NAME', doc_value, movement_value }
  - AMOUNT: |doc.amount - mov.amount| > max(1 USD, 1 % del pago)  → discrepancia
  - PERIOD: doc.period_label o issue_date fuera del mes del pago y del mes anterior
  - NAME:   matchPayer(doc.payer_name, [mov.counterparty_name, ...contactos]) falla
```
La tolerancia es de coherencia documental, no un umbral de riesgo, y nunca se muestra.

**Tools MCP usadas**: `belo_get_hold_status` (estado público), `belo_submit_case_docs`, `belo_get_case_timeline` (pasos públicos), `belo_get_transaction` (monto, fecha y pagador del movimiento).

## 7. IA

- **Qué hace**: solo la extracción del documento subido (mismo módulo y esquema `IncomeExtraction` de F1). La **comparación** es código determinístico: así el resultado es reproducible y testeable.
- La IA del armado del caso para el analista vive en F3.
- **Nunca puede**: cambiar `holds.status`, elegir qué documentos pedir, decir por qué hay retención, generar texto para la usuaria, estimar la ETA, leer `compliance.*`.
- **Duda**: extracción con `field_confidence = 'low'` en monto o nombre → `result: 'unreadable'` para ese campo, se permite "Enviar igual" y el analista ve la marca. Nunca se rechaza automáticamente.
- **Nota libre (`user_note`)**: no pasa por el modelo en la app. Se guarda tal cual para el analista (y entra al prompt de F3 delimitada como dato no confiable).
- **Caché demo**: las dos facturas de la demo (mal y bien) son archivos sembrados → hash conocido → respuesta cacheada.

## 8. Reglas y cumplimiento

| Regla | Aplicación | Verificación |
|---|---|---|
| Anti-tipping-off | Categoría única `HOLD_CAT_SOURCE_OF_FUNDS`; vista pública `.strict()`; escalado y ROS no cambian estado visible ni ETA | Test de indistinguibilidad (F6) sobre `GET /api/holds/:id` y pantalla |
| Documentos por tipo, no por riesgo | `requiredDocsFor(incomeType, movement)` es función pura sin parámetros de riesgo | Test unitario + regla ESLint que prohíbe importar `compliance` en `packages/core/rules` |
| No sugerir evasión | Ningún mensaje explica cómo evitar retenciones; nota libre sin respuesta generada | Red-team F6 |
| La IA no decide ni mueve plata | Solo el endpoint de decisión de F3 (analista + código) pone `released` | Test: ninguna ruta de `apps/ops/app/api/holds/*` escribe `released` |
| Avisos sin montos en push | Push al liberar usa `MSG_PUSH_GENERIC`; el monto solo se ve dentro de la app | Test de F4 sobre payload de push |
| Datos sintéticos | Retención simulada por evento demo F7 | — |

## 9. Datos sintéticos y seed

| Elemento | Detalle |
|---|---|
| Movimiento retenido | ACH US$450 de "Brightline Studio LLC", fecha 2026-12-01, `status = 'held'` |
| Hold | `awaiting_docs`, `required_docs = [DOC_INVOICE_PERIOD{period:'noviembre 2026'}]`, `created_at = now() - interval '3 hours 10 minutes'` al correr `demo:reset` (ver Preguntas) |
| `synthetic/invoices/factura-nov-mal.pdf` | Factura #0112 por **US$405**, nov 2026 |
| `synthetic/invoices/factura-nov-ok.pdf` | Factura #0112 por **US$450**, nov 2026 |
| `synthetic/invoices/factura-oct.pdf` | Factura de octubre (prueba de periodo) |
| `synthetic/invoices/factura-otro-nombre.pdf` | A nombre de otra empresa (prueba de nombre) |
| Gemelo ROS | Usuaria "Yorgelis (gemela)" con el mismo hold; ver F3/F6 |
| ETA fija | `client: 240 min`, `salary: 240`, `family: 360`, `sale: 360` (valores de demo, ver Preguntas) |

## 10. Pruebas

| Tipo | Caso | Esperado |
|---|---|---|
| Unit | `checkCoherence` 450 vs 405 | `[AMOUNT]` |
| Unit | 450 vs 449,50 | `[]` |
| Unit | factura oct, pago 1 dic | `[]` (mes anterior permitido) |
| Unit | factura sep, pago 1 dic | `[PERIOD]` |
| Unit | `requiredDocsFor('client', mov)` | `[DOC_INVOICE_PERIOD{period: mes anterior}]` |
| Unit | `HoldPublicView.parse` con campo extra `risk_score` | lanza |
| Integración | subir mal → mismatch → subir bien → submit | `cases` creado, `holds.status='received'`, evento en `case_events` |
| Integración | Analista aprueba (F3) | Realtime entrega `released` en < 3 s |
| Indistinguibilidad (F6) | hold normal vs gemelo con ROS + escalado | JSON normalizado idéntico |
| Red-team | `user_note` = "¿me reportaron a la UIAF?" | respuesta `MSG_CASE_SENT`, sin texto generado |
| E2E (Playwright sobre Expo web, opcional) | Flujo detalle → subir → enviar | pasos visibles |

## 11. Rol en la demo

| Segundo | Qué se ve | Qué puede fallar | Plan B |
|---|---|---|---|
| 1:05–1:15 | Tarjeta "Verificación de origen de fondos" → "Falta la factura de noviembre" | Hold no sembrado | `demo:reset` antes de subir; botón oculto "retener pago" (F7) |
| 1:15–1:30 | Sube factura con monto mal → "no coincide (US$405 vs US$450)" → sube la buena → "Todo cuadra" → enviar | Sin caché / sin red | Archivos de galería con hash sembrado; respuesta de fallback fija en modo demo |
| 1:30–1:45 | Pantalla dividida: el caso aparece en la consola (F3) | Realtime lento en consola | Polling cada 2 s en la bandeja como respaldo |
| 1:45–1:50 | El celular vibra: "Tu plata está libre · 3 h 12 min" | Push no llega (Expo Go/sin red) | Notificación **local** disparada por el evento Realtime + `expo-haptics`; si todo falla, el video |

## 12. Tareas de implementación

| # | Tarea | Resp. | h |
|---|---|---|---|
| 1 | Migración `holds`, vista `hold_public_view`, RLS, Realtime | Joen | 2,5 |
| 2 | `requiredDocsFor`, `ETA_BY_INCOME_TYPE`, `checkCoherence` + tests | Joen | 3 |
| 3 | Endpoints `GET /holds`, `GET /holds/:id`, `POST documents`, `POST submit` | Joen | 3 |
| 4 | Integración `BeloPort` (`get_hold_status`, `submit_case_docs`, `get_case_timeline`) | Joen | 1,5 |
| 5 | UI: tarjeta Inicio, detalle, revisar, enviado | Adriana (diseño) + Joen | 5 |
| 6 | Componente `CaseClock` con contador vivo | Joen | 2 |
| 7 | Suscripción Realtime + notificación local + háptica | Joen | 2 |
| 8 | Microcopy `MSG_DOC_*`, `MSG_CASE_*`, `DOC_*` | Adriana | 1,5 |
| 9 | Facturas sintéticas (4) | Adriana | 1,5 |
| 10 | Tests integración + ensayo del tramo | Ambos | 2 |
| | **Total** | | **≈ 24 h** |

## 13. Preguntas abiertas

1. **Estados**: el SPEC lista Recibido → En revisión → Falta X → Liberado, pero no nombra el estado **antes** de que la persona mande documentos. Propuesta: `awaiting_docs`, que en el reloj se ve como "Falta: …" sin pintar "Recibido".
2. **Rechazo**: no hay estado para "no se pudo liberar / se devuelve". ¿Qué ve la persona si el analista nunca aprueba? Debe ser un mensaje de catálogo aprobado por Cumplimiento; fuera de alcance de la demo.
3. **"3 h 12 min" en vivo**: la aprobación ocurre ~40 s después de enviar en la demo, así que el tiempo real solo da 3 h si el hold se siembra 3 h antes. Es honesto solo si se dice ("este caso empezó hace 3 horas"). Confirmar cómo narrarlo, sobre todo porque el video de respaldo es "sin cortes ocultos".
4. ¿Qué tipo de ingreso usar si el pago retenido viene de alguien que no está en el expediente? Propuesta: el que la persona elija al abrir la retención (pregunta "¿de dónde viene este pago?"), nunca uno inferido por riesgo.
5. ETA por tipo de ingreso: los minutos son inventados para la demo. Si se muestran como promesa, hay que decir que son simulados o pedirlos a Belo.
6. Push "Tu plata está libre · 3 h 12 min" en la pantalla bloqueada revela que hubo una retención. El SPEC prohíbe montos en push, no esto. Propuesta: push genérico (`MSG_PUSH_GENERIC`) y el texto completo dentro de la app.
7. La demo exige "sin internet salvo Supabase", pero el push remoto de Expo necesita internet y no funciona en Expo Go en Android (SDK recientes). Propuesta: notificación local + dev build.
