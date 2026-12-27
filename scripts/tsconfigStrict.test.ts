import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// Every TypeScript project here type-checks in strict mode. TypeScript 6 turns
// `strict` on by default, but each config states it, so neither a compiler
// default nor a later edit can quietly loosen it. Add a new tsconfig to the list.
const CONFIGS = ['tsconfig.app.json', 'tsconfig.node.json', 'amplify/tsconfig.json'];

/** The flags `strict` turns on; setting any of them to false undoes part of it. */
const STRICT_FAMILY = [
  'alwaysStrict',
  'noImplicitAny',
  'noImplicitThis',
  'strictBindCallApply',
  'strictBuiltinIteratorReturn',
  'strictFunctionTypes',
  'strictNullChecks',
  'strictPropertyInitialization',
  'useUnknownInCatchVariables',
];

function optionsOf(path: string): Record<string, unknown> {
  const { config, error } = ts.parseConfigFileTextToJson(path, readFileSync(path, 'utf8'));
  if (error) throw new Error(`${path}: ${ts.flattenDiagnosticMessageText(error.messageText, '\n')}`);
  return (config as { compilerOptions?: Record<string, unknown> }).compilerOptions ?? {};
}

describe('the TypeScript configs', () => {
  it.each(CONFIGS)('%s states "strict": true', (path) => {
    expect(optionsOf(path).strict).toBe(true);
  });

  it.each(CONFIGS)('%s turns none of the strict checks back off', (path) => {
    const options = optionsOf(path);
    expect(STRICT_FAMILY.filter((flag) => options[flag] === false)).toEqual([]);
  });
});
