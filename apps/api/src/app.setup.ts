import { type INestApplication, Logger } from '@nestjs/common';
import { SwaggerModule } from '@nestjs/swagger';
import type { Application, NextFunction, Request, Response } from 'express';
import { readContract } from './common/contract.js';
import { ProblemDetailsFilter } from './common/problem-details.filter.js';

export const API_PREFIX = 'api/v1';
export const DOCS_PATH = 'api/docs';

export interface AppSetupOptions {
  readonly production: boolean;
  readonly trustProxy: number;
}

export function configureApp(app: INestApplication, options: AppSetupOptions): void {
  const server: Application = app.getHttpAdapter().getInstance();
  server.set('trust proxy', options.trustProxy);
  app.setGlobalPrefix(API_PREFIX, { exclude: ['health'] });
  app.useGlobalFilters(new ProblemDetailsFilter(!options.production));
  app.enableShutdownHooks();
  if (!options.production) {
    app.use(logRequests(new Logger('HTTP')));
  }
  SwaggerModule.setup(DOCS_PATH, app, readContract(), { useGlobalPrefix: false });
}

function logRequests(logger: Logger) {
  return (request: Request, response: Response, next: NextFunction): void => {
    const start = performance.now();
    response.on('finish', () => {
      const duration = Math.round(performance.now() - start);
      logger.log(`${request.method} ${request.originalUrl} ${response.statusCode} ${duration} ms`);
    });
    next();
  };
}
