import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DataEntry, Key, Meta, TEXT_MAX, foldKey } from './common.js';

function compiler() {
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  return ajv;
}

describe('Key', () => {
  const validate = compiler().compile(Key);

  it('accepts a long mixed-case key', () => {
    expect(validate('Second Pinch Point')).toBe(true);
  });

  it('accepts the loose grammar: pipe, dot, slash, comma', () => {
    expect(validate('a|b.c/d,e')).toBe(true);
  });

  it('rejects the empty string', () => {
    expect(validate('')).toBe(false);
  });

  it('rejects leading or trailing whitespace', () => {
    expect(validate(' spp')).toBe(false);
    expect(validate('spp ')).toBe(false);
  });

  it('rejects a control character or newline', () => {
    expect(validate('sp\np')).toBe(false);
    expect(validate('sp\x01p')).toBe(false);
  });

  it('rejects past the absurdity cap', () => {
    expect(validate('a'.repeat(TEXT_MAX + 1))).toBe(false);
  });

  it('accepts up to the absurdity cap', () => {
    expect(validate('a'.repeat(TEXT_MAX))).toBe(true);
  });

  it('fuzz: acceptance matches the grammar exactly, for any string', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 0, maxLength: 40 }), (s) => {
        // eslint-disable-next-line no-control-regex -- matches KEY_PATTERN's exclusion set
        const hasControl = /[\x00-\x1F\x7F-\x9F]/.test(s);
        const hasEdgeWhitespace = /^\s|\s$/.test(s);
        const shouldAccept = s.length > 0 && !hasControl && !hasEdgeWhitespace;
        expect(validate(s)).toBe(shouldAccept);
      }),
    );
  });
});

describe('foldKey (DR-005)', () => {
  it('two keys differing only by case fold to the same value', () => {
    expect(foldKey('Second Pinch Point')).toBe(foldKey('second pinch point'));
  });

  it('distinct keys fold to distinct values', () => {
    expect(foldKey('spp')).not.toBe(foldKey('fpp'));
  });
});

describe('Meta', () => {
  const validate = compiler().compile(Meta);

  it('accepts an empty meta', () => {
    expect(validate({})).toBe(true);
  });

  it('accepts a date-time createdAt', () => {
    expect(validate({ createdAt: '2026-07-31T00:00:00Z' })).toBe(true);
  });

  it('rejects a non-date-time createdAt', () => {
    expect(validate({ createdAt: 'not a date' })).toBe(false);
  });

  it('rejects an unknown key', () => {
    expect(validate({ nickname: 'x' })).toBe(false);
  });
});

describe('DataEntry', () => {
  const validate = compiler().compile(DataEntry);

  it('accepts an empty entry (DR-019: incomplete, not invalid)', () => {
    expect(validate({})).toBe(true);
  });

  it('accepts title and body', () => {
    expect(validate({ title: 'Hook', body: 'Long form.' })).toBe(true);
  });

  it('rejects an unknown key', () => {
    expect(validate({ title: 'Hook', color: 'red' })).toBe(false);
  });

  it('rejects text past the absurdity cap', () => {
    expect(validate({ title: 'a'.repeat(TEXT_MAX + 1) })).toBe(false);
  });
});
