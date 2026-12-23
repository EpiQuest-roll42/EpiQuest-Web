import { Body, type PipeTransform, Query } from '@nestjs/common';
import { Ajv, type ErrorObject, type ValidateFunction } from 'ajv';
import formatsModule from 'ajv-formats';
import { readContract } from './contract.js';
import { type FieldError, validationProblem } from './problem.js';

const CONTRACT_ID = 'lanterne-contract';
const CODE_PRIORITY = ['required', 'too_short', 'too_long'];

let bodyAjv: Ajv | undefined;
let queryAjv: Ajv | undefined;

function nullableAsAnyOf(schema: unknown): unknown {
  if (Array.isArray(schema)) {
    return schema.map(nullableAsAnyOf);
  }
  if (schema === null || typeof schema !== 'object') {
    return schema;
  }
  const node = Object.fromEntries(
    Object.entries(schema).map(([key, value]) => [key, nullableAsAnyOf(value)]),
  );
  if (node.nullable !== true || !('allOf' in node || 'oneOf' in node || '$ref' in node)) {
    return node;
  }
  const rest: Record<string, unknown> = { ...node };
  delete rest.nullable;
  return { anyOf: [{ type: 'null' }, rest] };
}

function createAjv(queryStrings: boolean): Ajv {
  const ajv = new Ajv({
    allErrors: true,
    strict: false,
    coerceTypes: queryStrings,
    useDefaults: queryStrings,
  });
  formatsModule.default(ajv);
  ajv.addSchema({
    $id: CONTRACT_ID,
    components: { schemas: nullableAsAnyOf(readContract().components?.schemas) },
  });
  return ajv;
}

function contractAjv(): Ajv {
  bodyAjv ??= createAjv(false);
  return bodyAjv;
}

interface ContractParameter {
  name: string;
  in: string;
  required?: boolean;
  schema?: unknown;
  $ref?: string;
}

function resolveParameter(parameter: ContractParameter): ContractParameter {
  if (parameter.$ref === undefined) {
    return parameter;
  }
  const name = parameter.$ref.replace('#/components/parameters/', '');
  const resolved = readContract().components?.parameters?.[name] as ContractParameter | undefined;
  if (resolved === undefined) {
    throw new Error(`Le paramètre ${parameter.$ref} n'existe pas dans le contrat.`);
  }
  return resolved;
}

function absoluteRefs(schema: unknown): unknown {
  if (Array.isArray(schema)) {
    return schema.map(absoluteRefs);
  }
  if (schema === null || typeof schema !== 'object') {
    return schema;
  }
  return Object.fromEntries(
    Object.entries(schema).map(([key, value]) =>
      key === '$ref' && typeof value === 'string' && value.startsWith('#/')
        ? [key, `${CONTRACT_ID}${value}`]
        : [key, absoluteRefs(value)],
    ),
  );
}

export function queryValidator(operationId: string): ValidateFunction {
  for (const pathItem of Object.values(readContract().paths)) {
    for (const [method, operation] of Object.entries(pathItem as Record<string, unknown>)) {
      const candidate = operation as { operationId?: string; parameters?: ContractParameter[] };
      if (method === 'parameters' || candidate.operationId !== operationId) {
        continue;
      }
      const shared = ((pathItem as { parameters?: ContractParameter[] }).parameters ?? []).map(
        resolveParameter,
      );
      const parameters = [...shared, ...(candidate.parameters ?? []).map(resolveParameter)].filter(
        (parameter) => parameter.in === 'query',
      );
      queryAjv ??= createAjv(true);
      return queryAjv.compile({
        type: 'object',
        additionalProperties: false,
        properties: Object.fromEntries(
          parameters.map((parameter) => [parameter.name, absoluteRefs(parameter.schema ?? {})]),
        ),
        required: parameters.filter((parameter) => parameter.required).map(({ name }) => name),
      });
    }
  }
  throw new Error(`L'opération ${operationId} n'existe pas dans le contrat.`);
}

export function contractValidator(schemaName: string): ValidateFunction {
  const validate = contractAjv().getSchema(`${CONTRACT_ID}#/components/schemas/${schemaName}`);
  if (validate === undefined) {
    throw new Error(`Le schéma ${schemaName} n'existe pas dans le contrat.`);
  }
  return validate;
}

function fieldPath(instancePath: string, property?: unknown): string {
  const segments = instancePath
    .split('/')
    .slice(1)
    .map((segment) => segment.replaceAll('~1', '/').replaceAll('~0', '~'));
  if (typeof property === 'string') {
    segments.push(property);
  }
  return segments.join('.');
}

function toFieldError(error: ErrorObject): FieldError {
  const { keyword, instancePath, params } = error;
  switch (keyword) {
    case 'required':
      return { field: fieldPath(instancePath, params.missingProperty), code: 'required' };
    case 'additionalProperties':
      return { field: fieldPath(instancePath, params.additionalProperty), code: 'unknown_field' };
    case 'minLength':
      return { field: fieldPath(instancePath), code: 'too_short', params: { min: params.limit } };
    case 'maxLength':
      return { field: fieldPath(instancePath), code: 'too_long', params: { max: params.limit } };
    case 'pattern':
    case 'format':
      return { field: fieldPath(instancePath), code: 'invalid_format' };
    case 'minimum':
      return { field: fieldPath(instancePath), code: 'too_small', params: { min: params.limit } };
    case 'maximum':
      return { field: fieldPath(instancePath), code: 'too_large', params: { max: params.limit } };
    case 'type':
      return { field: fieldPath(instancePath), code: 'invalid_type' };
    case 'enum':
      return { field: fieldPath(instancePath), code: 'invalid_value' };
    default:
      return { field: fieldPath(instancePath), code: 'invalid' };
  }
}

function rank(error: FieldError): number {
  const index = CODE_PRIORITY.indexOf(error.code);
  return index === -1 ? CODE_PRIORITY.length : index;
}

export function toFieldErrors(errors: readonly ErrorObject[]): FieldError[] {
  const byField = new Map<string, FieldError>();
  for (const error of errors.map(toFieldError)) {
    const current = byField.get(error.field);
    if (current === undefined || rank(error) < rank(current)) {
      byField.set(error.field, error);
    }
  }
  return [...byField.values()];
}

type Normalize = (value: unknown) => unknown;

class ContractValidationPipe implements PipeTransform {
  constructor(
    private readonly validate: ValidateFunction,
    private readonly normalize: Normalize = (value) => value,
  ) {}

  transform(raw: unknown): unknown {
    const value = this.normalize(raw);
    if (this.validate(value)) {
      return value;
    }
    const errors = toFieldErrors(this.validate.errors ?? []);
    const fieldErrors = errors.filter((error) => error.field !== '');
    if (fieldErrors.length === 0) {
      throw validationProblem([], 'The request must be a JSON object.');
    }
    throw validationProblem(fieldErrors);
  }
}

export function ContractBody(schemaName: string, normalize?: Normalize): ParameterDecorator {
  return Body(new ContractValidationPipe(contractValidator(schemaName), normalize));
}

export function ContractQuery(operationId: string): ParameterDecorator {
  return Query(
    new ContractValidationPipe(queryValidator(operationId), (value) => ({ ...(value as object) })),
  );
}

export function trimFields(...fields: string[]): Normalize {
  return (value) => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return value;
    }
    const copy: Record<string, unknown> = { ...value };
    for (const field of fields) {
      const current = copy[field];
      if (typeof current === 'string') {
        copy[field] = current.trim();
      }
    }
    return copy;
  };
}
