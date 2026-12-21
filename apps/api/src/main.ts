import 'reflect-metadata';
import { Logger, type LogLevel } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { API_PREFIX, configureApp, DOCS_PATH } from './app.setup.js';
import { loadEnvironmentFile, readEnvironment } from './config/environment.js';

loadEnvironmentFile();
const environment = readEnvironment();
const logLevels: LogLevel[] = environment.production
  ? ['log', 'warn', 'error', 'fatal']
  : ['log', 'warn', 'error', 'fatal', 'debug'];

const app = await NestFactory.create(AppModule.forRoot(environment), { logger: logLevels });
configureApp(app, { production: environment.production, trustProxy: environment.trustProxy });
await app.listen(environment.port);

const origin = `http://localhost:${environment.port}`;
Logger.log(`API : ${origin}/${API_PREFIX} — Swagger : ${origin}/${DOCS_PATH}`, 'Bootstrap');
