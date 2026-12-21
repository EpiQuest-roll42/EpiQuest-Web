import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Clock, SystemClock } from '../common/clock.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthenticationGuard } from './authentication.guard.js';
import { CurrentUserController } from './current-user.controller.js';
import { PasswordHasher } from './password-hasher.js';
import { Session } from './session.entity.js';
import { SessionService } from './session.service.js';
import { SessionStore, TypeOrmSessionStore } from './session.store.js';

@Module({
  imports: [UsersModule, TypeOrmModule.forFeature([Session])],
  controllers: [AuthController, CurrentUserController],
  providers: [
    AuthService,
    PasswordHasher,
    SessionService,
    { provide: SessionStore, useClass: TypeOrmSessionStore },
    { provide: Clock, useClass: SystemClock },
    { provide: APP_GUARD, useClass: AuthenticationGuard },
  ],
})
export class AuthModule {}
