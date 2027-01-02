import { getStaticTOMLValue, ParseError, parseTOML, type AST } from "toml-eslint-parser";
import { findPreset } from "./presets";

type TopLevelNode = AST.TOMLKeyValue | AST.TOMLTable;

interface ExpandedPreset {
  source: string;
  shapeStart: number;
}

export function expandPreset(source: string): ExpandedPreset | undefined {
  const nodes = parseNodes(source);
  const presetField = nodes.find(isPresetField);
  const id = presetField && getStaticTOMLValue(presetField.value);
  const preset = typeof id === "string" ? findPreset(id) : undefined;
  if (!presetField || !preset || nodes.some((node) => keyPath(node)[0] === "shape")) {
    return undefined;
  }

  const { start, end } = presetField.loc;
  const lines = source
    .split("\n")
    .map((line, index) => (index + 1 >= start.line && index + 1 <= end.line ? `# ${line}` : line));
  const headerLines = lines.splice(firstHeaderOrItsComments(lines, nodes));
  const fields = lines.join("\n") + (headerLines.length > 0 ? "\n" : "");
  const beforeShape = fields.replace(/\n{0,2}$/, "\n\n");
  const afterShape = headerLines.length > 0 ? `\n${headerLines.join("\n")}` : "";
  return {
    source: beforeShape + preset.shapeSource + afterShape,
    shapeStart: beforeShape.length,
  };
}

function parseNodes(source: string): TopLevelNode[] {
  try {
    return parseTOML(source).body[0].body;
  } catch (error) {
    if (error instanceof ParseError) return [];
    throw error;
  }
}

function isPresetField(node: TopLevelNode): node is AST.TOMLKeyValue {
  const [key, ...rest] = keyPath(node);
  return node.type === "TOMLKeyValue" && key === "preset" && rest.length === 0;
}

function keyPath({ key }: TopLevelNode): string[] {
  return key.keys.map((part) => getStaticTOMLValue(part));
}

function firstHeaderOrItsComments(lines: string[], nodes: TopLevelNode[]): number {
  const headerIndex = nodes.findIndex(({ type }) => type === "TOMLTable");
  const header = nodes[headerIndex];
  if (!header) return lines.length;
  const lastFieldLine = nodes[headerIndex - 1]?.loc.end.line ?? 0;
  let line = header.loc.start.line - 1;
  while (line > lastFieldLine && lines[line - 1]?.trimStart().startsWith("#")) line--;
  return line;
}
