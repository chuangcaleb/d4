import { Ajv2020, type ErrorObject } from "ajv/dist/2020.js";
import { parse } from "yaml";
import schema from "./timeline.schema.json";

export interface Interval {
  key: string;
  label: string;
  text?: string;
  start: number;
  end: number;
}

export interface Point {
  key: string;
  label: string;
  text?: string;
  position: number;
}

export type Lane =
  | { type: "interval"; key: string; label: string; entries: Interval[] }
  | { type: "point"; key: string; label: string; entries: Point[] };

export interface Timeline {
  title?: string;
  lanes: Lane[];
}

/** The file is not a valid timeline. The message is written for its author. */
export class TimelineError extends Error {
  override name = "TimelineError";
}

type RelativePosition = { start: string } | { center: string } | { end: string };

type FileLane =
  | { type: "interval"; label?: string; entries: Record<string, { at: number; label?: string }> }
  | {
      type: "point";
      label?: string;
      entries: Record<string, { at: number | RelativePosition; label?: string }>;
    };

/** What the schema guarantees. */
interface TimelineFile {
  version: 1;
  kind: "timeline";
  meta?: { title?: string };
  shape: Record<string, FileLane>;
  data?: Record<string, string>;
}

const matchesSchema = new Ajv2020({ allowUnionTypes: true }).compile<TimelineFile>(schema);

/** Two resolved positions closer than this are the same position. */
const SAME_POSITION = 1e-9;

/** Reads a timeline file, checks it, and resolves every position to a number. */
export function readTimeline(source: string): Timeline {
  const file = parseYaml(source);
  if (!matchesSchema(file)) throw new TimelineError(describe(matchesSchema.errors![0]!));

  const text = new Map(Object.entries(file.data ?? {}));
  const intervals = new Map<string, Interval>();
  const pointKeys = new Set<string>();

  // Every interval must be known before any relative position can be resolved.
  for (const [laneKey, lane] of Object.entries(file.shape)) {
    if (lane.type === "interval") {
      for (const interval of readIntervals(laneKey, lane.entries, text)) {
        intervals.set(`${laneKey}.${interval.key}`, interval);
      }
    } else {
      for (const key of Object.keys(lane.entries)) pointKeys.add(`${laneKey}.${key}`);
    }
  }

  for (const key of text.keys()) {
    if (!intervals.has(key) && !pointKeys.has(key)) {
      throw new TimelineError(`data.${key}: no entry "${key}" in shape`);
    }
  }

  const resolve = (at: number | RelativePosition, path: string): number => {
    if (typeof at === "number") return at;
    const [edge, target] = Object.entries(at)[0] as ["start" | "center" | "end", string];
    const interval = intervals.get(target);
    if (!interval) {
      const problem = pointKeys.has(target)
        ? `"${target}" is a point, but must be an interval`
        : `no interval "${target}" in shape`;
      throw new TimelineError(`${path}.${edge}: ${problem}`);
    }
    return edge === "center" ? (interval.start + interval.end) / 2 : interval[edge];
  };

  const lanes = Object.entries(file.shape).map(([key, lane]): Lane => {
    const label = lane.label ?? labelFromKey(key);
    if (lane.type === "interval") {
      const entries = Object.keys(lane.entries).map((entry) => intervals.get(`${key}.${entry}`)!);
      return { type: "interval", key, label, entries };
    }
    return { type: "point", key, label, entries: readPoints(key, lane.entries, text, resolve) };
  });

  return { title: file.meta?.title, lanes };
}

function parseYaml(source: string): unknown {
  try {
    return parse(source);
  } catch (error) {
    throw new TimelineError(error instanceof Error ? error.message : String(error));
  }
}

function readIntervals(
  laneKey: string,
  entries: Record<string, { at: number; label?: string }>,
  text: Map<string, string>,
): Interval[] {
  const ordered = Object.entries(entries);
  return ordered.map(([key, { at, label }], index) => {
    const previous = ordered[index - 1];
    if (previous && at <= previous[1].at) {
      throw new TimelineError(
        `shape.${laneKey}.entries.${key}.at: must be greater than ${previous[1].at}, ` +
          `where the interval before it ("${previous[0]}") starts`,
      );
    }
    return {
      key,
      label: label ?? labelFromKey(key),
      text: text.get(`${laneKey}.${key}`),
      start: at,
      end: ordered[index + 1]?.[1].at ?? 1,
    };
  });
}

function readPoints(
  laneKey: string,
  entries: Record<string, { at: number | RelativePosition; label?: string }>,
  text: Map<string, string>,
  resolve: (at: number | RelativePosition, path: string) => number,
): Point[] {
  const points = Object.entries(entries)
    .map(([key, { at, label }]) => ({
      key,
      label: label ?? labelFromKey(key),
      text: text.get(`${laneKey}.${key}`),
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

/** `final_act_begins` becomes "Final Act Begins". Existing capitals are kept. */
function labelFromKey(key: string): string {
  return key
    .split("_")
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join(" ");
}

function describe(error: ErrorObject): string {
  const path = error.instancePath.slice(1).replaceAll("/", ".");
  return path ? `${path}: ${problem(error)}` : problem(error);
}

function problem({ keyword, params, message, propertyName }: ErrorObject): string {
  if (propertyName !== undefined) {
    const format = params.pattern?.includes("\\.") ? "lane.entry, each made of" : "made of";
    return (
      `bad key "${propertyName}", must be ${format} ` +
      `letters, digits and underscores, starting with a letter`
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
      return "first interval must start at 0";
    default:
      return message ?? "is not valid";
  }
}
