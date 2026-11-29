# Guion de la demo (3 minutos)

Borrador técnico a partir de SPEC §5. Adriana ajusta la narración.

## Antes de empezar

1. `pnpm demo:reset` (o "Reiniciar demo" en `/demo`).
2. En `/demo`: adaptador `mock` y caso gemelo con ROS inactivo.
3. Celular con sesión de Yorgelis; documentos de `synthetic/` en el celular **sin editar ni recomprimir** (si cambian los bytes, no hay caché). La galería de iOS conserva los bytes exactos (probado en simulador). Guarda las facturas en un álbum: la mala y la buena se ven iguales en miniatura.
4. Segunda pantalla o ventana con sesión de la **gemela** para el momento ROS.
5. Mac y celular en el mismo hotspot; el SMS falso se copia desde `/demo` y se pega con el botón de la app.
6. Deja la app abierta y el celular desbloqueado: no hay push remoto.
7. Con Apple ID gratuito la app vence a los 7 días: instálala pocos días antes.

## Guion

| Tiempo | Qué se hace | Plan B |
|---|---|---|
| 0:00 | Presentar a Yorgelis | — |
| 0:15 | Expediente → Cliente → `contracts/brightline-yorgelis` → revisar → confirmar | Panel oculto: "Usar contrato demo" |
| 0:30 | Familiar → dictar "mi hermano Luis me manda cien dólares cada mes desde Chile para el arriendo" | "Dictado demo" o escribirlo |
| 0:45 | `/demo` → "Pago de Carla" → aviso → agregar contacto | Repetir el evento |
| 1:05 | Retención → `invoices/factura-nov-mal` (no cuadra) → `invoices/factura-nov-ok` → enviar | Deslizar para actualizar |
| 1:30 | Consola: abrir el caso → Aprobar → código → el celular avisa | Clic sobre el código para autocompletar |
| 1:50 | `/demo`: activar "Caso con ROS" con la pantalla **de la gemela** a la vista. No cambia | Diff vacío del test en CI |
| 2:05 | `/demo` → SMS llave bloqueada → pegar en "¿Esto es de Belo?" | Texto ya copiado |
| 2:25 | Abrir el aviso real y leer su código de la pantalla (cambia en cada ensayo) | — |
| 2:35 | Apartar 10 %, enviar US$100 a mamá, tarjeta familiar | No completar el envío por WhatsApp |
| 2:55 | "Llega, se usa, construye historial." | — |

## Lo que hay que decir

- La retención se sembró hace 3 h: "este caso empezó hace 3 horas". No es un tiempo medido en el escenario.
- Las respuestas de IA son reales de Claude, grabadas antes para no depender de la red.
- Saldos, retenciones, SMS, ROS, analista y cotización VES son simulados. El MCP es un mock con contrato propuesto.
- "Aprobado por Cumplimiento" es simulado.

## Lo que no hay que decir

- Que las tools imitan al MCP real de Belo o que Belo aprueba con 6 dígitos: **por verificar**.
- Que así se evita una revisión.
