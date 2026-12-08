import { describe, expect, it } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { throwOnError, unwrap } from '../models/repositories/apiResult';

const problem = { type: '/problems/not-found', title: 'Not Found', status: 404 };

describe('api results', () => {
  it('returns the data of a successful response', () => {
    expect(unwrap({ data: { id: 1 }, response: new Response(null, { status: 200 }) })).toEqual({
      id: 1,
    });
  });

  it('throws an ApiError carrying the problem of the API', () => {
    const result = { error: problem, response: new Response(null, { status: 404 }) };

    expect(() => unwrap(result)).toThrow(ApiError);
    expect(() => throwOnError(result)).toThrow(expect.objectContaining({ problem }));
  });

  it('names the HTTP status when a response that needs a body has none', () => {
    expect(() => unwrap({ response: new Response(null, { status: 204 }) })).toThrow(
      "L'API n'a renvoyé aucune donnée (HTTP 204).",
    );
  });

  it('accepts a response without body when none is expected', () => {
    expect(() => throwOnError({})).not.toThrow();
  });
});
