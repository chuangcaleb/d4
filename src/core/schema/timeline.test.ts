import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { LIMITS } from '../limits.js';
import {
  Interval,
  IntervalSet,
  Intervals,
  Point,
  PositionExpr,
  TimelineData,
  TimelineDocument,
  TimelineFrame,
} from './timeline.js';

function compiler() {
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  return ajv;
}

describe('PositionExpr', () => {
  const validate = compiler().compile(PositionExpr);

  it('accepts a literal in [0, 1]', () => {
    expect(validate(0)).toBe(true);
    expect(validate(1)).toBe(true);
    expect(validate(0.625)).toBe(true);
  });

  it('rejects a literal outside [0, 1]', () => {
    expect(validate(1.4)).toBe(false);
    expect(validate(-0.1)).toBe(false);
  });

  it('accepts each symbolic form (03 §3.1.2)', () => {
    expect(validate({ after: 'q1' })).toBe(true);
    expect(validate({ before: 'h2' })).toBe(true);
    expect(validate({ center: 'q3' })).toBe(true);
  });

  it('rejects more than one symbolic key at once', () => {
    expect(validate({ after: 'q1', before: 'q1' })).toBe(false);
  });
});

describe('Interval', () => {
  const validate = compiler().compile(Interval);

  it('accepts `at` at 0, the lower bound', () => {
    expect(validate({ at: 0 })).toBe(true);
  });

  it('rejects `at` of 1 — start-only, exclusive upper bound (DR-038)', () => {
    expect(validate({ at: 1 })).toBe(false);
  });

  it('rejects a symbolic `at` — intervals are always literal (03 §3.1.2)', () => {
    expect(validate({ at: { after: 'q1' } })).toBe(false);
  });
});

describe('Intervals', () => {
  const validate = compiler().compile(Intervals);

  it('rejects an empty set — SET_EMPTY is in-contract though it only warns (03 §3.1.3)', () => {
    expect(validate({})).toBe(false);
  });

  it('rejects more intervals than LIMITS.intervalsPerSet', () => {
    const intervals = Object.fromEntries(
      Array.from({ length: LIMITS.intervalsPerSet + 1 }, (_, i) => [
        `i${String(i)}`,
        { at: i / (LIMITS.intervalsPerSet + 1) },
      ]),
    );
    expect(validate(intervals)).toBe(false);
  });
});

describe('IntervalSet', () => {
  const validate = compiler().compile(IntervalSet);

  it('accepts an anonymous set — no key (DR-044)', () => {
    expect(validate({ intervals: { h1: { at: 0 } } })).toBe(true);
  });

  it('accepts an optional label', () => {
    expect(validate({ label: 'Halves', intervals: { h1: { at: 0 } } })).toBe(true);
  });

  it('rejects a missing `intervals`', () => {
    expect(validate({ label: 'Halves' })).toBe(false);
  });
});

describe('Point', () => {
  const validate = compiler().compile(Point);

  it('accepts a point at the upper bound, 1 (03 §3.1.2)', () => {
    expect(validate({ at: 1 })).toBe(true);
  });

  it('accepts a symbolic `at`', () => {
    expect(validate({ at: { center: 'q3' } })).toBe(true);
  });
});

describe('TimelineFrame', () => {
  const validate = compiler().compile(TimelineFrame);

  it('accepts a blank frame — neither intervalSets nor points (03)', () => {
    expect(validate({})).toBe(true);
  });

  it('rejects more sets than LIMITS.intervalSets', () => {
    const intervalSets = Array.from({ length: LIMITS.intervalSets + 1 }, () => ({
      intervals: { a: { at: 0 } },
    }));
    expect(validate({ intervalSets })).toBe(false);
  });

  it('rejects an unknown key', () => {
    expect(validate({ axis: {} })).toBe(false);
  });
});

describe('TimelineData', () => {
  const validate = compiler().compile(TimelineData);

  it('accepts author-chosen keys not closed by additionalProperties (DR-037)', () => {
    expect(validate({ q1: { title: 'Ordinary world, cracking' } })).toBe(true);
  });

  it('rejects an unknown key inside an entry, whatever the entry key looks like', () => {
    expect(validate({ q1: { color: 'red' } })).toBe(false);
    expect(validate({ ' leading space': { color: 'red' } })).toBe(false);
  });
});

describe('TimelineDocument', () => {
  const validate = compiler().compile(TimelineDocument);

  it('accepts a minimal document', () => {
    expect(validate({ version: 1, kind: 'timeline' })).toBe(true);
  });

  it('accepts the full example (03 §3.1)', () => {
    expect(
      validate({
        version: 1,
        kind: 'timeline',
        frame: {
          intervalSets: [
            { label: 'Halves', intervals: { h1: { at: 0 }, h2: { at: 0.5 } } },
          ],
          points: { hook: { at: 0.02, label: 'Hook', icon: 'anchor' } },
        },
        data: { h1: { title: 'First Half' } },
      }),
    ).toBe(true);
  });

  it('rejects a document missing `version` or `kind`', () => {
    expect(validate({ kind: 'timeline' })).toBe(false);
    expect(validate({ version: 1 })).toBe(false);
  });

  it('rejects `kind: map` — pinned by const (DR-040, DR-041)', () => {
    expect(validate({ version: 1, kind: 'map' })).toBe(false);
  });

  it('rejects an unknown top-level key', () => {
    expect(validate({ version: 1, kind: 'timeline', extensions: {} })).toBe(false);
  });

  it('fuzz: never throws on arbitrary garbage', () => {
    fc.assert(
      fc.property(fc.anything(), (garbage) => {
        expect(() => validate(garbage)).not.toThrow();
      }),
    );
  });
});
