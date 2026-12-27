import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { OAuthService } from './oauth.service.js';
import { SessionGuard } from './session.guard.js';

@Module({
  controllers: [AuthController],
  providers: [AuthService, OAuthService, SessionGuard],
  // The guard runs inside other modules, so they need its service too.
  exports: [AuthService, SessionGuard],
})
export class AuthModule {}
