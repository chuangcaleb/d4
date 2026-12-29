import { Ajv2020, type ErrorObject } from "ajv/dist/2020.js";
import { isMap, isNode, isScalar, LineCounter, parseDocument, visit } from "yaml";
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

interface FilePosition {
  line: number;
  column: number;
}

/** Problems with the whole file have no line or column. */
export interface TimelineProblem extends Partial<FilePosition> {
  text: string;
}

/** The file is not a valid timeline. The message is written for its author. */
export class TimelineError extends Error {
  override name = "TimelineError";

  constructor(
    readonly problems: TimelineProblem[],
    message = problems.map(textWithPosition).join("\n"),
  ) {
    super(message);
  }
}

function textWithPosition({ text, line, column }: TimelineProblem): string {
  return line === undefined ? text : `line ${line}, column ${column}: ${text}`;
}

/** Describes a problem at `path`, or at `key` inside it. */
type ProblemAt = (path: string[], description: string, key?: string) => TimelineProblem;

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

/** Two resolved positions closer than this are the same position. */
export const SAME_POSITION = 1e-9;

/** Reads a timeline file, checks it, and resolves every position to a number. */
export function readTimeline(source: string): Timeline {
  const { file, problemAt } = parseYaml(source);
  if (!matchesSchema(file)) {
    throw new TimelineError(schemaProblems(matchesSchema.errors ?? [], problemAt));
  }

  const text = new Map(Object.entries(file.data ?? {}));
  const intervals = new Map<string, Interval>();
  const pointReferences = new Set<string>();

  // Every interval must be known before any relative position can be resolved.
  for (const [laneKey, lane] of Object.entries(file.shape)) {
    if (lane.type === "interval") {
      for (const interval of readIntervals(laneKey, lane.entries, text, problemAt)) {
        intervals.set(entryReference(laneKey, interval.key), interval);
      }
    } else {
      for (const key of Object.keys(lane.entries))
        pointReferences.add(entryReference(laneKey, key));
    }
  }

  for (const reference of text.keys()) {
    if (!intervals.has(reference) && !pointReferences.has(reference)) {
      throw new TimelineError([problemAt(["data", reference], `no entry "${reference}" in shape`)]);
    }
  }

  const resolve = (at: number | RelativePosition, path: string[]): number => {
    if (typeof at === "number") return at;
    const [edge, target] = edgeAndTarget(at);
    const interval = intervals.get(target);
    if (!interval) {
      const problem = pointReferences.has(target)
        ? `"${target}" is a point, but must be an interval`
        : `no interval "${target}" in shape`;
      throw new TimelineError([problemAt([...path, edge], problem)]);
    }
    return edge === "center" ? (interval.start + interval.end) / 2 : interval[edge];
  };

  const lanes = Object.entries(file.shape).map(([key, lane]): Lane => {
    const label = lane.label ?? labelFromKey(key);
    if (lane.type === "interval") {
      const entries = readIntervals(key, lane.entries, text, problemAt);
      return { type: "interval", key, label, entries };
    }
    const entries = readPoints(key, lane.entries, text, resolve, problemAt);
    return { type: "point", key, label, entries };
  });

  return { title: file.meta?.title, lanes };
}

function parseYaml(source: string): { file: unknown; problemAt: ProblemAt } {
  const lineCounter = new LineCounter();
  const document = parseDocument(source, { lineCounter });
  if (document.errors.length > 0) {
    throw new TimelineError(
      document.errors.map(({ message, linePos }) => ({
        text: message,
        ...(linePos && { line: linePos[0].line, column: linePos[0].col }),
      })),
      document.errors.map(({ message }) => message).join("\n"),
    );
  }

  const positionOf = (offset: number): FilePosition => {
    const { line, col } = lineCounter.linePos(offset);
    return { line, column: col };
  };

  const nearestKeyPosition = (path: string[]): FilePosition | undefined => {
    let position: FilePosition | undefined;
    let node: unknown = document.contents;
    for (const key of path) {
      const pair = isMap(node) ? node.items.find((item) => keyName(item.key) === key) : undefined;
      if (!pair) break;
      if (isNode(pair.key) && pair.key.range) position = positionOf(pair.key.range[0]);
      node = pair.value;
    }
    return position;
  };

  // YAML reads unquoted text starting with * as an alias, which it reports without a line.
  visit(document, {
    Alias(_key, alias) {
      if (alias.resolve(document)) return;
      if (!alias.range) throw new Error("parsed alias has no range");
      const text = `unknown alias "*${alias.source}". If this is text, put it in quotes`;
      throw new TimelineError([{ text, ...positionOf(alias.range[0]) }]);
    },
  });

  let file: unknown;
  try {
    file = document.toJS();
  } catch (error) {
    throw new TimelineError([{ text: error instanceof Error ? error.message : String(error) }]);
  }

  return {
    file,
    problemAt: (path, description, key) => ({
      text: path.length > 0 ? `${path.join(".")}: ${description}` : description,
      ...nearestKeyPosition(key === undefined ? path : [...path, key]),
    }),
  };
}

/** The name a YAML key has once the file is read, where `1` becomes "1" and `~` becomes "". */
function keyName(key: unknown): string {
  return isScalar(key) ? String(key.value ?? "") : String(key);
}

function readIntervals(
  laneKey: string,
  entries: FileIntervals,
  text: Map<string, string>,
  problemAt: ProblemAt,
): Interval[] {
  const ordered = Object.entries(entries);
  return ordered.map(([key, { at, label }], index) => {
    const path = ["shape", laneKey, "entries", key, "at"];
    const previous = ordered[index - 1];
    if (!previous && at !== 0) {
      throw new TimelineError([problemAt(path, "first interval must start at 0")]);
    }
    if (previous && at <= previous[1].at) {
      throw new TimelineError([
        problemAt(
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
  problemAt: ProblemAt,
): Point[] {
  const points = Object.entries(entries)
    .map(([key, { at, label }]) => ({
      key,
      label: label ?? labelFromKey(key),
      text: text.get(entryReference(laneKey, key)),
      position: resolve(at, ["shape", laneKey, "entries", key, "at"]),
    }))
    .sort((a, b) => a.position - b.position);

  points.forEach((point, index) => {
    const previous = points[index - 1];
    if (previous && point.position - previous.position < SAME_POSITION) {
      const path = ["shape", laneKey, "entries", point.key, "at"];
      throw new TimelineError([problemAt(path, `same position as "${previous.key}"`)]);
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

/** `final_act_begins` becomes "Final Act Begins". Existing capitals are kept. */
function labelFromKey(key: string): string {
  return key
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function schemaProblems(errors: ErrorObject[], problemAt: ProblemAt): TimelineProblem[] {
  return errors
    .filter(({ keyword }) => keyword !== "if" && keyword !== "propertyNames")
    .map((error) =>
      problemAt(
        pathFromPointer(error.instancePath),
        describe(error),
        error.propertyName ?? error.params.additionalProperty,
      ),
    )
    .sort((a, b) => (a.line ?? 0) - (b.line ?? 0) || (a.column ?? 0) - (b.column ?? 0));
}

/** Splits a JSON Pointer, which writes `/` inside a key as `~1` and `~` as `~0`. */
function pathFromPointer(pointer: string): string[] {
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
    case "maxProperties":
      return "must have only one of: start, center, end";
    case "minLength":
      return "must not be empty";
    default:
      return message ?? "is not valid";
  }
}
