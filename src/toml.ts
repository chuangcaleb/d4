import { ParseError, parseTOML, type AST } from "toml-eslint-parser";

export { ParseError };

export interface SourceLocation {
  line: number;
  column: number;
}

export interface ParsedToml {
  table: TomlTable;
  /** Where each key is first written, by its path as JSON. */
  locations: Map<string, SourceLocation>;
}

export function parseToml(source: string): ParsedToml {
  const table = emptyTable();
  const locations = new Map<string, SourceLocation>();
  fillTable(table, parseTOML(source).body[0].body, [], locations);
  return { table, locations };
}

/** Leaves out the lines that stop the parser. */
export function parseBrokenToml(source: string): TomlTable {
  const whole = tryParse(source);
  if (!(whole instanceof ParseError)) return whole;

  const lines = source
    .split("\n")
    .map((line) => (tryParse(line) instanceof ParseError ? "" : line));
  // What is left can only clash with a line above it.
  for (;;) {
    const result = tryParse(lines.join("\n"));
    if (!(result instanceof ParseError)) return result;
    lines[result.lineNumber - 1] = "";
  }
}

function tryParse(source: string): TomlTable | ParseError {
  try {
    return parseToml(source).table;
  } catch (error) {
    if (error instanceof ParseError) return error;
    throw error;
  }
}

type TomlValue = string | number | bigint | boolean | null | [] | TomlTable;

export interface TomlTable {
  [key: string | number]: TomlValue;
}

/** Without a prototype, `__proto__` is a key like any other. */
function emptyTable(): TomlTable {
  const table: TomlTable = Object.create(null);
  return table;
}

function fillTable(
  table: TomlTable,
  nodes: (AST.TOMLKeyValue | AST.TOMLTable)[],
  tablePath: string[],
  locations: Map<string, SourceLocation>,
) {
  for (const node of nodes) {
    const path = [...tablePath];
    for (const key of node.key.keys) {
      path.push(key.type === "TOMLBare" ? key.name : key.value);
      // The first mention of a table is its location.
      const id = JSON.stringify(path);
      const { line, column } = key.loc.start;
      if (!locations.has(id)) locations.set(id, { line, column: column + 1 });
    }
    if (node.type === "TOMLTable") {
      fillTable(tableAt(table, node.resolvedKey), node.body, path, locations);
    } else {
      const parentKeys = path.slice(tablePath.length, -1);
      tableAt(table, parentKeys)[path.at(-1) ?? ""] = readValue(node.value, path, locations);
    }
  }
}

/** Creates the tables along the path that don't exist yet. A number is an index in a list. */
function tableAt(table: TomlTable, path: (string | number)[]): TomlTable {
  let current = table;
  for (const [index, key] of path.entries()) {
    if (typeof path[index + 1] === "number") {
      // The schema rejects the whole list, so its tables aren't kept.
      current[key] = [];
      return emptyTable();
    }
    const existing = current[key];
    const isTable = typeof existing === "object" && existing !== null && !Array.isArray(existing);
    const next = isTable ? existing : emptyTable();
    current[key] = next;
    current = next;
  }
  return current;
}

function readValue(
  node: AST.TOMLContentNode,
  path: string[],
  locations: Map<string, SourceLocation>,
): TomlValue {
  if (node.type === "TOMLArray") return [];
  if (node.type === "TOMLInlineTable") {
    const table = emptyTable();
    fillTable(table, node.body, path, locations);
    return table;
  }
  // The schema would accept a Date as a table.
  return node.value instanceof Date ? null : node.value;
}
