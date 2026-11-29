# Plata Clara: qué hace la app

Plata Clara es un prototipo de una función dentro de la app de Belo, hecho para el reto "Plata sin fronteras" del Hackathon 30X. Ayuda a quien recibe plata del exterior a que no se la congelen, a destrabarla si pasa, a no caer en estafas a nombre de Belo y a usarla.

Todo es simulado: personas, saldos, retenciones y el MCP de Belo. No es un producto oficial de Belo.

Tiene dos superficies:

- **App móvil (Expo):** la usa Yorgelis, una diseñadora venezolana en Barranquilla a quien le paga un cliente de Miami y le ayuda su hermano desde Chile.
- **Consola web (Next.js):** la usa el analista de cumplimiento. También aloja la API de la app.

## App de la usuaria

Se entra con correo y contraseña. Hay cuatro pestañas: Inicio, Expediente, Avisos y Mi plata.

### Inicio

- Muestra saldos en USD y COP (disponible y retenido), retenciones, pagos de desconocidos, sugerencia de ahorro y movimientos.
- Se actualiza en vivo con Supabase Realtime. Con un caso en curso, también consulta cada 5 s como respaldo.

### Expediente: de dónde viene la plata

- Hay cuatro tipos de ingreso: cliente, familiar, venta y salario.
- **Con documento:** sube una foto o PDF, Claude lo lee y llena un formulario editable. Lo dudoso queda como "Complétalo tú". También puede escribirlo todo a mano.
- **Familiar por voz:** dicta, por ejemplo, "mi hermano Luis me manda cien dólares cada mes desde Chile para el arriendo" y la IA lo convierte en una declaración. El audio no sale del celular. El nombre y el monto solo se conservan si la persona los dijo.
- Al confirmar, el pagador queda como contacto de confianza y la fuente pasa a "En revisión por Belo". La acepta un analista o la devuelve para corregir.
- **Pagador inesperado:** si paga alguien que no está en el expediente, recibe un aviso. Puede agregarlo como contacto o decir que no lo conoce. La coincidencia de nombres la decide el código, no la IA.

### Destrabe de plata retenida

1. Ve una categoría genérica ("Verificación de origen de fondos") y los documentos que faltan. Dependen del tipo de ingreso, nunca del riesgo.
2. Sube el documento. El código compara monto, periodo y nombre con el pago, y avisa antes de enviar si algo no cuadra. Puede cambiarlo o "Enviar igual", con una nota opcional. Si el ingreso es familiar, basta su declaración.
3. Un reloj muestra Recibido → En revisión → (Falta X) → Liberado o No aprobado, con tiempo estimado y transcurrido.
4. Al liberarse, el celular vibra, llega una notificación genérica y sale, por ejemplo, "Tu plata está libre · 3 h 12 min".

En la demo la retención se siembra 3 h antes: el reloj no mide un tiempo real del escenario.

### Avisos: "¿Esto es de Belo?"

Cada aviso real tiene un código único (tipo `MANGO-42`), derivado con HMAC-SHA256 y válido solo para su dueña. La persona pega o dicta un mensaje y recibe uno de tres veredictos:

| Veredicto | Cuándo |
|---|---|
| Es de Belo, con la fecha de envío | Coincide con un aviso suyo |
| No es de Belo | No trae un código suyo |
| El código es real, pero el mensaje fue cambiado | Trae su código con otro texto, un enlace o algo añadido |

El veredicto sale solo del registro de avisos. La IA solo señala banderas: urgencia, pide códigos, "acepta la transferencia", amenaza de bloqueo, WhatsApp o contacto externo. Los enlaces los detecta una regla fija.

Las notificaciones y los SMS nunca llevan montos ni enlaces, y Belo nunca escribe por WhatsApp.

### Mi plata

- **Ahorro:** al liberarse un pago, propone apartar el 10 % en la Alcancía (simulada).
- **Envío a la mamá en Venezuela:** cotización simulada válida 60 s, comisión de US$1,50, TRM pública como referencia y confirmación en dos toques.
- **Tarjeta familiar:** imagen "Tu plata va en camino" o "Enviado", sin montos ni enlaces, para compartir por el canal que elija la persona.

## Consola del analista

- **Casos:** bandeja ordenada por antigüedad frente al tiempo estimado, con filtros de abiertos, escalados y cerrados.
- **Detalle:** pago, expediente, documentos, coincidencias, diferencias, nota, resumen de la IA y rastro de auditoría.
- **Decisiones:** Aprobar, Pedir más, Escalar o Rechazar. Cada una exige un código de 6 dígitos de un solo uso, válido 2 minutos. Cinco fallos en 10 minutos bloquean 1 minuto.
- **Expedientes:** aceptar fuentes, pedir corrección y aceptar contactos sueltos.
- **Panel de demo:** interruptor de ROS, pagos y retenciones de prueba, SMS falsos, reinicio y estado de la caché de IA.

## Qué hace la IA (Claude)

| Tarea | Límite |
|---|---|
| Leer documentos | No aprueba; todo lo revisa la persona |
| Ordenar la declaración por voz | Descarta nombres y montos que no se dijeron |
| Resumir el caso al analista | Sin recomendación ni puntaje |
| Marcar banderas de estafa | Sin veredicto; si falla, hay reglas fijas |

Toda llamada queda registrada. La demo usa respuestas reales grabadas, así que funciona sin red a Anthropic.

## Garantías de seguridad

- **Explicar sin delatar:** marcar un ROS o escalar no toca la retención, así que la pantalla de la usuaria no cambia. Hay una prueba que compara píxeles.
- **Textos cerrados:** la API rechaza cualquier texto que no sea del catálogo o dato de la propia usuaria.
- **Plata:** ningún movimiento ocurre sin la aprobación de la usuaria, ni liberación sin un analista con código.
- **Separación:** el esquema `compliance` está aislado, y quien emite códigos de aprobación no puede consumirlos.
- **Pruebas:** unitarias, de base de datos, red-team, guion completo y consola, todas en CI.

## Lo que falta o no coincide con los specs

| Punto | Estado |
|---|---|
| F8, historial de ingresos | Hay textos y reglas, pero no pantalla ni vista de datos |
| F5, primera vez guiada y biometría | Sin construir |
| `expo-speech` | Instalado, sin uso |
| Push remoto | No hay; usa notificación local |
| Avisos de "Pedir más" y "Rechazar" | No se crean: solo cambia el estado en vivo |
| "Escríbenos desde la app" | Sale al decir que no se conoce a un pagador, pero no existe esa pantalla |
| Caso rechazado | La plata sigue retenida; por definir con Belo |
| `tests/indistinguishability` | Vacía; la prueba de píxeles está en `tests/script` |

**Por probar:** iPhone físico, nube y Vercel, y modo avión.

**Por verificar con Belo:** tools de su MCP real, aprobación con código de 6 dígitos, y retenciones en Colombia y categorías comunicables.

## Alcance de esta revisión

Descripción hecha el 29 nov 2026 leyendo los specs y el código, sin ejecutar la app ni las pruebas. No se leyó el SQL que ejecuta los envíos ni el de `compliance`: esas partes se describen según la API, los specs, el README y los nombres de las pruebas.
