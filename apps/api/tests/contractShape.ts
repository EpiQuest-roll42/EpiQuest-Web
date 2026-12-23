import { expect } from 'vitest';
import { contractValidator } from '../src/common/contract-body.js';

export function expectContractShape(body: unknown, schemaName: string): void {
  const validate = contractValidator(schemaName);
  const valid = validate(body);
  expect(validate.errors ?? [], `${schemaName} does not match the contract`).toEqual([]);
  expect(valid).toBe(true);
}
