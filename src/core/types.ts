/**
 * The format, as types. Naming follows `CONTEXT.md` §12.1–12.4 exactly — a type here and
 * a term there are the same thing, or one of them is wrong.
 *
 * A document carries three groups: `frame` asserts, `view` draws, `data` says (DR-003).
 * Nothing in `view` can change an assertion, which is why the groups never merge.
 */

/** An entry's identifier, and its drawn name when it has no label. Grammar: `01 §1.3`. */
export type EntryKey = string;

/** Discriminator. Selects the Zod schema and the renderer. */
export type DiagramKind = 'theme-map' | 'plot-structure' | 'project';

export type Meta = {
  readonly title?: string;
  readonly author?: string;
  /** BCP-47. Drives segmentation, collation, and wrapping defaults (`08`). */
  readonly locale?: string;
  readonly notes?: string;
  readonly createdAt?: string;
  readonly updatedAt?: string;
};

/**
 * Self-asserted counts. Generated on export, never required on import; a mismatch is a
 * warning with the delta, which is how a truncated paste announces itself.
 */
export type Integrity = {
  readonly slotCount?: number;
  readonly linkCount?: number;
  readonly intervalSetCount?: number;
  readonly intervalCount?: number;
  readonly pointCount?: number;
  readonly dataEntryCount?: number;
};

/** Fields every slot, interval, and point carries (`01 §1.3`). */
export type FrameEntry = {
  readonly key: EntryKey;
  /** Always overrides `key` for display (DR-004). */
  readonly label?: string;
  /** Authoring guidance. Form help text, never drawn. */
  readonly description?: string;
  /** `false` = never drawn, data or not. Distinct from `view.emptyEntries`. */
  readonly render?: boolean;
  /** Allowlisted name only (`07 §7.4`). */
  readonly icon?: string;
  /** Allowlisted token or `#hex` (`07 §7.4`). */
  readonly color?: string;
};

/** What an entry says. Both fields optional — an empty entry is legal (`01 §1.4`). */
export type DataEntry = {
  /** User content, drawn on the diagram. */
  readonly title?: string;
  /** User content, **never** drawn on the diagram. Popover only. */
  readonly body?: string;
};

/** Keyed by frame key, never an array (DR-019). */
export type EntryMap = Readonly<Record<EntryKey, DataEntry>>;

// ── shared view ────────────────────────────────────────────────────────────────

export type TextOverflow = 'wrap' | 'clip' | 'overflow';
/** The entry exists either way; this is only how it draws. */
export type EmptyEntryPolicy = 'ghost' | 'hide';
export type Background = 'transparent' | 'opaque';

// ── theme map (02) ─────────────────────────────────────────────────────────────

export type SlotShape = 'rect' | 'rounded' | 'pill' | 'diamond';

/** Reusable visual and semantic category. Optional; a typeless slot uses neutral defaults. */
export type SlotType = {
  readonly label?: string;
  readonly color?: string;
  readonly shape?: SlotShape;
};

/** `[col, row]`, 1-indexed, within the grid. */
export type GridCoord = readonly [col: number, row: number];

export type Slot = FrameEntry & {
  /** Key into `frame.slotTypes`. */
  readonly type?: string;
  readonly at: GridCoord;
  /** Declares isolation intentional, silencing `SLOT_UNLINKED`. */
  readonly expectUnlinked?: boolean;
};

export type LinkStyle = 'solid' | 'dashed' | 'dotted';
export type LinkArrow = 'none' | 'forward' | 'back' | 'both';

/** A relation line between two slots, by key, never coordinate (DR-008). */
export type Link = {
  readonly from: EntryKey;
  readonly to: EntryKey;
  /** Free-text token naming what the link means. Used as the line label. */
  readonly relation?: string;
  readonly style?: LinkStyle;
  readonly arrow?: LinkArrow;
  /** Display override of `relation`. */
  readonly label?: string;
};

/** `cols` × `rows` bounds. Sparse; empty cells render as nothing. */
export type Grid = { readonly cols: number; readonly rows: number };

export type ThemeMapFrame = {
  readonly grid: Grid;
  readonly slotTypes?: Readonly<Record<string, SlotType>>;
  readonly slots: readonly Slot[];
  readonly links?: readonly Link[];
};

export type ThemeMapView = {
  readonly slotWidth?: number;
  readonly slotHeight?: number;
  readonly gapX?: number;
  readonly gapY?: number;
  readonly padding?: number;
  readonly textOverflow?: TextOverflow;
  readonly emptyEntries?: EmptyEntryPolicy;
  readonly background?: Background;
};

/** Keys must exist in `frame.slots`. */
export type ThemeMapData = EntryMap;

// ── plot structure (03) ────────────────────────────────────────────────────────

/** The order narrative time runs — an assertion, not a display choice (`08 §8.5`). */
export type AxisDirection = 'ltr' | 'rtl';

/** The normalized `0 → 1` line everything is positioned on. */
export type Axis = {
  readonly direction?: AxisDirection;
  /** Optional gridlines, each in `[0,1]`, sorted and deduped on parse. */
  readonly ticks?: readonly number[];
};

/** `complete` must tile the axis exactly (DR-011). */
export type Coverage = 'complete' | 'sparse';

/** One span. `[start, end]`, both in `[0,1]`. */
export type IntervalRange = readonly [start: number, end: number];

export type Interval = FrameEntry & { readonly range: IntervalRange };

/** A named collection of intervals partitioning the axis. */
export type IntervalSet = FrameEntry & {
  readonly coverage?: Coverage;
  readonly intervals: readonly Interval[];
};

/**
 * `0.375` resolves to itself; the symbolic forms resolve against an interval, so retiming
 * a set moves every dependent point (DR-009).
 */
export type PositionExpr =
  | number
  | { readonly after: EntryKey }
  | { readonly before: EntryKey }
  | { readonly center: EntryKey };

export type Point = FrameEntry & {
  readonly at: PositionExpr;
  /**
   * What `at` evaluates to. Computed at validation, the only position a renderer reads,
   * and never serialized. Absent means unresolvable — never a silent fallback to `0`.
   */
  readonly resolvedAt?: number;
};

export type PlotFrame = {
  readonly axis?: Axis;
  readonly intervalSets?: readonly IntervalSet[];
  readonly points?: readonly Point[];
};

export type Orientation = 'auto' | 'horizontal' | 'vertical';
/** Which side of the axis point labels occupy. */
export type PointRail = 'leading' | 'trailing';
export type TickFormat = 'percent' | 'decimal' | 'none';

/** What an author may ask for. `auto` degrades down the ladder as space runs out. */
export type LabelDensityChoice = 'auto' | 'full' | 'short' | 'markers';
/** A rung of the ladder — what layout actually resolved to (`06 §6.5`). */
export type LabelDensity = 'full' | 'short' | 'markers' | 'markers+legend';

export type PlotView = {
  readonly orientation?: Orientation;
  readonly pointRail?: PointRail;
  readonly trackHeight?: number;
  readonly trackGap?: number;
  readonly canvasLength?: number;
  /** `null` = derived from tracks. */
  readonly canvasBreadth?: number | null;
  readonly labelDensity?: LabelDensityChoice;
  readonly textOverflow?: TextOverflow;
  readonly tickFormat?: TickFormat;
  readonly emptyEntries?: EmptyEntryPolicy;
  readonly background?: Background;
};

/**
 * Two sub-maps for legibility, not uniqueness — keys are unique across both, so an
 * interval and a point may not share one (`03 §3.3`).
 */
export type PlotData = {
  readonly intervals?: EntryMap;
  readonly points?: EntryMap;
};

// ── documents (01) ─────────────────────────────────────────────────────────────

/** Unknown top-level keys: a warning, preserved verbatim so a round-trip loses nothing. */
export type UnknownKeys = Readonly<Record<string, unknown>>;

type DocumentBase = {
  /** Format version integer. Not a document identity — there is no document id (DR-007). */
  readonly version: number;
  readonly meta?: Meta;
  readonly integrity?: Integrity;
  readonly unknownKeys?: UnknownKeys;
};

export type ThemeMapDocument = DocumentBase & {
  readonly kind: 'theme-map';
  readonly frame: ThemeMapFrame;
  readonly view?: ThemeMapView;
  readonly data?: ThemeMapData;
};

export type PlotDocument = DocumentBase & {
  readonly kind: 'plot-structure';
  readonly frame: PlotFrame;
  readonly view?: PlotView;
  readonly data?: PlotData;
};

/** One complete portable config. One document = one diagram. */
export type Document = ThemeMapDocument | PlotDocument;

/**
 * Holds several documents in one file. Never required for portability: exporting one
 * document strips the wrapper (`01 §1.5`).
 */
export type ProjectFile = {
  readonly version: number;
  readonly kind: 'project';
  readonly meta?: Meta;
  readonly documents: readonly Document[];
  readonly unknownKeys?: UnknownKeys;
};

/** Anything the parser may hand back. */
export type ParsedFile = Document | ProjectFile;

export type Frame = ThemeMapFrame | PlotFrame;
export type View = ThemeMapView | PlotView;
export type Data = ThemeMapData | PlotData;

// ── diagnostics (04) ───────────────────────────────────────────────────────────

export type Severity = 'error' | 'warning' | 'info';

/** What a diagnostic highlights. Every error must have one, or it is a warning. */
export type DiagnosticTarget =
  | { readonly kind: 'slot'; readonly key: EntryKey }
  | { readonly kind: 'link'; readonly from: EntryKey; readonly to: EntryKey }
  | { readonly kind: 'interval'; readonly key: EntryKey }
  | { readonly kind: 'set'; readonly key: EntryKey }
  | { readonly kind: 'point'; readonly key: EntryKey }
  | { readonly kind: 'axisRange'; readonly from: number; readonly to: number };

/** A quick fix: a pure document-to-document rewrite the user can apply (`04 §4.5`). */
export type DiagnosticFix = {
  readonly label: string;
  readonly apply: (document: Document) => Document;
};

/** One finding. Rendering never hard-fails on one (DR-012). */
export type Diagnostic = {
  /** Stable, e.g. `SET_GAP`. Registry: `04 §4.3`. */
  readonly code: string;
  readonly severity: Severity;
  /** Localized. */
  readonly message: string;
  /** Machine path: `['frame','intervalSets',1,'intervals',2]`. */
  readonly path: readonly (string | number)[];
  /** Dotted path, for display. */
  readonly pointer: string;
  readonly target?: DiagnosticTarget;
  readonly fix?: DiagnosticFix;
};

/** What the pipeline returns: the document it could build, and everything wrong with it. */
export type ValidationResult = {
  readonly document: Document;
  readonly diagnostics: readonly Diagnostic[];
};
