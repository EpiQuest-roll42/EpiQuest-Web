import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { type INestApplication, Logger } from '@nestjs/common';
import { type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import { parse } from 'yaml';
import { ProblemDetailsFilter } from './common/problem-details.filter.js';

export const API_PREFIX = 'api/v1';
export const DOCS_PATH = 'api/docs';

export interface AppSetupOptions {
  readonly production: boolean;
}

export function configureApp(app: INestApplication, options: AppSetupOptions): void {
  app.setGlobalPrefix(API_PREFIX, { exclude: ['health'] });
  app.useGlobalFilters(new ProblemDetailsFilter(!options.production));
  app.enableShutdownHooks();
  if (!options.production) {
    app.use(logRequests(new Logger('HTTP')));
  }
  SwaggerModule.setup(DOCS_PATH, app, readContract(), { useGlobalPrefix: false });
}

export function readContract(): OpenAPIObject {
  const path = fileURLToPath(import.meta.resolve('@lanterne/api-contract/openapi.yaml'));
  return parse(readFileSync(path, 'utf8')) as OpenAPIObject;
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
