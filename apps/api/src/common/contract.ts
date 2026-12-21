import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { OpenAPIObject } from '@nestjs/swagger';
import { parse } from 'yaml';

export function readContract(): OpenAPIObject {
  const path = fileURLToPath(import.meta.resolve('@lanterne/api-contract/openapi.yaml'));
  return parse(readFileSync(path, 'utf8')) as OpenAPIObject;
}
