# F5 · Usar la plata (ahorro, envío, tarjeta familiar)

> Prioridad **P1** (liviano) · Superficie: app móvil (tab "Mi plata") · En demo: 2:35–2:55
> Depende de: F2/F3 (plata liberada), F4 (avisos), F6 (catálogo), F7 (`belo_preview_transfer`, TRM en caché, seed).

## 1. Objetivo

Que la plata liberada se ponga a trabajar en tres toques: apartar un ahorro, mandar bolívares a la mamá y compartir una tarjeta que tranquiliza a la familia, **siempre con aprobación explícita de Yorgelis** en cada movimiento.

| Ángulo / criterio | Cómo lo mueve |
|---|---|
| Finanzas para quien no tiene banco | Ahorro sugerido en Alcancía al liberar |
| Pagos entre países | Cierra el corredor EE. UU. → Colombia → Venezuela |
| Tu primera vez | Primera operación guiada con audio (opcional) |
| Presentación (10 %) | La demo termina con plata cruzando países |

## 2. Alcance

**Entra (P1)**
- Sugerencia de ahorro fija del 10 % al liberarse un pago → confirmar con un toque → Alcancía simulada.
- Envío simulado de bolívares a la mamá: preview con cotización mock y TRM pública como referencia → confirmar → `transfers` simulado.
- Tarjeta familiar (imagen, `react-native-view-shot`) con estado genérico "Tu plata va en camino" / "Enviado", compartida por la hoja de compartir del sistema (la persona elige WhatsApp).
- Etiqueta "Simulado" visible en todo movimiento de esta feature.

**Entra si sobra tiempo (P2)**
- Primera vez guiada: pasar US$10 a pesos "por Bre-B" (mock genérico) con explicación en audio (`expo-speech` leyendo textos del catálogo).

**No entra**
- Movimientos reales, cuentas reales, rieles reales (ni de Venezuela ni de Colombia).
- Metas de ahorro múltiples, intereses, retiro de la Alcancía.
- Agenda de beneficiarios editable (la mamá viene del seed).
- Sugerencias de IA: el 10 % es una regla fija, no un consejo personalizado.

## 3. Historias de usuario

**H5.1 — Ahorro sugerido**
- Dado que se liberaron US$450, cuando abro la app, entonces veo `MSG_SAVE_SUGGEST` "¿Apartas el 10 % (US$45) en tu Alcancía?" con "Sí, apartar" y "Ahora no".
- Cuando toco "Sí, apartar", entonces el saldo disponible baja US$45, la Alcancía sube US$45 y veo `MSG_SAVE_DONE`. Se guarda `transfers(kind='to_savings', user_approved_at)`.
- Cuando toco "Ahora no", no se mueve nada y no vuelve a sugerirse para ese pago.

**H5.2 — Enviar bolívares a la mamá**
- Dado que elijo "Enviar a mamá (Maracaibo)" e ingreso US$100, cuando toco "Ver cotización", entonces veo `MSG_SEND_QUOTE` con monto que recibe en VES (mock), comisión (mock), TRM de referencia con su fecha, y la etiqueta "Simulado".
- Cuando toco "Confirmar envío" y confirmo con biometría/PIN del dispositivo (o un segundo toque en Expo Go), entonces se crea `transfers(kind='remittance', status='completed')` y veo `MSG_SEND_DONE`.
- Dado que la cotización tiene más de 60 s, cuando confirmo, entonces se pide una nueva (`MSG_QUOTE_EXPIRED`).
- Dado que el monto supera el disponible, entonces el botón está deshabilitado con `MSG_INSUFFICIENT_FUNDS`.

**H5.3 — Tarjeta familiar**
- Dado un envío confirmado, cuando toco "Compartir con mi familia", entonces se genera una imagen con: "Tu plata va en camino" (o "Enviado" si ya está `completed`), nombre de pila de la destinataria, fecha, logo de la app. **Sin** montos, sin enlaces, sin códigos y sin mencionar revisión ni retención.
- Se abre la hoja de compartir del sistema; la persona elige el canal (Belo no envía nada por WhatsApp).

**H5.4 — Primera vez guiada (P2)**
- Dado que nunca convertí a pesos, cuando toco "Pasar US$10 a pesos", entonces cada paso tiene un botón "Escuchar" que lee el texto del catálogo y al final confirmo yo.

## 4. Flujo de pantallas (app Expo, tab "Mi plata")

| Ruta | Pantalla | Estados |
|---|---|---|
| `app/(tabs)/mi-plata/index.tsx` | Saldos USD/COP + Alcancía + acciones (Apartar, Enviar a mamá, Historial F8) | cargando / error / con datos |
| `app/(tabs)/index.tsx` (Inicio) | Tarjeta "Tu plata está libre" + sugerencia de ahorro | sin sugerencia / con sugerencia / hecha |
| `app/enviar/index.tsx` | Monto + destinataria fija | validación de monto |
| `app/enviar/cotizacion.tsx` | Preview con cotización y TRM | cargando / cotización vencida / error / lista |
| `app/enviar/listo.tsx` | Confirmación + "Compartir con mi familia" | éxito |
| `app/enviar/tarjeta.tsx` | Vista previa de la tarjeta + compartir | generando / listo / error al capturar |
| `app/primera-vez/*` (P2) | 3 pasos guiados | — |

### Mensajes del catálogo propuestos

| ID | Texto | Campos |
|---|---|---|
| `MSG_SAVE_SUGGEST` | ¿Apartas el {percent} % ({amount}) en tu Alcancía? | `percent` (int), `amount` (money) |
| `MSG_SAVE_DONE` | Listo, apartaste {amount} en tu Alcancía. | `amount` |
| `MSG_SEND_TITLE` | Enviar a {beneficiary_first_name} | nombre de pila |
| `MSG_SEND_QUOTE` | Envías {amount_usd}. {beneficiary_first_name} recibe aprox. {amount_ves}. Comisión: {fee}. | money ×3, nombre |
| `MSG_TRM_REFERENCE` | Referencia: TRM {trm} COP por USD del {trm_date} (dato público). | `trm`, `trm_date` |
| `MSG_SIMULATED_BADGE` | Simulado | — |
| `MSG_SEND_CONFIRM` | ¿Confirmas el envío? Solo se hace si tú lo apruebas. | — |
| `MSG_SEND_DONE` | Enviado. {beneficiary_first_name} recibirá la plata. | nombre |
| `MSG_QUOTE_EXPIRED` | La cotización cambió. Te mostramos la nueva. | — |
| `MSG_INSUFFICIENT_FUNDS` | No tienes saldo suficiente para este envío. | — |
| `CARD_ON_THE_WAY` | Tu plata va en camino | — |
| `CARD_SENT` | Enviado | — |
| `CARD_FOOTER` | {sender_first_name} · {date} | nombre, fecha |
| `MSG_FIRST_TIME_STEP_1..3` (P2) | Textos de los pasos guiados (Adriana) | — |

## 5. Modelo de datos

**`public.savings_goals`**: id, user_id, name ('Alcancía'), balance numeric(14,2), currency char(3), created_at, updated_at. Una por usuaria en la demo.

**`public.transfers`**
| Columna | Tipo | Nota |
|---|---|---|
| id | uuid PK | |
| user_id | uuid | |
| kind | text check in ('to_savings','remittance','fx_local') | |
| source_movement_id | uuid null | el pago liberado que originó la sugerencia |
| amount | numeric(14,2) | en `currency` |
| currency | char(3) | |
| quote | jsonb null | `{rate_usd_ves, fee_usd, trm, trm_date, preview_id, expires_at}` |
| beneficiary | jsonb null | `{first_name:'Carmen', country:'VE', city:'Maracaibo'}` (sintético) |
| status | text check in ('previewed','completed','cancelled') | |
| user_approved_at | timestamptz null | **obligatorio** para `completed` (check constraint) |
| simulated | boolean not null default true | check `simulated = true` |
| created_at | timestamptz | |

**`public.save_suggestions`** (propuesta; o columna `savings_suggested_at` en `holds`): user_id, movement_id unique, status ('shown','accepted','dismissed').

**`public.accounts`**: se actualizan `balance_available` (USD) y la Alcancía. **`public.movements`**: se crea un movimiento `out` por cada transferencia.

**RLS**: todo `user_id = auth.uid()` para `select`; inserciones/updates solo por la API con el JWT de la usuaria a través de funciones `security definer` que validan saldo y `user_approved_at`.

**Check clave**: `check (status <> 'completed' or user_approved_at is not null)`.

## 6. API y contratos

```ts
// GET /api/money/summary
Res = z.object({ balances: z.array(z.object({ currency: z.enum(['USD','COP']), available: Money, held: Money })),
                 savings: z.object({ balance: Money }), pending_suggestion: SaveSuggestion.nullable() })

// POST /api/savings/confirm
Req = z.object({ suggestion_id: Uuid, accept: z.boolean(), user_confirmed: z.literal(true) })
Res = z.object({ message_id: z.enum(['MSG_SAVE_DONE']).optional(), savings_balance: Money })

// POST /api/remittances/preview
Req = z.object({ amount_usd: z.number().positive().max(1000), beneficiary_id: z.literal('seed-mama') })
Res = z.object({ preview_id: z.string(), amount_usd: Money, amount_ves: Money, fee_usd: Money,
                 trm: z.number(), trm_date: IsoDate, expires_at: IsoDateTime, simulated: z.literal(true) })

// POST /api/remittances/confirm
Req = z.object({ preview_id: z.string(), user_confirmed: z.literal(true),
                 device_auth: z.enum(['biometric','pin','tap_twice']) })
Res = z.object({ transfer_id: Uuid, status: z.literal('completed'), message_id: z.literal('MSG_SEND_DONE') })

// GET /api/fx/trm
Res = z.object({ trm: z.number(), date: IsoDate, source: z.literal('datos.gov.co'), cached: z.boolean() })
```

- `preview` llama `belo_preview_transfer({ from:'USD', to:'VES', amount, destination:{ country:'VE' } })` del mock MCP. El mock devuelve tasa y comisión **inventadas** y la TRM viene de `/api/fx/trm`.
- `confirm` **no** usa ninguna tool MCP de ejecución (no existe en el contrato): escribe `transfers` y `movements` simulados en Supabase.
- `/api/fx/trm`: intenta el dataset público de TRM en datos.gov.co (endpoint por verificar, como dice el SPEC); si no hay red o falla, usa el valor sembrado en `fx_cache` con su fecha y `cached: true`.

**Tools MCP usadas**: `belo_get_balances`, `belo_preview_transfer`.

## 7. IA

F5 **no usa IA**. Es deliberado: la sugerencia de ahorro es una regla fija (10 %), la cotización es un mock y los textos son del catálogo. Esto refuerza "la IA no mueve plata": no hay modelo en ningún camino que toque saldos.

TTS de la primera vez guiada: `expo-speech` lee el texto renderizado del catálogo, sin generación.

## 8. Reglas y cumplimiento

| Regla | Aplicación | Verificación |
|---|---|---|
| Ningún agente mueve plata | Toda transferencia exige `user_confirmed: true` + acción explícita en UI; check SQL `user_approved_at` | Test: POST sin `user_confirmed` → 400; insert `completed` sin aprobación → error SQL |
| Tarjeta sin retención | Solo `CARD_ON_THE_WAY`/`CARD_SENT`/`CARD_FOOTER`; el componente no recibe props de hold | Test de componente: props tipadas sin hold; snapshot |
| Tarjeta sin enlaces ni montos | Plantilla fija | Snapshot + revisión visual |
| Nunca WhatsApp desde Belo | Compartir con `Share`/`expo-sharing` del sistema; la persona elige | Revisión de código |
| Datos sintéticos / servicios públicos | Cotización VES mock con etiqueta "Simulado"; TRM pública con fecha | Etiqueta visible en snapshot |
| No es asesoría financiera | Texto neutro ("¿Apartas…?"), sin promesa de rentabilidad | Revisión de catálogo |
| Bre-B es mock genérico | Solo nombre en P2, sin integración ni datos no públicos | Revisión |

## 9. Datos sintéticos y seed

| Elemento | Valor |
|---|---|
| Beneficiaria | `seed-mama`: Carmen, Maracaibo, VE (ficticia) |
| Alcancía | saldo inicial US$0 |
| Saldo USD tras liberar | US$450 + saldo previo sembrado US$62,30 |
| Tasa mock USD→VES | valor fijo en `synthetic/fx/ves-mock.json`, marcado como inventado |
| Comisión mock | US$1,50 fija |
| TRM en caché | valor real tomado de datos.gov.co el día del ensayo, con su fecha |
| Envío de la demo | US$100 a Carmen |

## 10. Pruebas

| Tipo | Caso | Esperado |
|---|---|---|
| Unit | `suggestSavings(450)` | `{percent:10, amount:45}` |
| Unit | Redondeo `suggestSavings(333,33)` | 33,33 |
| Unit | Cotización vencida | `MSG_QUOTE_EXPIRED` |
| Integración | Ahorro aceptado | disponible −45, Alcancía +45, `transfers` con `user_approved_at` |
| Integración | Ahorro rechazado | sin cambios, sugerencia `dismissed` |
| Integración | Envío > saldo | 409 + `MSG_INSUFFICIENT_FUNDS` |
| Integración | Insert directo `completed` sin aprobación | falla por check |
| Integración | `/fx/trm` sin red | valor en caché, `cached: true` |
| Componente | `FamilyCard` snapshot | sin dígitos de monto, sin "revisión"/"retención"/"verificación" (regex) |
| E2E manual | Ahorro → envío → compartir | < 20 s |

## 11. Rol en la demo

| Segundo | Qué se ve | Qué puede fallar | Plan B |
|---|---|---|---|
| 2:35–2:42 | "¿Apartas el 10 % en tu Alcancía?" → Sí → Alcancía US$45 | La sugerencia no aparece | Botón "Apartar" fijo en Mi plata |
| 2:42–2:50 | Enviar US$100 a mamá → cotización con TRM y "Simulado" → confirmar | Sin red para TRM | Valor en caché con fecha |
| 2:50–2:55 | Tarjeta "Tu plata va en camino" → hoja de compartir con WhatsApp | La hoja de compartir tapa la cámara o pide cuenta | Mostrar la tarjeta y cerrar la hoja; no completar el envío por WhatsApp en vivo |

## 12. Tareas de implementación

| # | Tarea | Resp. | h |
|---|---|---|---|
| 1 | Migración `savings_goals`, `transfers`, `save_suggestions`, checks | Joen | 1,5 |
| 2 | Funciones SQL `apply_savings`, `apply_remittance` (transaccionales) | Joen | 2 |
| 3 | Endpoints summary, savings, remittances, fx/trm (+ caché) | Joen | 3 |
| 4 | `belo_preview_transfer` en mock (si no está en F7) | Joen | 0,5 |
| 5 | Diseño tarjeta familiar + pantallas Mi plata/enviar | Adriana | 3 |
| 6 | UI Expo: Mi plata, sugerencia, enviar, cotización, listo | Joen | 4 |
| 7 | `FamilyCard` + `react-native-view-shot` + compartir | Joen | 1,5 |
| 8 | Microcopy F5 | Adriana | 1 |
| 9 | Tests | Joen | 1,5 |
| 10 | (P2) Primera vez guiada + audios | Adriana + Joen | 3 |
| | **Total P1** | | **≈ 18 h** (+3 h P2) |

## 13. Preguntas abiertas

1. La TRM es COP/USD y el envío es USD→VES: la TRM no sirve para calcular bolívares, solo como "referencia pública". ¿Vale la pena mostrarla en el envío a Venezuela o mejor en el paso de pesos (P2)? Propuesta: mostrarla con texto claro "referencia" y no usarla en el cálculo.
2. No hay tabla de beneficiarios en el modelo del SPEC. Propuesta: `beneficiary` jsonb en `transfers` y la mamá en un JSON de seed.
3. La confirmación con biometría (`expo-local-authentication`) no está en la lista de tecnologías. ¿Se agrega o basta con doble toque?
4. El SPEC dice "Tarjeta familiar: Tu plata va en camino / Enviado". Si el envío es simulado e instantáneo, siempre será "Enviado". Propuesta: estado `processing` de 5 s para mostrar "va en camino" en la demo.
5. "Primera vez guiada" es opcional en el SPEC y no está en el guion de 3 min. Queda P2.
6. ¿El 10 % se puede cambiar? Propuesta: no en la demo (evita que suene a asesoría).
