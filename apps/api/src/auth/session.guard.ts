import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthService, type UserView } from './auth.service.js';

type SignedInRequest = Request & { user: UserView };

const tokenOf = (request: Request) =>
  /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];

/** Lets in requests with `Authorization: Bearer <session token>`. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SignedInRequest>();
    const token = tokenOf(request);
    const user = token ? await this.auth.findUser(token) : null;
    if (!user) throw new UnauthorizedException();
    request.user = user;
    return true;
  }
}

/** The signed-in user. Works only behind SessionGuard. */
export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<SignedInRequest>().user,
);

/** The session token as it came; without SessionGuard it may be missing. */
export const SessionToken = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    tokenOf(context.switchToHttp().getRequest<Request>()),
);
