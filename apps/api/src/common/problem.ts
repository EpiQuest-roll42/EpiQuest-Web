import { HttpException, HttpStatus } from '@nestjs/common';

export interface FieldError {
  field: string;
  code: string;
  params?: Record<string, unknown>;
}

export interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance: string;
  errors?: FieldError[];
}

const PROBLEM_TYPES: Partial<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: '/problems/validation-error',
  [HttpStatus.UNAUTHORIZED]: '/problems/unauthorized',
  [HttpStatus.FORBIDDEN]: '/problems/forbidden',
  [HttpStatus.NOT_FOUND]: '/problems/not-found',
  [HttpStatus.CONFLICT]: '/problems/conflict',
  [HttpStatus.TOO_MANY_REQUESTS]: '/problems/too-many-requests',
};

export function problemType(status: number): string {
  return PROBLEM_TYPES[status] ?? 'about:blank';
}

export class ProblemException extends HttpException {
  constructor(
    status: HttpStatus,
    detail: string,
    readonly errors: readonly FieldError[] = [],
  ) {
    super(detail, status);
  }
}

export function validationProblem(
  errors: readonly FieldError[],
  detail = 'One or more validation errors occurred.',
): ProblemException {
  return new ProblemException(HttpStatus.BAD_REQUEST, detail, errors);
}

export function conflictProblem(errors: readonly FieldError[], detail: string): ProblemException {
  return new ProblemException(HttpStatus.CONFLICT, detail, errors);
}
