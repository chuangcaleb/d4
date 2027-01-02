import { compileSchema } from "json-schema-library";
import type { Completion, CompletionResult } from "prism-react-editor/autocomplete";
import { findPreset, newestPresets, presetId } from "../../timeline/presets/presets";
import { entryReference, labelFromKey } from "../../timeline/timeline";
import schema from "../../timeline/timeline.schema.json";
import { parseToml, parseWithoutBrokenLines } from "../../timeline/toml";

interface WordInTable {
  from: number;
  to: number;
  text: string;
  tablePath: string[];
}

interface KeyWord extends WordInTable {
  role: "key";
  hasDotOrEqualsAfter: boolean;
  siblingKeys: string[];
}

interface ValueWord extends WordInTable {
  role: "value";
  key: string;
  isQuoted: boolean;
}

interface HeaderWord extends WordInTable {
  role: "header";
}

type Word = KeyWord | ValueWord | HeaderWord;

interface PropertySchema {
  $ref?: string;
  description?: string;
  type?: string | string[];
  const?: unknown;
  enum?: string[];
  properties?: Record<string, PropertySchema>;
}

const timelineSchema = compileSchema(schema);
const timelineProperties: Record<string, PropertySchema> = schema.properties;
const ENTRY_REFERENCE = "#/$defs/entryReference";

const valueDetails: Record<string, string> = {
  interval: "Stretches of the story",
  point: "Single positions",
};

export function suggest(
  source: string,
  cursor: number,
  explicit = false,
): CompletionResult | undefined {
  const before = source.slice(0, source.slice(0, cursor).lastIndexOf("\n") + 1);
  const lineStart = before.length;
  const [line = ""] = source.slice(lineStart).split("\n", 1);

  const word = findWord(before, line, cursor - lineStart);
  if (!word) return undefined;
  const after = putLongTextsOnOneLine(source.slice(lineStart)).replace(/^.*/, "");
  const file = parseWithoutBrokenLines(putLongTextsOnOneLine(before) + after);

  const isLineStart = source.slice(lineStart, cursor).trim() === "";
  if (isLineStart && !explicit) return undefined;

  const options = optionsFor(word, file);
  const isComplete = options.some(({ label, insert = label }) => insert === word.text);
  if (options.length === 0 || (isComplete && !explicit)) return undefined;
  return { from: lineStart + word.from, to: lineStart + word.to, options };
}

function optionsFor(word: Word, file: unknown): Completion[] {
  if (word.role === "key") return keyOptions(word, file);
  return word.role === "value" ? valueOptions(word, file) : headerOptions(file);
}

// An empty group marks text over several lines that isn't closed.
const TEXT_OR_COMMENT =
  /"""(?:\\[^]|[^\\])*?(?:"""|($))|'''[^]*?(?:'''|($))|#.*|"(?:\\.|[^"\\\n])*"|'[^'\n]*'/g;
const HEADER = /^[ \t]*\[([^#\n]*)\][ \t]*(?:#.*)?$/gm;
const UNFINISHED_LINE = /^[^#]*[{,]\s*(?:#.*)?$/;

function putLongTextsOnOneLine(source: string): string {
  return source.replace(TEXT_OR_COMMENT, (match, ...groups) => {
    if (!/^("""|''')/.test(match)) return match;
    return groups.includes("") ? match.slice(3) : '""';
  });
}

function findWord(before: string, line: string, column: number): Word | undefined {
  const isInText = [...before.matchAll(TEXT_OR_COMMENT)].some((match) => match.includes("", 1));
  const lineAbove = before.trimEnd().split("\n").at(-1) ?? "";
  if (isInText || UNFINISHED_LINE.test(lineAbove)) return undefined;
  if (line.trimStart().startsWith("[")) return headerWord(line, column);
  const header = [...putLongTextsOnOneLine(before).matchAll(HEADER)].at(-1)?.[1] ?? "";
  return lineWord(line, column, splitKey(header));
}

function headerWord(line: string, column: number): HeaderWord | undefined {
  const [, start = "", text = "", end = ""] =
    /^(\s*\[\s*)([\w-]*)(\s*\]?)\s*(?:#.*)?$/.exec(line) ?? [];
  const from = start.length;
  const to = from + text.length;
  if (from === 0 || column < from || column > to) return undefined;
  return { role: "header", from, to: to + end.length, text, tablePath: [] };
}

interface Assignment {
  tablePath: string[];
  start: number;
  end: number;
  equalsAt?: number;
  isInList: boolean;
}

function lineWord(line: string, column: number, tablePath: string[]): Word | undefined {
  const assignments = readAssignments(line, tablePath);
  const current = assignments.findLast(({ start, end }) => start <= column && column <= end);
  if (!current || current.isInList) return undefined;
  const { equalsAt } = current;
  const keyText = line.slice(current.start, equalsAt ?? current.end);
  if (equalsAt !== undefined && column > equalsAt) {
    const path = [...current.tablePath, ...splitKey(keyText)];
    if (path[0] === "data") return undefined;
    return valueWord(line.slice(0, current.end), column, equalsAt + 1, path);
  }

  if (QUOTED_KEY.test(keyText)) return undefined;
  const keyStart = current.start + keyText.search(/\S|$/);
  const keyEnd = Math.max(column, current.start + keyText.trimEnd().length);
  if (column < keyStart && keyStart < keyEnd) return undefined;

  const canBeLabel = current.tablePath[0] === "data";
  const from = canBeLabel
    ? Math.min(keyStart, column)
    : Math.max(Math.min(keyStart, column), line.lastIndexOf(".", column - 1) + 1);
  const nextDot = line.slice(0, keyEnd).indexOf(".", column);
  const to = canBeLabel || nextDot === -1 ? keyEnd : nextDot;
  const path = [...current.tablePath, ...splitKey(line.slice(current.start, from))];
  return {
    role: "key",
    from,
    to,
    text: line.slice(from, to),
    tablePath: path,
    hasDotOrEqualsAfter: to < keyEnd || equalsAt !== undefined,
    siblingKeys: assignments.flatMap((other) => {
      if (other === current) return [];
      const keys = splitKey(line.slice(other.start, other.equalsAt ?? other.end));
      const full = [...other.tablePath, ...keys];
      return path.every((key, index) => full[index] === key)
        ? (full.slice(path.length)[0] ?? [])
        : [];
    }),
  };
}

function valueWord(
  line: string,
  column: number,
  start: number,
  path: string[],
): ValueWord | undefined {
  const value = line.slice(start);
  const trimmed = value.trim();
  const [, quote = "", text = "", closing = ""] =
    /^(["']?)([^"'{}[\]]*)(["']?)$/.exec(trimmed) ?? [];
  if (trimmed !== quote + text + closing) return undefined;
  const from = trimmed === "" ? column : start + value.indexOf(trimmed) + quote.length;
  const to = from + text.length;
  if (column < from || column > to) return undefined;
  return {
    role: "value",
    from,
    to,
    text,
    tablePath: path.slice(0, -1),
    key: path.at(-1) ?? "",
    isQuoted: quote !== "",
  };
}

// An apostrophe after a letter is part of a label, as in `Hero's Call`.
const QUOTED_KEY = /"|(?<!\w)'/;
const TEXT_OR_CHARACTER = /"(?:\\.|[^"\\])*"?|(?<!\w)'[^']*'?|./g;

function readAssignments(line: string, tablePath: string[]): Assignment[] {
  const first: Assignment = { tablePath, start: 0, end: line.length, isInList: false };
  const assignments = [first];
  const open = [first];
  for (const { 0: token, index } of line.matchAll(TEXT_OR_CHARACTER)) {
    const current = open.at(-1);
    if (!current) break;
    if (token === "#") {
      for (const unclosed of open) unclosed.end = index;
      break;
    }
    if (token === "=") current.equalsAt ??= index;
    if (token === "{" || token === "[") {
      const keys = splitKey(line.slice(current.start, current.equalsAt ?? index));
      const inner = {
        tablePath: [...current.tablePath, ...keys],
        start: index + 1,
        end: line.length,
        isInList: current.isInList || token === "[",
      };
      assignments.push(inner);
      open.push(inner);
    }
    if (token === "}" || token === "]") {
      current.end = index;
      open.pop();
    }
    if (token === "," && open.length > 1) {
      current.end = index;
      const { tablePath, isInList } = current;
      const next = { tablePath, start: index + 1, end: line.length, isInList };
      assignments.push(next);
      open.splice(-1, 1, next);
    }
  }
  return assignments;
}

function splitKey(key: string): string[] {
  return (key.match(/"[^"]*"|'[^']*'|[^.\s]+/g) ?? []).map((part) =>
    part.replace(/^["']|["']$/g, ""),
  );
}

function keyOptions(word: KeyWord, file: unknown): Completion[] {
  const { tablePath, hasDotOrEqualsAfter } = word;
  if (tablePath[0] === "data") return textOptions(word, file);
  if (/\s/.test(word.text)) return [];

  const properties =
    tablePath.length === 0
      ? topLevelProperties(file)
      : (tableSchema(tablePath, file)?.properties ?? {});
  const table = tablePath.reduce<unknown>((parent, key) => asRecord(parent)[key], file);
  const writtenKeys = [...Object.keys(asRecord(table)), ...word.siblingKeys];
  const isRelativePosition = properties.start?.$ref === ENTRY_REFERENCE;
  if (isRelativePosition && writtenKeys.some((key) => key in properties)) return [];

  return Object.entries(properties).flatMap(([name, property]) => {
    const option = fieldOption(name, property);
    const holdsTable = property.type === "object";
    if (!holdsTable && writtenKeys.includes(name)) return [];
    if (hasDotOrEqualsAfter) return option;
    if (!holdsTable) return withEquals(option, property);
    if (tablePath.length > 0) return { ...option, insert: `${name}.` };
    if (!property.properties) return headerOption(name, property, file, "[");
    return Object.entries(property.properties)
      .filter(([child]) => !Object.hasOwn(asRecord(asRecord(file)[name]), child))
      .map(([child, field]) => withEquals(fieldOption(`${name}.${child}`, field), field));
  });
}

function topLevelProperties(file: unknown): Record<string, PropertySchema> {
  const { preset, shape } = asRecord(file);
  return Object.fromEntries(
    Object.entries(timelineProperties).filter(([name]) => {
      if (name === "preset") return shape === undefined;
      if (name === "shape") return preset === undefined;
      return true;
    }),
  );
}

function textOptions({ tablePath, hasDotOrEqualsAfter }: KeyWord, file: unknown): Completion[] {
  const prefix = tablePath
    .slice(1)
    .map((key) => `${key}.`)
    .join("");
  const data = asRecord(asRecord(file).data);
  return entryOptions(file).flatMap((option) => {
    const [laneKey = "", key = ""] = option.label.split(".");
    if (!option.label.startsWith(prefix) || Object.hasOwn(asRecord(data[laneKey]), key)) return [];
    const name = { ...option, label: option.label.slice(prefix.length) };
    return hasDotOrEqualsAfter ? name : withText(name);
  });
}

function headerOptions(file: unknown): Completion[] {
  return Object.entries(topLevelProperties(file)).flatMap(([name, property]) =>
    property.type === "object" && !property.properties
      ? headerOption(name, property, file, "")
      : [],
  );
}

function headerOption(
  name: string,
  property: PropertySchema,
  file: unknown,
  opening: "[" | "",
): Completion[] {
  const hasOneHeaderPerLane = name === "shape";
  if (!hasOneHeaderPerLane && Object.hasOwn(asRecord(file), name)) return [];
  const insert = `${opening}${name}${hasOneHeaderPerLane ? ".]" : "]\n"}`;
  // Chrome leaves the cursor before a new line at the end of inserted text, unless told.
  const tabStops = [hasOneHeaderPerLane ? insert.length - 1 : insert.length];
  return [{ ...fieldOption(name, property), insert, tabStops }];
}

function valueOptions({ tablePath, key, isQuoted }: ValueWord, file: unknown): Completion[] {
  const property = tableSchema(tablePath, file)?.properties?.[key];
  if (!property) return [];
  const quoted = (option: Completion) =>
    isQuoted ? option : { ...option, insert: `"${option.label}"` };
  if (tablePath.length === 0 && key === "preset") {
    return newestPresets().map((preset) =>
      quoted({ label: presetId(preset), detail: preset.title, icon: "value" }),
    );
  }
  if (property.$ref === ENTRY_REFERENCE) {
    return entryOptions(file)
      .filter(({ icon }) => icon === "interval")
      .map(quoted);
  }
  if (property.properties && property.type !== "object") {
    if (isQuoted) return [];
    return Object.entries(property.properties).map(([name, edge]) => ({
      ...fieldOption(name, edge),
      insert: `{ ${name} = "" }`,
      tabStops: [`{ ${name} = "`.length],
    }));
  }
  const values = property.enum ?? (property.const === undefined ? [] : [property.const]);
  return values.flatMap((value) => {
    const option = {
      label: String(value),
      detail: valueDetails[String(value)] ?? "",
      icon: "value",
    };
    if (typeof value === "string") return quoted(option);
    return isQuoted ? [] : option;
  });
}

function entryOptions(file: unknown): Completion[] {
  return Object.entries(asRecord(shapeOf(file))).flatMap(([laneKey, lane]) => {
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

function shapeOf(file: unknown): unknown {
  const { shape, preset } = asRecord(file);
  if (shape !== undefined || typeof preset !== "string") return shape;
  const source = findPreset(preset)?.shapeSource;
  return source && parseToml(source).table.shape;
}

function fieldOption(name: string, { description = "" }: PropertySchema): Completion {
  return { label: name, detail: description, icon: "field" };
}

function withEquals(option: Completion, property: PropertySchema): Completion {
  if (property.const !== undefined) {
    return { ...option, insert: `${option.label} = ${JSON.stringify(property.const)}` };
  }
  return property.$ref ? withText(option) : { ...option, insert: `${option.label} = ` };
}

function withText(option: Completion): Completion {
  const insert = `${option.label} = ""`;
  return { ...option, insert, tabStops: [insert.length - 1] };
}

function tableSchema(tablePath: string[], file: unknown): PropertySchema | undefined {
  const pointer = tablePath.map((key) =>
    encodeURIComponent(key.replaceAll("~", "~0").replaceAll("/", "~1")),
  );
  return timelineSchema.getNode(["#", ...pointer].join("/"), file).node?.schema;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? { ...value } : {};
}
