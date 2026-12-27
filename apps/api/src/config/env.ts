import { z } from 'zod';

/** An empty line in .env means "not set". */
const optional = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const variables = z.object({
  API_PORT: z.coerce.number().int().positive().default(4200),
  /** Set by hosting platforms; wins over API_PORT. */
  PORT: z.coerce.number().int().positive().optional(),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  REDIS_URL: z.url({ protocol: /^rediss?$/ }),
  /** Address of the web app: only it may call the API from a browser. */
  CORS_ORIGIN: z.url().default('http://localhost:3200'),
  /** Sign-in with a service works only when both of its values are set. */
  GITHUB_CLIENT_ID: optional,
  GITHUB_CLIENT_SECRET: optional,
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
});

const envSchema = variables.superRefine((env, context) => {
  for (const name of ['GITHUB', 'GOOGLE'] as const) {
    if (!env[`${name}_CLIENT_ID`] !== !env[`${name}_CLIENT_SECRET`]) {
      context.addIssue({
        code: 'custom',
        path: [`${name}_CLIENT_ID`],
        message: `Set both ${name}_CLIENT_ID and ${name}_CLIENT_SECRET, or neither`,
      });
    }
  }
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
