import { Ajv2020, type ErrorObject } from "ajv/dist/2020.js";
import { ParseError } from "toml-eslint-parser";
import { findPreset, presets } from "./presets/presets";
import schema from "./timeline.schema.json";
import { parseToml, type ParsedToml, type SourceLocation } from "./toml";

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

export interface SourceError extends Partial<SourceLocation> {
  text: string;
}

/** The file is not a valid timeline. The message is written for its author. */
export class TimelineError extends Error {
  override name = "TimelineError";

  constructor(readonly errors: SourceError[]) {
    super(errors.map(textWithLocation).join("\n"));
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

type FileShape = Record<string, FileLane>;

/** What the schema guarantees. */
type TimelineFile = {
  version: 1;
  kind: "timeline";
  meta?: { title?: string };
  data?: Record<string, Record<string, string>>;
} & ({ shape: FileShape; preset?: never } | { preset: string; shape?: never });

const matchesSchema = new Ajv2020({
  allErrors: true,
  allowUnionTypes: true,
  verbose: true,
}).compile<TimelineFile>(schema);

const NOT_BLANK = schema.$defs.label.pattern;
const PRESET_ID = schema.properties.preset.pattern;

/** Two resolved positions closer than this are the same position. */
export const SAME_POSITION = 1e-9;

/** Reads a timeline file, checks it, and resolves every position to a number. */
export function readTimeline(source: string): Timeline {
  const { file, errorAt } = parseFile(source);
  if (!matchesSchema(file)) {
    throw new TimelineError(schemaErrors(matchesSchema.errors ?? [], errorAt));
  }

  const shape = file.shape ?? presetShape(file.preset, errorAt);
  const shapeName = file.shape ? "shape" : `preset "${file.preset}"`;
  const errors: SourceError[] = [];
  const intervals = new Map<string, Interval>();
  const intervalsInBrokenLanes = new Set<string>();
  const pointReferences = new Set<string>();

  // Every interval must be known before any relative position can be resolved.
  for (const [laneKey, lane] of Object.entries(shape)) {
    if (lane.type === "point") {
      for (const key of Object.keys(lane.entries))
        pointReferences.add(entryReference(laneKey, key));
      continue;
    }
    const laneErrors = intervalErrors(laneKey, lane.entries, errorAt);
    errors.push(...laneErrors);
    for (const interval of readIntervals(lane.entries, file.data?.[laneKey])) {
      const reference = entryReference(laneKey, interval.key);
      intervals.set(reference, interval);
      if (laneErrors.length > 0) intervalsInBrokenLanes.add(reference);
    }
  }

  for (const [laneKey, texts] of Object.entries(file.data ?? {})) {
    for (const key of Object.keys(texts)) {
      if (shape[laneKey]?.entries[key]) continue;
      const reference = entryReference(laneKey, key);
      errors.push(errorAt(["data", laneKey, key], `no entry "${reference}" in ${shapeName}`));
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

  const lanes = Object.entries(shape).map(([key, lane]): Lane => {
    const label = lane.label ?? labelFromKey(key);
    if (lane.type === "interval") {
      return {
        type: "interval",
        key,
        label,
        entries: readIntervals(lane.entries, file.data?.[key]),
      };
    }
    const entries = readPoints(key, lane.entries, file.data?.[key], resolve);
    errors.push(...samePositionErrors(key, entries, errorAt));
    return { type: "point", key, label, entries };
  });

  if (errors.length > 0) throw new TimelineError(inFileOrder(errors));
  return { title: file.meta?.title, lanes: lanesToShow(lanes) };
}

function presetShape(id: string, errorAt: ErrorAt): FileShape {
  const preset = findPreset(id);
  if (!preset) throw new TimelineError([errorAt(["preset"], describeUnknownPreset(id))]);
  const file: unknown = {
    version: 1,
    kind: "timeline",
    ...parseToml(preset.shapeSource).table,
  };
  if (!matchesSchema(file) || !file.shape) throw new Error(`preset "${id}" has no valid shape`);
  return file.shape;
}

function describeUnknownPreset(id: string): string {
  const [name, version] = id.split("@");
  return presets.some((preset) => preset.name === name)
    ? `no version ${version} of "${name}"`
    : `no preset "${name}"`;
}

function lanesToShow(lanes: Lane[]): Lane[] {
  const withData = lanes.filter((lane) => lane.entries.some((entry) => entry.text !== undefined));
  return withData.length > 0 ? withData : lanes;
}

function parseFile(source: string): { file: unknown; errorAt: ErrorAt } {
  const { table, firstLocations } = parseOrThrow(source);
  return {
    file: table,
    errorAt: (path, description, childKey) => ({
      text: path.length > 0 ? `${path.join(".")}: ${description}` : description,
      ...firstLocations.get(JSON.stringify(childKey === undefined ? path : [...path, childKey])),
    }),
  };
}

function parseOrThrow(source: string): ParsedToml {
  try {
    return parseToml(source);
  } catch (error) {
    if (!(error instanceof ParseError)) throw error;
    const { message, lineNumber, column } = error;
    throw new TimelineError([{ text: message, line: lineNumber, column: column + 1 }]);
  }
}

function readIntervals(
  entries: FileIntervals,
  texts: Record<string, string> | undefined,
): Interval[] {
  const ordered = Object.entries(entries);
  return ordered.map(([key, { at, label }], index) => ({
    key,
    label: label ?? labelFromKey(key),
    text: texts?.[key],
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
  texts: Record<string, string> | undefined,
  resolve: (at: number | RelativePosition, path: string[]) => number | undefined,
): Point[] {
  return Object.entries(entries)
    .flatMap(([key, { at, label }]) => {
      const position = resolve(at, pathToAt(laneKey, key));
      if (position === undefined) return [];
      return {
        key,
        label: label ?? labelFromKey(key),
        text: texts?.[key],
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
      .filter(
        ({ keyword, schemaPath }) =>
          keyword !== "if" && keyword !== "propertyNames" && !schemaPath.startsWith("#/anyOf/"),
      )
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
  const { keyword, params, message, propertyName } = error;
  if (propertyName !== undefined) {
    return (
      `bad key "${propertyName}", must be made of ` +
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
      if (params.pattern === PRESET_ID) return "must look like name@version";
      return `must name an entry as lane.entry`;
    case "minProperties":
      return "must not be empty";
    case "anyOf":
      return 'missing "shape" or "preset"';
    case "false schema":
      return `can't be used together with "shape"`;
    case "not":
      return "must have only one of: start, center, end";
    default:
      return message ?? "is not valid";
  }
}
