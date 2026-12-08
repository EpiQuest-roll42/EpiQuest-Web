import type { Problem } from '../api/schema';
import { ApiError } from './ApiError';

export interface ApiResult<T> {
  data?: T;
  error?: Problem;
  response: Response;
}

export function throwOnError(result: { error?: Problem }): void {
  if (result.error !== undefined) {
    throw new ApiError(result.error);
  }
}

export function unwrap<T>(result: ApiResult<T>): T {
  throwOnError(result);
  if (result.data === undefined) {
    throw new Error(`L'API n'a renvoyé aucune donnée (HTTP ${result.response.status}).`);
  }
  return result.data;
}
