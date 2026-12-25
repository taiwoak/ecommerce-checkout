import { config } from 'dotenv';
import { z } from 'zod';
config({ path: ['.env', '.env.ops'] });
export const env = z
  .object({
    DATABASE_URL: z.string().url(),
    PORT: z.coerce.number().int().positive().default(3000),
    OPERATIONS_TOKEN: z.string().min(32).optional(),
    METRICS_TOKEN: z.string().min(32).optional(),
    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
  })
  .parse(process.env);
