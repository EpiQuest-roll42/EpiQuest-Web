import { describe, expect, it } from 'vitest';
import { addDieToExpression } from '../viewModels/useTableDice';

describe('addDieToExpression', () => {
  it('starts with one die when the expression is empty', () => {
    expect(addDieToExpression('', 6)).toBe('1d6');
  });

  it('adds one to a die already in the expression', () => {
    expect(addDieToExpression('1d6', 6)).toBe('2d6');
    expect(addDieToExpression('2d6+1d20', 20)).toBe('2d6+2d20');
  });

  it('appends a die that is not in the expression yet', () => {
    expect(addDieToExpression('2d6', 20)).toBe('2d6+1d20');
  });

  it('keeps the modifiers and the terms it does not understand', () => {
    expect(addDieToExpression('1d20-1', 20)).toBe('1d20-1+1d20');
    expect(addDieToExpression('4d6kh3 + 2', 6)).toBe('4d6kh3+2+1d6');
  });

  it('does not mix a d10 and a d100', () => {
    expect(addDieToExpression('1d100', 10)).toBe('1d100+1d10');
    expect(addDieToExpression('1d10', 100)).toBe('1d10+1d100');
  });
});
