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

/** One reason the source is not a valid timeline. */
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

const QUOTES_HINT = "If this is text, put it in quotes or use |-";

/** Two resolved positions closer than this are the same position. */
export const SAME_POSITION = 1e-9;

/** Reads a timeline file, checks it, and resolves every position to a number. */
export function readTimeline(source: string): Timeline {
  const { file, errorAt } = parseYaml(source);
  if (!matchesSchema(file)) {
    throw new TimelineError(schemaErrors(matchesSchema.errors ?? [], errorAt));
  }

  const text = new Map(Object.entries(file.data ?? {}));
  const intervals = new Map<string, Interval>();
  const pointReferences = new Set<string>();

  // Every interval must be known before any relative position can be resolved.
  for (const [laneKey, lane] of Object.entries(file.shape)) {
    if (lane.type === "interval") {
      for (const interval of readIntervals(laneKey, lane.entries, text, errorAt)) {
        intervals.set(entryReference(laneKey, interval.key), interval);
      }
    } else {
      for (const key of Object.keys(lane.entries))
        pointReferences.add(entryReference(laneKey, key));
    }
  }

  for (const reference of text.keys()) {
    if (!intervals.has(reference) && !pointReferences.has(reference)) {
      throw new TimelineError([errorAt(["data", reference], `no entry "${reference}" in shape`)]);
    }
  }

  const resolve = (at: number | RelativePosition, path: string[]): number => {
    if (typeof at === "number") return at;
    const [edge, target] = edgeAndTarget(at);
    const interval = intervals.get(target);
    if (!interval) {
      const description = pointReferences.has(target)
        ? `"${target}" is a point, but must be an interval`
        : `no interval "${target}" in shape`;
      throw new TimelineError([errorAt([...path, edge], description)]);
    }
    return edge === "center" ? (interval.start + interval.end) / 2 : interval[edge];
  };

  const lanes = Object.entries(file.shape).map(([key, lane]): Lane => {
    const label = lane.label ?? labelFromKey(key);
    if (lane.type === "interval") {
      const entries = readIntervals(key, lane.entries, text, errorAt);
      return { type: "interval", key, label, entries };
    }
    const entries = readPoints(key, lane.entries, text, resolve, errorAt);
    return { type: "point", key, label, entries };
  });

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
      [...distinctErrors.values()].map(({ message, pos }) => {
        const { line, col } = lineCounter.linePos(pos[0]);
        return { text: message, line, column: col };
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
  errorAt: ErrorAt,
): Interval[] {
  const ordered = Object.entries(entries);
  return ordered.map(([key, { at, label }], index) => {
    const path = pathToAt(laneKey, key);
    const previous = ordered[index - 1];
    if (!previous && at !== 0) {
      throw new TimelineError([errorAt(path, "first interval must start at 0")]);
    }
    if (previous && at <= previous[1].at) {
      throw new TimelineError([
        errorAt(
          path,
          `must be greater than ${previous[1].at}, ` +
            `where the interval before it ("${previous[0]}") starts`,
        ),
      ]);
    }
    return {
      key,
      label: label ?? labelFromKey(key),
      text: text.get(entryReference(laneKey, key)),
      start: at,
      end: ordered[index + 1]?.[1].at ?? 1,
    };
  });
}

function readPoints(
  laneKey: string,
  entries: FilePoints,
  text: Map<string, string>,
  resolve: (at: number | RelativePosition, path: string[]) => number,
  errorAt: ErrorAt,
): Point[] {
  const points = Object.entries(entries)
    .map(([key, { at, label }]) => ({
      key,
      label: label ?? labelFromKey(key),
      text: text.get(entryReference(laneKey, key)),
      position: resolve(at, pathToAt(laneKey, key)),
    }))
    .sort((a, b) => a.position - b.position);

  points.forEach((point, index) => {
    const previous = points[index - 1];
    if (previous && point.position - previous.position < SAME_POSITION) {
      const path = pathToAt(laneKey, point.key);
      throw new TimelineError([errorAt(path, `same position as "${previous.key}"`)]);
    }
  });
  return points;
}

function edgeAndTarget(at: RelativePosition): ["start" | "center" | "end", string] {
  if ("start" in at) return ["start", at.start];
  if ("center" in at) return ["center", at.center];
  return ["end", at.end];
}

/** How `data` and relative positions name an entry. */
function entryReference(laneKey: string, key: string): string {
  return `${laneKey}.${key}`;
}

function pathToAt(laneKey: string, key: string): string[] {
  return ["shape", laneKey, "entries", key, "at"];
}

/** `final_act_begins` becomes "Final Act Begins". Existing capitals are kept. */
function labelFromKey(key: string): string {
  return key
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function schemaErrors(errors: ErrorObject[], errorAt: ErrorAt): SourceError[] {
  return errors
    .filter(({ keyword }) => keyword !== "if" && keyword !== "propertyNames")
    .map((error) =>
      errorAt(
        pathFromJsonPointer(error.instancePath),
        describe(error),
        error.propertyName ?? error.params.additionalProperty,
      ),
    )
    .sort((a, b) => (a.line ?? 0) - (b.line ?? 0) || (a.column ?? 0) - (b.column ?? 0));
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
      return `must name an entry as lane.entry`;
    case "minProperties":
      return "must not be empty";
    case "not":
      return "must have only one of: start, center, end";
    case "minLength":
      return "must not be empty";
    default:
      return message ?? "is not valid";
  }
}
