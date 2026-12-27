import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { OAuthProvider } from '../generated/prisma/enums.js';
import { codeBody, type CodeBody, providerParam } from './auth.schemas.js';
import { AuthService, type UserView } from './auth.service.js';
import { OAuthService } from './oauth.service.js';
import { CurrentUser, SessionGuard, SessionToken } from './session.guard.js';

@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly oauth: OAuthService,
  ) {}

  /** The services that are set up here, and where to send people. */
  @Get('auth/providers')
  providers() {
    return this.oauth.list();
  }

  @Post('auth/guest')
  enterAsGuest() {
    return this.auth.enterAsGuest();
  }

  @Post('auth/oauth/:provider')
  @HttpCode(200)
  async enterWith(
    @Param('provider', { schema: providerParam }) provider: OAuthProvider,
    @Body({ schema: codeBody }) body: CodeBody,
    @SessionToken() guestToken?: string,
  ) {
    const person = await this.oauth.identify(provider, body);
    return this.auth.enterWith(person, guestToken);
  }

  @Post('auth/logout')
  @HttpCode(204)
  @UseGuards(SessionGuard)
  logout(@SessionToken() token: string) {
    return this.auth.logout(token);
  }

  @Get('me')
  @UseGuards(SessionGuard)
  me(@CurrentUser() user: UserView) {
    return user;
  }
}
