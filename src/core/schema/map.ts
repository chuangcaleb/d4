/**
 * `map` (`02`): the spatial kind (DR-040). One self-contained artifact — `kind` pinned by
 * `const`, no discriminated union, no `document.ts` (DR-041).
 */
import { Type, type Static } from 'typebox';
import { LIMITS } from '../limits.js';
import {
  Count,
  DataEntry,
  Key,
  Meta,
  OpenRecord,
  Tuple,
  dataEntryCountField,
  frameEntryFields,
} from './common.js';
import { MapView } from './view.js';

const Coordinate = Type.Integer({ minimum: 1, maximum: 10 });

/** `02 §2.1`. Identity, `label`, `icon`, and position (DR-043). */
export const Node = Type.Object(
  { ...frameEntryFields, at: Tuple([Coordinate, Coordinate]) },
  { additionalProperties: false },
);
export type Node = Static<typeof Node>;

/** Identity-keyed by node key (DR-044), bounded at `LIMITS.nodes`. */
export const Nodes = Type.Record(Key, Node, {
  additionalProperties: false,
  maxProperties: LIMITS.nodes,
});
export type Nodes = Static<typeof Nodes>;

/**
 * An unordered pair of node keys, nothing else (DR-043). Inner `uniqueItems` makes
 * `[a, a]` unrepresentable; a reversed duplicate has no 2020-12 comparator (`02 §2.1`).
 */
export const Edge = Tuple([Key, Key], { uniqueItems: true });
export type Edge = Static<typeof Edge>;

/** A list — an edge has no identity to key on (DR-043). Outer `uniqueItems` rejects an
 * exact duplicate pair. */
export const Edges = Type.Array(Edge, { maxItems: LIMITS.edges, uniqueItems: true });
export type Edges = Static<typeof Edges>;

/** `02 §2.1`. A blank frame — neither key present — has no nodes. */
export const MapFrame = Type.Object(
  { nodes: Type.Optional(Nodes), edges: Type.Optional(Edges) },
  { additionalProperties: false },
);
export type MapFrame = Static<typeof MapFrame>;

/** `01 §1.1`. Self-asserted, filled entries only. */
export const MapIntegrity = Type.Object(
  {
    nodeCount: Type.Optional(Count),
    edgeCount: Type.Optional(Count),
    dataEntryCount: dataEntryCountField,
  },
  { additionalProperties: false },
);
export type MapIntegrity = Static<typeof MapIntegrity>;

/** `02 §2.3`. Keyed by node key; not closed — properties are author-chosen (DR-037). */
export const MapData = OpenRecord(DataEntry);
export type MapData = Static<typeof MapData>;

/** `01 §1.1`, `02`. `kind` stays in the document though this artifact pins it (DR-040). */
export const MapDocument = Type.Object(
  {
    $schema: Type.Optional(Type.String()),
    version: Type.Integer({ minimum: 1 }),
    kind: Type.Literal('map'),
    meta: Type.Optional(Meta),
    integrity: Type.Optional(MapIntegrity),
    preset: Type.Optional(Type.String()),
    frame: Type.Optional(MapFrame),
    view: Type.Optional(MapView),
    data: Type.Optional(MapData),
  },
  { additionalProperties: false },
);
export type MapDocument = Static<typeof MapDocument>;
