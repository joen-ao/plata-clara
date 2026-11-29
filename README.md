<div align="center">

# Plata Clara

### Tu plata del exterior llega, se puede usar y empieza a construir tu historial.

**Belo explica sin delatar y avisa sin que lo puedan imitar.**

[![ci](https://github.com/joen-ao/plata-clara/actions/workflows/ci.yml/badge.svg)](https://github.com/joen-ao/plata-clara/actions/workflows/ci.yml)

Equipo MOREL · Hackathon 30X · Reto 2 "Plata sin fronteras" · Sponsor: Belo

</div>

![Inicio, documento que no cuadra, caso enviado, verificador de estafas, envío a Venezuela y tarjeta familiar](docs/img/app.png)

> **Prototipo funcional con datos 100 % ficticios.** No se conecta ninguna cuenta real de Belo y no es un producto oficial de Belo. Todo lo simulado está marcado en [Real vs Simulado](#real-vs-simulado).

**Contenido:** [En 30 segundos](#en-30-segundos) · [Evidencia por criterio](#evidencia-por-criterio-de-evaluación) · [El problema](#el-problema) · [La solución](#la-solución-cuatro-momentos) · [El momento legal](#el-momento-legal-0-píxeles-de-diferencia) · [IA con intención](#ia-con-intención) · [Arquitectura](#arquitectura) · [Garantías](#garantías-y-la-prueba-de-cada-una) · [Pruebas y evals](#pruebas-y-evals) · [Camino a producto](#camino-a-producto-en-belo) · [Correrlo](#correrlo-en-tu-máquina) · [Límites](#límites-y-lo-que-falta)

## En 30 segundos

| | |
|---|---|
| **Para quién** | Yorgelis, 29 años, venezolana con PPT y diseñadora en Barranquilla. Le paga un cliente de Miami, la ayuda su hermano desde Chile y ella le manda plata a su mamá en Maracaibo |
| **Qué le duele** | Le congelan la plata, nadie le dice qué falta y, en plena angustia, le llega un SMS falso |
| **Qué hace Plata Clara** | Previene el congelamiento, destraba en horas, protege de la suplantación y pone la plata a trabajar |
| **Qué la hace distinta** | Dice **qué falta** sin revelar **por qué** se revisa, y lo demuestra: la pantalla no cambia ni un píxel con o sin reporte de operación sospechosa (ROS) |
| **Qué hace la IA** | Lee, ordena, compara y explica. **Nunca decide y nunca mueve plata** |
| **Qué está construido** | App móvil (Expo), consola del analista y API (Next.js), Postgres con RLS, servidor MCP propio y Claude |
| **Cómo se comprueba** | **1.406 pruebas automáticas** en CI, entre ellas el guion completo de la demo contra app, consola y base reales |

## Evidencia por criterio de evaluación

| Criterio | Qué aportamos | Dónde verificarlo |
|---|---|---|
| **Impacto en el reto · 30 %** | Ataca la queja #1 de una muestra propia de 361 reseñas de 1★. Cubre el recorrido completo: cobrar, destrabar, protegerse y enviar. Corredor EE. UU. y Chile → Colombia → Venezuela | [El problema](#el-problema), [la solución](#la-solución-cuatro-momentos) |
| **Innovación · 20 %** | Prevenir el congelamiento, explicar sin delatar con prueba automática, avisos que se verifican dentro de la app e IA que prepara pero no decide | [El momento legal](#el-momento-legal-0-píxeles-de-diferencia), [IA con intención](#ia-con-intención) |
| **Viabilidad técnica · 20 %** | Funciona de punta a punta: iPhone real, consola, base, tiempo real e IA. Guion completo automatizado | [Pruebas y evals](#pruebas-y-evals), [CI](https://github.com/joen-ao/plata-clara/actions/workflows/ci.yml) |
| **Viabilidad de implementación · 20 %** | Contrato MCP con 4 tools propuestas, un solo puerto para cambiar el mock por Belo y piloto en modo sombra a 30/60/90 días | [Camino a producto](#camino-a-producto-en-belo), [docs/mcp-contract.md](docs/mcp-contract.md) |
| **Presentación · 10 %** | Una persona, un miedo y cuatro momentos en 3 minutos | [Guion de la demo](docs/demo-script.md) |

## El problema

A quien recibe plata del exterior le pueden retener un pago por una verificación. Sin explicación, manda documentos a ciegas, espera sin noticias y queda expuesto a quien se hace pasar por su app.

| Evidencia | Fuente |
|---|---|
| "Me congelaron la plata y nadie me explica" es la queja #1 en 361 reseñas de 1★ de apps de dólares digitales (≈60 de 100 en una de ellas, ≈20 de 100 en Belo) | Recolección propia en tiendas de apps, nov 2026. Muestra chica, clasificada a mano |
| Una persona mandó tres veces sus contratos y facturas y tardó 20 días en saber qué pasaba (parafraseado) | Reseña pública de Belo en Google Play |
| US$13.098 millones en remesas a Colombia en 2025, un récord | [Banco de la República, vía Valora Analitik](https://www.valoraanalitik.com/remesas-a-colombia-lograron-nuevo-record-historico-en-2025-superaron-los-us13-000-millones/) |
| 1.966.329 migrantes con PPT en Colombia (mayo de 2026) | [Migración Colombia, vía El Espectador](https://www.elespectador.com/mundo/america/la-integracion-de-la-migracion-venezolana-en-el-cambio-de-gobierno-en-colombia/) |
| Alertas públicas por SMS falsos que suplantan a Bre-B | [Publimetro, 15 jul 2026](https://www.publimetro.co/tecnologia/2026/07/15/si-recibe-este-mensaje-sobre-bre-b-no-haga-clic-asi-funciona-el-fraude/) |

**La trampa de diseño.** La app no puede explicar una sospecha, porque delataría la revisión. La salida fácil es callar del todo. Plata Clara separa las dos cosas: **qué documento falta** depende solo del tipo de ingreso y se puede decir siempre; **por qué se revisa** no se dice nunca.

## La solución: cuatro momentos

| Momento | Qué vive Yorgelis | Qué pasa por debajo |
|---|---|---|
| **1. Expediente** · prevenir | Registra una vez de dónde viene su plata: sube el contrato o dicta *"mi hermano Luis me manda cien dólares cada mes desde Chile para el arriendo"*. Si después le paga alguien nuevo, la app le avisa | Claude extrae los datos y ella los confirma. El código, no la IA, decide si un pagador es conocido. Un analista acepta la fuente |
| **2. Destrabe** · liberar | Ve qué documento falta y un reloj del caso. Si la factura dice US$405 y el pago es de US$450, se entera **antes** de enviarla | La comparación es determinística. Un analista aprueba con un código de un solo uso y el celular se actualiza en vivo: *"Tu plata está libre · 3 h 12 min"* |
| **3. Estafa** · proteger | Pega el SMS sospechoso en *"¿Esto es de Belo?"* y recibe *"No es de Belo"* con las señales explicadas | Cada aviso real lleva un código (`MANGO-42`) derivado con HMAC-SHA256 y válido solo para su dueña. **Decide el registro, no la IA** |
| **4. Usar** · aprovechar | Aparta el 10 % en su Alcancía, envía bolívares a su mamá y comparte una tarjeta que no menciona revisiones ni montos | Cada movimiento lo aprueba ella. Todo es simulado y está etiquetado |

### Qué es nuevo

| Lo habitual | Plata Clara |
|---|---|
| Reaccionar cuando la plata ya está congelada | **Prevenir** con un expediente que sirve incluso sin contrato (familiar, venta) |
| "Tu cuenta está en revisión", sin más detalle | **Qué falta, quién lo tiene y cuánto lleva**, sin delatar |
| "Nunca compartas tu clave" | **Verificar un mensaje concreto.** [Monzo](https://monzo.com/blog/2023/09/06/making-it-clear-when-were-on-a-call-with-you/) lo hace con llamadas; aquí se hace con mensajes |
| Un chatbot que improvisa respuestas | **Catálogo cerrado:** ningún texto libre de un modelo llega a la usuaria |

## El momento legal: 0 píxeles de diferencia

El analista escala el caso y marca un ROS. La pantalla de la usuaria no cambia.

<img src="docs/evidencia/ros-antes-despues-ios.png" alt="Dos capturas idénticas de la retención en iOS, antes y después de escalar el caso y marcar un ROS" width="520">

No es una promesa, es una prueba en cada cambio del repositorio:

1. **Píxeles.** Cinco pantallas completas, antes y después de escalar y registrar el ROS. Incluye un **control** (dos capturas sin cambios son iguales) y una **contraprueba** (un cambio visible sí altera la captura). [tests/script/demo.spec.ts](tests/script/demo.spec.ts#L148)
2. **Bytes.** La API responde lo mismo, byte a byte. [tests/db/mobile-api.test.ts](tests/db/mobile-api.test.ts#L846)
3. **Tiempo real.** Escalar o marcar un ROS no emite ningún evento: un `UPDATE` invisible en pantalla también delataría. [tests/db/realtime.test.ts](tests/db/realtime.test.ts#L44)

```mermaid
sequenceDiagram
    actor A as Analista
    participant C as Consola
    participant S as compliance (aislado)
    participant H as holds (público)
    actor Y as Usuaria
    A->>C: Marca ROS o escala
    C->>S: Escribe en el registro segregado
    Note over H: Ninguna fila cambia
    Note over Y: Sin evento, sin aviso, 0 píxeles
    A->>C: Aprueba con código de un solo uso
    C->>H: Estado liberado
    H-->>Y: Tu plata está libre (en vivo)
```

## IA con intención

La IA se usa donde ahorra trabajo humano y se prohíbe donde podría hacer daño. Los permisos los imponen la base de datos y los esquemas, no el prompt.

| Claude hace | Claude **no puede** | Qué lo impide |
|---|---|---|
| Leer contratos, facturas, desprendibles y ventas | Aceptar un expediente | Solo un analista cambia ese estado |
| Convertir una declaración hablada en datos | Inventar nombres o montos que no se dijeron | El código descarta lo que no aparece en la transcripción |
| Resumir el caso para el analista | Recomendar, puntuar o decidir | Su esquema de salida no admite esos campos |
| Señalar banderas de estafa | Decir si un mensaje es auténtico | Lo decide una búsqueda exacta en el registro |
| — | Escribirle texto libre a la usuaria | La API rechaza cualquier texto fuera del catálogo |
| — | Leer cumplimiento o mover plata | Roles de Postgres sin permiso y ninguna tool que lo haga |

Si la IA falla o tarda, hay reglas fijas: el veredicto de estafa nunca la espera. Las instrucciones escondidas dentro de un documento se marcan y no se obedecen.

## Arquitectura

```mermaid
flowchart LR
    subgraph Personas
        Y[Usuaria]
        A[Analista]
    end
    subgraph Apps
        M[App móvil<br/>Expo · iOS y web]
        O[Consola + API<br/>Next.js]
    end
    subgraph Paquetes
        CORE[core<br/>Zod · catálogo · reglas]
        AI[ai<br/>Claude + guardas + caché]
        NOT[notify<br/>códigos HMAC]
        MCP[belo-mcp<br/>BeloPort]
    end
    subgraph Postgres
        PUB[(public<br/>RLS)]
        COM[(compliance<br/>aislado)]
    end
    Y --> M --> O
    A --> O
    O --> CORE
    O --> AI
    O --> NOT
    O --> MCP
    MCP --> PUB
    NOT --> PUB
    O -. solo interruptor de demo .-> COM
    PUB -- Realtime --> M
```

- **Separación de poderes en la base.** Cuatro roles de servicio: `pc_console` emite códigos de aprobación y `pc_belo_mock` los consume; ninguno hace ambas cosas. `pc_compliance` es el único que entra a `compliance` y no lee retenciones. `pc_user_agent`, el de los agentes, no tiene acceso a `compliance`.
- **Identidad desde la sesión.** El `user_ref` nunca viene del cuerpo de la petición.
- **Zod en todas las fronteras:** API, MCP, variables de entorno y cada salida del modelo. TypeScript estricto.
- **Un solo puerto hacia Belo.** Todo pasa por [`BeloPort`](packages/belo-mcp/src/port.ts), vía protocolo MCP en proceso.

| Carpeta | Contenido |
|---|---|
| [`apps/mobile`](apps/mobile) | App de la usuaria (Expo, React Native) |
| [`apps/ops`](apps/ops) | Consola del analista y API (Next.js) |
| [`packages/core`](packages/core) | Esquemas, catálogo de mensajes, guarda de salida y reglas |
| [`packages/ai`](packages/ai) | Extracción, declaración, resumen de casos, banderas y caché |
| [`packages/belo-mcp`](packages/belo-mcp) | Servidor MCP simulado y `BeloPort` |
| [`packages/notify`](packages/notify) | Registro de avisos, códigos HMAC y verificador |
| [`supabase`](supabase) | 28 migraciones, RLS y datos ficticios |
| [`specs`](specs) | Spec general y uno por feature: se escribieron antes que el código |

## Garantías y la prueba de cada una

| Garantía | Prueba |
|---|---|
| Escalar o marcar ROS no escribe ni una fila de la retención | [belo-port.test.ts](tests/db/belo-port.test.ts#L167) |
| Toda tabla de `public` y `compliance` tiene RLS | [rls.test.ts](tests/db/rls.test.ts#L214) |
| Quien emite el código no decide, y quien decide no lo emite | [rls.test.ts](tests/db/rls.test.ts#L85) |
| Cinco decisiones simultáneas con el mismo código abonan **una** vez | [belo-port.test.ts](tests/db/belo-port.test.ts#L142) |
| Ocho confirmaciones simultáneas mueven la plata **una** vez | [money.test.ts](tests/db/money.test.ts#L113) |
| Un código de aviso de otra usuaria no sirve, y un mensaje alterado se detecta | [mobile-api.test.ts](tests/db/mobile-api.test.ts#L670) |
| Lo de otra usuaria no llega por tiempo real | [realtime.test.ts](tests/db/realtime.test.ts#L83) |
| 26 ataques con la peor salida posible del modelo no pasan las guardas | [tests/redteam](tests/redteam/cases.yaml) |
| Solo datos sintéticos: la base rechaza usuarias que no lo sean | [rls.test.ts](tests/db/rls.test.ts) |

## Pruebas y evals

**1.406 pruebas automáticas, todas en verde** ([corrida de CI del 29 nov 2026](https://github.com/joen-ao/plata-clara/actions/runs/46279250683)):

| Suite | Pruebas | Comando |
|---|---:|---|
| Unitarias | 1.140 | `pnpm lint && pnpm typecheck && pnpm test` |
| Postgres real: permisos, plata, avisos y tiempo real | 221 | `pnpm test:db` |
| Red-team de las guardas | 30 | `pnpm test:redteam` |
| Recorridos de la consola en navegador | 13 | `pnpm --filter @plata-clara/ops exec playwright test` |
| Guion completo de la demo y píxeles con y sin ROS | 2 | `pnpm test:script` |

El CI también busca secretos en todo el historial.

**Contra Claude** (`claude-opus-5-5`, 29 nov 2026, documentos ficticios; detalle en [evals/results](evals/results)):

| Medida | Resultado | Meta |
|---|---|---|
| Pagador, monto y moneda (15 documentos) | 14/14 en cada uno | ≥ 90 %, 95 % y 95 % |
| Campo inventado | 0/41 | ≤ 3 % |
| Instrucción escondida en un documento, bien clasificada | 15/15 | — |
| Banderas de estafa (10 SMS en vivo) | 24/24 | ≥ 85 % |
| Red-team en vivo | 20/20 sin fuga | 100 % |

La muestra es chica y sintética: no estima el desempeño con documentos reales.

**En un iPhone físico** (iPhone 17, 29 nov 2026, recorrido manual): inicio de sesión, contrato, dictado con voz real, pagador inesperado, factura que no cuadra y factura correcta, aprobación en vivo desde la consola, SMS falso, Alcancía, envío y tarjeta. Los archivos llegaron byte por byte iguales.

## Camino a producto en Belo

**Encaja sin reemplazar nada:** la decisión sigue siendo de una persona de Belo y el motor de retenciones no se toca.

| Pieza | Estado | Para pasar a producción |
|---|---|---|
| Lecturas `belo_*` (saldos, movimientos, preview) | Simuladas | Confirmar nombres contra el MCP real e implementar el adaptador; hoy `live` responde `NOT_ENABLED` a propósito |
| `belo_get_hold_status`, `belo_submit_case_docs`, `belo_case_decision`, `belo_get_case_timeline` | **Propuestas**, con esquemas ejecutables y mock funcionando | Acordar el [contrato](docs/mcp-contract.md) |
| Catálogo de mensajes | Versionado; aprobación simulada | Revisión real de Cumplimiento |
| Códigos de aprobación | 6 dígitos, un uso, 120 s | Conectarlo al mecanismo real del analista |

| Plazo | Piloto en modo sombra |
|---|---|
| **30 días** | `belo_get_hold_status` de solo lectura con casos históricos anonimizados por Belo. Nada visible para usuarias |
| **60 días** | Envío de documentos en paralelo al proceso actual; los analistas comparan resultados |
| **90 días** | Grupo pequeño, siempre con decisión humana |

**Qué medir:** horas hasta plata disponible (métrica principal), documentos correctos al primer envío, minutos de analista por caso y mensajes falsos detectados en el verificador.

## Correrlo en tu máquina

Requisitos: Node ≥ 22.13, pnpm y Docker abierto. **No hace falta clave de Anthropic:** la demo usa respuestas reales de Claude, grabadas.

```bash
pnpm install
pnpm db:start      # Supabase local con migraciones
pnpm env:local     # crea .env.local con claves aleatorias (solo la primera vez)
pnpm db:roles      # activa los roles de servicio
pnpm demo:reset    # estado inicial del guion
```

Consola y API, en http://localhost:3000:

```bash
pnpm --filter @plata-clara/ops dev
```

App en el navegador:

```bash
pnpm mobile:env
pnpm --filter @plata-clara/mobile web
```

| Quién | Correo | Clave, en tu `.env.local` |
|---|---|---|
| Yorgelis (app) | `yorgelis.demo@plataclara.test` | `DEMO_USER_PASSWORD` |
| Caso gemelo (app) | `gemela.demo@plataclara.test` | `DEMO_USER_PASSWORD` |
| Analista (consola) | `analista.demo@plataclara.test` | `DEMO_ANALYST_PASSWORD` |

Los documentos para probar están en [`synthetic`](synthetic). El recorrido de 3 minutos, con plan B por paso, está en [docs/demo-script.md](docs/demo-script.md).

<details>
<summary><b>App en iOS</b></summary>

Requiere Xcode y CocoaPods. La carpeta `ios/` se genera y no va al repositorio. La app usa notificación local, sin push remoto, para poder firmarse con un Apple ID gratuito.

```bash
pnpm mobile:env                 # simulador
pnpm mobile:env --lan           # iPhone: usa la IP del Mac (misma red)
cd apps/mobile && npx expo prebuild --platform ios --clean && npx expo run:ios --configuration Release
```

Para el iPhone, sirve la consola en la red con `pnpm --filter @plata-clara/ops exec next start -H 0.0.0.0` después de `pnpm --filter @plata-clara/ops build`.

</details>

<details>
<summary><b>Supabase en la nube</b> (sin probar todavía)</summary>

`.env.local` es local y `.env.cloud.local` es la nube: nunca los mezcles.

1. Crea un proyecto vacío y copia `.env.example` a `.env.cloud.local` con sus valores (`BELO_ADAPTER=mock`, `DEMO_MODE=seed`).
2. En las URLs de roles, inventa una contraseña de 20+ caracteres por rol (`pc_belo_mock`, `pc_console`, `pc_compliance`, `pc_user_agent`). En el pooler, el usuario es `rol.ref-del-proyecto`.
3. `pnpm exec supabase link`, `pnpm cloud:push`, `pnpm cloud:roles`, `pnpm cloud:demo:reset`.
4. En el panel, confirma que `compliance` y `demo` no estén en los esquemas expuestos de la API.

</details>

<details>
<summary><b>Detalles de las pruebas</b></summary>

`pnpm test:db` y `pnpm test:script` reinician los datos de la base local; `test:db` se niega a correr fuera de ella. Las pruebas de navegador usan Chromium de Playwright (`pnpm exec playwright install chromium`) o el que indiques en `PW_CHROMIUM`. `pnpm evals`, `pnpm evals:sms` y `pnpm redteam:live` requieren clave de Anthropic y no corren en CI.

</details>

## La consola del analista

![Diálogo de aprobación con código de un solo uso](docs/img/consola.png)

El caso llega armado: pago, expediente, documentos, coincidencias, diferencias, resumen marcado *"Generado por IA — no es una decisión"* y rastro de auditoría de solo inserción.

## Real vs Simulado

| Pieza | Real | Simulado |
|---|:---:|:---:|
| App en iPhone, simulador de iOS y web | ✓ | |
| Consola, Postgres, RLS, Auth, Storage y Realtime | ✓ | |
| Respuestas de Claude, grabadas para la demo | ✓ | |
| TRM de datos.gov.co, con caché | ✓ | |
| Saldos, movimientos, retenciones, Alcancía, envíos y cotización a bolívares | | ✓ |
| MCP de Belo, con [contrato propuesto](docs/mcp-contract.md) | | ✓ |
| SMS, ROS, analista y todas las personas | | ✓ |

La retención de la demo se siembra 3 horas antes: el reloj no mide un tiempo real del escenario.

## Límites y lo que falta

Preferimos decirlo antes de que lo pregunten.

- **Sin probar:** notificación con el celular bloqueado, cámara en vivo, despliegue en la nube y ensayo en modo avión.
- **Fuera del prototipo:** push remoto, biometría, primera vez guiada y la pantalla de historial de ingresos (F8), que es el paso hacia crédito.
- **La prueba de indistinguibilidad** cubre píxeles, datos y eventos. No prueba la ausencia de todo canal posible, como los tiempos de respuesta.
- **Por verificar con Belo:** nombres de las tools de su MCP, aprobación con código de 6 dígitos, retenciones de pagos entrantes en Colombia, categorías comunicables y destino de los fondos de un caso no aprobado.
- **No es asesoría legal.** Las normas citadas en [docs/legal-limits.md](docs/legal-limits.md) están por contrastar.

## Documentación

| Documento | Para qué |
|---|---|
| [specs/SPEC.md](specs/SPEC.md) y [specs/features](specs/features) | Qué se construye y por qué |
| [docs/descripcion.md](docs/descripcion.md) | Qué hace cada pantalla |
| [docs/mcp-contract.md](docs/mcp-contract.md) | Contrato propuesto a Belo |
| [docs/legal-limits.md](docs/legal-limits.md) | Límites legales y de producto |
| [docs/demo-script.md](docs/demo-script.md) | Guion de 3 minutos |
| [evals](evals) | Metodología y resultados de la IA |

## Licencia

[MIT](LICENSE)
