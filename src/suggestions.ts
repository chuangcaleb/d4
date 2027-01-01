import { compileSchema } from "json-schema-library";
import type { Completion, CompletionResult } from "prism-react-editor/autocomplete";
import { isMap, isPair, isScalar, parseDocument, visit } from "yaml";
import { entryReference, labelFromKey } from "./timeline";
import schema from "./timeline.schema.json";

interface Word {
  role: "key" | "value";
  from: number;
  to: number;
  /** For a value, the key it belongs to. */
  key: string;
  mapPath: string[];
  mapKeys: string[];
  isInFlowMap: boolean;
  file: unknown;
}

interface PropertySchema {
  $ref?: string;
  description?: string;
  type?: string | string[];
  const?: unknown;
  enum?: string[];
  properties?: Record<string, PropertySchema>;
}

interface MapSchema {
  properties?: Record<string, PropertySchema>;
  propertyNames?: PropertySchema;
}

const timelineSchema = compileSchema(schema);
const ENTRY_REFERENCE = "#/$defs/entryReference";
const CURSOR_MARK = "\uE000";

const valueDetails: Record<string, string> = {
  interval: "Stretches of the story",
  point: "Single positions",
};

export function suggest(
  source: string,
  cursor: number,
  explicit = false,
): CompletionResult | undefined {
  const lineStart = source.slice(0, cursor).lastIndexOf("\n") + 1;
  const lineEnd = cursor + source.slice(cursor).search(/\r?\n|$/);
  const line = source.slice(lineStart, lineEnd);

  const word = findWord(source, cursor, /:(\s|$)/.test(line) ? undefined : lineEnd);
  if (!word) return undefined;
  const { from, to } = word;
  const written = source.slice(from, to);
  const touchesMap = source.slice(from, to + 1).includes("{");
  if (touchesMap || /^\s|[:}\n]/.test(written)) return undefined;

  const isIndenting = source.slice(lineStart, cursor).trim() === "";
  const isNewItem = line.trim() === "" && word.mapPath.length === 1;
  if (isIndenting && !isNewItem && !explicit) return undefined;

  const hasColon = /^ *:/.test(source.slice(to));
  const options = word.role === "key" ? keyOptions(word, hasColon) : valueOptions(word);
  const isComplete = options.some(({ label, insert = label }) => insert === written);
  if (options.length === 0 || (isComplete && !explicit)) return undefined;
  return { from, to, options };
}

/** Marks the cursor, so that the parser finds the word there even when it is empty. */
function findWord(source: string, cursor: number, missingColonAt?: number): Word | undefined {
  const rest =
    missingColonAt === undefined
      ? source.slice(cursor)
      : `${source.slice(cursor, missingColonAt)}:${source.slice(missingColonAt)}`;
  const document = parseDocument(source.slice(0, cursor) + CURSOR_MARK + rest, {
    schema: "core",
    logLevel: "silent",
  });

  let word: Omit<Word, "file"> | undefined;
  visit(document, {
    // toJS() throws on an alias without an anchor, such as text starting with `*`.
    Alias: () => visit.REMOVE,
    Scalar(role, { type, value, range }, ancestors) {
      if (role !== "key" && role !== "value") return;
      if (type !== "PLAIN" || !range || !String(value).includes(CURSOR_MARK)) return;
      const map = ancestors.findLast(isMap);
      const path = ancestors.filter(isPair).map(keyOf);
      word = {
        role,
        from: range[0],
        to: range[1] - CURSOR_MARK.length,
        key: path.at(-1) ?? "",
        mapPath: path.slice(0, -1),
        mapKeys: map?.items.map(keyOf) ?? [],
        isInFlowMap: map?.flow ?? false,
      };
      return visit.BREAK;
    },
  });
  return word && { ...word, file: document.toJS() };
}

function keyOptions(word: Word, hasColon: boolean): Completion[] {
  const { properties = {}, propertyNames } = mapSchema(word) ?? {};
  const isUnwritten = ({ label }: Completion) => !word.mapKeys.includes(label);

  if (propertyNames?.$ref === ENTRY_REFERENCE) {
    const unwritten = entryOptions(word.file).filter(isUnwritten);
    return hasColon ? unwritten : unwritten.map(withColon);
  }

  const isRelativePosition = properties.start?.$ref === ENTRY_REFERENCE;
  if (isRelativePosition && word.mapKeys.some((key) => key in properties)) return [];
  return Object.entries(properties)
    .map(([name, property]) => {
      const option = fieldOption(name, property);
      if (hasColon) return option;
      if (property.const !== undefined) return { ...option, insert: `${name}: ${property.const}` };
      const startsBlock = property.type === "object" && !word.isInFlowMap;
      return startsBlock ? { ...option, insert: `${name}:\n\t` } : withColon(option);
    })
    .filter(isUnwritten);
}

function valueOptions(word: Word): Completion[] {
  const property = mapSchema(word)?.properties?.[word.key];
  if (!property) return [];
  if (property.$ref === ENTRY_REFERENCE) {
    return entryOptions(word.file).filter(({ icon }) => icon === "interval");
  }
  if (property.properties && property.type !== "object") {
    return Object.entries(property.properties).map(([name, edge]) => ({
      ...fieldOption(name, edge),
      insert: `{ ${name}:  }`,
      tabStops: [`{ ${name}: `.length],
    }));
  }
  const values = property.enum ?? (property.const === undefined ? [] : [String(property.const)]);
  return values.map((value) => ({
    label: value,
    detail: valueDetails[value] ?? "",
    icon: "value",
  }));
}

function entryOptions(file: unknown): Completion[] {
  return Object.entries(asRecord(asRecord(file).shape)).flatMap(([laneKey, lane]) => {
    const { type, entries } = asRecord(lane);
    if (type !== "interval" && type !== "point") return [];
    return Object.entries(asRecord(entries)).map(([key, entry]) => {
      const { label } = asRecord(entry);
      return {
        label: entryReference(laneKey, key),
        detail: typeof label === "string" ? label : labelFromKey(key),
        icon: type,
      };
    });
  });
}

function fieldOption(name: string, { description = "" }: PropertySchema): Completion {
  return { label: name, detail: description, icon: "field" };
}

function withColon(option: Completion): Completion {
  return { ...option, insert: `${option.label}: ` };
}

function mapSchema({ mapPath, file }: Word): MapSchema | undefined {
  const pointer = mapPath.map((key) =>
    encodeURIComponent(key.replaceAll("~", "~0").replaceAll("/", "~1")),
  );
  return timelineSchema.getNode(["#", ...pointer].join("/"), file).node?.schema;
}

function keyOf({ key }: { key: unknown }): string {
  return isScalar(key) ? String(key.value) : "";
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? { ...value } : {};
}
