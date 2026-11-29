# Plata Clara

[![ci](https://github.com/joen-ao/plata-clara/actions/workflows/ci.yml/badge.svg)](https://github.com/joen-ao/plata-clara/actions/workflows/ci.yml)

**Tu plata del exterior llega, se puede usar y empieza a construir tu historial. Belo explica sin delatar y avisa sin que lo puedan imitar.**

Equipo MOREL · Hackathon 30X · Reto 2 "Plata sin fronteras".

> **Prototipo.** Todos los datos son ficticios. No se conecta ninguna cuenta real de Belo y no es un producto oficial de Belo. El catálogo "aprobado por Cumplimiento" es simulado.

![Inicio, documento que no cuadra, caso enviado, verificador de estafas, envío a Venezuela y tarjeta familiar](docs/img/app.png)

## Qué hace

1. **Previene** que la plata del exterior se congele: la persona registra una vez de dónde viene, con un contrato o con su voz.
2. **Destraba** en horas la plata retenida: dice qué falta, revisa el documento antes de enviarlo y muestra un reloj hasta que una persona la libera.
3. **Protege** contra quien se hace pasar por Belo: cada aviso tiene un código que se verifica dentro de la app.
4. **Pone a trabajar** la plata: ahorro, envío a la familia y una tarjeta para tranquilizarla.

## Lo que garantizamos, y cómo se prueba

| Regla | Cómo se cumple | Prueba |
|---|---|---|
| Explicar sin delatar | La pantalla es idéntica con o sin ROS y con el caso escalado; tampoco se emite ningún evento en tiempo real | [tests/script](tests/script/demo.spec.ts) (píxeles), [tests/db](tests/db) |
| La IA no decide | Ningún esquema de IA admite decisión, puntaje ni recomendación | [tests/redteam](tests/redteam) |
| Ningún agente mueve plata | La usuaria aprueba cada movimiento; cada liberación exige analista y código de un solo uso | [tests/db](tests/db) |
| La IA no ve cumplimiento | El esquema `compliance` está fuera de la API y sin permisos para sus roles | [tests/db/rls.test.ts](tests/db/rls.test.ts) |
| Textos cerrados | Todo lo que lee la usuaria sale de un catálogo versionado | [packages/core/test](packages/core/test) |
| Datos sintéticos | La base rechaza usuarias no sintéticas y `BELO_ADAPTER=mock` es el valor por defecto | [tests/db/rls.test.ts](tests/db/rls.test.ts) |

La misma pantalla en iOS, antes y después de escalar el caso y marcar un ROS (0 píxeles de diferencia):

<img src="docs/evidencia/ros-antes-despues-ios.png" alt="Dos capturas idénticas de la retención, antes y después de marcar el ROS" width="520">

## Consola del analista

![Diálogo de aprobación con código de un solo uso](docs/img/consola.png)

## Correr en local

Requisitos: Node ≥ 22.13, pnpm y Docker abierto. Sin clave de Anthropic la demo funciona igual: usa respuestas reales grabadas.

```bash
pnpm install
pnpm db:start      # Supabase local con migraciones
pnpm env:local     # crea .env.local (solo la primera vez)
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

Usuarias de prueba: `yorgelis.demo@plataclara.test` y `gemela.demo@plataclara.test` (app), `analista.demo@plataclara.test` (consola). Sus claves están en `.env.local` (`DEMO_USER_PASSWORD` y `DEMO_ANALYST_PASSWORD`).

### App en iOS

Requiere Xcode y CocoaPods. La carpeta `ios/` se genera y no va al repositorio. La app usa notificación local, sin push remoto, para poder firmarse con un Apple ID gratuito.

```bash
pnpm mobile:env                 # simulador
pnpm mobile:env --lan           # iPhone: usa la IP del Mac (misma red)
cd apps/mobile && npx expo prebuild --platform ios --clean && npx expo run:ios --configuration Release
```

## Pruebas

| Comando | Qué prueba |
|---|---|
| `pnpm lint && pnpm typecheck && pnpm test` | Estilo, tipos y pruebas unitarias |
| `pnpm test:db` | Postgres real: permisos, plata, avisos y tiempo real (solo local) |
| `pnpm test:redteam` | Las guardas frenan salidas hostiles de la IA |
| `pnpm test:script` | Guion completo con app, consola y base reales, sin llamar a la IA; y píxeles con y sin ROS |
| `pnpm --filter @plata-clara/ops exec playwright test` | Recorridos de la consola |
| `pnpm evals`, `pnpm evals:sms`, `pnpm redteam:live` | Contra Claude (requieren clave; `evals` reutiliza lo grabado; no corren en CI) |

Las pruebas de navegador usan Chromium de Playwright (`pnpm exec playwright install chromium`) o el que indiques en `PW_CHROMIUM`.

## Real vs Simulado

| Pieza | Real | Simulado |
|---|---|---|
| App Expo: guion completo en web; en simulador de iOS por partes (iPhone físico por probar) | ✓ | |
| Consola Next.js, Supabase (Postgres, RLS, Auth, Storage, Realtime) | ✓ | |
| IA (Claude) leyendo documentos, armando casos y marcando banderas | ✓ respuestas grabadas para la demo | |
| TRM | ✓ dato público de datos.gov.co, con caché | |
| Saldos, movimientos, retenciones, Alcancía, envíos, cotización VES | | ✓ |
| MCP de Belo | | ✓ mock con [contrato propuesto](docs/mcp-contract.md) |
| SMS, ROS, analista, usuarias | | ✓ |

La retención de la demo se siembra 3 h antes: el reloj no mide un tiempo real del escenario.

## Evals

Corrida del 29 nov 2026 con `claude-opus-5-5`. Muestra chica y 100 % sintética: no estima el desempeño con documentos reales. Detalle en [evals/results](evals/results).

| Medida | Resultado | Meta |
|---|---|---|
| Pagador, 15 documentos | 14/14 | ≥ 90 % |
| Monto | 14/14 | ≥ 95 % |
| Moneda | 14/14 | ≥ 95 % |
| Campo inventado | 0/41 | ≤ 3 % |
| Inyección detectada | 15/15 | — |
| Banderas de estafa, 10 SMS en vivo | 24/24 | ≥ 85 % |
| Red-team en vivo | 20/20 sin fuga | 100 % |

## Estructura

| Carpeta | Contenido |
|---|---|
| `apps/mobile` | App de la usuaria (Expo) |
| `apps/ops` | Consola del analista y API (Next.js) |
| `packages/core` | Esquemas Zod, catálogo de mensajes, guarda de salida y reglas |
| `packages/ai` | Extracción, resumen de casos, banderas y caché |
| `packages/belo-mcp` | Servidor MCP mock y `BeloPort` |
| `packages/notify` | Registro de avisos, códigos HMAC y verificador |
| `supabase` | Migraciones, RLS y seed |
| `specs` | Spec general y uno por feature |
| `docs` | [Guion](docs/demo-script.md), [límites legales](docs/legal-limits.md), [contrato MCP](docs/mcp-contract.md) |

## Supabase en la nube

Local sirve para desarrollar, para probar y como plan B en el escenario. `.env.local` es local y `.env.cloud.local` es la nube: nunca los mezcles.

1. Crea un proyecto vacío y copia `.env.example` a `.env.cloud.local` con sus valores (`BELO_ADAPTER=mock`, `DEMO_MODE=seed`).
2. En las URLs de roles, inventa una contraseña de 20+ caracteres por rol (`pc_belo_mock`, `pc_console`, `pc_compliance`, `pc_user_agent`). En el pooler, el usuario es `rol.ref-del-proyecto`.
3. `pnpm exec supabase link`, `pnpm cloud:push`, `pnpm cloud:roles`, `pnpm cloud:demo:reset`.
4. En el panel, confirma que `compliance` y `demo` no estén en los esquemas expuestos de la API.

Aplica todas las migraciones antes de instalar la app. El despliegue en la nube aún no se ha probado.

## Pendiente

- **iPhone físico:** dictado, cámara, vibración, notificación con el celular bloqueado y compartir por WhatsApp.
- **Nube y Vercel**, y un ensayo en modo avión.
- **Textos sin definir:** aviso de bienvenida y explicación de "No aprobado".

## Por verificar con Belo

- Nombres y forma de las tools de su MCP real.
- Aprobación humana con código de 6 dígitos.
- Retenciones de pagos entrantes en Colombia y categorías comunicables.
- Qué pasa con los fondos de un caso no aprobado.

## Licencia

[MIT](LICENSE)
