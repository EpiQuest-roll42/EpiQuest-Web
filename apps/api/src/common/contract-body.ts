import { Body, type PipeTransform } from '@nestjs/common';
import { Ajv, type ErrorObject, type ValidateFunction } from 'ajv';
import formatsModule from 'ajv-formats';
import { readContract } from './contract.js';
import { type FieldError, validationProblem } from './problem.js';

const CONTRACT_ID = 'lanterne-contract';
const CODE_PRIORITY = ['required', 'too_short', 'too_long'];

let ajv: Ajv | undefined;

function contractAjv(): Ajv {
  if (ajv === undefined) {
    ajv = new Ajv({ allErrors: true, strict: false });
    formatsModule.default(ajv);
    ajv.addSchema({
      $id: CONTRACT_ID,
      components: { schemas: readContract().components?.schemas },
    });
  }
  return ajv;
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

class ContractValidationPipe implements PipeTransform {
  constructor(private readonly validate: ValidateFunction) {}

  transform(value: unknown): unknown {
    if (this.validate(value)) {
      return value;
    }
    const errors = toFieldErrors(this.validate.errors ?? []);
    const fieldErrors = errors.filter((error) => error.field !== '');
    if (fieldErrors.length === 0) {
      throw validationProblem([], 'The request body must be a JSON object.');
    }
    throw validationProblem(fieldErrors);
  }
}

export function ContractBody(schemaName: string): ParameterDecorator {
  return Body(new ContractValidationPipe(contractValidator(schemaName)));
}
