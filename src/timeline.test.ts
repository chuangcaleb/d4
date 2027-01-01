import { describe, expect, test } from "vitest";
import example from "../examples/a-new-hope.yaml?raw";
import saveTheCat from "../examples/save-the-cat.yaml?raw";
import { readTimeline, TimelineError } from "./timeline";

/** Wraps lanes and data in an otherwise valid file. */
const file = (shape: string, data = "{}") =>
  `version: 1\nkind: timeline\nshape: ${shape}\ndata: ${data}\n`;

const ACTS = "acts: { type: interval, entries: { one: { at: 0 }, two: { at: 0.25 } } }";
const points = (entries: string) => `{ ${ACTS}, turns: { type: point, entries: { ${entries} } } }`;

const readPoints = (entries: string) => {
  const lane = readTimeline(file(points(entries))).lanes[1]!;
  if (lane.type !== "point") throw new Error("expected a point lane");
  return lane.entries;
};

describe("a valid file", () => {
  test("the example resolves every position", () => {
    const { title, lanes } = readTimeline(example);
    expect(title).toBe("Star Wars: A New Hope");
    expect(lanes.map((lane) => lane.label)).toEqual(["Story Circle Stages", "Moments"]);
    expect(lanes[0]!.entries).toHaveLength(8);
    expect(lanes[0]!.entries[5]).toEqual({
      key: "take",
      label: "Take",
      text: undefined,
      start: 0.625,
      end: 0.75,
    });
    expect(lanes[0]!.entries[7]).toMatchObject({ start: 0.875, end: 1 });
    expect(lanes[1]!.entries).toMatchObject([
      { key: "hook", position: 0.01 },
      { key: "midpoint", position: 0.5 },
      { key: "final_act_begins", label: "Final Act Begins", position: 0.75 },
      { key: "climax", position: 0.9375 },
      { key: "resolution", position: 1 },
    ]);
  });

  test("Save the Cat entries are at their pages of a 110-page screenplay", () => {
    const pages = readTimeline(saveTheCat).lanes.map(({ entries }) =>
      entries.map((entry) =>
        Math.round(110 * ("position" in entry ? entry.position : entry.start)),
      ),
    );
    expect(pages).toEqual([
      [0, 25, 85],
      [0, 12, 25, 55, 75, 85],
      [0, 5, 12, 25, 30, 55, 75, 85, 110],
    ]);
  });

  test("lanes keep file order, points are sorted by position", () => {
    const { lanes } = readTimeline(
      file(`{ z: { type: point, entries: { b: { at: 0.9 }, a: { at: 0.1 } } }, ${ACTS} }`),
    );
    expect(lanes.map((lane) => lane.key)).toEqual(["z", "acts"]);
    expect(lanes[0]!.entries.map((entry) => entry.key)).toEqual(["a", "b"]);
  });

  test("a point can refer to an interval in a later lane", () => {
    const { lanes } = readTimeline(
      file(`{ turns: { type: point, entries: { a: { at: { end: acts.one } } } }, ${ACTS} }`),
    );
    expect(lanes[0]!.entries).toMatchObject([{ position: 0.25 }]);
  });

  test("an explicit label wins, and capitals in keys are kept", () => {
    expect(readPoints("FBI_arrives: { at: 0.1 }, b: { at: 0.2, label: 'end of b' }")).toMatchObject(
      [{ label: "FBI Arrives" }, { label: "end of b" }],
    );
  });

  test("positions are not rounded", () => {
    const { lanes } = readTimeline(
      file(`{
        thirds: { type: interval, entries: { a: { at: 0 }, b: { at: 0.3333333333 } } },
        turns: { type: point, entries: { m: { at: { center: thirds.a } } } },
      }`),
    );
    expect(lanes[1]!.entries).toMatchObject([{ position: 0.16666666665 }]);
  });

  test("lanes of the same type can reuse entry keys", () => {
    const { lanes } = readTimeline(
      file(
        `{ ${ACTS}, halves: { type: interval, entries: { one: { at: 0 }, two: { at: 0.5 } } } }`,
        "{ acts.two: act two, halves.two: second half }",
      ),
    );
    expect(lanes[0]!.entries[1]).toMatchObject({ start: 0.25, text: "act two" });
    expect(lanes[1]!.entries[1]).toMatchObject({ start: 0.5, text: "second half" });
  });

  test("meta and data are optional", () => {
    expect(readTimeline(`version: 1\nkind: timeline\nshape: { ${ACTS} }`).title).toBeUndefined();
  });
});

const errorFrom = (source: string) => {
  try {
    readTimeline(source);
  } catch (error) {
    if (error instanceof TimelineError) return error;
    throw error;
  }
  throw new Error("expected a TimelineError");
};

const HINT = "If this is text, put it in quotes or use |-";
const KEY_RULES = "letters (A to Z), digits and underscores, starting with a letter";

const fileWithEntriesOnLine6 = (type: string, entries: string) => `version: 1
kind: timeline
shape:
  acts:
    type: ${type}
    entries: ${entries}
`;

describe("the errors in a broken file", () => {
  test("a misspelled field is reported with the field it leaves missing", () => {
    const error = errorFrom(`version: 1
kind: timeline
shape:
  acts:
    tpye: interval
    entries:
      setup: { at: 0 }
`);
    expect(error.errors).toEqual([
      { text: 'shape.acts: missing "type"', line: 4, column: 3 },
      { text: 'shape.acts: unknown field "tpye"', line: 5, column: 5 },
    ]);
    expect(error.message).toBe(
      `line 4, column 3: shape.acts: missing "type"
line 5, column 5: shape.acts: unknown field "tpye"`,
    );
  });

  test("schema errors are in file order, after those without a position", () => {
    const error = errorFrom(`version: 2
shape:
  acts:
    type: interval
    entries:
      setup: { at: 0, lable: Setup }
      crisis: { at: 2 }
  turns:
    type: points
    entries: {}
meta: { title: "" }
data:
  acts.setup: 1977
  acts: hi
`);
    expect(error.errors).toEqual([
      { text: 'missing "kind"' },
      { text: "version: must be 1", line: 1, column: 1 },
      { text: 'shape.acts.entries.setup: unknown field "lable"', line: 6, column: 23 },
      { text: "shape.acts.entries.crisis.at: must be < 1", line: 7, column: 17 },
      { text: "shape.turns.type: must be one of: interval, point", line: 9, column: 5 },
      { text: "shape.turns.entries: must not be empty", line: 10, column: 5 },
      { text: "meta.title: is blank", line: 11, column: 9 },
      { text: "data.acts.setup: must be string", line: 13, column: 3 },
      {
        text: 'data: bad key "acts", must be lane.entry, each made of ' + KEY_RULES,
        line: 14,
        column: 3,
      },
    ]);
    expect(error.message).toBe(`missing "kind"
line 1, column 1: version: must be 1
line 6, column 23: shape.acts.entries.setup: unknown field "lable"
line 7, column 17: shape.acts.entries.crisis.at: must be < 1
line 9, column 5: shape.turns.type: must be one of: interval, point
line 10, column 5: shape.turns.entries: must not be empty
line 11, column 9: meta.title: is blank
line 13, column 3: data.acts.setup: must be string
line 14, column 3: data: bad key "acts", must be lane.entry, each made of ${KEY_RULES}`);
  });

  test("every wrong position and reference is reported, in file order", () => {
    const error = errorFrom(`version: 1
kind: timeline
data:
  acts.six: hi
shape:
  turns:
    type: point
    entries:
      a: { at: 0.1 }
      b: { at: 0.1 }
      c: { at: { end: acts.ten } }
  acts:
    type: interval
    entries:
      one: { at: 0.2 }
      two: { at: 0.5 }
      three: { at: 0.4 }
`);
    expect(error.errors.map(({ line, text }) => `${line} ${text}`)).toEqual([
      '4 data.acts.six: no entry "acts.six" in shape',
      '10 shape.turns.entries.b.at: same position as "a"',
      '11 shape.turns.entries.c.at.end: no interval "acts.ten" in shape',
      "15 shape.acts.entries.one.at: first interval must start at 0",
      '17 shape.acts.entries.three.at: must be greater than 0.5, where the interval before it ("two") starts',
    ]);
  });

  test("a point on a misplaced interval is not also at the same position as another", () => {
    const error = errorFrom(`version: 1
kind: timeline
shape:
  acts:
    type: interval
    entries:
      one: { at: 0 }
      two: { at: 0.5 }
      three: { at: 0.4 }
  turns:
    type: point
    entries:
      a: { at: 0.4 }
      b: { at: { start: acts.three } }
`);
    expect(error.errors.map(({ line }) => line)).toEqual([9]);
  });

  test("a missing space after a colon is an unknown field", () => {
    const error = errorFrom(fileWithEntriesOnLine6("interval", "{ setup: { at:0.3 } }"));
    expect(error.errors).toEqual([
      { text: 'shape.acts.entries.setup: missing "at"', line: 6, column: 16 },
      { text: 'shape.acts.entries.setup: unknown field "at:0.3"', line: 6, column: 25 },
    ]);
    expect(error.message).toBe(`line 6, column 16: shape.acts.entries.setup: missing "at"
line 6, column 25: shape.acts.entries.setup: unknown field "at:0.3"`);
  });

  test("a typo in the first interval's at is not also a wrong start", () => {
    const error = errorFrom(
      fileWithEntriesOnLine6("interval", "{ setup: { ta: 0 }, end: { at: 0.5 } }"),
    );
    expect(error.errors).toEqual([
      { text: 'shape.acts.entries.setup: missing "at"', line: 6, column: 16 },
      { text: 'shape.acts.entries.setup: unknown field "ta"', line: 6, column: 25 },
    ]);
    expect(error.message).toBe(`line 6, column 16: shape.acts.entries.setup: missing "at"
line 6, column 25: shape.acts.entries.setup: unknown field "ta"`);
  });

  describe.each(["interval", "point"])("entries of a lane of type %s", (type) => {
    test.each([
      ["empty", "{}", "must not be empty"],
      ["blank", "", "is blank"],
      ["text", "hi", "must be object"],
      ["a list", "[a]", "must be object"],
    ])("that are %s are reported once", (_name, entries, description) => {
      const error = errorFrom(fileWithEntriesOnLine6(type, entries));
      expect(error.errors).toEqual([
        { text: `shape.acts.entries: ${description}`, line: 6, column: 5 },
      ]);
      expect(error.message).toBe(`line 6, column 5: shape.acts.entries: ${description}`);
    });
  });

  test.each([
    ["a/b", "a/b"],
    ["a~1b", "a~1b"],
    ["1", "1"],
    ["1.0", "1"],
    ['""', ""],
    ["~", ""],
    ["true!", "true!"],
  ])("errors in and under the bad key %s have its position", (yamlKey, key) => {
    const error = errorFrom(fileWithEntriesOnLine6("point", `{ ok: { at: 0 }, ${yamlKey}: {} }`));
    expect(error.errors).toEqual([
      { text: `shape.acts.entries.${key}: missing "at"`, line: 6, column: 31 },
      {
        text: `shape.acts.entries: bad key "${key}", must be made of ` + KEY_RULES,
        line: 6,
        column: 31,
      },
    ]);
    expect(error.message).toBe(`line 6, column 31: shape.acts.entries.${key}: missing "at"
line 6, column 31: shape.acts.entries: bad key "${key}", must be made of ${KEY_RULES}`);
  });

  test.each([
    ["[a, b]", "[ a, b ]"],
    ["{ a: b }", "{ a: b }"],
  ])("the bad key %s has its own position", (yamlKey, key) => {
    expect(errorFrom(withText("hi").replace("acts.one", yamlKey)).errors).toEqual([
      {
        text: `data: bad key "${key}", must be lane.entry, each made of ` + KEY_RULES,
        line: 5,
        column: 3,
      },
    ]);
  });

  test("every YAML error is reported with the parser's message, then one hint", () => {
    const error = errorFrom("version: 1: 2\nkind: @timeline\n");
    expect(error.errors).toEqual([
      { text: "Nested mappings are not allowed in compact mappings", line: 1, column: 10 },
      { text: "Plain value cannot start with reserved character @", line: 2, column: 7 },
    ]);
    expect(error.message)
      .toBe(`line 1, column 10: Nested mappings are not allowed in compact mappings
line 2, column 7: Plain value cannot start with reserved character @
${HINT}`);
  });

  test("the same YAML error on two lines is reported twice", () => {
    expect(errorFrom("a: 1\na: 1\na: 1\n").errors).toEqual([
      { text: "Map keys must be unique", line: 2, column: 1 },
      { text: "Map keys must be unique", line: 3, column: 1 },
    ]);
  });

  test("an error the parser repeats is reported once", () => {
    const error = errorFrom("shape: { acts: {\n");
    expect(error.errors).toEqual([
      { text: expect.stringContaining("Flow map"), line: 2, column: 1 },
    ]);
  });
});

const withText = (text: string) =>
  `version: 1\nkind: timeline\nshape: { ${ACTS} }\ndata:\n  acts.one: ${text}\n`;

describe("YAML features that change text", () => {
  test.each([
    ["&x", 'anchor "&x"'],
    ["&x she serves", 'anchor "&x"'],
    ["*sigh", 'alias "*sigh"'],
    ["*sigh*", 'alias "*sigh*"'],
    ["!wow she serves", 'tag "!wow"'],
    ["! she serves", 'tag "!"'],
    ["!!str she serves", 'tag "!!str"'],
    ["!<tag:x> she serves", 'tag "!<tag:x>"'],
  ])("%s is not supported", (text, feature) => {
    const error = errorFrom(withText(text));
    expect(error.errors).toEqual([
      { text: `data.acts.one: ${feature} is not supported`, line: 5, column: 3 },
    ]);
    expect(error.message).toBe(
      `line 5, column 3: data.acts.one: ${feature} is not supported\n${HINT}`,
    );
  });

  test("correctly used ones are all reported, before any schema error, with one hint", () => {
    const error = errorFrom(`version: 1
shape: !!map
  acts:
    entries: &same !wow { one: { at: 0 } }
  &x turns:
    entries: *same
`);
    expect(error.errors).toEqual([
      { text: 'shape: tag "!!map" is not supported', line: 2, column: 1 },
      { text: 'shape.acts.entries: anchor "&same" is not supported', line: 4, column: 5 },
      { text: 'shape.acts.entries: tag "!wow" is not supported', line: 4, column: 5 },
      { text: 'shape.turns: anchor "&x" is not supported', line: 5, column: 6 },
      { text: 'shape.turns.entries: alias "*same" is not supported', line: 6, column: 5 },
    ]);
    expect(error.message).toBe(`line 2, column 1: shape: tag "!!map" is not supported
line 4, column 5: shape.acts.entries: anchor "&same" is not supported
line 4, column 5: shape.acts.entries: tag "!wow" is not supported
line 5, column 6: shape.turns: anchor "&x" is not supported
line 6, column 5: shape.turns.entries: alias "*same" is not supported
${HINT}`);
  });

  test("the nearest key can be inside a list", () => {
    expect(errorFrom(fileWithEntriesOnLine6("point", "\n      - text: *sigh")).errors).toEqual([
      { text: 'shape.acts.entries.text: alias "*sigh" is not supported', line: 7, column: 9 },
    ]);
  });

  test.each([
    ["*sigh", "*sigh"],
    ["[*sigh]", "[ *sigh ]"],
  ])("the nearest key can be the alias's own key, %s", (yamlKey, key) => {
    expect(errorFrom(`${withText("hi")}  ? ${yamlKey}\n  : hi\n`).errors).toEqual([
      { text: `data.${key}: alias "*sigh" is not supported`, line: 6, column: 5 },
    ]);
  });

  test("the whole file has no nearest key", () => {
    expect(errorFrom("!wow {}").errors).toEqual([{ text: 'tag "!wow" is not supported' }]);
  });

  test("a YAML 1.1 file is read as YAML 1.2", () => {
    expect(errorFrom(`%YAML 1.1\n---\n${withText("yes")}  <<: hi\n`).errors).toEqual([
      {
        text: 'data: bad key "<<", must be lane.entry, each made of ' + KEY_RULES,
        line: 8,
        column: 3,
      },
    ]);
  });

  test.each([
    ["Tom & Jerry run!", "Tom & Jerry run!"],
    ["gave 50% away", "gave 50% away"],
    ["2 * 3", "2 * 3"],
    ["she serves # a note", "she serves"],
    ['"*sigh"', "*sigh"],
    ["|-\n    !wow & *sigh", "!wow & *sigh"],
  ])("%s is still valid text", (text, expected) => {
    expect(readTimeline(withText(text)).lanes[0]!.entries[0]!.text).toBe(expected);
  });
});

describe("a broken file", () => {
  const interval = (entries: string) => `{ acts: { type: interval, entries: { ${entries} } } }`;

  test.each([
    ["empty file", "", "file is empty"],
    ["missing version", `kind: timeline\nshape: { ${ACTS} }`, 'missing "version"'],
    ["missing kind", `version: 1\nshape: { ${ACTS} }`, 'missing "kind"'],
    ["missing shape", "version: 1\nkind: timeline", 'missing "shape"'],
    [
      "missing entries",
      file("{ acts: { type: interval } }"),
      'line 3, column 10: shape.acts: missing "entries"',
    ],
    [
      "unknown field at the top",
      `version: 1\nkind: timeline\nshape: { ${ACTS} }\nfoo: 1`,
      'line 4, column 1: unknown field "foo"',
    ],
    [
      "unknown field in meta",
      `version: 1\nkind: timeline\nmeta: { foo: 1 }\nshape: { ${ACTS} }`,
      'line 3, column 9: meta: unknown field "foo"',
    ],
    [
      "unknown field in a lane",
      file("{ acts: { type: interval, foo: 1, entries: { a: { at: 0 } } } }"),
      'line 3, column 34: shape.acts: unknown field "foo"',
    ],
    [
      "wrong version",
      `version: 2\nkind: timeline\nshape: { ${ACTS} }`,
      "line 1, column 1: version: must be 1",
    ],
    [
      "wrong kind",
      `version: 1\nkind: map\nshape: { ${ACTS} }`,
      'line 2, column 1: kind: must be "timeline"',
    ],
    ["no lanes", file("{}"), "line 3, column 1: shape: must not be empty"],
    ["empty lane", file(interval("")), "line 3, column 34: shape.acts.entries: must not be empty"],
    [
      "missing type",
      file("{ acts: { entries: { a: { at: 0 } } } }"),
      'line 3, column 10: shape.acts: missing "type"',
    ],
    [
      "missing type, no entry at 0",
      file("{ turns: { entries: { a: { at: 0.1 } } } }"),
      'line 3, column 10: shape.turns: missing "type"',
    ],
    [
      "missing type, relative position",
      file(`{ ${ACTS}, turns: { entries: { a: { at: { end: acts.one } } } } }`),
      'line 3, column 84: shape.turns: missing "type"',
    ],
    [
      "wrong type",
      file("{ acts: { type: points, entries: { a: { at: 0 } } } }"),
      "line 3, column 18: shape.acts.type: must be one of: interval, point",
    ],
    [
      "unknown field",
      file(interval("a: { at: 0, lable: A }")),
      'line 3, column 57: shape.acts.entries.a: unknown field "lable"',
    ],
    [
      "missing at",
      file(interval("a: {}")),
      'line 3, column 45: shape.acts.entries.a: missing "at"',
    ],
    [
      "key with a dot",
      file("{ 'a.b': { type: point, entries: { a: { at: 0 } } } }"),
      `line 3, column 10: shape: bad key "a.b", must be made of ${KEY_RULES}`,
    ],
    [
      "key starting with _",
      file(interval("_a: { at: 0 }")),
      `line 3, column 45: shape.acts.entries: bad key "_a", must be made of ${KEY_RULES}`,
    ],
    [
      "accented key",
      file(interval("été: { at: 0 }")),
      `line 3, column 45: shape.acts.entries: bad key "été", must be made of ${KEY_RULES}`,
    ],
    [
      "numeric key",
      file(interval("1: { at: 0 }")),
      `line 3, column 45: shape.acts.entries: bad key "1", must be made of ${KEY_RULES}`,
    ],
    [
      "position below 0",
      file(points("a: { at: -0.1 }")),
      "line 3, column 122: shape.turns.entries.a.at: must be >= 0",
    ],
    [
      "position above 1",
      file(points("a: { at: 1.1 }")),
      "line 3, column 122: shape.turns.entries.a.at: must be <= 1",
    ],
    [
      "interval starting at 1",
      file(interval("a: { at: 0 }, b: { at: 1 }")),
      "line 3, column 64: shape.acts.entries.b.at: must be < 1",
    ],
    [
      "relative interval",
      file(interval("a: { at: 0 }, b: { at: { end: acts.a } }")),
      "line 3, column 64: shape.acts.entries.b.at: must be number",
    ],
    [
      "text as interval position",
      file(interval("a: { at: '0' }")),
      "line 3, column 50: shape.acts.entries.a.at: must be number",
    ],
    [
      "first interval not at 0",
      file(interval("a: { at: 0.1 }")),
      "line 3, column 50: shape.acts.entries.a.at: first interval must start at 0",
    ],
    [
      "first interval not at 0, but a later one is",
      file(interval("a: { at: 0.5 }, b: { at: 0 }")),
      "line 3, column 50: shape.acts.entries.a.at: first interval must start at 0",
    ],
    [
      "intervals out of order",
      file(interval("a: { at: 0 }, b: { at: 0.5 }, c: { at: 0.2 }")),
      'line 3, column 80: shape.acts.entries.c.at: must be greater than 0.5, where the interval before it ("b") starts',
    ],
    [
      "intervals sharing a start",
      file(interval("a: { at: 0 }, b: { at: 0.5 }, c: { at: 0.5 }")),
      'line 3, column 80: shape.acts.entries.c.at: must be greater than 0.5, where the interval before it ("b") starts',
    ],
    [
      "old relative name",
      file(points("a: { at: { before: acts.one } }")),
      'line 3, column 128: shape.turns.entries.a.at: unknown field "before"',
    ],
    [
      "empty relative position",
      file(points("a: { at: {} }")),
      "line 3, column 122: shape.turns.entries.a.at: must not be empty",
    ],
    [
      "two relative edges",
      file(points("a: { at: { start: acts.one, end: acts.one } }")),
      "line 3, column 122: shape.turns.entries.a.at: must have only one of: start, center, end",
    ],
    [
      "all three relative edges",
      file(points("a: { at: { start: acts.one, center: acts.one, end: acts.one } }")),
      "line 3, column 122: shape.turns.entries.a.at: must have only one of: start, center, end",
    ],
    [
      "a relative edge and an unknown field",
      file(points("a: { at: { end: acts.one, offset: 0.1 } }")),
      'line 3, column 143: shape.turns.entries.a.at: unknown field "offset"',
    ],
    [
      "two relative edges and an unknown field",
      file(points("a: { at: { start: acts.one, end: acts.one, offset: 0.1 } }")),
      `line 3, column 122: shape.turns.entries.a.at: must have only one of: start, center, end
line 3, column 160: shape.turns.entries.a.at: unknown field "offset"`,
    ],
    [
      "two unknown fields in a relative position",
      file(points("a: { at: { before: acts.one, offset: 0.1 } }")),
      `line 3, column 128: shape.turns.entries.a.at: unknown field "before"
line 3, column 146: shape.turns.entries.a.at: unknown field "offset"`,
    ],
    [
      "reference without a lane",
      file(points("a: { at: { end: one } }")),
      "line 3, column 128: shape.turns.entries.a.at.end: must name an entry as lane.entry",
    ],
    [
      "unknown interval",
      file(points("a: { at: { end: acts.six } }")),
      'line 3, column 128: shape.turns.entries.a.at.end: no interval "acts.six" in shape',
    ],
    [
      "reference in the wrong case",
      file(points("a: { at: { end: acts.One } }")),
      'line 3, column 128: shape.turns.entries.a.at.end: no interval "acts.One" in shape',
    ],
    [
      "reference to a point",
      file(points("a: { at: 0.1 }, b: { at: { end: turns.a } }")),
      'line 3, column 144: shape.turns.entries.b.at.end: "turns.a" is a point, but must be an interval',
    ],
    [
      "points sharing a position",
      file(points("a: { at: 0.25 }, b: { at: { end: acts.one } }")),
      'line 3, column 139: shape.turns.entries.b.at: same position as "a"',
    ],
    [
      "data for no entry",
      file(`{ ${ACTS} }`, "{ acts.six: hi }"),
      'line 4, column 9: data.acts.six: no entry "acts.six" in shape',
    ],
    [
      "data naming an inherited property",
      file(`{ ${ACTS} }`, "{ acts.constructor: hi }"),
      'line 4, column 9: data.acts.constructor: no entry "acts.constructor" in shape',
    ],
    [
      "data without a lane",
      file(`{ ${ACTS} }`, "{ one: hi }"),
      `line 4, column 9: data: bad key "one", must be lane.entry, each made of ${KEY_RULES}`,
    ],
    [
      "blank text",
      `version: 1\nkind: timeline\nshape: { ${ACTS} }\ndata:\n  acts.one:\n`,
      "line 5, column 3: data.acts.one: is blank",
    ],
    [
      "label of only spaces",
      file(interval("a: { at: 0, label: '  ' }")),
      "line 3, column 57: shape.acts.entries.a.label: is blank",
    ],
    [
      "second YAML document",
      `${file(`{ ${ACTS} }`)}---\nversion: 1`,
      `line 5, column 1: a second YAML document starts here, but a file holds only one timeline\n${HINT}`,
    ],
    [
      "blank type",
      file("{ acts: { type: , entries: { a: { at: 0 } } } }"),
      "line 3, column 18: shape.acts.type: is blank",
    ],
    [
      "blank data",
      `version: 1\nkind: timeline\nshape: { ${ACTS} }\ndata:\n`,
      "line 4, column 1: data: is blank",
    ],
    [
      "data that isn't text",
      file(`{ ${ACTS} }`, "{ acts.one: 1977 }"),
      "line 4, column 9: data.acts.one: must be string",
    ],
  ])("%s", (_name, source, message) => {
    expect(errorFrom(source).message).toBe(message);
  });

  test.each([
    ["bad YAML", "version: [1", /^line 1, column 12: Flow sequence/],
    ["duplicate key", "version: 1\nversion: 1", /^line 2, column 1: Map keys must be unique/],
    [
      "duplicate entry key",
      file(interval("a: { at: 0 }, a: { at: 0.5 }")),
      /^line 3, column 59: Map keys must be unique/,
    ],
  ])("%s has the parser's message", (_name, source, message) => {
    expect(errorFrom(source).message).toMatch(message);
  });
});
