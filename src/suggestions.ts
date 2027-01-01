import { compileSchema } from "json-schema-library";
import { isPair, isScalar, parseDocument, visit } from "yaml";
import { entryReference, labelFromKey } from "./timeline";
import schema from "./timeline.schema.json";

export interface Suggestion {
  kind: "interval" | "point" | "field" | "value";
  text: string;
  detail: string;
  insert?: string;
  cursorInInsert?: number;
}

export interface Suggestions {
  from: number;
  to: number;
  options: Suggestion[];
}

interface Property {
  $ref?: string;
  description?: string;
  type?: string | string[];
  const?: unknown;
  enum?: string[];
  properties?: Record<string, Property>;
}

interface MapSchema extends Property {
  propertyNames?: Property;
}

interface CursorPlace {
  role: "key" | "value";
  mapPath: string[];
  key: string;
  file: unknown;
}

const timelineSchema = compileSchema(schema);
const ENTRY_REFERENCE = "#/$defs/entryReference";
const PLACEHOLDER = "CURSOR_PLACE";

const valueDetails: Record<string, string> = {
  interval: "Stretches of the story",
  point: "Single positions",
};

/** Works while the rest of the source has errors. */
export function suggest(source: string, cursor: number, explicit = false): Suggestions | undefined {
  const lineStart = source.slice(0, cursor).lastIndexOf("\n") + 1;
  const before = source.slice(lineStart, cursor);
  // A comma with no `{` or `:` before it is part of a label.
  const [leading = "", delimiter] = /^\s*(?:.*(\{|:(?= )|(?<=[{:].*),)\s*)?/.exec(before) ?? [];
  const from = lineStart + leading.length;
  if (source[from] === "#") return undefined;
  const to = cursor + (/^[\w.]*/.exec(source.slice(cursor))?.[0].length ?? 0);
  const isKey = delimiter !== ":";
  const isMidKey = isKey && !/^ *(?:[:,}#]|\r?\n|$)/.test(source.slice(to));
  if (isMidKey) return undefined;
  const hasColon = /^ *:/.test(source.slice(to));
  const needsColon = isKey && !hasColon;
  const place = findCursorPlace(
    source.slice(0, from) + PLACEHOLDER + (needsColon ? ":" : "") + source.slice(to),
  );
  if (!place || (place.role === "key") !== isKey) return undefined;

  // Elsewhere an empty line is usually on its way to being indented, which Tab must still do.
  const isEmptyLine = !delimiter && from === cursor;
  const isInData = place.mapPath.join() === "data";
  if (isEmptyLine && !isInData && !explicit) return undefined;

  const options =
    place.role === "key" ? keySuggestions(place, needsColon, !delimiter) : valueSuggestions(place);
  const written = source.slice(from, to);
  const isFinished = options.some(({ text, insert = text }) => insert === written);
  if (options.length === 0 || (isFinished && !explicit)) return undefined;
  return { from, to, options };
}

function findCursorPlace(source: string): CursorPlace | undefined {
  const document = parseDocument(source, { schema: "core", logLevel: "silent" });
  let place: Omit<CursorPlace, "file"> | undefined;
  visit(document, {
    // An alias with no anchor, as in text starting with `*`, can't be converted to JavaScript.
    Alias: () => visit.REMOVE,
    Scalar(role, { value }, ancestors) {
      if (value !== PLACEHOLDER || (role !== "key" && role !== "value")) return;
      const path = ancestors
        .filter(isPair)
        .map(({ key }) => (isScalar(key) ? String(key.value) : ""));
      place = { role, mapPath: path.slice(0, -1), key: path.at(-1) ?? "" };
    },
  });
  return place && { ...place, file: document.toJS() };
}

function keySuggestions(place: CursorPlace, needsColon: boolean, isBlock: boolean): Suggestion[] {
  const map = mapSchema(place);
  const written = Object.keys(valueAt(place.file, place.mapPath) ?? {});
  const isUnwritten = ({ text }: Suggestion) => !written.includes(text);

  if (map?.propertyNames?.$ref === ENTRY_REFERENCE) {
    return entries(place.file)
      .filter(isUnwritten)
      .map((entry) => (needsColon ? { ...entry, insert: `${entry.text}: ` } : entry));
  }

  const properties = map?.properties ?? {};
  const isRelativePosition = Object.values(properties).some(({ $ref }) => $ref === ENTRY_REFERENCE);
  if (isRelativePosition && written.some((key) => key in properties)) return [];
  return Object.entries(properties)
    .map(([name, property]): Suggestion => {
      const field = fieldSuggestion(name, property);
      if (!needsColon) return field;
      if (property.const !== undefined) return { ...field, insert: `${name}: ${property.const}` };
      const startsBlock = isBlock && property.type === "object";
      return { ...field, insert: startsBlock ? `${name}:\n\t` : `${name}: ` };
    })
    .filter(isUnwritten);
}

function valueSuggestions(place: CursorPlace): Suggestion[] {
  const property = mapSchema(place)?.properties?.[place.key];
  if (!property) return [];
  if (property.$ref === ENTRY_REFERENCE) {
    return entries(place.file).filter(({ kind }) => kind === "interval");
  }
  if (property.properties && property.type !== "object") {
    return Object.entries(property.properties).map(([name, edge]) => ({
      ...fieldSuggestion(name, edge),
      insert: `{ ${name}:  }`,
      cursorInInsert: `{ ${name}: `.length,
    }));
  }
  const values = property.enum ?? (property.const === undefined ? [] : [String(property.const)]);
  return values.map((text) => ({ kind: "value", text, detail: valueDetails[text] ?? "" }));
}

function fieldSuggestion(name: string, { description = "" }: Property): Suggestion {
  return { kind: "field", text: name, detail: description };
}

/** Depends on the lane's type, so it needs the file. */
function mapSchema({ mapPath, file }: CursorPlace): MapSchema | undefined {
  const segments = mapPath.map((key) =>
    encodeURIComponent(key.replaceAll("~", "~0").replaceAll("/", "~1")),
  );
  const { node } = timelineSchema.getNode(["#", ...segments].join("/"), file);
  return node?.schema;
}

function entries(file: unknown): Suggestion[] {
  return Object.entries(valueAt(file, ["shape"]) ?? {}).flatMap(([laneKey, lane]) => {
    const kind = valueAt(lane, [])?.type;
    if (kind !== "interval" && kind !== "point") return [];
    return Object.entries(valueAt(lane, ["entries"]) ?? {}).map(([key, entry]) => {
      const label = valueAt(entry, [])?.label;
      return {
        kind,
        text: entryReference(laneKey, key),
        detail: typeof label === "string" ? label : labelFromKey(key),
      };
    });
  });
}

function valueAt(file: unknown, path: string[]): Record<string, unknown> | undefined {
  let value = file;
  for (const key of path) value = isRecord(value) ? value[key] : undefined;
  return isRecord(value) ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
