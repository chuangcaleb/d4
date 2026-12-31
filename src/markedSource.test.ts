import { expect, test } from "vitest";
import { followEdit, markErrors, offsetOf } from "./markedSource";

const source = "version: 2\nkind: map\n";
const marked = markErrors(source, [
  { text: "bad kind", line: 2, column: 1 },
  { text: "no place" },
  { text: "bad version", line: 1, column: 1 },
  { text: "also bad", line: 1, column: 3 },
  { text: "also bad", line: 1, column: 3 },
]);
const markedText = ({ source, marks }: typeof marked) =>
  marks.map(({ start, end }) => source.slice(start, end));

test("errors mark their word, share it without repeats, and need a place", () => {
  expect(markedText(marked)).toEqual(["version", "kind"]);
  expect(marked.marks.map(({ texts }) => texts)).toEqual([
    ["bad version", "also bad"],
    ["bad kind"],
  ]);
});

test("an error past the last character has an empty mark at the end", () => {
  const { marks } = markErrors("a: [\n", [{ text: "not closed", line: 2, column: 1 }]);
  expect(marks).toEqual([{ start: 5, end: 5, texts: ["not closed"] }]);
});

test("an error without a place is at the start of the source", () => {
  expect(offsetOf(source, { text: "no place" })).toBe(0);
});

test.each([
  ["above", `# note\n${source}`, ["version", "kind"]],
  ["between", source.replace("2", "2 # note\n"), ["version", "kind"]],
  ["inside a mark", source.replace("version", "verXsion"), ["kind"]],
  ["that empties the source", "", []],
])("marks follow an edit %s", (_place, edited, expected) => {
  expect(markedText(followEdit(marked, edited))).toEqual(expected);
});
