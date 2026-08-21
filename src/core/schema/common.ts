/**
 * Shared across both kinds (`01 §1.3`, `01 §1.4`, `01 §1.1`). TypeBox authors the format;
 * types are `Type.Static<typeof T>` (DR-031).
 */
import { Type, type Static, type TSchema } from 'typebox';
import { LIMITS } from '../limits.js';

/** The single absurdity cap, on every string, everywhere (DR-036). */
export const TEXT_MAX = LIMITS.text.max;

/**
 * Loose key grammar (`01 §1.3`): non-empty, no control characters, no leading or trailing
 * whitespace. NFC normalization and case-fold collision have no 2020-12 expression and
 * stay out of contract (DR-032, DR-005) — enforced in-app, not here.
 */
export const KEY_PATTERN =
  '^[^\\s\\x00-\\x1F\\x7F-\\x9F]([^\\x00-\\x1F\\x7F-\\x9F]*[^\\s\\x00-\\x1F\\x7F-\\x9F])?$';

/** A frame or reference key: the loose grammar, within the absurdity cap. */
export const Key = Type.String({
  pattern: KEY_PATTERN,
  minLength: 1,
  maxLength: TEXT_MAX,
});
export type Key = Static<typeof Key>;

/**
 * Two keys in one collection differing only by case collide (DR-005). Cross-field — no
 * 2020-12 expression exists for it, so it is a plain function for `validate/keyIndex.ts`
 * to call, not a schema constraint.
 */
export function foldKey(key: string): string {
  return key.toLowerCase();
}

/** A kebab-case string enum, emitted as `{ type: 'string', enum: [...] }` (`01 §1.1`). */
export function Enum<const T extends readonly string[]>(values: T) {
  return Type.Unsafe<T[number]>({ type: 'string', enum: values as unknown as string[] });
}

/**
 * Identity, `label`, and `icon` — a frame entry minus its position, which is kind-dependent
 * (DR-043). Spread into an object alongside `at` and closed with
 * `additionalProperties: false` by the caller.
 */
export const frameEntryFields = {
  label: Type.Optional(Type.String({ maxLength: TEXT_MAX })),
  icon: Type.Optional(Type.String({ maxLength: TEXT_MAX })),
};

/** `01 §1.4`. Both fields optional; an empty entry is legal. */
export const DataEntry = Type.Object(
  {
    title: Type.Optional(Type.String({ maxLength: TEXT_MAX })),
    body: Type.Optional(Type.String({ maxLength: TEXT_MAX })),
  },
  { additionalProperties: false },
);
export type DataEntry = Static<typeof DataEntry>;

/** `01 §1.1`. All fields optional; timestamps are strings, `format: date-time` (DR-032). */
export const Meta = Type.Object(
  {
    title: Type.Optional(Type.String({ maxLength: TEXT_MAX })),
    author: Type.Optional(Type.String({ maxLength: TEXT_MAX })),
    locale: Type.Optional(Type.String({ maxLength: TEXT_MAX })),
    notes: Type.Optional(Type.String({ maxLength: TEXT_MAX })),
    createdAt: Type.Optional(Type.String({ format: 'date-time' })),
    updatedAt: Type.Optional(Type.String({ format: 'date-time' })),
  },
  { additionalProperties: false },
);
export type Meta = Static<typeof Meta>;

/** A self-asserted count in `integrity` — filled entries only, never negative. */
export const Count = Type.Integer({ minimum: 0 });

/** `dataEntryCount` is the one `integrity` field shared by both kinds (`01 §1.1`). */
export const dataEntryCountField = Type.Optional(Count);

/**
 * A fixed-length tuple as 2020-12 `prefixItems` — TypeBox's own `Type.Tuple` still emits
 * the draft-07 `items`-array form, which Ajv2020 rejects outright.
 */
export function Tuple<T extends TSchema[]>(
  items: readonly [...T],
  options?: { uniqueItems?: boolean },
) {
  return Type.Unsafe<{ [K in keyof T]: Static<T[K]> }>({
    type: 'array',
    prefixItems: items,
    items: false,
    minItems: items.length,
    maxItems: items.length,
    ...options,
  });
}

/**
 * An author-keyed map with no key vocabulary of its own (`data`, DR-037) — every value
 * validated uniformly by `additionalProperties`, not `patternProperties`. `Type.Record`
 * always emits `patternProperties`, which editor completion supports less reliably than an
 * `additionalProperties` schema, and which leaves a key that fails the pattern completely
 * unvalidated.
 */
export function OpenRecord<T extends TSchema>(value: T) {
  return Type.Unsafe<Record<string, Static<T>>>({
    type: 'object',
    additionalProperties: value,
  });
}
