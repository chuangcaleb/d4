import { Ajv2020, type ErrorObject } from "ajv/dist/2020.js";
import { LineCounter, parseDocument, visit } from "yaml";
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

/** The file is not a valid timeline. The message is written for its author. */
export class TimelineError extends Error {
  override name = "TimelineError";
}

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

const matchesSchema = new Ajv2020({ allowUnionTypes: true, verbose: true }).compile<TimelineFile>(
  schema,
);

const FIRST_INTERVAL_NOT_AT_0 = "first interval must start at 0";

/** Two resolved positions closer than this are the same position. */
export const SAME_POSITION = 1e-9;

/** Reads a timeline file, checks it, and resolves every position to a number. */
export function readTimeline(source: string): Timeline {
  const file = parseYaml(source);
  if (!matchesSchema(file)) {
    const error = matchesSchema.errors?.[0];
    if (!error) throw new Error("schema check failed without an error");
    throw new TimelineError(describe(error));
  }

  const text = new Map(Object.entries(file.data ?? {}));
  const intervals = new Map<string, Interval>();
  const pointReferences = new Set<string>();

  // Every interval must be known before any relative position can be resolved.
  for (const [laneKey, lane] of Object.entries(file.shape)) {
    if (lane.type === "interval") {
      for (const interval of readIntervals(laneKey, lane.entries, text)) {
        intervals.set(entryReference(laneKey, interval.key), interval);
      }
    } else {
      for (const key of Object.keys(lane.entries))
        pointReferences.add(entryReference(laneKey, key));
    }
  }

  for (const reference of text.keys()) {
    if (!intervals.has(reference) && !pointReferences.has(reference)) {
      throw new TimelineError(`data.${reference}: no entry "${reference}" in shape`);
    }
  }

  const resolve = (at: number | RelativePosition, path: string): number => {
    if (typeof at === "number") return at;
    const [edge, target] = edgeAndTarget(at);
    const interval = intervals.get(target);
    if (!interval) {
      const problem = pointReferences.has(target)
        ? `"${target}" is a point, but must be an interval`
        : `no interval "${target}" in shape`;
      throw new TimelineError(`${path}.${edge}: ${problem}`);
    }
    return edge === "center" ? (interval.start + interval.end) / 2 : interval[edge];
  };

  const lanes = Object.entries(file.shape).map(([key, lane]): Lane => {
    const label = lane.label ?? labelFromKey(key);
    if (lane.type === "interval") {
      return { type: "interval", key, label, entries: readIntervals(key, lane.entries, text) };
    }
    return { type: "point", key, label, entries: readPoints(key, lane.entries, text, resolve) };
  });

  return { title: file.meta?.title, lanes };
}

function parseYaml(source: string): unknown {
  const lineCounter = new LineCounter();
  const document = parseDocument(source, { lineCounter });
  if (document.errors[0]) throw new TimelineError(document.errors[0].message);

  // YAML reads unquoted text starting with * as an alias, which it reports without a line.
  visit(document, {
    Alias(_key, alias) {
      if (alias.resolve(document)) return;
      if (!alias.range) throw new Error("parsed alias has no range");
      const { line, col } = lineCounter.linePos(alias.range[0]);
      throw new TimelineError(
        `line ${line}, column ${col}: unknown alias "*${alias.source}". ` +
          `If this is text, put it in quotes`,
      );
    },
  });

  try {
    return document.toJS();
  } catch (error) {
    throw new TimelineError(error instanceof Error ? error.message : String(error));
  }
}

function readIntervals(
  laneKey: string,
  entries: FileIntervals,
  text: Map<string, string>,
): Interval[] {
  const ordered = Object.entries(entries);
  return ordered.map(([key, { at, label }], index) => {
    const previous = ordered[index - 1];
    if (!previous && at !== 0) {
      throw new TimelineError(`shape.${laneKey}.entries.${key}.at: ${FIRST_INTERVAL_NOT_AT_0}`);
    }
    if (previous && at <= previous[1].at) {
      throw new TimelineError(
        `shape.${laneKey}.entries.${key}.at: must be greater than ${previous[1].at}, ` +
          `where the interval before it ("${previous[0]}") starts`,
      );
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
  resolve: (at: number | RelativePosition, path: string) => number,
): Point[] {
  const points = Object.entries(entries)
    .map(([key, { at, label }]) => ({
      key,
      label: label ?? labelFromKey(key),
      text: text.get(entryReference(laneKey, key)),
      position: resolve(at, `shape.${laneKey}.entries.${key}.at`),
    }))
    .sort((a, b) => a.position - b.position);

  points.forEach((point, index) => {
    const previous = points[index - 1];
    if (previous && point.position - previous.position < SAME_POSITION) {
      throw new TimelineError(
        `shape.${laneKey}.entries.${point.key}.at: same position as "${previous.key}"`,
      );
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

function describe(error: ErrorObject): string {
  let path = error.instancePath.slice(1).replaceAll("/", ".");
  // A failed "not" is reported on a whole lane's entries; point at the first one instead.
  if (error.keyword === "not") {
    if (typeof error.data !== "object" || !error.data) throw new Error("lane has no entries");
    path += `.${Object.keys(error.data)[0]}.at`;
  }
  return path ? `${path}: ${problem(error)}` : problem(error);
}

function problem({
  keyword,
  params,
  message,
  propertyName,
  data,
  instancePath,
}: ErrorObject): string {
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
    case "not":
      return FIRST_INTERVAL_NOT_AT_0;
    default:
      return message ?? "is not valid";
  }
}
