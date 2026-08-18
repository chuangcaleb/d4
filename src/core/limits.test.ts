import { describe, expect, it } from 'vitest';
import { LIMITS } from './limits.js';
import type { PlotDocument, ThemeMapDocument } from './types.js';

describe('LIMITS text bounds', () => {
  const entries = Object.entries(LIMITS.text);

  it.each(entries)('%s: recommended never exceeds max', (_name, limit) => {
    expect(limit.recommended).toBeLessThanOrEqual(limit.max);
  });

  it.each(entries)('%s: both bounds are positive integers', (_name, limit) => {
    expect(Number.isInteger(limit.recommended)).toBe(true);
    expect(Number.isInteger(limit.max)).toBe(true);
    expect(limit.recommended).toBeGreaterThan(0);
  });
});

describe('LIMITS clamp ranges', () => {
  const ranges = {
    slotWidth: LIMITS.slotWidth,
    slotHeight: LIMITS.slotHeight,
    gapX: LIMITS.gapX,
    gapY: LIMITS.gapY,
    padding: LIMITS.padding,
    trackHeight: LIMITS.trackHeight,
    trackGap: LIMITS.trackGap,
    canvasLength: LIMITS.canvasLength,
    exportScale: LIMITS.exportScale,
  };

  it.each(Object.entries(ranges))('%s: min <= default <= max', (_name, range) => {
    expect(range.min).toBeLessThanOrEqual(range.default);
    expect(range.default).toBeLessThanOrEqual(range.max);
  });
});

describe('LIMITS count bounds', () => {
  it('allows a full set of intervals in every set up to the total', () => {
    expect(LIMITS.intervalsPerSet).toBeLessThanOrEqual(LIMITS.intervalsTotal);
    expect(LIMITS.intervalsTotal).toBeLessThanOrEqual(
      LIMITS.intervalSets * LIMITS.intervalsPerSet,
    );
  });

  it('gates a single line below the whole-document gate', () => {
    expect(LIMITS.docLineBytes).toBeLessThan(LIMITS.docBytes);
  });
});

/**
 * Compile-time coverage: these literals are the shapes `01`–`03` document. If a type
 * drifts from the spec, this file stops compiling, which `pnpm typecheck` catches.
 */
describe('document shapes', () => {
  it('accepts a minimal theme map', () => {
    const document = {
      version: 1,
      kind: 'theme-map',
      frame: { grid: { cols: 2, rows: 1 }, slots: [{ key: 's1', at: [1, 1] }] },
    } satisfies ThemeMapDocument;

    expect(document.frame.slots[0]?.at).toStrictEqual([1, 1]);
  });

  it('accepts symbolic point positions', () => {
    const document = {
      version: 1,
      kind: 'plot-structure',
      frame: {
        intervalSets: [
          {
            key: 'halves',
            intervals: [
              { key: 'h1', range: [0, 0.5] },
              { key: 'h2', range: [0.5, 1] },
            ],
          },
        ],
        points: [
          { key: 'hook', at: 0.02 },
          { key: 'mid', at: { before: 'h2' } },
        ],
      },
    } satisfies PlotDocument;

    expect(document.frame.points[1]?.at).toStrictEqual({ before: 'h2' });
  });
});
