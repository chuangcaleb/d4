import { describe, expect, it } from 'vitest';
import { LIMITS } from './limits.js';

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
