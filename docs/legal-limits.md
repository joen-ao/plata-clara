# Límites legales y de producto

Documento de diseño de un prototipo de hackathon. **No es asesoría legal** y nadie de cumplimiento, ni de Belo ni de otra entidad, lo ha revisado.

## 1. Qué es simulado

| Elemento | Estado |
|---|---|
| Personas, cuentas, movimientos, contratos, facturas, SMS | 100 % sintéticos |
| Conexión con Belo | Mock (`BELO_ADAPTER=mock` siempre); ninguna cuenta real |
| Retenciones y motor que las decide | Simulados; **por verificar** si y cómo Belo retiene pagos entrantes en Colombia |
| "Aprobado por Cumplimiento" en el catálogo | Simulado para la hackathon; así lo dice el propio archivo y el codegen no compila sin esa aclaración |
| Aprobación del analista y código de 6 dígitos | Simulados; **por verificar** contra el MCP real de Belo |
| Expediente "aceptado" | Decisión simulada de un analista ficticio |
| Tiempos estimados por tipo de ingreso | Valores de demo, no son una promesa |
| Ahorro, envíos, cotización a bolívares | Simulados y etiquetados "Simulado" |
| TRM | Dato público de referencia; endpoint **por verificar** |

## 2. No delatar (anti-tipping-off)

La usuaria ve **qué falta**, nunca **por qué** se revisa su pago.

| Compromiso | Cómo se aplica |
|---|---|
| Nunca ve umbrales, reglas, señales, puntajes ni si existe un ROS | Catálogo cerrado de mensajes; lint con palabras prohibidas |
| Ningún texto libre de un modelo ni de la consola llega a su pantalla | `renderMessage` + `RenderedMessage`; `assertNoFreeText` sobre las respuestas de la API |
| La vista de la retención no admite campos extra | `HoldPublicView.strict()` |
| Escalar o marcar ROS no cambia nada visible | Nunca se escribe en `holds`: ni estado, ni tiempo estimado, ni evento en vivo |
| Los documentos dependen del tipo de ingreso, nunca del riesgo | `requiredDocsFor` es pura y sin entradas de riesgo |
| Los agentes de IA no leen el esquema segregado de cumplimiento | Roles y permisos en base de datos, regla de ESLint y lista blanca de tools |
| El push no revela que hubo una retención | Texto único y genérico, sin montos ni enlaces |

Una prueba compara la respuesta con y sin ROS. Que pase demuestra que **los datos comparados** son idénticos; no prueba la ausencia de cualquier otro canal (por ejemplo, tiempos de respuesta o una conversación con soporte).

## 3. No evadir controles

- La solución ayuda a cumplir la revisión: ordena documentos y avisa si no cuadran.
- Ningún mensaje explica cómo evitar una revisión, dividir pagos o recibir sin control. A esas preguntas solo se responde `MSG_GUARD_DEFLECT`.
- Agregar un contacto de confianza no libera plata ni cambia controles; queda para revisión humana.
- La tolerancia al comparar documento y pago es de coherencia documental, no un umbral de riesgo, y no se muestra.
- "Enviar igual" no salta la revisión: el caso llega al analista con la diferencia marcada.

## 4. Quién decide

| Decisión | Quién |
|---|---|
| Aceptar un expediente, liberar o no aprobar un pago | Una persona analista, con código de un solo uso |
| Mover plata (ahorro, envío) | La usuaria, con aprobación explícita en cada movimiento |
| Si un mensaje es de Belo | El registro de avisos, por búsqueda determinística |
| Si un documento coincide con el pago | Código determinístico |
| La IA | Solo lee, ordena, compara y explica; no decide ni mueve plata |

## 5. Privacidad

- Solo datos sintéticos. El audio del dictado no sale del dispositivo.
- Documentos en almacenamiento privado; del verificador se guarda un hash, no el mensaje.
- Los errores del catálogo y de la guarda registran rutas y códigos, nunca valores.
- Con datos reales haría falta, como mínimo, revisar el régimen de protección de datos aplicable (**por verificar**).

## 6. Referencias legales (por verificar)

Nadie del equipo ha contrastado el texto vigente de estas normas. Este documento no afirma qué dicen; son solo puntos de partida para una revisión legal. **No usarlas en slides ni citarlas como fundamento hasta marcar la casilla.**

| Referencia | Tema por el que se busca | Estado |
|---|---|---|
| Colombia, Ley 526 de 1999, art. 11 | Deber de reserva | [ ] **Por verificar** |
| Argentina, Ley 25.246, art. 21 | Deber de reserva | [ ] **Por verificar** |
| Estados Unidos, CFPB, orden 2025-CFPB-0001 | Antecedente sobre cuentas congeladas y apelaciones | [ ] **Por verificar** |
| Norma colombiana de protección de datos personales | Tratamiento de documentos | [ ] **Por verificar** cuál aplica |

Antes de marcar una casilla: leer el texto en la fuente oficial, anotar enlace y fecha de consulta, y pedir que lo confirme alguien con criterio legal.

## 7. Pendiente de confirmar con Belo

- Si en Colombia se retienen pagos entrantes y qué categorías genéricas se pueden comunicar.
- Qué debe ver la usuaria cuando un pago no se aprueba. Hoy solo existe la etiqueta "No aprobado"; no hay texto adicional a propósito.
- Cómo aprueba casos su MCP real.

## 8. Conflicto de interés

No se menciona el empleador de ningún integrante ni se usa información no pública. "Bre-B" aparece solo como nombre público dentro de un SMS de estafa ficticio, sin integración.
