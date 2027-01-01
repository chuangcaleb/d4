import { expect, test } from "vitest";
import { suggest } from "./suggestions";

const SHAPE = `shape:
  acts:
    type: interval
    entries:
      one: { at: 0 }
      two: { at: 0.5, label: The Ordeal }
  turns:
    type: point
    entries:
      midpoint: { at: 0.5 }
`;

function suggestAt(sourceWithCursor: string, explicit = false) {
  const cursor = sourceWithCursor.indexOf("|");
  return suggest(sourceWithCursor.replace("|", ""), cursor, explicit);
}

const textsAt = (marked: string, explicit = false) =>
  suggestAt(marked, explicit)?.options.map(({ label }) => label);

function accept(marked: string, text: string) {
  const result = suggestAt(marked);
  const option = result?.options.find((candidate) => candidate.label === text);
  if (!result || !option) throw new Error(`"${text}" is not suggested`);
  const source = marked.replace("|", "");
  return source.slice(0, result.from) + (option.insert ?? text) + source.slice(result.to);
}

test("data suggests the entries without text, in file order", () => {
  expect(suggestAt(`${SHAPE}data:\n  acts.one: Hi\n  a|\n`)?.options).toMatchObject([
    { icon: "interval", label: "acts.two", detail: "The Ordeal" },
    { icon: "point", label: "turns.midpoint", detail: "Midpoint" },
  ]);
});

test("a relative position suggests only intervals, from any lane", () => {
  const source = SHAPE + "      end: { at: { start: | } }\n";
  expect(textsAt(source)).toEqual(["acts.one", "acts.two"]);
});

test.each([
  ["at the top", "version: 1\n|", ["kind", "meta", "shape", "data"]],
  ["in a lane", "shape:\n  acts:\n    type: point\n    |\n", ["label", "entries"]],
  ["before a comment", "shape:\n  acts:\n    t| # note\n", ["type", "label", "entries"]],
  [
    "in an entry",
    "shape:\n  acts:\n    type: point\n    entries:\n      a: { | }",
    ["at", "label"],
  ],
  ["for a type", "shape:\n  acts:\n    type: |\n", ["interval", "point"]],
  [
    "for a point's at",
    "shape:\n  acts:\n    type: point\n    entries:\n      a: { at: | }",
    ["start", "center", "end"],
  ],
  [
    "for an interval's at",
    "shape:\n  acts:\n    type: interval\n    entries:\n      a: { at: | }",
    undefined,
  ],
  [
    "beside a relative position",
    "shape:\n  acts:\n    type: point\n    entries:\n      a: { at: { start: acts.one, | } }",
    undefined,
  ],
])("suggests what the schema allows %s", (_name, source, expected) => {
  expect(textsAt(source, true)).toEqual(expected);
});

test.each([
  ["a key and its colon", "acts.tw|", "acts.two: "],
  ["a whole label from its middle", "The| Ordeal: Hi", "acts.two: Hi"],
])("accepting replaces %s", (_name, line, expected) => {
  expect(accept(`${SHAPE}data:\n  ${line}`, "acts.two")).toBe(`${SHAPE}data:\n  ${expected}`);
});

test.each([
  ["a field that holds a map starts one", "s|", "shape", "shape:\n\t"],
  ["a field above its map keeps the map", "sh|\n  acts:", "shape", "shape:\n  acts:"],
  ["a field with one possible value is filled in", "k|", "kind", "kind: timeline"],
])("%s", (_name, source, text, expected) => {
  expect(accept(source, text)).toBe(expected);
});

test.each([
  ["a comment", `${SHAPE}data:\n  # acts, a|\n`],
  ["an entry's text", `${SHAPE}data:\n  acts.one: Hello, a|\n`],
  ["text over several lines", `${SHAPE}data:\n  acts.one: >-\n    a|`],
  ["an empty line outside data", "shape:\n  acts:\n    |"],
  ["front of another field", `${SHAPE}      end: { l| at: 0.9 }\n`],
  ["a list", "- |\n"],
  ["front of a map", `${SHAPE}      end: |{ at: 0.9 }\n`],
  ["a finished value", "shape:\n  acts:\n    type: point|\n"],
])("nothing is suggested in %s", (_name, source) => {
  expect(suggestAt(source)).toBeUndefined();
});

test("a label with a comma is matched whole", () => {
  const before = `${SHAPE}data:\n  `;
  expect(suggestAt(`${before}The End, A|`)?.from).toBe(before.length);
});

test("a key that isn't a valid URL part doesn't stop suggestions", () => {
  expect(textsAt("shape:\n  50%:\n    t|")).toEqual(["type", "label", "entries"]);
});

test("an error elsewhere doesn't stop suggestions", () => {
  const source = `${SHAPE}      end: { at: { start: acts.\ndata:\n  acts.one: *sigh\n  a|\n  turns.end: *sigh\n`;
  expect(textsAt(source)).toEqual(["acts.two", "turns.midpoint"]);
});
