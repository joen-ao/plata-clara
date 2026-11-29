# Plata Clara

Desarrollo guiado por specs. `specs/SPEC.md` manda sobre `specs/features/*.md`. Lo no definido se pregunta.

## Reglas que nunca se rompen
1. Solo datos sintéticos o servicios públicos. `BELO_ADAPTER=mock` siempre; nunca una cuenta real de Belo.
2. La usuaria nunca ve umbrales, reglas, señales de riesgo ni si hay ROS. Todo texto suyo sale del catálogo (F6).
3. Ningún agente de IA mueve plata ni decide: la usuaria aprueba cada movimiento, el analista cada liberación, el registro de avisos decide autenticidad.
4. Ningún agente de IA lee el esquema `compliance`.
5. No mencionar el empleador de ningún integrante.
6. TypeScript estricto, Zod en todas las fronteras, sin secretos en el repo.

## Decisiones
- Estados de retención: awaiting_docs, submitted, in_review, more_info, released, rejected. Expediente: pending_review, accepted, needs_info.
- Escalar o marcar ROS NUNCA escribe en `holds` (un UPDATE emitiría un evento Realtime y delataría el caso).
- `user_ref` sale de la sesión, nunca del cuerpo de la petición.
- `pc_console` emite códigos y `pc_belo_mock` los consume; ningún rol hace ambas cosas.
- Periodos como `YYYY-MM`; el texto lo formatea el catálogo.
- Marcar "por verificar" lo que se asuma sobre Belo (tools reales, código de 6 dígitos, retenciones en Colombia).
- Banderas de estafa (F4): límite en vivo de 8 s, no 4 s (medido: Opus 5.5 tarda hasta 4,6 s). El veredicto no espera a la IA.
- Local (`.env.local`) para desarrollo y tests; nube (`.env.cloud.local`) solo para demo y despliegue. `pnpm test:db` se niega a correr fuera de 127.0.0.1.

## Comandos
`pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm test:db` (solo Supabase local) · `pnpm demo:reset`
