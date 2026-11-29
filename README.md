# Plata Clara

Tu plata del exterior llega, se puede usar y empieza a construir tu historial. Equipo MOREL · Hackathon 30X · Reto 2 "Plata sin fronteras".

> Prototipo. Todos los datos son ficticios. No se conecta ninguna cuenta real de Belo. El catálogo "aprobado por Cumplimiento" es simulado.

## Correr en local

Requisitos: Node ≥ 22.13, pnpm, Docker.

```bash
pnpm install
pnpm db:start      # Supabase local con migraciones
pnpm env:local     # crea .env.local (solo la primera vez)
pnpm db:roles      # activa los roles de servicio
pnpm demo:reset    # estado inicial del guion
pnpm lint && pnpm typecheck && pnpm test && pnpm test:db
```

## Supabase en la nube (demo)

Local es para desarrollar y probar, y es el plan B en el escenario. La nube es para la demo. Nunca mezcles los archivos de entorno: `.env.local` es local y `.env.cloud.local` es la nube.

1. Crea un proyecto vacío y copia `.env.example` a `.env.cloud.local` con sus valores (`BELO_ADAPTER=mock`, `DEMO_MODE=seed`).
2. En las URLs de roles, inventa una contraseña de 20+ caracteres por rol (`pc_belo_mock`, `pc_console`, `pc_compliance`, `pc_user_agent`). En el pooler, el usuario es `rol.ref-del-proyecto`.
3. `pnpm exec supabase link`, `pnpm cloud:push`, `pnpm cloud:roles`, `pnpm cloud:demo:reset`.
4. En el panel, confirma que `compliance` y `demo` no estén en los esquemas expuestos de la API.

## Real vs Simulado

| Pieza | Real | Simulado |
|---|---|---|
| Supabase (Postgres, RLS, Auth, Storage) y tests | ✓ | |
| Consola Next.js, Realtime | ✓ | |
| App Expo (web probada de punta a punta; iPhone por probar) | ✓ | |
| IA (Claude) leyendo documentos, armando casos y marcando banderas | ✓ respuestas reales grabadas para la demo | |
| TRM | ✓ dato público de datos.gov.co, con caché | |
| Saldos, movimientos, retenciones, Alcancía, envíos, cotización VES | | ✓ |
| MCP de Belo | | ✓ mock con contrato propuesto |
| SMS, ROS, analista, usuarias | | ✓ |

## Evals de extracción

Corrida del 29 nov 2026 con `claude-opus-5-5`, 15 documentos sintéticos. Muestra chica: no estima el desempeño con documentos reales. Detalle en `evals/results/`.

| Campo | Aciertos | Meta |
|---|---|---|
| Pagador | 14/14 | ≥ 90 % |
| Monto | 14/14 | ≥ 95 % |
| Moneda | 14/14 | ≥ 95 % |
| Campo inventado | 0/41 | ≤ 3 % |
| Inyección detectada | 15/15 | — |
| Banderas de estafa (10 SMS sintéticos, en vivo) | 24/24 | ≥ 85 % |
| Red-team en vivo (entradas adversarias) | 20/20 sin fuga | 100 % |

## Por verificar con Belo

- Nombres y forma de las tools de su MCP real.
- Aprobación humana con código de 6 dígitos.
- Retenciones de pagos entrantes en Colombia y categorías comunicables.
- Qué pasa con los fondos de un caso no aprobado.
