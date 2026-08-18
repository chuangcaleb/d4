/**
 * Single source of truth for every bound in the app (`07 §7.1`).
 *
 * Imported, never inlined: a magic number in a validator or a renderer is a bound that
 * drifts from the one the UI shows (`11 §11.2`).
 *
 * Text bounds are in **text units** (`08 §8.1`), never characters. `recommended` is
 * advisory display only and produces no diagnostic; `max` is enforced as an error
 * (DR-006).
 */
export const LIMITS = {
  // document
  docBytes: 262_144, // 256 KiB, pre-parse
  docLines: 20_000, // pre-parse scan (07 §7.2)
  docLineBytes: 65_536, // any single line, pre-parse scan (07 §7.2)
  parseDepth: 12, // maximum nesting (07 §7.3)
  projectDocuments: 20,

  text: {
    key: { recommended: 24, max: 80 },
    label: { recommended: 24, max: 80 },
    description: { recommended: 200, max: 400 },
    title: { recommended: 60, max: 120 },
    body: { recommended: 400, max: 1_000 },
    metaTitle: { recommended: 120, max: 240 },
    metaNotes: { recommended: 1_000, max: 2_000 },
    relation: { recommended: 24, max: 48 },
  },

  // theme map
  gridCols: 10,
  gridRows: 10,
  slots: 60,
  slotTypes: 12,
  links: 80,

  // plot structure
  intervalSets: 4,
  intervalsPerSet: 8,
  intervalsTotal: 24,
  points: 50,
  axisTicks: 50,

  // view — presentation only, clamped not rejected
  slotWidth: { min: 80, max: 480, default: 200 },
  slotHeight: { min: 60, max: 360, default: 120 },
  gapX: { min: 0, max: 160, default: 32 },
  gapY: { min: 0, max: 160, default: 32 },
  padding: { min: 0, max: 96, default: 24 },
  trackHeight: { min: 24, max: 160, default: 56 },
  trackGap: { min: 0, max: 48, default: 8 },
  canvasLength: { min: 320, max: 4_000, default: 960 },

  // export
  exportScale: { min: 1, max: 3, default: 2 },
  exportMaxPx: 8_000,

  // runtime
  undoDepth: 50,
  textMetricCacheEntries: 2_000,
  localStorageBytes: 2_097_152,
  parseTimeoutMs: 2_000,
} as const;

/** A text bound: what the counter suggests, and what the validator enforces. */
export type TextLimit = (typeof LIMITS)['text'][keyof (typeof LIMITS)['text']];

/** Which text bound applies to a field. */
export type TextLimitName = keyof (typeof LIMITS)['text'];

/** A clamped `view` range. Out-of-range values are clamped, never rejected (`07 §7.1`). */
export type ClampRange = {
  readonly min: number;
  readonly max: number;
  readonly default: number;
};
