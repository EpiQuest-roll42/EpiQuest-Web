import { STATUS_CODES } from 'node:http';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { type Problem, ProblemException, problemType } from './problem.js';

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  constructor(private readonly exposeServerErrors: boolean) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const serverError = status >= 500;

    if (serverError) {
      this.logger.error(
        `${request.method} ${request.originalUrl} → ${status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const problem: Problem = {
      type: problemType(status),
      title: STATUS_CODES[status] ?? 'Error',
      status,
      instance: request.originalUrl,
    };
    const detail = describe(exception);
    if (detail && (!serverError || this.exposeServerErrors)) {
      problem.detail = detail;
    }
    if (exception instanceof ProblemException && exception.errors.length > 0) {
      problem.errors = [...exception.errors];
    }

    response.status(status).type('application/problem+json').json(problem);
  }
}

function describe(exception: unknown): string | undefined {
  if (exception instanceof HttpException) {
    const body = exception.getResponse();
    if (typeof body === 'string') {
      return body;
    }
    const message = (body as { message?: unknown }).message;
    if (typeof message === 'string') {
      return message;
    }
    if (Array.isArray(message)) {
      return message.join(' ');
    }
    return undefined;
  }
  return exception instanceof Error ? exception.message : undefined;
}
