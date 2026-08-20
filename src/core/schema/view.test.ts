import Ajv2020 from 'ajv/dist/2020.js';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { LIMITS } from '../limits.js';
import {
  MAP_VIEW_DEFAULTS,
  MapView,
  TIMELINE_VIEW_DEFAULTS,
  TimelineView,
  mergeMapView,
  mergeTimelineView,
} from './view.js';

function compiler() {
  return new Ajv2020({ allErrors: true, strict: true });
}

describe('MapView', () => {
  const validate = compiler().compile(MapView);

  it('accepts an absent view (fully optional)', () => {
    expect(validate({})).toBe(true);
  });

  it('accepts every field at its documented default (02 §2.2)', () => {
    expect(validate(MAP_VIEW_DEFAULTS)).toBe(true);
  });

  it('rejects nodeHeight above its bound rather than clamping (DR-045)', () => {
    expect(validate({ nodeHeight: 400 })).toBe(false);
  });

  it('accepts nodeHeight at its bound', () => {
    expect(validate({ nodeHeight: LIMITS.nodeHeight.max })).toBe(true);
  });

  it('rejects an unknown key', () => {
    expect(validate({ nodeColor: 'blue' })).toBe(false);
  });

  it('rejects a non-enum value', () => {
    expect(validate({ textOverflow: 'ellipsis' })).toBe(false);
  });

  it('fuzz: never throws on arbitrary garbage', () => {
    fc.assert(
      fc.property(fc.anything(), (garbage) => {
        expect(() => validate(garbage)).not.toThrow();
      }),
    );
  });
});

describe('mergeMapView', () => {
  it('returns the documented defaults when nothing is given', () => {
    expect(mergeMapView()).toEqual(MAP_VIEW_DEFAULTS);
  });

  it('overrides only the given field', () => {
    expect(mergeMapView({ padding: 0 })).toEqual({ ...MAP_VIEW_DEFAULTS, padding: 0 });
  });
});

describe('TimelineView', () => {
  const validate = compiler().compile(TimelineView);

  it('accepts an absent view (fully optional)', () => {
    expect(validate({})).toBe(true);
  });

  it('accepts every field at its documented default (03 §3.2)', () => {
    expect(validate(TIMELINE_VIEW_DEFAULTS)).toBe(true);
  });

  it('accepts an explicit null canvasBreadth (derived from tracks)', () => {
    expect(validate({ canvasBreadth: null })).toBe(true);
  });

  it('accepts a numeric canvasBreadth', () => {
    expect(validate({ canvasBreadth: 500 })).toBe(true);
  });

  it('rejects trackHeight above its bound rather than clamping (DR-045)', () => {
    expect(validate({ trackHeight: 200 })).toBe(false);
  });

  it('rejects a tick outside [0, 1]', () => {
    expect(validate({ ticks: [0, 1.4] })).toBe(false);
  });

  it('rejects more ticks than LIMITS.axisTicks', () => {
    const ticks = Array.from(
      { length: LIMITS.axisTicks + 1 },
      (_, i) => i / (LIMITS.axisTicks + 1),
    );
    expect(validate({ ticks })).toBe(false);
  });

  it('rejects duplicate ticks', () => {
    expect(validate({ ticks: [0.5, 0.5] })).toBe(false);
  });

  it('rejects an unknown key', () => {
    expect(validate({ axisColor: 'red' })).toBe(false);
  });

  it('fuzz: never throws on arbitrary garbage', () => {
    fc.assert(
      fc.property(fc.anything(), (garbage) => {
        expect(() => validate(garbage)).not.toThrow();
      }),
    );
  });
});

describe('mergeTimelineView', () => {
  it('returns the documented defaults when nothing is given', () => {
    expect(mergeTimelineView()).toEqual(TIMELINE_VIEW_DEFAULTS);
  });

  it('overrides only the given field', () => {
    expect(mergeTimelineView({ pointRail: 'trailing' })).toEqual({
      ...TIMELINE_VIEW_DEFAULTS,
      pointRail: 'trailing',
    });
  });
});
