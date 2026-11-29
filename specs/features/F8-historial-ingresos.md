# F8 · Historial de ingresos verificados

> Prioridad **P2** · Superficie: app móvil (tab "Mi plata") · En demo: una pantalla y una slide de roadmap (cierre 2:55–3:00)
> Depende de: F1 (fuentes), F2/F3 (pagos liberados), F7 (seed de 6 meses), F6 (catálogo).

## 1. Objetivo

Mostrarle a Yorgelis, mes a mes, los ingresos que pasaron por su expediente y quedaron disponibles, como primer registro formal de su vida financiera en Colombia ("US$450 de tu cliente + US$100 de tu hermano, 6 meses").

| Ángulo / criterio | Cómo lo mueve |
|---|---|
| Finanzas para quien no tiene banco | Historial propio, base futura para crédito (roadmap, no promesa) |
| Impacto (30 %) | Cierra la frase "Llega, se usa, **construye historial**" |
| Presentación (10 %) | Cierre del pitch |

## 2. Alcance

**Entra (P2)**
- Una pantalla de solo lectura: total del mes, desglose por fuente (cliente, familiar, venta, salario), barra de 6 meses y número de meses consecutivos.
- Cálculo determinístico en servidor.
- Slide de roadmap (Adriana): "base para crédito si Belo entra a crédito".

**No entra**
- Exportar PDF o certificado, compartir con terceros, puntaje crediticio, recomendaciones de crédito.
- Ingresos que no pasaron por el expediente o que no fueron aprobados.
- IA (no se necesita).

## 3. Historias de usuario

**H8.1 — Ver mi historial (Yorgelis)**
- Dado que tengo 6 meses con pagos de Brightline (US$450) y de Luis (US$100) en fuentes aceptadas y movimientos disponibles, cuando abro "Mi plata → Historial", entonces veo `MSG_HISTORY_SUMMARY` "6 meses de ingresos verificados" y el desglose del mes actual: "US$450 de tu cliente · US$100 de tu hermano".
- Dado un mes sin ingresos verificados, entonces esa barra aparece vacía y el contador de meses consecutivos se reinicia.
- Dado que no tengo ninguna fuente aceptada, entonces veo `MSG_HISTORY_EMPTY` y un botón a Expediente.

**H8.2 — Qué cuenta y qué no**
- Dado un pago retenido que aún no se libera, entonces **no** suma en el historial (solo cuenta cuando está `available`).
- Dado un pago de un pagador que no está en el expediente, entonces no suma hasta que el contacto quede asociado a una fuente aceptada.
- El historial nunca muestra retenciones, revisiones ni su duración.

## 4. Flujo de pantallas

| Ruta | Pantalla | Estados |
|---|---|---|
| `app/(tabs)/mi-plata/historial.tsx` | Historial de ingresos verificados | vacío / cargando / error / con datos |

Componentes: tarjeta resumen (meses + total del mes), gráfica de barras simple de 6 meses (Victory Native o barras con `View`; sin librería si es posible), lista por fuente con ícono de tipo.

### Mensajes del catálogo propuestos

| ID | Texto | Campos |
|---|---|---|
| `MSG_HISTORY_TITLE` | Tus ingresos verificados | — |
| `MSG_HISTORY_SUMMARY` | {months} meses de ingresos verificados | `months` (int) |
| `MSG_HISTORY_MONTH_TOTAL` | {month}: {amount} | `month` (period), `amount` (money) |
| `MSG_HISTORY_LINE_CLIENT` | {amount} de tu cliente | `amount` |
| `MSG_HISTORY_LINE_FAMILY` | {amount} de tu {relationship_label} | `amount`, `relationship_label` (enum → "hermano", "mamá"…) |
| `MSG_HISTORY_LINE_SALE` | {amount} en ventas | `amount` |
| `MSG_HISTORY_LINE_SALARY` | {amount} de salario | `amount` |
| `MSG_HISTORY_EMPTY` | Cuando tu plata pase por tu expediente, aquí verás tu historial. | — |
| `MSG_HISTORY_NOTE` | Solo incluye ingresos que registraste en tu expediente y que ya están disponibles. | — |

Nota: no se incluye ningún texto que prometa crédito a la usuaria; eso queda solo en la slide.

## 5. Modelo de datos

No crea tablas. Lee:
| Tabla | Columnas | Filtro |
|---|---|---|
| `public.movements` | amount, currency, occurred_at, status, income_source_id | `direction='in' and status='available' and income_source_id is not null` |
| `public.income_sources` | type, relationship, status | `status='accepted'` |

Vista propuesta `public.income_history_monthly` (security invoker, respeta RLS):
```sql
-- pseudocódigo
select user_id, date_trunc('month', occurred_at) as month, s.type, s.relationship,
       sum(m.amount) as total, m.currency
from movements m join income_sources s on s.id = m.income_source_id
where m.direction = 'in' and m.status = 'available' and s.status = 'accepted'
group by 1,2,3,4,6
```
RLS: heredada (`user_id = auth.uid()`). Sin acceso a `holds`, `cases` ni `compliance`.

`movements.income_source_id`: columna necesaria (ver F7) que se llena cuando `matchPayer` asocia el pago a una fuente.

## 6. API y contratos

```ts
// GET /api/income-history?months=6
Req = z.object({ months: z.coerce.number().int().min(1).max(12).default(6) })
Res = z.object({
  consecutive_months: z.number().int(),
  months: z.array(z.object({
    month: z.string().regex(/^\d{4}-\d{2}$/),
    total: Money,
    lines: z.array(z.object({ type: IncomeType, relationship: Relationship.nullable(), amount: Money })),
  })),
}).strict()
```
- Moneda: USD; si hubiera COP se muestra por separado (no se convierte).
- `consecutive_months`: meses seguidos hasta el actual con total > 0.

**Tools MCP**: ninguna en la demo (lee Supabase). Con `BELO_ADAPTER=live` en el futuro se usaría `belo_list_transactions`.

## 7. IA

No usa IA. El historial es una suma; meter un modelo aquí no aporta y agrega riesgo.

## 8. Reglas y cumplimiento

| Regla | Aplicación | Verificación |
|---|---|---|
| Anti-tipping-off | No muestra retenciones, revisiones ni tiempos de caso; respuesta `.strict()` | Incluir `/api/income-history` en el test de indistinguibilidad (F6) |
| No prometer productos | Sin textos de crédito en la app; roadmap solo en la slide y con condicional ("si Belo entra a crédito") | Revisión de catálogo |
| Datos sintéticos | 6 meses sembrados | Seed F7 |
| Minimización | Solo agregados por mes y tipo; sin nombres de pagadores en la respuesta | Esquema |

## 9. Datos sintéticos y seed

Escenario `10_yorgelis_history.sql` (F7):
| Mes | Cliente (Brightline) | Hermano (Luis) |
|---|---|---|
| 2026-06 a 2026-11 | US$450 cada mes, día 1–3 | US$100 cada mes, día 5–8 |

Total por mes US$550; `consecutive_months = 6`. El pago de diciembre (el retenido de la demo) suma solo después de liberarse.

## 10. Pruebas

| Tipo | Caso | Esperado |
|---|---|---|
| Unit | `consecutiveMonths([550,550,0,550,550,550])` | 3 |
| Unit | Mes sin datos en el medio | barra vacía |
| Integración | Seed de 6 meses | `consecutive_months = 6`, cada mes US$550 |
| Integración | Pago retenido de dic | no suma; tras liberar (F3) suma US$450 a dic |
| Integración | Movimiento de Carla sin fuente aceptada | no suma |
| RLS | Usuaria B pide historial | solo el suyo (vacío) |
| Indistinguibilidad (F6) | Yorgelis vs gemela con ROS | respuesta idéntica |

## 11. Rol en la demo

| Segundo | Qué se ve | Qué puede fallar | Plan B |
|---|---|---|---|
| 2:55–3:00 (opcional) | Un vistazo de 2 s a "6 meses de ingresos verificados" mientras se dice "construye historial" | Choca con el expediente vacío del inicio (ver Preguntas) | Mostrar solo la slide de roadmap |
| Slide de roadmap | Historial → base para crédito si Belo entra a crédito | — | — |

## 12. Tareas de implementación

| # | Tarea | Resp. | h |
|---|---|---|---|
| 1 | Vista `income_history_monthly` + `consecutiveMonths` + tests | Joen | 1,5 |
| 2 | Endpoint `/api/income-history` | Joen | 1 |
| 3 | Pantalla historial (barras simples) | Joen + Adriana (diseño) | 2,5 |
| 4 | Microcopy `MSG_HISTORY_*` | Adriana | 0,5 |
| 5 | Slide de roadmap | Adriana | 1 |
| 6 | Agregar endpoint al test de indistinguibilidad | Joen | 0,5 |
| | **Total** | | **≈ 7 h** |

## 13. Preguntas abiertas

1. **Contradicción de datos**: la demo arranca con el expediente de Yorgelis vacío (F1 lo crea en vivo), pero el historial necesita 6 meses de fuentes **aceptadas**. Opciones: (a) el historial viene de un escenario distinto y no se muestra en la demo en vivo, solo en slide; (b) el expediente en vivo es una **actualización** (contrato renovado) y las fuentes anteriores ya existían. Recomendamos (a), que es lo que el SPEC ya sugiere ("solo slide / 1 pantalla").
2. "Aprobados" en el SPEC: ¿aprobado = fuente `accepted` por un humano (F1, sin pantalla de revisión hoy) o = pago liberado? Proponemos ambos: fuente aceptada **y** movimiento disponible.
3. ¿Se cuentan las remesas del hermano como "ingreso"? Son transferencias familiares, no ingresos laborales. Para crédito pesan distinto; la pantalla las separa por tipo.
4. Si algún día se comparte el historial con terceros, haría falta consentimiento explícito y revisión legal; fuera de alcance.
