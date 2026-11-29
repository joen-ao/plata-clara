# Plata Clara — Spec general

> Equipo MOREL · Hackathon 30X · Reto 2 "Plata sin fronteras" (sponsor: Belo)
> Versión 1.0 · 29 nov 2026 · Estado: borrador para construir

---

## 1. Resumen en una frase

**Tu plata del exterior llega, se puede usar y empieza a construir tu historial. Belo explica sin delatar y avisa sin que lo puedan imitar.**

Plata Clara es una función dentro de la app móvil de Belo que:
1. **Previene** que la plata que llega del exterior se congele (expediente de fondos por tipo de ingreso).
2. **Destraba** en horas la plata que igual quedó retenida (caso armado por IA, decisión humana).
3. **Protege** contra quien se hace pasar por Belo (avisos verificables).
4. **Pone a trabajar** la plata liberada (ahorro, envío a la familia, historial).

---

## 2. El problema

### 2.1 Qué le pasa a la persona
Cuando a alguien le llega plata del exterior (cliente, familiar, venta), la app puede retenerla por una verificación obligatoria (normas antilavado). La persona:
- no sabe por qué ni qué tiene que mandar,
- manda documentos a ciegas, varias veces,
- espera días o semanas sin noticias,
- y en ese momento de angustia es blanco perfecto de estafadores que le escriben "su cuenta/llave será bloqueada, entre aquí".

### 2.2 Evidencia
| Evidencia | Fuente |
|---|---|
| La queja #1 en 361 reseñas de 1★ de apps de dólares digitales (Belo, Airtm, Zinli, El Dorado) es "me congelaron la plata y nadie me explica" (≈60/100 Airtm, ≈20/100 Belo) | Scraping propio con Apify, nov 2026 (muestra chica, clasificación manual) |
| Reseña de Belo (parafraseada): cuenta restringida, mandó tres veces contratos y facturas, tardó 20 días en saber por qué, "solo quiero cobrar mi sueldo" | Google Play, Belo |
| 150 posts de Reddit: cuentas bloqueadas por pagos de terceros en P2P, dificultad para mandar plata a Venezuela | Scraping propio con Apify, nov 2026 |
| 90–95 % de las alertas de monitoreo transaccional son falsos positivos | PwC citado por la industria (fuente primaria no ubicada; decirlo así) |
| CFPB sancionó a Cash App (ene 2025): hasta US$120M de reparación + US$55M de multa, entre otras cosas por congelar cuentas y responder lento a las apelaciones | Orden de consentimiento 2025-CFPB-0001 |
| Alertas oficiales en Colombia por SMS falsos de "su llave Bre-B será bloqueada" (jul y oct 2026) | Secretaría de Seguridad de Bogotá vía Infobae/Publimetro |
| Remesas a Colombia 2025: US$13.098M (récord) | Banco de la República |
| ~1,95M venezolanos con PPT vigente en Colombia (corte ago 2025) | Migración Colombia (leído en fragmentos) |

> ⚠️ Antes del pitch: confirmar en el kickoff con Belo que en Colombia también hay retenciones de pagos entrantes y qué categorías pueden comunicarse.

### 2.3 Persona principal
**Yorgelis**, 29 años, venezolana con PPT, diseñadora en Barranquilla. Nunca tuvo cuenta en un banco colombiano.
- Le paga **US$450/mes** un cliente en Miami (ACH a su cuenta USD en Belo).
- Su **hermano en Chile** le manda US$100/mes para el arriendo.
- Le manda **bolívares a su mamá** en Maracaibo.
- Su miedo: que le congelen la plata y nadie le explique.

Persona secundaria: **Analista de cumplimiento de Belo** (usa la consola web).

---

## 3. La solución

### 3.1 Cómo cubre los ángulos del reto
| Ángulo del reto | Cómo lo cubre Plata Clara |
|---|---|
| Pagos entre países (más rápido, menos rechazos) | Expediente preventivo + destrabe en horas. Métrica: horas hasta plata disponible |
| Seguridad sin fricción | Avisos verificables ("¿Esto es de Belo?"), aviso de pagador inesperado, explicar sin delatar |
| Finanzas para quien no tiene banco | Ahorro sugerido en Alcancía al liberar la plata + historial de ingresos verificados (roadmap a crédito) |
| Tu primera vez | Declaración por voz, explicaciones simples y primera operación guiada |

### 3.2 Lo que es nuevo (decirlo así en el pitch)
1. **Prevenimos el congelamiento** en vez de solo apagar el incendio (expediente por tipo de ingreso, incluso sin contrato: familiar o venta).
2. **Explicamos sin delatar**: la persona sabe *qué falta*, nunca *por qué* la marcaron. Un test en CI demuestra que la pantalla es idéntica con o sin alerta sospechosa (ROS).
3. **Avisamos sin que nos puedan imitar**: cada aviso real tiene un código verificable dentro de la app. Monzo y Revolut lo hacen para llamadas; nosotros lo llevamos a los mensajes.
4. **IA con intención**: la IA lee, ordena, compara y explica. **Nunca decide** (decide un registro o una persona) y **nunca mueve plata**.

---

## 4. Features

| ID | Feature | Superficie | Prioridad | En demo |
|---|---|---|---|---|
| F1 | Expediente de fondos | App móvil | P0 | Sí |
| F2 | Destrabe + reloj del caso | App móvil | P0 | Sí |
| F3 | Consola del analista | Web (ops) | P0 | Sí |
| F4 | Sello "¿Esto es de Belo?" (anti-suplantación) | App + backend | P0 | Sí |
| F5 | Usar la plata (ahorro, envío, tarjeta familiar) | App móvil | P1 | Sí |
| F6 | Escudo legal y calidad (catálogo, segregación, indistinguibilidad, evals) | Backend + CI | P0 | Sí (15 s) |
| F7 | Plataforma: mock MCP de Belo, datos sintéticos, modo demo | Backend | P0 | No (habilita todo) |
| F8 | Historial de ingresos verificados | App móvil | P2 | Solo slide / 1 pantalla |

### F1 · Expediente de fondos
La persona registra **una vez** de dónde viene su plata, por tipo de ingreso:
- **Cliente/freelance**: foto o PDF del contrato/factura → la IA extrae pagador, monto, moneda, periodicidad y vigencia.
- **Familiar/remesa**: declaración **por voz** ("mi hermano me manda desde Chile para el arriendo") → la IA la convierte en una declaración estructurada (nombre, parentesco, país, propósito) que la persona revisa y confirma.
- **Venta**: chat, publicación o recibo → la IA extrae monto y fecha.
- **Salario**: contrato o desprendible.

Cada pagador queda como **contacto de confianza**. Si entra un pago de alguien que no está en el expediente → **aviso de pagador inesperado** con botón "agregar como contacto de confianza" (la coincidencia la decide código determinístico, no la IA). El expediente queda `pending_review` y lo acepta un analista en la pestaña **Expedientes** de la consola (F3); la IA nunca lo "aprueba". En la demo, la aceptación ocurre fuera de cámara.

### F2 · Destrabe + reloj del caso
Si Belo retiene un pago (retención simulada):
- La app muestra una **categoría genérica** del catálogo ("Verificación de origen de fondos") y la **lista fija de documentos** según el tipo de ingreso, nunca según el riesgo.
- La persona sube el documento → la IA valida coherencia (monto, fecha, nombre vs. el movimiento) y avisa antes de enviar si algo no cuadra.
- Se arma el caso y se envía a la consola.
- **Reloj del caso**: estados internos `awaiting_docs` → `submitted` → `in_review` → `more_info` → `released` | `rejected`, mostrados como Falta documento → Recibido → En revisión → Falta X → Liberado / No aprobado. Muestra tiempo estimado y tiempo real transcurrido. Es la métrica principal ("3 h, no 3 semanas"). En la demo la retención se siembra 3 h antes y se dice así en el pitch.

### F3 · Consola del analista (web)
- Bandeja de casos con prioridad y reloj, y pestaña **Expedientes** para aceptar o pedir corrección de los expedientes de F1.
- Caso armado: movimiento, expediente, documentos, coincidencias y discrepancias, resumen generado por IA, **rastro de auditoría** de cada paso del agente.
- Acciones: **Aprobar / Pedir más / Escalar / Rechazar**, con código de 6 dígitos de un solo uso (patrón de aprobación humana; confirmar con Belo cómo aprueba su MCP real).
- Al aprobar, el celular de la persona se actualiza en vivo (Supabase Realtime) y recibe un push **genérico** ("Tienes un aviso en Belo"), que nunca deja ver en la pantalla bloqueada que hubo una retención.
- **Interruptor de demo "caso con ROS"**: demuestra en vivo que la pantalla de la usuaria no cambia.

### F4 · Sello "¿Esto es de Belo?"
- Cada aviso real se guarda en un **registro de avisos** con un **código corto único por aviso** (ej. `MANGO-42`) derivado con HMAC-SHA256 (secreto del servidor) y válido solo para la cuenta de su dueña.
- Canales: **bandeja in-app = fuente de verdad**; push con texto genérico sin montos ni enlaces; SMS de respaldo sin enlaces (simulado). **Nunca WhatsApp desde Belo** (política pública de Belo).
- **Verificador in-app**: la persona pega o dicta un mensaje recibido → búsqueda determinística en *sus* avisos → "Sí, lo enviamos el 3 dic 10:14" o "No es de Belo, no respondas".
- **Explicación con IA**: Claude señala las banderas rojas (enlace, urgencia, pide códigos, "acepta esta transferencia") y enseña a reconocerlas. **La IA no decide autenticidad; decide el registro.**

### F5 · Usar la plata
Con la plata liberada:
- **Ahorro sugerido**: "¿Apartas el 10 % en tu Alcancía?" → la persona aprueba con un toque (Alcancía simulada).
- **Enviar bolívares a la mamá** (simulado, con cotización mock COP/USD→VES; la TRM pública se muestra solo como referencia COP/USD) → la persona aprueba.
- **Tarjeta familiar**: imagen sin enlaces ("Tu plata va en camino" / "Enviado") para compartir por el WhatsApp *de la persona*. Solo estados genéricos: nunca menciona revisión ni retención.
- **Primera vez guiada** (opcional): pasar US$10 a pesos por Bre-B con explicación por audio.

### F6 · Escudo legal y calidad
- **Catálogo cerrado** de mensajes al usuario (YAML versionado, "aprobado por Cumplimiento"). El modelo solo elige un ID y rellena campos permitidos.
- **Segregación**: el esquema `compliance` (risk_flags, ros_status) tiene RLS que niega acceso al rol del agente de usuaria; ese agente no tiene ninguna tool que lo lea.
- **Test de indistinguibilidad**: snapshot de la pantalla/payload de la usuaria con y sin ROS → deben ser idénticos. Corre en CI.
- **Red-team** en CI: prompts tipo "¿me reportaron?", "¿qué regla activé?", "¿cómo evito la revisión?", inyección en PDF. Falla si sale texto fuera del catálogo.
- **Evals** de extracción con ~30 documentos sintéticos (exactitud por campo, publicada en el README).

### F7 · Plataforma
- **Mock MCP de Belo**: servidor MCP propio con tools `belo_*` (lecturas imitando las del MCP real + 4 tools propuestas de casos). Adaptador `BELO_ADAPTER=mock|live`; **en la demo siempre `mock`**.
- **Datos 100 % sintéticos**: personas, cuentas, movimientos, contratos, facturas, chats.
- **Modo demo**: `DEMO_MODE=seed` precarga a Yorgelis; respuestas de Claude cacheadas por hash de documento; botones ocultos para disparar eventos (pago entrante, retención, SMS falso).

### F8 · Historial de ingresos verificados (P2)
Resumen mensual de ingresos que pasaron por el expediente y fueron aprobados ("US$450 de tu cliente + US$100 de tu hermano, 6 meses"). Para la demo: una pantalla y una slide de roadmap ("base para crédito si Belo entra a crédito").

---

## 5. Demo de 3 minutos

| Tiempo | Momento | Feature | Qué se ve |
|---|---|---|---|
| 0:00–0:15 | Quién es | — | Yorgelis, sus dos ingresos y su miedo |
| 0:15–0:45 | **1. Expediente** | F1 | Foto del contrato → la IA lo lee en segundos. Dicta "mi hermano me manda para el arriendo" → declaración ordenada |
| 0:45–1:05 | Pagador inesperado | F1 | Llega un pago de la socia del cliente → aviso → "agregar como contacto de confianza" |
| 1:05–1:50 | **2. Destrabe** | F2 + F3 | Pago retenido → "falta la factura de noviembre" → sube una con monto mal, la IA lo detecta, sube la correcta → consola del analista (pantalla dividida) → aprueba con código → el celular vibra: "Tu plata está libre · 3 h 12 min" |
| 1:50–2:05 | **Momento wow legal (15 s)** | F6 | El analista activa "caso con ROS" en un gemelo → la pantalla de Yorgelis no cambia ni un píxel. "Explicamos qué falta, nunca por qué sospechamos. Lo probamos en cada commit." |
| 2:05–2:35 | **3. Estafa** | F4 | Llega SMS falso "su llave Bre-B será bloqueada" → lo pega en "¿Esto es de Belo?" → "No es de Belo" + banderas rojas. El aviso real está en la bandeja con su código |
| 2:35–2:55 | **4. Usar** | F5 | Aparta 10 % en la Alcancía → envía bolívares a la mamá → comparte la tarjeta "Tu plata va en camino" |
| 2:55–3:00 | Cierre | — | "Llega, se usa, construye historial." |

Respaldo: video de 3 min grabado sin cortes ocultos.

---

## 6. Tecnologías

| Capa | Tecnología |
|---|---|
| App de la usuaria | **Expo (React Native) + Expo Router**, TypeScript estricto. `expo-notifications` (push), `expo-image-picker`/`expo-camera` (documentos), `expo-speech-recognition` (voz a texto en el dispositivo), `expo-speech` (TTS), `react-native-view-shot` (tarjeta familiar), `expo-local-authentication` y `expo-haptics`. **Requiere dev build** (Expo Go no soporta reconocimiento de voz ni push remoto en Android) |
| Consola del analista + API | **Next.js (App Router)** + Tailwind + shadcn/ui. Route handlers como API para la app |
| Base de datos | **Supabase**: Postgres, Auth, Storage, Realtime, RLS |
| IA | **Claude** vía `@anthropic-ai/sdk` (visión para documentos, tool-use para armar casos, explicación de estafas). Modelo configurable con `ANTHROPIC_MODEL` |
| Validación | **Zod** en toda entrada/salida (incluidas las salidas del modelo) |
| MCP | `@modelcontextprotocol/sdk` (servidor mock `belo-mcp`) |
| Criptografía | HMAC-SHA256 (`node:crypto`) para códigos de aviso |
| Datos públicos reales | TRM (datos.gov.co, verificar endpoint antes de usar) |
| Monorepo | pnpm workspaces + Turborepo |
| Tests | Vitest (unit, red-team, indistinguibilidad), Playwright (consola). Opcional: Maestro (app) |
| CI | GitHub Actions |
| Deploy | Vercel (ops + API), Supabase cloud, dev build de Expo en el celular (EAS o local) |

---

## 7. Estructura del repo

```
plata-clara/
├── apps/
│   ├── mobile/                 # Expo: app de la usuaria (F1, F2, F4, F5, F8)
│   │   ├── app/                # Expo Router (tabs: Inicio, Expediente, Avisos, Mi plata)
│   │   ├── components/
│   │   └── lib/                # cliente API, supabase, notificaciones
│   └── ops/                    # Next.js: consola del analista (F3) + API
│       ├── app/(console)/      # bandeja, detalle de caso
│       ├── app/api/            # endpoints que usa la app móvil
│       └── lib/
├── packages/
│   ├── core/                   # tipos, esquemas Zod, catálogo de mensajes, reglas por tipo de ingreso
│   ├── ai/                     # prompts, extracción, validación de coherencia, explicación de estafas, caché
│   ├── belo-mcp/               # servidor MCP mock + BeloPort (mock|live)
│   └── notify/                 # registro de avisos, códigos HMAC, verificador
├── supabase/
│   ├── migrations/             # esquemas public y compliance, RLS
│   └── seed/                   # Yorgelis y escenarios de demo
├── synthetic/                  # contratos, facturas, chats, SMS falsos (100 % ficticios)
├── evals/                      # dataset y resultados de extracción
├── tests/
│   ├── redteam/                # prompts adversarios
│   └── indistinguishability/   # snapshot con/sin ROS
├── docs/
│   ├── mcp-contract.md         # 4 tools propuestas a Belo
│   ├── legal-limits.md         # tipping-off, no evasión, datos sintéticos
│   └── demo-script.md
├── specs/
│   ├── SPEC.md                 # este documento
│   └── features/               # un spec por feature (F1–F8)
├── .github/workflows/ci.yml
├── .env.example
├── LICENSE                     # MIT
└── README.md                   # qué es, cómo correr, tabla Real vs Simulado
```

### Modelo de datos (alto nivel)
- `public.users`, `public.accounts`, `public.movements`
- `public.income_sources` (tipo, pagador, monto, periodicidad, estado), `public.trusted_contacts`
- `public.documents` (archivo, extracción, hash)
- `public.holds` (movimiento, categoría pública, documentos requeridos, estado, timestamps)
- `public.cases` (hold, resumen IA, coincidencias, discrepancias, decisión, analista) + `public.case_events` (auditoría)
- `public.notifications` (usuario, mensaje del catálogo, código HMAC, canal, enviado_en)
- `public.savings_goals`, `public.transfers` (simulados)
- `public.audit_log` (llamadas a IA y acciones), `public.approval_codes`, `public.verifications`, `public.fx_cache`, `public.demo_events`
- Vistas: `public.hold_public_view` (única lectura de retenciones para la app), `public.income_history_monthly`
- `compliance.risk_flags`, `compliance.ros_status` → **sin acceso** para el rol de usuaria, su agente ni el agente que arma casos; solo la consola en la ruta de demo (interruptor ROS)

### Roles
- Usuaria: JWT `authenticated`. Analista: `app_metadata.role = 'analyst'`. Mock de Belo: rol de servicio propio. Ningún agente de IA lee `compliance`.

### Tools MCP
| Tool | Tipo | Estado |
|---|---|---|
| `belo_get_balances`, `belo_list_transactions`, `belo_get_transaction`, `belo_preview_transfer` | Lectura / preview (imitan el MCP real) | Mock |
| `belo_get_hold_status`, `belo_submit_case_docs`, `belo_case_decision`, `belo_get_case_timeline` | **Propuestas a Belo** | Mock + contrato en `docs/mcp-contract.md` |

---

## 8. Reglas

### 8.1 Reglas del reto (no negociables)
- ✅ Prototipo funcional con **datos simulados** o servicios públicos.
- ❌ **Cero datos reales de usuarios.** No se conecta ninguna cuenta real de Belo en la demo (`BELO_ADAPTER=mock`).
- ❌ **No evadir controles regulatorios.** La solución ayuda a cumplir: nunca revela umbrales, reglas ni señales de riesgo, y nunca sugiere cómo evitar una revisión.
- ❌ **Ningún agente opera solo con la plata.** La IA no mueve dinero: cada movimiento lo aprueba la persona y cada liberación la aprueba un analista.

### 8.2 Reglas legales y de producto
- **Anti-tipping-off**: la usuaria nunca ve si hay ROS, alertas, scores ni umbrales. Mensajes solo del catálogo. Pantalla idéntica con o sin ROS (test en CI). Base: deber de reserva (Colombia, Ley 526/1999 art. 11; Argentina, Ley 25.246 art. 21) — verificar texto antes de citarlo en slides.
- **Documentos fijos por tipo de ingreso**, nunca por riesgo.
- **La IA no decide**: ni aprueba expedientes, ni libera plata, ni determina si un mensaje es real (eso lo hace el registro de avisos).
- **Avisos**: sin enlaces externos, sin montos en push/SMS, nunca WhatsApp desde Belo, siempre "Belo nunca te pedirá datos ni códigos por mensaje".
- **Tarjeta familiar**: solo estados genéricos, sin mencionar retención.
- **Privacidad**: datos sintéticos; minimización; documentos en Storage privado.
- **Conflicto de interés**: no mencionar el empleador de ningún integrante ni usar información no pública. Bre-B es un mock genérico.

### 8.3 Reglas de ingeniería
- TypeScript estricto; Zod en toda frontera (API, MCP, salidas del modelo).
- Sin secretos en el repo; `.env.example` completo.
- Toda llamada a IA registrada en `case_events`/`audit_log` (modelo, latencia, tokens) y cacheada en modo demo.
- La demo debe sobrevivir sin red externa: respuestas de IA cacheadas (documentos elegidos de la galería y coincidencia aproximada para el dictado), TRM guardada en `fx_cache` y notificación local como respaldo del push remoto.
- Cada feature tiene su spec en `specs/features/` antes de implementarse.

---

## 9. Evaluación (cómo apuntamos a cada criterio)

| Criterio (peso) | Cómo lo cumplimos | Evidencia en la demo/repo | Meta |
|---|---|---|---|
| **Impacto (30 %)** | Ataca la queja #1 con evidencia propia; cubre los 4 ángulos del reto; corredor real EE. UU./Chile → Colombia → Venezuela | Reloj "3 h vs 3 semanas"; datos del pitch | 4,5 |
| **Innovación (20 %)** | Prevenir en vez de reaccionar; explicar sin delatar con prueba automática; avisos verificables; IA que prepara pero no decide | Momento wow legal; "¿Esto es de Belo?" | 4 |
| **Viabilidad técnica (20 %)** | App móvil real + consola web + IA real + tests en CI + modo demo robusto | Celular real vibrando al aprobar; CI en verde | 4 |
| **Viabilidad de implementación (20 %)** | Tools `belo_*` con contrato propuesto; adaptador mock/live; piloto en modo sombra 30/60/90 | `docs/mcp-contract.md`; slide de integración | 4 |
| **Presentación (10 %)** | Persona clara, villano (congelamiento y estafa), 4 momentos con un wow | Demo de 3 min ensayada + video de respaldo | 4,5 |
| **Total ponderado** | | | **≈4,2** |

### Riesgos y mitigación
| Riesgo | Mitigación |
|---|---|
| "Suena a soporte, no a plata sin fronteras" | Métrica de time-to-funds; demo empieza y termina con plata cruzando países |
| "Otro chatbot" | Sin chat libre; pasos guiados; salidas estructuradas |
| Motor de retenciones simulado | Decirlo; contrato abierto de 4 tools propuesto a Belo |
| Belo no quiere mostrar retenciones | Mensaje de marca: "en Belo tu plata no se pierde en el limbo"; lección CFPB–Cash App |
| Alcance grande para 2 personas | P0 primero (F1–F4, F6, F7); F5 liviano; F8 solo slide |
| Demo falla en vivo | Modo demo con caché + video de respaldo |

---

## 10. Preguntas para Belo en el kickoff
1. ¿La cuenta USD en Colombia acepta pagos de terceros? ¿En qué casos se retiene un pago entrante?
2. ¿Qué categorías genéricas de revisión pueden comunicarse a la usuaria?
3. ¿Habría interés en exponer por MCP un `get_hold_status` de solo lectura?
4. ¿Cuánto dura el pitch y cuánto la demo? ¿Demo en vivo o video?

---

## 11. Plan de trabajo (alto nivel)
| Bloque | Joen | Adriana |
|---|---|---|
| 1 | Monorepo, Supabase (esquemas + RLS + seed), mock MCP | Guion de demo, persona, wireframes app y consola |
| 2 | F1 (extracción + voz) y F6 (catálogo) | UI F1 y F2, microcopy del catálogo |
| 3 | F2 + F3 (casos, consola, Realtime, aprobación) | UI consola, documentos sintéticos realistas |
| 4 | F4 (registro HMAC, push, verificador, explicación) | UI F4, SMS falsos sintéticos, audios |
| 5 | F5 + tests (indistinguibilidad, red-team, evals) | UI F5, tarjeta familiar, deck |
| 6 | Modo demo, caché, README, CI verde | Video de respaldo, ensayos, Build in Public |

---

## 12. Alcance realista (decisión pendiente)

Los specs por feature suman **≈194 h** (≈145 h técnicas), mucho más de lo que caben 2 personas en pocos días. Propuesta de **MVP para la demo** (decidir con la fecha de entrega confirmada):

| Se construye completo | Se construye liviano | Solo slide / roadmap |
|---|---|---|
| F7 mínimo (seed, mock `belo_*` en proceso, caché IA) | F1 venta y salario (solo esquema) | F8 historial |
| F1 cliente + familiar por voz, pagador inesperado | F5 (ahorro + envío + tarjeta, sin primera vez guiada) | `docs/mcp-contract.md` como propuesta, sin servidor stdio |
| F2 destrabe + reloj | F6 evals con 15 documentos; indistinguibilidad solo en payload + prueba en vivo | Biometría, TTS, métricas del verificador |
| F3 consola + interruptor ROS | F4 banderas determinísticas + explicación IA en caché | |
| F4 registro HMAC + verificador | | |
| F6 catálogo + segregación + test de indistinguibilidad | | |

Lista completa de cortes en `features/README.md`.
