/**
 * Every bound in the app (`07 §7.1`). Imported, never inlined (`11 §11.2`).
 *
 * Text is bounded by one uniform absurdity cap, in code points, published as `maxLength`
 * and enforced as `TEXT_TOO_LONG` (DR-036). `view` dimensions are rejected out of range,
 * never clamped (DR-045).
 */
export const LIMITS = {
  // document
  docBytes: 262_144, // 256 KiB, pre-parse
  docLines: 20_000, // pre-parse scan (07 §7.2)
  docLineBytes: 65_536, // any single line, pre-parse scan (07 §7.2)
  parseDepth: 12, // maximum nesting (07 §7.3)

  text: { max: 4_096 }, // code points, one uniform cap (DR-036)

  // map — `at` carries `integer, minimum 1, maximum 10` per axis in the contract, which
  // caps a map at 10×10 = 100 cells structurally; no separate canvas cap exists (DR-042)
  nodes: 60,
  edges: 80,

  // timeline
  intervalSets: 4,
  intervalsPerSet: 8,
  intervalsTotal: 24,
  points: 50,
  axisTicks: 50,

  // view — presentation only, rejected out of range, not clamped (DR-045)
  nodeWidth: { min: 80, max: 480, default: 200 },
  nodeHeight: { min: 60, max: 360, default: 120 },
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

/** A `view` numeric bound: rejected outside `[min, max]`, never clamped (DR-045). */
export type ViewRange = {
  readonly min: number;
  readonly max: number;
  readonly default: number;
};
