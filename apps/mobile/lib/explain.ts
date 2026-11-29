import type { mobile } from '@plata-clara/core';
import type { z } from 'zod';

type Explain = z.infer<typeof mobile.ExplainRes>;
export const FIXED_TIPS: Explain['tips'] = ['TIP_OPEN_APP', 'TIP_NO_CODES', 'TIP_NO_LINKS'];

export interface ExplainView {
  flags: Explain['flags'];
  tips: Explain['tips'];
}
/** Sin IA el servidor igual manda sus banderas fijas: se muestran, siempre con consejos. Null es que no hubo respuesta. */
export const explainView = (res: Explain | null): ExplainView => ({ flags: res?.flags ?? [], tips: res && !res.fallback && res.tips.length > 0 ? res.tips : FIXED_TIPS });
