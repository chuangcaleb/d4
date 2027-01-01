import { compileSchema } from "json-schema-library";
import { isPair, isScalar, parseDocument, visit } from "yaml";
import { entryReference, labelFromKey } from "./timeline";
import schema from "./timeline.schema.json";

export interface Suggestion {
  kind: "interval" | "point" | "field" | "value";
  text: string;
  detail: string;
  /** What to insert when it is more than the text. */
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

interface Slot {
  role: "key" | "value";
  /** Keys from the top of the file to the map that holds the slot. */
  mapPath: string[];
  key: string;
  file: unknown;
}

const timelineSchema = compileSchema(schema);
const ENTRY_REFERENCE = "#/$defs/entryReference";
const PLACEHOLDER = "SUGGESTION_SLOT";

const valueDetails: Record<string, string> = {
  interval: "Stretches of the story",
  point: "Single positions",
};

/** What the author could write at the cursor. Works while the rest of the source has errors. */
export function suggest(source: string, cursor: number, explicit = false): Suggestions | undefined {
  const lineStart = source.lastIndexOf("\n", cursor - 1) + 1;
  const before = source.slice(lineStart, cursor);
  const delimiter = /^.*(?:[{,]|:(?= ))/.exec(before)?.[0].at(-1);
  const leading = /^\s*(?:.*(?:[{,]|:(?= ))\s*)?/.exec(before)?.[0] ?? "";
  const from = lineStart + leading.length;
  const to = cursor + (/^[\w.]*/.exec(source.slice(cursor))?.[0].length ?? 0);
  // An empty line is usually on its way to being indented, which Tab must still do.
  if (!explicit && !delimiter && from === cursor) return undefined;

  const isKey = delimiter !== ":";
  const hasColon = /^ *:/.test(source.slice(to));
  const needsColon = isKey && !hasColon;
  const slot = findSlot(
    source.slice(0, from) + PLACEHOLDER + (needsColon ? ":" : "") + source.slice(to),
  );
  if (!slot || (slot.role === "key") !== isKey) return undefined;

  const options =
    slot.role === "key" ? keySuggestions(slot, needsColon, !delimiter) : valueSuggestions(slot);
  const written = source.slice(from, to);
  const isFinished = options.some(({ text, insert = text }) => insert === written);
  if (options.length === 0 || (isFinished && !explicit)) return undefined;
  return { from, to, options };
}

function findSlot(source: string): Slot | undefined {
  const document = parseDocument(source, { schema: "core", logLevel: "silent" });
  let slot: Omit<Slot, "file"> | undefined;
  visit(document, {
    // An alias with no anchor, as in text starting with `*`, can't be converted to JavaScript.
    Alias: () => visit.REMOVE,
    Scalar(role, { value }, ancestors) {
      if (value !== PLACEHOLDER || (role !== "key" && role !== "value")) return;
      const path = ancestors
        .filter(isPair)
        .map(({ key }) => (isScalar(key) ? String(key.value) : ""));
      slot = { role, mapPath: path.slice(0, -1), key: path.at(-1) ?? "" };
    },
  });
  return slot && { ...slot, file: document.toJS() };
}

function keySuggestions(slot: Slot, needsColon: boolean, isBlock: boolean): Suggestion[] {
  const map = mapSchema(slot);
  const written = Object.keys(valueAt(slot.file, slot.mapPath) ?? {});
  const isUnwritten = ({ text }: Suggestion) => !written.includes(text);

  if (map?.propertyNames?.$ref === ENTRY_REFERENCE) {
    return entries(slot.file)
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

function valueSuggestions(slot: Slot): Suggestion[] {
  const property = mapSchema(slot)?.properties?.[slot.key];
  if (!property) return [];
  if (property.$ref === ENTRY_REFERENCE) {
    return entries(slot.file).filter(({ kind }) => kind === "interval");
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

/** The schema for the map that holds the slot, which depends on its lane's type. */
function mapSchema({ mapPath, file }: Slot) {
  const pointer = ["#", ...mapPath.map((key) => key.replaceAll("~", "~0").replaceAll("/", "~1"))];
  const { node } = timelineSchema.getNode(pointer.join("/"), file);
  const map: (Property & { propertyNames?: Property }) | undefined = node?.schema;
  return map;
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
