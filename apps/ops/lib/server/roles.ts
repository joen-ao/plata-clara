import { z } from 'zod';

const AnalystClaims = z.object({ app_metadata: z.object({ role: z.literal('analyst') }) });

/** Solo `app_metadata` (la escribe el servidor). `user_metadata` la edita cualquiera y no cuenta. */
export const isAnalystClaims = (verified: unknown) => AnalystClaims.safeParse(verified).success;
