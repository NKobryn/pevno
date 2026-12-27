import { z } from 'zod';

const envSchema = z.object({
  API_PORT: z.coerce.number().int().positive().default(4200),
  /** Set by hosting platforms; wins over API_PORT. */
  PORT: z.coerce.number().int().positive().optional(),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  REDIS_URL: z.url({ protocol: /^rediss?$/ }),
  /** Address of the web app: only it may call the API from a browser. */
  CORS_ORIGIN: z.url().default('http://localhost:3200'),
});

export type Env = z.infer<typeof envSchema>;

/** Fails fast on startup when the environment is misconfigured. */
export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    throw new Error(
      `Invalid environment variables:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
