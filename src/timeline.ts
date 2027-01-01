import { Ajv2020, type ErrorObject } from "ajv/dist/2020.js";
import {
  isAlias,
  isMap,
  isNode,
  isPair,
  isScalar,
  LineCounter,
  parseDocument,
  stringify,
  visit,
  type Document,
  type Node,
} from "yaml";
import schema from "./timeline.schema.json";

interface EntryBase {
  key: string;
  label: string;
  text?: string | undefined;
}

export interface Interval extends EntryBase {
  start: number;
  end: number;
}

export interface Point extends EntryBase {
  position: number;
}

export type Entry = Interval | Point;

export type Lane =
  | { type: "interval"; key: string; label: string; entries: Interval[] }
  | { type: "point"; key: string; label: string; entries: Point[] };

export interface Timeline {
  title?: string | undefined;
  lanes: Lane[];
}

interface SourceLocation {
  line: number;
  column: number;
}

export interface SourceError extends Partial<SourceLocation> {
  text: string;
}

/** The file is not a valid timeline. The message is written for its author. */
export class TimelineError extends Error {
  override name = "TimelineError";

  constructor(
    readonly errors: SourceError[],
    readonly hint?: string,
  ) {
    super([...errors.map(textWithLocation), ...(hint ? [hint] : [])].join("\n"));
  }
}

function textWithLocation({ text, line, column }: SourceError): string {
  return line === undefined ? text : `line ${line}, column ${column}: ${text}`;
}

type ErrorAt = (path: string[], description: string, childKey?: string) => SourceError;

type RelativePosition = { start: string } | { center: string } | { end: string };

type FileIntervals = Record<string, { at: number; label?: string }>;
type FilePoints = Record<string, { at: number | RelativePosition; label?: string }>;

type FileLane =
  | { type: "interval"; label?: string; entries: FileIntervals }
  | { type: "point"; label?: string; entries: FilePoints };

/** What the schema guarantees. */
interface TimelineFile {
  version: 1;
  kind: "timeline";
  meta?: { title?: string };
  shape: Record<string, FileLane>;
  data?: Record<string, string>;
}

const matchesSchema = new Ajv2020({
  allErrors: true,
  allowUnionTypes: true,
  verbose: true,
}).compile<TimelineFile>(schema);

const NOT_BLANK = schema.$defs.label.pattern;

const QUOTES_HINT = "If this is text, put it in quotes or use |-";

const SECOND_DOCUMENT = "a second YAML document starts here, but a file holds only one timeline";

/** Two resolved positions closer than this are the same position. */
export const SAME_POSITION = 1e-9;

/** Reads a timeline file, checks it, and resolves every position to a number. */
export function readTimeline(source: string): Timeline {
  const { file, errorAt } = parseYaml(source);
  if (!matchesSchema(file)) {
    throw new TimelineError(schemaErrors(matchesSchema.errors ?? [], errorAt));
  }

  const errors: SourceError[] = [];
  const text = new Map(Object.entries(file.data ?? {}));
  const intervals = new Map<string, Interval>();
  const intervalsInBrokenLanes = new Set<string>();
  const pointReferences = new Set<string>();

  // Every interval must be known before any relative position can be resolved.
  for (const [laneKey, lane] of Object.entries(file.shape)) {
    if (lane.type === "point") {
      for (const key of Object.keys(lane.entries))
        pointReferences.add(entryReference(laneKey, key));
      continue;
    }
    const laneErrors = intervalErrors(laneKey, lane.entries, errorAt);
    errors.push(...laneErrors);
    for (const interval of readIntervals(laneKey, lane.entries, text)) {
      const reference = entryReference(laneKey, interval.key);
      intervals.set(reference, interval);
      if (laneErrors.length > 0) intervalsInBrokenLanes.add(reference);
    }
  }

  for (const reference of text.keys()) {
    if (!intervals.has(reference) && !pointReferences.has(reference)) {
      errors.push(errorAt(["data", reference], `no entry "${reference}" in shape`));
    }
  }

  /** Undefined when another error has to be fixed before the position is known. */
  const resolve = (at: number | RelativePosition, path: string[]): number | undefined => {
    if (typeof at === "number") return at;
    const [edge, target] = edgeAndTarget(at);
    const interval = intervals.get(target);
    if (!interval) {
      const description = pointReferences.has(target)
        ? `"${target}" is a point, but must be an interval`
        : `no interval "${target}" in shape`;
      errors.push(errorAt([...path, edge], description));
      return undefined;
    }
    if (intervalsInBrokenLanes.has(target)) return undefined;
    return edge === "center" ? (interval.start + interval.end) / 2 : interval[edge];
  };

  const lanes = Object.entries(file.shape).map(([key, lane]): Lane => {
    const label = lane.label ?? labelFromKey(key);
    if (lane.type === "interval") {
      return { type: "interval", key, label, entries: readIntervals(key, lane.entries, text) };
    }
    const entries = readPoints(key, lane.entries, text, resolve);
    errors.push(...samePositionErrors(key, entries, errorAt));
    return { type: "point", key, label, entries };
  });

  if (errors.length > 0) throw new TimelineError(inFileOrder(errors));
  return { title: file.meta?.title, lanes };
}

function parseYaml(source: string): { file: unknown; errorAt: ErrorAt } {
  const lineCounter = new LineCounter();
  const document = parseDocument(source, { lineCounter, schema: "core", prettyErrors: false });
  const distinctErrors = new Map(
    document.errors.map((error) => [`${error.pos[0]} ${error.message}`, error]),
  );
  if (distinctErrors.size > 0) {
    throw new TimelineError(
      [...distinctErrors.values()].map(({ code, message, pos }) => {
        const { line, col } = lineCounter.linePos(pos[0]);
        const text = code === "MULTIPLE_DOCS" ? SECOND_DOCUMENT : message;
        return { text, line, column: col };
      }),
      QUOTES_HINT,
    );
  }

  const locationOf = (key: unknown): SourceLocation | undefined => {
    if (!isNode(key) || !key.range) return undefined;
    const { line, col } = lineCounter.linePos(key.range[0]);
    return { line, column: col };
  };

  const unsupported = unsupportedFeatureErrors(document, locationOf);
  if (unsupported.length > 0) {
    throw new TimelineError(unsupported, QUOTES_HINT);
  }

  const nearestKeyLocation = (path: string[]): SourceLocation | undefined => {
    let nearestKey: unknown;
    let node: unknown = document.contents;
    for (const key of path) {
      const pair = isMap(node) ? node.items.find((item) => keyName(item.key) === key) : undefined;
      if (!pair) break;
      nearestKey = pair.key;
      node = pair.value;
    }
    return locationOf(nearestKey);
  };

  return {
    file: document.toJS(),
    errorAt: (path, description, childKey) => ({
      text: textAt(path, description),
      ...nearestKeyLocation(childKey === undefined ? path : [...path, childKey]),
    }),
  };
}

function unsupportedFeatureErrors(
  document: Document.Parsed,
  locationOf: (key: unknown) => SourceLocation | undefined,
): SourceError[] {
  const errors: SourceError[] = [];
  visit(document, {
    Node(_key, node, ancestors) {
      const keys = ancestors.filter(isPair).map(({ key }) => key);
      for (const feature of unsupportedFeatures(node, document)) {
        errors.push({
          text: textAt(keys.map(keyName), `${feature} is not supported`),
          ...locationOf(keys.at(-1)),
        });
      }
    },
  });
  return errors;
}

function unsupportedFeatures(node: Node, document: Document.Parsed): string[] {
  if (isAlias(node)) return [`alias "*${node.source}"`];
  const features: string[] = [];
  if (node.anchor) features.push(`anchor "&${node.anchor}"`);
  if (node.tag) features.push(`tag "${document.directives.tagString(node.tag)}"`);
  return features;
}

function textAt(path: string[], description: string): string {
  return path.length > 0 ? `${path.join(".")}: ${description}` : description;
}

function keyName(key: unknown): string {
  if (isScalar(key)) return String(key.value ?? "");
  return stringify(key, { collectionStyle: "flow", verifyAliasOrder: false }).trim();
}

function readIntervals(
  laneKey: string,
  entries: FileIntervals,
  text: Map<string, string>,
): Interval[] {
  const ordered = Object.entries(entries);
  return ordered.map(([key, { at, label }], index) => ({
    key,
    label: label ?? labelFromKey(key),
    text: text.get(entryReference(laneKey, key)),
    start: at,
    end: ordered[index + 1]?.[1].at ?? 1,
  }));
}

function intervalErrors(laneKey: string, entries: FileIntervals, errorAt: ErrorAt): SourceError[] {
  const [first, ...rest] = Object.entries(entries);
  const errors: SourceError[] = [];
  let previous = first;
  if (first && first[1].at !== 0) {
    errors.push(errorAt(pathToAt(laneKey, first[0]), "first interval must start at 0"));
    // Its start is wrong, so it can't show that the second interval is too early.
    previous = undefined;
  }
  for (const entry of rest) {
    const [key, { at }] = entry;
    if (previous && at <= previous[1].at) {
      errors.push(
        errorAt(
          pathToAt(laneKey, key),
          `must be greater than ${previous[1].at}, ` +
            `where the interval before it ("${previous[0]}") starts`,
        ),
      );
    }
    previous = entry;
  }
  return errors;
}

function readPoints(
  laneKey: string,
  entries: FilePoints,
  text: Map<string, string>,
  resolve: (at: number | RelativePosition, path: string[]) => number | undefined,
): Point[] {
  return Object.entries(entries)
    .flatMap(([key, { at, label }]) => {
      const position = resolve(at, pathToAt(laneKey, key));
      if (position === undefined) return [];
      return {
        key,
        label: label ?? labelFromKey(key),
        text: text.get(entryReference(laneKey, key)),
        position,
      };
    })
    .sort((a, b) => a.position - b.position);
}

function samePositionErrors(laneKey: string, points: Point[], errorAt: ErrorAt): SourceError[] {
  return points.flatMap((point, index) => {
    const previous = points[index - 1];
    if (!previous || point.position - previous.position >= SAME_POSITION) return [];
    return errorAt(pathToAt(laneKey, point.key), `same position as "${previous.key}"`);
  });
}

function edgeAndTarget(at: RelativePosition): ["start" | "center" | "end", string] {
  if ("start" in at) return ["start", at.start];
  if ("center" in at) return ["center", at.center];
  return ["end", at.end];
}

/** How `data` and relative positions name an entry. */
export function entryReference(laneKey: string, key: string): string {
  return `${laneKey}.${key}`;
}

function pathToAt(laneKey: string, key: string): string[] {
  return ["shape", laneKey, "entries", key, "at"];
}

/** `final_act_begins` becomes "Final Act Begins". Existing capitals are kept. */
export function labelFromKey(key: string): string {
  return key
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function schemaErrors(errors: ErrorObject[], errorAt: ErrorAt): SourceError[] {
  return inFileOrder(
    errors
      .filter(({ keyword }) => keyword !== "if" && keyword !== "propertyNames")
      .map((error) =>
        errorAt(
          pathFromJsonPointer(error.instancePath),
          describe(error),
          error.propertyName ?? error.params.additionalProperty,
        ),
      ),
  );
}

function inFileOrder(errors: SourceError[]): SourceError[] {
  return errors.toSorted(
    (a, b) => (a.line ?? 0) - (b.line ?? 0) || (a.column ?? 0) - (b.column ?? 0),
  );
}

function pathFromJsonPointer(pointer: string): string[] {
  return pointer
    .split("/")
    .slice(1)
    .map((key) => key.replaceAll("~1", "/").replaceAll("~0", "~"));
}

function describe(error: ErrorObject): string {
  const { keyword, params, message, propertyName, data, instancePath } = error;
  if (data === null) return instancePath ? "is blank" : "file is empty";
  if (propertyName !== undefined) {
    const format = params.pattern?.includes("\\.") ? "lane.entry, each made of" : "made of";
    return (
      `bad key "${propertyName}", must be ${format} ` +
      `letters (A to Z), digits and underscores, starting with a letter`
    );
  }
  switch (keyword) {
    case "required":
      return `missing "${params.missingProperty}"`;
    case "additionalProperties":
      return `unknown field "${params.additionalProperty}"`;
    case "const":
      return `must be ${JSON.stringify(params.allowedValue)}`;
    case "enum":
      return `must be one of: ${params.allowedValues.join(", ")}`;
    case "type":
      return `must be ${[params.type].flat().join(" or ")}`;
    case "pattern":
      if (params.pattern === NOT_BLANK) return "is blank";
      return `must name an entry as lane.entry`;
    case "minProperties":
      return "must not be empty";
    case "not":
      return "must have only one of: start, center, end";
    default:
      return message ?? "is not valid";
  }
}
