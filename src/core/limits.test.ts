import { describe, expect, it } from 'vitest';
import { LIMITS } from './limits.js';

describe('LIMITS text bound', () => {
  it('is a positive integer', () => {
    expect(Number.isInteger(LIMITS.text.max)).toBe(true);
    expect(LIMITS.text.max).toBeGreaterThan(0);
  });
});

describe('LIMITS view ranges', () => {
  const ranges = {
    nodeWidth: LIMITS.nodeWidth,
    nodeHeight: LIMITS.nodeHeight,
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
