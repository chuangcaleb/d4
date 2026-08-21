import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  JSON_SCHEMA_DRAFT_2020_12,
  mapJsonSchema,
  timelineJsonSchema,
} from './jsonSchema.js';

function compiler() {
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  return ajv;
}

describe.each([
  ['map', mapJsonSchema],
  ['timeline', timelineJsonSchema],
] as const)('%s artifact', (kind, artifact) => {
  it('carries `$schema`, set to draft 2020-12 (DR-031)', () => {
    expect(artifact.$schema).toBe(JSON_SCHEMA_DRAFT_2020_12);
  });

  it('pins `kind` with `const`, not a union (DR-040, DR-041)', () => {
    expect(artifact.properties.kind).toEqual({ type: 'string', const: kind });
  });

  it('validates standalone against the JSON Schema meta-schema', () => {
    expect(compiler().validateSchema(artifact)).toBe(true);
  });

  it('compiles and accepts a minimal document of its own kind', () => {
    const validate = compiler().compile(artifact);
    expect(validate({ version: 1, kind })).toBe(true);
  });

  it('carries no `$ref` — no cross-artifact reference (DR-041)', () => {
    expect(JSON.stringify(artifact)).not.toContain('$ref');
  });

  it('fuzz: never throws on arbitrary garbage', () => {
    const validate = compiler().compile(artifact);
    fc.assert(
      fc.property(fc.anything(), (garbage) => {
        expect(() => validate(garbage)).not.toThrow();
      }),
    );
  });
});
