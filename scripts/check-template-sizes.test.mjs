import { describe, expect, it } from 'vitest';
import { report } from './check-template-sizes.mjs';

const stack = (file, bytes, resources) => ({ file, bytes, resources });

describe('check-template-sizes', () => {
  it('lists every stack, largest first', () => {
    const { lines, problems } = report([stack('small', 10, 1), stack('large', 900, 2)]);
    expect(lines.map((line) => line.split(' ').at(-1))).toEqual(['large', 'small']);
    expect(problems).toEqual([]);
  });

  it('accepts a stack at the budget and refuses one past it, before CloudFormation would', () => {
    expect(report([stack('data', 850_000, 400)]).problems).toEqual([]);
    expect(report([stack('data', 850_001, 400)]).problems).toEqual([
      expect.stringContaining('850001 bytes'),
    ]);
    expect(report([stack('data', 850_000, 401)]).problems).toEqual([
      expect.stringContaining('401 resources'),
    ]);
  });
});
