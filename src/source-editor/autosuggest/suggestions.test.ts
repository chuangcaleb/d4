import { expect, test } from "vitest";
import { suggest } from "./suggestions";

const SHAPE = `[shape.acts]
type = "interval"
entries.one = { at = 0 }
entries.two = { at = 0.5, label = "The Ordeal" }

[shape.turns]
type = "point"
entries.midpoint = { at = 0.5 }
`;
const DATA = `${SHAPE}[data]\n`;

function suggestAt(sourceWithCursor: string, explicit = false) {
  const cursor = sourceWithCursor.indexOf("|");
  return suggest(sourceWithCursor.replace("|", ""), cursor, explicit);
}

const textsAt = (marked: string, explicit = false) =>
  suggestAt(marked, explicit)?.options.map(({ label }) => label);

function acceptAndMarkCursor(marked: string, text: string) {
  const result = suggestAt(marked);
  const option = result?.options.find((candidate) => candidate.label === text);
  if (!result || !option) throw new Error(`"${text}" is not suggested`);
  const source = marked.replace("|", "");
  const { insert = text, tabStops: [cursor = insert.length] = [] } = option;
  const inserted = `${insert.slice(0, cursor)}|${insert.slice(cursor)}`;
  return source.slice(0, result.from) + inserted + source.slice(result.to);
}

test("data suggests the entries without text, in file order", () => {
  expect(suggestAt(`${DATA}acts.one = "Hi"\na|\n`)?.options).toMatchObject([
    { icon: "interval", label: "acts.two", detail: "The Ordeal" },
    { icon: "point", label: "turns.midpoint", detail: "Midpoint" },
  ]);
});

test("one lane's data suggests only that lane's entries", () => {
  expect(textsAt(`${SHAPE}[data.acts]\none = "Hi"\n|`, true)).toEqual(["two"]);
});

test("a relative position suggests only intervals, from any lane", () => {
  expect(textsAt(`${SHAPE}entries.end = { at.start = "|" }\n`)).toEqual(["acts.one", "acts.two"]);
});

test("preset suggests each preset's ID, with its display name", () => {
  expect(suggestAt("preset = |")?.options).toMatchObject([
    { label: "story_circle@1", insert: '"story_circle@1"', detail: "Story Circle" },
    { label: "save_the_cat@1", insert: '"save_the_cat@1"', detail: "Save the Cat" },
  ]);
});

const PRESET = 'preset = "story_circle@1"\n';

test("data suggests a preset's entries without text", () => {
  const written = ["you", "go", "search", "find", "take", "return"];
  const data = written.map((key) => `story_circle.${key} = "Hi"\n`).join("");
  expect(suggestAt(`${PRESET}[data]\n${data}s|`)?.options).toMatchObject([
    { icon: "interval", label: "story_circle.need", detail: "Need" },
    { icon: "interval", label: "story_circle.change", detail: "Change" },
  ]);
});

const LANE = '[shape.acts]\ntype = "point"\n';

test.each([
  ["at the top", "version = 1\n|", ["kind", "meta.title", "preset", "shape", "data"]],
  ["above a shape", `|\n${SHAPE}`, ["version", "kind", "meta.title", "shape", "data"]],
  ["below a preset", `${PRESET}|`, ["version", "kind", "meta.title", "data"]],
  ["in a header", "[|]\n[data]\n", ["shape"]],
  ["in a header below a preset", `${PRESET}[|]`, ["data"]],
  ["in a lane with entries", `${LANE}entries.a = { at = 0 }\n|\n`, ["label", "entries"]],
  ["before a comment", "[shape.acts]\nt| # note\n", ["type", "label", "entries"]],
  ["in an entry", `${LANE}entries.a = { | }`, ["at", "label"]],
  ["beside another field", `${LANE}entries.a = { at = 0, | }`, ["label"]],
  ["for a type", "[shape.acts]\ntype = |\n", ["interval", "point"]],
  ["for a point's at", `${LANE}entries.a = { at = | }`, ["start", "center", "end"]],
  ["after a point's at", `${LANE}entries.a = { at.| }`, ["start", "center", "end"]],
  ["for an interval's at", `${SHAPE}[shape.acts.entries]\nc = { at = | }`, undefined],
  [
    "beside a relative position",
    `${LANE}entries.a = { at = { start = "acts.one", | } }`,
    undefined,
  ],
])("suggests what the schema allows %s", (_name, source, expected) => {
  expect(textsAt(source, true)).toEqual(expected);
});

test.each([
  ["an entry's key", `${DATA}acts.tw|`, "acts.two", `${DATA}acts.two = "|"`],
  [
    "a whole label from its middle",
    `${DATA}The| Ordeal = "Hi"`,
    "acts.two",
    `${DATA}acts.two| = "Hi"`,
  ],
  ["a fully typed key", `${DATA}acts.two|`, "acts.two", `${DATA}acts.two = "|"`],
  [
    "a label with an apostrophe",
    `${SHAPE}entries.call = { at = 0.9, label = "Hero's Call" }\n[data]\nHero's C|`,
    "turns.call",
    `${SHAPE}entries.call = { at = 0.9, label = "Hero's Call" }\n[data]\nturns.call = "|"`,
  ],
  ["a field with one possible value", "k|", "kind", 'kind = "timeline"|'],
  ["a field that holds text", "ti|", "meta.title", 'meta.title = "|"'],
  ["a lane's header", "s|", "shape", "[shape.|]"],
  ["a bracket already opened", "[d|]", "data", "[data]\n|"],
  ["a lane's entries", "[shape.acts]\nen|", "entries", "[shape.acts]\nentries.|"],
  [
    "a value without quotes",
    "[shape.acts]\ntype = in|",
    "interval",
    '[shape.acts]\ntype = "interval"|',
  ],
  [
    "a value in quotes",
    '[shape.acts]\ntype = "in|"',
    "interval",
    '[shape.acts]\ntype = "interval|"',
  ],
  [
    "a position",
    `${LANE}entries.a = { at = | }`,
    "end",
    `${LANE}entries.a = { at = { end = "|" } }`,
  ],
])("accepting completes %s", (_name, source, text, expected) => {
  expect(acceptAndMarkCursor(source, text)).toBe(expected);
});

test.each([
  ["a comment", `${DATA}# acts, a|\n`],
  ["an entry's text", `${DATA}acts.one = "Hello, a|"\n`],
  ["text over several lines", `${DATA}acts.one = """\na|`],
  ["front of a line", "[shape.acts]\n|type"],
  ["an empty line", `${DATA}|\n`],
  ["front of another field", `${SHAPE}entries.end = { l| at = 0.9 }\n`],
  ["a table over several lines", `${SHAPE}entries.end = { # note\na|\n}`],
  ["a list", `${DATA}acts = [a|]\n`],
  ["front of a table", `${SHAPE}entries.end = |{ at = 0.9 }\n`],
  ["a finished value", `[shape.acts]\ntype = "point"|\n`],
  ["a finished value's quotes", `[shape.acts]\ntype = "point|"\n`],
])("nothing is suggested in %s", (_name, source) => {
  expect(suggestAt(source)).toBeUndefined();
});

test("text over several lines hides no key or header around it", () => {
  const long = '"""\n[shape.acts]\n"""';
  const source = `${DATA.trimEnd()} # note\nacts.one = ${long}\na| = ${long}\nturns.midpoint = "Hi"\n`;
  expect(textsAt(source, true)).toEqual(["acts.two"]);
});

test("a label with a comma is matched whole", () => {
  expect(suggestAt(`${DATA}The End, A|`)?.from).toBe(DATA.length);
});

test("a key that isn't a valid URL part doesn't stop suggestions", () => {
  expect(textsAt('[shape."50%"]\nt|')).toEqual(["type", "label", "entries"]);
});

test("errors elsewhere don't stop suggestions", () => {
  const source = `${SHAPE}entries.end = { at = { start = "acts.
entries.later = { at = 0.9 }
[data]
acts.one = Hi
a|
turns.end = """Hi
turns.later = "Hi"
`;
  expect(textsAt(source)).toEqual(["acts.one", "acts.two", "turns.midpoint"]);
});
