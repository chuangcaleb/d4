import { getStaticTOMLValue, ParseError, parseTOML, type AST } from "toml-eslint-parser";

export interface SourceLocation {
  line: number;
  column: number;
}

export interface ParsedToml {
  table: TomlTable;
  firstLocations: Map<string, SourceLocation>;
}

type TomlValue = string | number | bigint | boolean | null | [] | TomlTable;

export interface TomlTable {
  [key: string]: TomlValue;
}

export function parseToml(source: string): ParsedToml {
  const firstLocations = new Map<string, SourceLocation>();

  const fillTable = (
    table: TomlTable,
    nodes: (AST.TOMLKeyValue | AST.TOMLTable)[],
    tablePath: string[],
  ) => {
    for (const node of nodes) {
      const path = [...tablePath];
      for (const key of node.key.keys) {
        path.push(getStaticTOMLValue(key));
        const id = JSON.stringify(path);
        const { line, column } = key.loc.start;
        if (!firstLocations.has(id)) firstLocations.set(id, { line, column: column + 1 });
      }
      const [lastKey = "", ...parentKeys] = path.slice(tablePath.length).toReversed();
      const parent = parentKeys.reduceRight(childTable, table);
      if (node.type === "TOMLKeyValue") {
        parent[lastKey] = readValue(node.value, path);
      } else if (node.kind === "array") {
        parent[lastKey] = [];
      } else {
        fillTable(childTable(parent, lastKey), node.body, path);
      }
    }
  };

  const readValue = (node: AST.TOMLContentNode, path: string[]): TomlValue => {
    if (node.type === "TOMLArray") return [];
    if (node.type === "TOMLInlineTable") {
      const table = emptyTable();
      fillTable(table, node.body, path);
      return table;
    }
    // The schema would accept a Date as a table.
    return node.value instanceof Date ? null : node.value;
  };

  const table = emptyTable();
  fillTable(table, parseTOML(source).body[0].body, []);
  return { table, firstLocations };
}

/** Without a prototype, `__proto__` is a key like any other. */
function emptyTable(): TomlTable {
  const table: TomlTable = Object.create(null);
  return table;
}

function childTable(parent: TomlTable, key: string): TomlTable {
  const child = (parent[key] ??= emptyTable());
  // The schema rejects every list, so a table in one is not kept.
  return typeof child === "object" && !Array.isArray(child) ? child : emptyTable();
}

export function parseWithoutBrokenLines(source: string): TomlTable {
  const whole = tryParse(source);
  if (!(whole instanceof ParseError)) return whole;

  const lines = source
    .split("\n")
    .map((line) => (tryParse(line) instanceof ParseError ? "" : line));
  // Lines that parse alone can still repeat a key.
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
