import {
  BadGatewayException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import type { Env } from '../config/env.js';
import type { OAuthProvider } from '../generated/prisma/enums.js';
import type { CodeBody } from './auth.schemas.js';

const TIMEOUT_MS = 5_000;

/** A person as the service knows them. */
export interface ExternalUser {
  provider: OAuthProvider;
  providerId: string;
  /** Only an address that the service has confirmed. */
  email: string | null;
  name: string;
}

type Read = (url: string) => Promise<unknown>;

interface Provider {
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
  readUser: (read: Read) => Promise<{
    id: string;
    email?: string | null;
    name?: string | null;
  }>;
}

const githubUser = z.object({
  id: z.number(),
  login: z.string(),
  name: z.string().nullish(),
});
const githubEmails = z.array(
  z.object({ email: z.string(), primary: z.boolean(), verified: z.boolean() }),
);
const googleUser = z.object({
  sub: z.string(),
  name: z.string().optional(),
  email: z.string().optional(),
  email_verified: z.boolean().optional(),
});
const PROVIDERS: Record<OAuthProvider, Provider> = {
  github: {
    authorizeUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    scope: 'read:user user:email',
    readUser: async (read) => {
      const [user, emails] = await Promise.all([
        read('https://api.github.com/user').then((x) => githubUser.parse(x)),
        read('https://api.github.com/user/emails').then((x) =>
          githubEmails.parse(x),
        ),
      ]);
      return {
        id: String(user.id),
        name: user.name || user.login,
        email: emails.find((item) => item.primary && item.verified)?.email,
      };
    },
  },
  google: {
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scope: 'openid email profile',
    readUser: async (read) => {
      const user = googleUser.parse(
        await read('https://openidconnect.googleapis.com/v1/userinfo'),
      );
      return {
        id: user.sub,
        name: user.name,
        email: user.email_verified ? user.email : null,
      };
    },
  },
};

/**
 * The server half of "Sign in with…" (the authorization code flow). The site
 * sends people to the service and brings back a code; only this class knows
 * the secrets, and the service's token is dropped after one use.
 */
@Injectable()
export class OAuthService {
  private readonly logger = new Logger(OAuthService.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  list() {
    return (Object.keys(PROVIDERS) as OAuthProvider[]).flatMap((id) => {
      const keys = this.keys(id);
      const { authorizeUrl, scope } = PROVIDERS[id];
      return keys ? [{ id, clientId: keys.clientId, authorizeUrl, scope }] : [];
    });
  }

  /** 401 when the service rejects the code, 502 when it does not answer. */
  async identify(id: OAuthProvider, body: CodeBody): Promise<ExternalUser> {
    const keys = this.keys(id);
    if (!keys) {
      throw new NotFoundException('This service is not set up');
    }
    const { tokenUrl, readUser } = PROVIDERS[id];
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    try {
      const response = await fetch(tokenUrl, {
        method: 'POST',
        headers: { accept: 'application/json' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: keys.clientId,
          client_secret: keys.clientSecret,
          code: body.code,
          redirect_uri: body.redirectUri,
          code_verifier: body.codeVerifier,
        }),
        signal,
      });
      // GitHub answers 200 even to a wrong code, only without a token.
      const { access_token: token } = (await response
        .json()
        .catch(() => ({}))) as { access_token?: unknown };
      if (response.status >= 500) {
        throw new Error(`Token request: ${response.status}`);
      }
      if (!response.ok || typeof token !== 'string') {
        throw new UnauthorizedException('The service rejected the code');
      }
      const user = await readUser(async (url) => {
        const answer = await fetch(url, {
          headers: {
            accept: 'application/json',
            authorization: `Bearer ${token}`,
          },
          signal,
        });
        if (!answer.ok) {
          throw new Error(`${new URL(url).pathname}: ${answer.status}`);
        }
        return answer.json();
      });
      const email = z.email().max(254).safeParse(user.email?.toLowerCase());
      return {
        provider: id,
        providerId: user.id,
        email: email.success ? email.data : null,
        name: user.name?.trim().slice(0, 60) || 'Без імені',
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      this.logger.error(`Sign-in with ${id} has failed: ${String(error)}`);
      throw new BadGatewayException('The service did not answer');
    }
  }

  private keys(id: OAuthProvider) {
    const name = id.toUpperCase() as 'GITHUB' | 'GOOGLE';
    const clientId = this.config.get(`${name}_CLIENT_ID`, { infer: true });
    const clientSecret = this.config.get(`${name}_CLIENT_SECRET`, {
      infer: true,
    });
    return clientId && clientSecret ? { clientId, clientSecret } : null;
  }
}
