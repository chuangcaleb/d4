/**
 * `view` (`02 §2.2`, `03 §3.2`): presentation only, optional, fully defaulted. Every
 * numeric bound is a schema `minimum`/`maximum` — an out-of-range value **refuses**,
 * `VIEW_VALUE_OUT_OF_RANGE`, never clamped (DR-045).
 */
import { Type, type Static } from 'typebox';
import { LIMITS } from '../limits.js';
import { Enum } from './common.js';

const TextOverflow = Enum(['wrap', 'clip', 'overflow']);
const EmptyEntries = Enum(['ghost', 'hide']);
const Background = Enum(['transparent', 'opaque']);

function range(bound: { min: number; max: number; default: number }) {
  return Type.Optional(
    Type.Number({ minimum: bound.min, maximum: bound.max, default: bound.default }),
  );
}

/** `02 §2.2`. */
export const MapView = Type.Object(
  {
    nodeWidth: range(LIMITS.nodeWidth),
    nodeHeight: range(LIMITS.nodeHeight),
    gapX: range(LIMITS.gapX),
    gapY: range(LIMITS.gapY),
    padding: range(LIMITS.padding),
    textOverflow: Type.Optional(TextOverflow),
    emptyEntries: Type.Optional(EmptyEntries),
    background: Type.Optional(Background),
  },
  { additionalProperties: false },
);
export type MapView = Static<typeof MapView>;

/** Merge-over-defaults (`04 §4.2`): an absent field takes `defaults`'s value. */
function mergeOverDefaults<T extends object>(
  defaults: Required<T>,
  partial?: T,
): Required<T> {
  return { ...defaults, ...partial };
}

export const MAP_VIEW_DEFAULTS: Required<MapView> = {
  nodeWidth: LIMITS.nodeWidth.default,
  nodeHeight: LIMITS.nodeHeight.default,
  gapX: LIMITS.gapX.default,
  gapY: LIMITS.gapY.default,
  padding: LIMITS.padding.default,
  textOverflow: 'wrap',
  emptyEntries: 'ghost',
  background: 'transparent',
};

export function mergeMapView(partial?: MapView): Required<MapView> {
  return mergeOverDefaults(MAP_VIEW_DEFAULTS, partial);
}

/** `03 §3.2`. */
export const TimelineView = Type.Object(
  {
    orientation: Type.Optional(Enum(['auto', 'horizontal', 'vertical'])),
    pointRail: Type.Optional(Enum(['leading', 'trailing'])),
    trackHeight: range(LIMITS.trackHeight),
    trackGap: range(LIMITS.trackGap),
    canvasLength: range(LIMITS.canvasLength),
    // `null` = derived from tracks. Explicit `null` on an optional scalar is accepted as
    // absent (DR-032), so the nullable union is consistent rather than an exception.
    canvasBreadth: Type.Optional(
      Type.Union([Type.Number({ minimum: 0 }), Type.Null()], { default: null }),
    ),
    labelDensity: Type.Optional(Enum(['auto', 'full', 'short', 'markers'])),
    textOverflow: Type.Optional(TextOverflow),
    ticks: Type.Optional(
      Type.Array(Type.Number({ minimum: 0, maximum: 1 }), {
        maxItems: LIMITS.axisTicks,
        uniqueItems: true,
        default: [0, 0.25, 0.5, 0.75, 1],
      }),
    ),
    tickFormat: Type.Optional(Enum(['percent', 'decimal', 'none'])),
    emptyEntries: Type.Optional(EmptyEntries),
    background: Type.Optional(Background),
  },
  { additionalProperties: false },
);
export type TimelineView = Static<typeof TimelineView>;

export const TIMELINE_VIEW_DEFAULTS: Required<TimelineView> = {
  orientation: 'auto',
  pointRail: 'leading',
  trackHeight: LIMITS.trackHeight.default,
  trackGap: LIMITS.trackGap.default,
  canvasLength: LIMITS.canvasLength.default,
  canvasBreadth: null,
  labelDensity: 'auto',
  textOverflow: 'wrap',
  ticks: [0, 0.25, 0.5, 0.75, 1],
  tickFormat: 'percent',
  emptyEntries: 'ghost',
  background: 'transparent',
};

export function mergeTimelineView(partial?: TimelineView): Required<TimelineView> {
  return mergeOverDefaults(TIMELINE_VIEW_DEFAULTS, partial);
}
