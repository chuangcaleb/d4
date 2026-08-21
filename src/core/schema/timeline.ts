/**
 * `timeline` (`03`): the temporal kind (DR-040). One self-contained artifact — `kind`
 * pinned by `const`, no discriminated union, no `document.ts` (DR-041).
 */
import { Type, type Static } from 'typebox';
import { LIMITS } from '../limits.js';
import {
  Count,
  DataEntry,
  Key,
  Meta,
  OpenRecord,
  TEXT_MAX,
  dataEntryCountField,
  frameEntryFields,
} from './common.js';
import { TimelineView } from './view.js';

/** `03 §3.1.2`. Only a point may carry a symbolic position — an interval's `at` is always
 * a literal (DR-044). */
export const PositionExpr = Type.Union([
  Type.Number({ minimum: 0, maximum: 1 }),
  Type.Object({ after: Key }, { additionalProperties: false }),
  Type.Object({ before: Key }, { additionalProperties: false }),
  Type.Object({ center: Key }, { additionalProperties: false }),
]);
export type PositionExpr = Static<typeof PositionExpr>;

/** `03 §3.1.1`. Declares only where it starts; `at` is always a literal, `[0, 1)`. */
export const Interval = Type.Object(
  { ...frameEntryFields, at: Type.Number({ minimum: 0, exclusiveMaximum: 1 }) },
  { additionalProperties: false },
);
export type Interval = Static<typeof Interval>;

/** Identity-keyed by interval key (DR-044). `minProperties: 1` — `SET_EMPTY` is a warning,
 * not a refusal (DR-039), but the contract states every rule it can express (`03 §3.1.3`). */
export const Intervals = Type.Record(Key, Interval, {
  additionalProperties: false,
  minProperties: 1,
  maxProperties: LIMITS.intervalsPerSet,
});
export type Intervals = Static<typeof Intervals>;

/** `03 §3.1`. Anonymous — nothing references a set (DR-044). */
export const IntervalSet = Type.Object(
  { label: Type.Optional(Type.String({ maxLength: TEXT_MAX })), intervals: Intervals },
  { additionalProperties: false },
);
export type IntervalSet = Static<typeof IntervalSet>;

/**
 * A list — stacking order is semantic, JSON member order is not (DR-044).
 * `LIMITS.intervalsTotal` has no 2020-12 expression — summing `intervals` across array
 * items is unavailable — and stays a cross-field check outside this schema.
 */
export const IntervalSets = Type.Array(IntervalSet, { maxItems: LIMITS.intervalSets });
export type IntervalSets = Static<typeof IntervalSets>;

/** `03 §3.1`. Identity, `label`, `icon`, and a literal-or-symbolic position. */
export const Point = Type.Object(
  { ...frameEntryFields, at: PositionExpr },
  { additionalProperties: false },
);
export type Point = Static<typeof Point>;

/** Identity-keyed by point key (DR-044), bounded at `LIMITS.points`. */
export const Points = Type.Record(Key, Point, {
  additionalProperties: false,
  maxProperties: LIMITS.points,
});
export type Points = Static<typeof Points>;

/** `03 §3.1`. A blank frame — neither key present — has neither. */
export const TimelineFrame = Type.Object(
  { intervalSets: Type.Optional(IntervalSets), points: Type.Optional(Points) },
  { additionalProperties: false },
);
export type TimelineFrame = Static<typeof TimelineFrame>;

/** `01 §1.1`. Self-asserted, filled entries only. */
export const TimelineIntegrity = Type.Object(
  {
    intervalSetCount: Type.Optional(Count),
    intervalCount: Type.Optional(Count),
    pointCount: Type.Optional(Count),
    dataEntryCount: dataEntryCountField,
  },
  { additionalProperties: false },
);
export type TimelineIntegrity = Static<typeof TimelineIntegrity>;

/** `03 §3.3`. Keyed by interval or point key; not closed — properties are author-chosen
 * (DR-037). */
export const TimelineData = OpenRecord(DataEntry);
export type TimelineData = Static<typeof TimelineData>;

/** `01 §1.1`, `03`. `kind` stays in the document though this artifact pins it (DR-040). */
export const TimelineDocument = Type.Object(
  {
    $schema: Type.Optional(Type.String()),
    version: Type.Integer({ minimum: 1 }),
    kind: Type.Literal('timeline'),
    meta: Type.Optional(Meta),
    integrity: Type.Optional(TimelineIntegrity),
    preset: Type.Optional(Type.String()),
    frame: Type.Optional(TimelineFrame),
    view: Type.Optional(TimelineView),
    data: Type.Optional(TimelineData),
  },
  { additionalProperties: false },
);
export type TimelineDocument = Static<typeof TimelineDocument>;
