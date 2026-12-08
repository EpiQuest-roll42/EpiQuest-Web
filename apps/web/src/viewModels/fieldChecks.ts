import { describeFieldError } from './fieldErrorMessages';

export interface LengthLimits {
  min: number;
  max: number;
}

export function characterCount(value: string): number {
  return [...value].length;
}

export function checkRequired(field: string, value: string): string | null {
  return value === '' ? describeFieldError({ field, code: 'required' }) : null;
}

export function checkLength(
  field: string,
  value: string,
  { min, max }: LengthLimits,
): string | null {
  const length = characterCount(value);
  if (length === 0) {
    return describeFieldError({ field, code: 'required' });
  }
  if (length < min) {
    return describeFieldError({ field, code: 'too_short', params: { min } });
  }
  if (length > max) {
    return describeFieldError({ field, code: 'too_long', params: { max } });
  }
  return null;
}
