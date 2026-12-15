import 'reflect-metadata';
import { Controller, Get, type INestApplication, type Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { configureApp } from '../src/app.setup.js';
import { HealthController } from '../src/health/health.controller.js';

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
  readonly controllers?: Type[];
}

export async function createTestApp(options: TestAppOptions = {}): Promise<INestApplication> {
  const databaseUp = options.databaseUp ?? true;
  const dataSource = {
    query: () =>
      databaseUp ? Promise.resolve([{ '?column?': 1 }]) : Promise.reject(new Error('ECONNREFUSED')),
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [HealthController, ...(options.controllers ?? [])],
    providers: [{ provide: DataSource, useValue: dataSource }],
  }).compile();

  const app = moduleRef.createNestApplication({ logger: false });
  configureApp(app, { production: options.production ?? false });
  await app.init();
  return app;
}
