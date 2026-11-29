# Contrato MCP propuesto a Belo

Estado: **propuesta**. Los nombres de las tools están **por verificar** contra el MCP real de Belo. El servidor `packages/belo-mcp` corre en proceso con datos sintéticos. Los esquemas ejecutables están en `packages/core/src/schemas/belo.ts`.

## Lectura y preview (supuestas, por verificar)

| Tool | Entrada | Salida |
|---|---|---|
| `belo_get_balances` | `user_ref` | saldos disponible y retenido |
| `belo_list_transactions` | `user_ref`, `from?`, `to?`, `limit ≤ 50` | movimientos |
| `belo_get_transaction` | `user_ref`, `transaction_id` | movimiento |
| `belo_preview_transfer` | `user_ref`, monedas, monto, país | cotización simulada; no existe tool de ejecución |

## Tools propuestas

| Tool | Propósito | Entrada | Salida | Quién puede |
|---|---|---|---|---|
| `belo_get_hold_status` | Estado público de una retención | `user_ref`, `transaction_id` | `HoldPublicView` | usuaria, analista |
| `belo_submit_case_docs` | Enviar documentos a revisión humana | `user_ref`, `hold_id`, `document_refs[0..5]`, `declaration_ref?` (al menos uno) | `case_id`, `submitted` | usuaria, analista |
| `belo_case_decision` | Aprobar, pedir más, escalar o rechazar | `case_id`, `decision`, `analyst_id`, `approval_code`, `requested_doc?` | `hold_status` | solo analista con código de un solo uso (por verificar) |
| `belo_get_case_timeline` | Pasos públicos | `user_ref`, `hold_id` | `steps[]` | usuaria, agente que arma casos, analista |

## Qué no expone

- Motivo de la retención, alertas, puntajes, reglas, umbrales ni ROS.
- Si un caso fue escalado: el estado y los pasos salen solo de la retención, que no cambia al escalar.
- Ninguna operación que ejecute transferencias.

## Autorización

El contexto (usuaria, agente que arma casos o analista) lo fija el servidor desde la sesión. Un `user_ref` distinto al de la sesión responde `FORBIDDEN`. Entrada y salida se validan con esquemas estrictos.

Errores: `NOT_FOUND`, `FORBIDDEN`, `APPROVAL_REQUIRED`, `INVALID_INPUT`, `INVALID_STATE`, `NOT_ENABLED`, `INTERNAL`.

## Camino a piloto (modo sombra)

| Plazo | Alcance |
|---|---|
| 30 días | `belo_get_hold_status` de solo lectura con casos históricos anonimizados por Belo; nada visible para usuarias |
| 60 días | Envío de documentos en paralelo al proceso actual; los analistas comparan resultados |
| 90 días | Grupo pequeño con decisión humana obligatoria; medir horas hasta plata disponible |
