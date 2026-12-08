import { vi } from 'vitest';
import { createApiClient, type ApiClient } from '../models/repositories/apiClient';

export const TEST_API_URL = 'https://api.example.test/api/v1';

export function createTestApiClient(): ApiClient {
  return createApiClient(TEST_API_URL);
}

export function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json',
    },
  });
}

export function stubFetch(response: Response) {
  const fetchMock = vi.fn<(request: Request) => Promise<Response>>(async () => response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export async function rejectionOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error('The promise was expected to reject.');
    },
    (error: unknown) => error,
  );
}
