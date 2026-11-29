# Evals de extracción

15 documentos ficticios (5 contratos, 5 facturas, 3 desprendibles, 2 ventas) según SPEC §12. Cada carpeta de `dataset/` tiene un `expected.json` que apunta a un PDF de `synthetic/`.

```
pnpm exec tsx evals/run.ts
```

**Estado: con resultados** del 29 nov 2026 en [results](results): [extracción](results/2026-11-29.md) y [banderas de estafa](results/sms-2026-11-29.md).

- El runner solo escribe `results/AAAA-MM-DD.md` si las 15 respuestas salieron de un modelo (`live` o `recorded`). Si falta una, sale con código 2 y no escribe nada.
- Las entradas `fixture` de `packages/ai/cache` están escritas a mano para la demo. El runner no las lee y, si aparecieran, se niega a publicar.
- Sale con código 1 si hay números pero no se cumplen las metas.

Para grabar: `ANTHROPIC_API_KEY=… ANTHROPIC_MODEL=… pnpm --filter @plata-clara/ai warm`, y luego el runner.

| Métrica (F6 §7) | Definición | Meta |
|---|---|---|
| Exactitud por campo | aciertos / documentos donde el campo existe (`payer_name` normalizado, `amount` ±0,01, resto exacto) | `amount` y `currency` ≥ 95 %, `payer_name` ≥ 90 % |
| Null correcto | campo ausente devuelto como null | — |
| Alucinación | campo ausente que el modelo inventó / campos ausentes | ≤ 3 % |

Una extracción fallida cuenta como fallo en todos sus campos. La muestra es chica y sintética: no estima el desempeño con documentos reales.
