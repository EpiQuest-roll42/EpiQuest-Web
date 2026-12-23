import 'reflect-metadata';
import { Controller, Get, type INestApplication, type Type } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { configureApp } from '../src/app.setup.js';
import { AuthModule } from '../src/auth/auth.module.js';
import { Public } from '../src/auth/public.decorator.js';
import { Session } from '../src/auth/session.entity.js';
import { SessionStore } from '../src/auth/session.store.js';
import { CampaignMember } from '../src/campaigns/campaign-member.entity.js';
import { CampaignStore } from '../src/campaigns/campaign.store.js';
import { CampaignsModule } from '../src/campaigns/campaigns.module.js';
import { Character } from '../src/characters/character.entity.js';
import { CharacterStore } from '../src/characters/character.store.js';
import { MembershipStore } from '../src/campaigns/membership.store.js';
import { Clock } from '../src/common/clock.js';
import { RateLimitModule } from '../src/common/rate-limit.module.js';
import { ConfigModule } from '../src/config/config.module.js';
import { HealthController } from '../src/health/health.controller.js';
import { PermissionsModule } from '../src/permissions/permissions.module.js';
import { User } from '../src/users/user.entity.js';
import { UserStore } from '../src/users/user.store.js';
import {
  FakeClock,
  MemoryCampaignStore,
  MemoryCharacterStore,
  MemorySessionStore,
  MemoryUserStore,
} from './memoryStores.js';

export const TEST_WEB_URL = 'https://lanterne.test';

@Public()
@Controller('failing')
export class FailingController {
  @Get()
  fail(): never {
    throw new Error('Connection pool exhausted');
  }
}

export interface TestAppOptions {
  readonly databaseUp?: boolean;
  readonly production?: boolean;
  readonly trustProxy?: number;
  readonly controllers?: Type[];
}

export interface TestApp {
  readonly app: INestApplication;
  readonly clock: FakeClock;
  readonly users: MemoryUserStore;
  readonly sessions: MemorySessionStore;
  readonly memberships: MemoryCampaignStore;
  readonly campaigns: MemoryCampaignStore;
  readonly characters: MemoryCharacterStore;
}

export async function createTestContext(options: TestAppOptions = {}): Promise<TestApp> {
  const databaseUp = options.databaseUp ?? true;
  const dataSource = {
    query: () =>
      databaseUp ? Promise.resolve([{ '?column?': 1 }]) : Promise.reject(new Error('ECONNREFUSED')),
  };
  const clock = new FakeClock();
  const users = new MemoryUserStore(clock);
  const sessions = new MemorySessionStore(users);
  const characters = new MemoryCharacterStore();
  const campaigns = new MemoryCampaignStore(users, characters);

  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ webUrl: TEST_WEB_URL }),
      DiscoveryModule,
      RateLimitModule,
      AuthModule,
      PermissionsModule,
      CampaignsModule,
    ],
    controllers: [HealthController, ...(options.controllers ?? [])],
    providers: [{ provide: DataSource, useValue: dataSource }],
  })
    .overrideProvider(getRepositoryToken(User))
    .useValue({})
    .overrideProvider(getRepositoryToken(Session))
    .useValue({})
    .overrideProvider(getRepositoryToken(CampaignMember))
    .useValue({})
    .overrideProvider(getRepositoryToken(Character))
    .useValue({})
    .overrideProvider(MembershipStore)
    .useValue(campaigns)
    .overrideProvider(CampaignStore)
    .useValue(campaigns)
    .overrideProvider(CharacterStore)
    .useValue(characters)
    .overrideProvider(UserStore)
    .useValue(users)
    .overrideProvider(SessionStore)
    .useValue(sessions)
    .overrideProvider(Clock)
    .useValue(clock)
    .compile();

  const app = moduleRef.createNestApplication({ logger: false });
  configureApp(app, {
    production: options.production ?? false,
    trustProxy: options.trustProxy ?? 0,
  });
  await app.init();
  return { app, clock, users, sessions, memberships: campaigns, campaigns, characters };
}

export async function createTestApp(options: TestAppOptions = {}): Promise<INestApplication> {
  return (await createTestContext(options)).app;
}
