import { z } from 'zod';
import { OAuthProvider } from '../generated/prisma/enums.js';

export const providerParam = z.enum(OAuthProvider);

/** What a service sent back to the site after "Allow". */
export const codeBody = z.object({
  code: z.string().min(1).max(2000),
  redirectUri: z.url().max(500),
  codeVerifier: z.string().min(43).max(128),
});
export type CodeBody = z.infer<typeof codeBody>;
