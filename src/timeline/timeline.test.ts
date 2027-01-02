import { describe, expect, test } from "vitest";
import example from "../../examples/a-new-hope.toml?raw";
import { readTimeline, TimelineError } from "./timeline";

const HEADER = `version = 1
kind = "timeline"
`;

const ACTS = `[shape.acts]
type = "interval"
entries.one = { at = 0 }
entries.two = { at = 0.25 }
`;

const intervalsFromLine5 = (entries: string) => `${HEADER}[shape.acts]
type = "interval"
${entries}
`;

const pointsFromLine9 = (entries: string) => `${HEADER}${ACTS}[shape.turns]
type = "point"
${entries}
`;

const dataFromLine8 = (data: string) => `${HEADER}${ACTS}[data]
${data}
`;

const readPoints = (entries: string) => {
  const lane = readTimeline(pointsFromLine9(entries)).lanes[1]!;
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

  test("the Save the Cat preset gives its entries, at their pages of a 110-page screenplay", () => {
    const lanes = readTimeline(`${HEADER}preset = "save_the_cat@1"`).lanes.map(
      ({ type, key, label, entries }) => ({
        lane: [type, key, label],
        entries: entries.map((entry) => [
          Math.round(110 * ("position" in entry ? entry.position : entry.start)),
          entry.key,
          entry.label,
        ]),
      }),
    );
    expect(lanes).toEqual([
      {
        lane: ["interval", "acts", "Acts"],
        entries: [
          [0, "one", "Act One"],
          [25, "two", "Act Two"],
          [85, "three", "Act Three"],
        ],
      },
      {
        lane: ["interval", "stretches", "Stretches"],
        entries: [
          [0, "set_up", "Set-Up"],
          [12, "debate", "Debate"],
          [25, "fun_and_games", "Fun and Games"],
          [55, "bad_guys_close_in", "Bad Guys Close In"],
          [75, "dark_night", "Dark Night of the Soul"],
          [85, "finale", "Finale"],
        ],
      },
      {
        lane: ["point", "moments", "Moments"],
        entries: [
          [0, "opening_image", "Opening Image"],
          [5, "theme_stated", "Theme Stated"],
          [12, "catalyst", "Catalyst"],
          [25, "break_into_two", "Break into Two"],
          [30, "b_story", "B Story"],
          [55, "midpoint", "Midpoint"],
          [75, "all_is_lost", "All Is Lost"],
          [85, "break_into_three", "Break into Three"],
          [110, "final_image", "Final Image"],
        ],
      },
    ]);
  });

  test("the Story Circle preset gives its eight steps, with text from data", () => {
    const { lanes } = readTimeline(`${HEADER}preset = "story_circle@1"
[data]
story_circle.need = "Obi-Wan and Leia need help"
`);
    expect(lanes).toMatchObject([{ key: "story_circle", label: "Story Circle Stages" }]);
    expect(lanes[0]!.entries).toMatchObject([
      { key: "you", label: "You", start: 0 },
      { key: "need", label: "Need", start: 0.125, text: "Obi-Wan and Leia need help" },
      { key: "go", label: "Go", start: 0.25 },
      { key: "search", label: "Search", start: 0.375 },
      { key: "find", label: "Find", start: 0.5 },
      { key: "take", label: "Take", start: 0.625 },
      { key: "return", label: "Return", start: 0.75 },
      { key: "change", label: "Change", start: 0.875, end: 1 },
    ]);
  });

  test("lanes keep the order they are first mentioned in, points are sorted by position", () => {
    const { lanes } = readTimeline(`${HEADER}[shape.z]
type = "point"
${ACTS}[shape.z.entries]
b = { at = 0.9 }
a = { at = 0.1 }
`);
    expect(lanes.map((lane) => lane.key)).toEqual(["z", "acts"]);
    expect(lanes[0]!.entries.map((entry) => entry.key)).toEqual(["a", "b"]);
  });

  test("a point can refer to an interval in a later lane", () => {
    const { lanes } = readTimeline(`${HEADER}[shape.turns]
type = "point"
entries.a = { at.end = "acts.one" }
${ACTS}`);
    expect(lanes[0]!.entries).toMatchObject([{ position: 0.25 }]);
  });

  test("an explicit label wins, and capitals in keys are kept", () => {
    expect(
      readPoints(`entries.FBI_arrives = { at = 0.1 }
entries.b = { at = 0.2, label = "end of b" }`),
    ).toMatchObject([{ label: "FBI Arrives" }, { label: "end of b" }]);
  });

  test("positions are not rounded", () => {
    const { lanes } = readTimeline(`${HEADER}[shape.thirds]
type = "interval"
entries.a = { at = 0 }
entries.b = { at = 0.3333333333 }
[shape.turns]
type = "point"
entries.m = { at.center = "thirds.a" }
`);
    expect(lanes[1]!.entries).toMatchObject([{ position: 0.16666666665 }]);
  });

  test("text can follow the story across lanes that reuse entry keys", () => {
    const { lanes } = readTimeline(`${HEADER}${ACTS}[shape.halves]
type = "interval"
entries.one = { at = 0 }
entries.two = { at = 0.5 }
[data]
acts.one = "act one"
halves.two = "second half"
acts.two = "act two"
`);
    expect(lanes[0]!.entries).toMatchObject([{ text: "act one" }, { text: "act two" }]);
    expect(lanes[1]!.entries).toMatchObject([
      { text: undefined },
      { start: 0.5, text: "second half" },
    ]);
  });

  test("text can be empty", () => {
    expect(readTimeline(dataFromLine8('acts.one = ""')).lanes[0]!.entries[0]!.text).toBe("");
  });

  test("only lanes with data are shown, whole", () => {
    const { lanes } = readTimeline(`${HEADER}${ACTS}[shape.turns]
type = "point"
entries.a = { at.end = "acts.one" }
entries.b = { at = 0.5 }
[data]
turns.b = ""
`);
    expect(lanes).toMatchObject([
      { key: "turns", entries: [{ key: "a", position: 0.25 }, { text: "" }] },
    ]);
  });

  test("every lane is shown while no entry has data", () => {
    const { lanes } = readTimeline(`${HEADER}${ACTS}[shape.turns]
type = "point"
entries.a = { at = 0.5 }
[data.acts]
`);
    expect(lanes.map((lane) => lane.key)).toEqual(["acts", "turns"]);
  });

  test("meta and data are optional", () => {
    expect(readTimeline(HEADER + ACTS).title).toBeUndefined();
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

const KEY_RULES = "letters (A to Z), digits and underscores, starting with a letter";

describe("the errors in a broken file", () => {
  test("schema errors are in file order, after those without a location", () => {
    const error = errorFrom(`version = 2
meta.title = ""

[shape.acts]
type = "interval"
entries.setup = { at = 0, lable = "Setup" }
entries.crisis = { at = 2 }

[shape.turns]
type = "points"
entries = {}

[data]
acts.setup = 1977
acts.crisis = 1977-05-25
turns = "hi"
`);
    expect(error.errors).toEqual([
      { text: 'missing "kind"' },
      { text: "version: must be 1", line: 1, column: 1 },
      { text: "meta.title: is blank", line: 2, column: 6 },
      { text: 'shape.acts.entries.setup: unknown field "lable"', line: 6, column: 27 },
      { text: "shape.acts.entries.crisis.at: must be < 1", line: 7, column: 20 },
      { text: "shape.turns.type: must be one of: interval, point", line: 10, column: 1 },
      { text: "shape.turns.entries: must not be empty", line: 11, column: 1 },
      { text: "data.acts.setup: must be string", line: 14, column: 6 },
      { text: "data.acts.crisis: must be string", line: 15, column: 6 },
      { text: "data.turns: must be object", line: 16, column: 1 },
    ]);
    expect(error.message).toMatch(/^missing "kind"\nline 1, column 1: version: must be 1\n/);
  });

  test("every wrong position and reference is reported, in file order", () => {
    const error = errorFrom(`version = 1
kind = "timeline"
data.acts.six = "hi"
[shape.turns]
type = "point"
entries.a = { at = 0.1 }
entries.b = { at = 0.1 }
entries.c = { at.end = "acts.ten" }
[shape.acts]
type = "interval"
entries.one = { at = 0.2 }
entries.two = { at = 0.5 }
entries.three = { at = 0.4 }
`);
    expect(error.errors.map(({ line, text }) => `${line} ${text}`)).toEqual([
      '3 data.acts.six: no entry "acts.six" in shape',
      '7 shape.turns.entries.b.at: same position as "a"',
      '8 shape.turns.entries.c.at.end: no interval "acts.ten" in shape',
      "11 shape.acts.entries.one.at: first interval must start at 0",
      '13 shape.acts.entries.three.at: must be greater than 0.5, where the interval before it ("two") starts',
    ]);
  });

  test("points on a lane with an error are not also checked for sharing a position", () => {
    const error = errorFrom(`${intervalsFromLine5(`entries.one = { at = 0 }
entries.two = { at = 0.5 }
entries.three = { at = 0.4 }`)}[shape.turns]
type = "point"
entries.a = { at = 0 }
entries.b = { at.start = "acts.one" }
`);
    expect(error.errors.map(({ line }) => line)).toEqual([7]);
  });

  test("a typo in the first interval's at is not also a wrong start", () => {
    expect(errorFrom(intervalsFromLine5("entries.setup = { ta = 0 }")).errors).toEqual([
      { text: 'shape.acts.entries.setup: missing "at"', line: 5, column: 9 },
      { text: 'shape.acts.entries.setup: unknown field "ta"', line: 5, column: 19 },
    ]);
  });

  describe.each(["interval", "point"])("entries of a lane of type %s", (type) => {
    test.each([
      ["empty", "{}", "must not be empty"],
      ["text", '"hi"', "must be object"],
    ])("that are %s are reported once", (_name, entries, description) => {
      expect(
        errorFrom(`${HEADER}[shape.acts]\ntype = "${type}"\nentries = ${entries}\n`).errors,
      ).toEqual([{ text: `shape.acts.entries: ${description}`, line: 5, column: 1 }]);
    });
  });

  test.each([
    ['"a/b"', "a/b"],
    ['"a~1b"', "a~1b"],
    ['"a.b"', "a.b"],
    ['""', ""],
    ["1", "1"],
    ["_a", "_a"],
    ['"été"', "été"],
  ])("errors in and under the bad key %s have its location", (tomlKey, key) => {
    expect(errorFrom(pointsFromLine9(`entries.${tomlKey} = {}`)).errors).toEqual([
      { text: `shape.turns.entries.${key}: missing "at"`, line: 9, column: 9 },
      {
        text: `shape.turns.entries: bad key "${key}", must be made of ${KEY_RULES}`,
        line: 9,
        column: 9,
      },
    ]);
  });
});

describe("a broken file", () => {
  test.each([
    ["empty file", "", 'missing "shape" or "preset"\nmissing "version"\nmissing "kind"'],
    [
      "preset beside a shape",
      `${HEADER}preset = "story_circle@1"\n${ACTS}`,
      'line 3, column 1: preset: can\'t be used together with "shape"',
    ],
    [
      "preset without a version",
      `${HEADER}preset = "story_circle"\n`,
      "line 3, column 1: preset: must look like name@version",
    ],
    [
      "unknown preset, hiding errors about its entries",
      `${HEADER}preset = "story_circel@1"\ndata.story_circle.you = "hi"\n`,
      'line 3, column 1: preset: no preset "story_circel"',
    ],
    [
      "unknown variant of a preset",
      `${HEADER}preset = "story_circle.moments@1"\n`,
      'line 3, column 1: preset: no preset "story_circle.moments"',
    ],
    [
      "unknown version of a preset",
      `${HEADER}preset = "story_circle@9"\n`,
      'line 3, column 1: preset: no version 9 of "story_circle"',
    ],
    [
      "data for an entry the preset doesn't have",
      `${HEADER}preset = "story_circle@1"\ndata.story_circle.won = "hi"\n`,
      'line 4, column 19: data.story_circle.won: no entry "story_circle.won" in preset "story_circle@1"',
    ],
    [
      "unknown field at the top",
      `foo = 1\n${HEADER}${ACTS}`,
      'line 1, column 1: unknown field "foo"',
    ],
    [
      "unknown field in meta",
      `${HEADER}meta.foo = 1\n${ACTS}`,
      'line 3, column 6: meta: unknown field "foo"',
    ],
    [
      "wrong kind",
      `version = 1\nkind = "map"\n${ACTS}`,
      'line 2, column 1: kind: must be "timeline"',
    ],
    ["no lanes", `${HEADER}[shape]\n`, "line 3, column 2: shape: must not be empty"],
    [
      "missing entries",
      `${HEADER}[shape.acts]\ntype = "interval"\n`,
      'line 3, column 8: shape.acts: missing "entries"',
    ],
    [
      "missing type, relative position",
      `${HEADER}${ACTS}[shape.turns]\nentries.a = { at.end = "acts.one" }\n`,
      'line 7, column 8: shape.turns: missing "type"',
    ],
    [
      "lane key with a dot",
      `${HEADER}[shape."a.b"]\ntype = "point"\nentries.a = { at = 0 }\n`,
      `line 3, column 8: shape: bad key "a.b", must be made of ${KEY_RULES}`,
    ],
    [
      "position below 0",
      pointsFromLine9("entries.a = { at = -0.1 }"),
      "line 9, column 15: shape.turns.entries.a.at: must be >= 0",
    ],
    [
      "position above 1",
      pointsFromLine9("entries.a = { at = 1.1 }"),
      "line 9, column 15: shape.turns.entries.a.at: must be <= 1",
    ],
    [
      "position that isn't finite",
      pointsFromLine9("entries.a = { at = nan }"),
      "line 9, column 15: shape.turns.entries.a.at: must be number or object",
    ],
    [
      "interval starting at 1",
      intervalsFromLine5("entries.a = { at = 0 }\nentries.b = { at = 1 }"),
      "line 6, column 15: shape.acts.entries.b.at: must be < 1",
    ],
    [
      "relative interval",
      intervalsFromLine5('entries.a = { at = 0 }\nentries.b = { at.end = "acts.a" }'),
      "line 6, column 15: shape.acts.entries.b.at: must be number",
    ],
    [
      "first interval not at 0, but a later one is",
      intervalsFromLine5("entries.a = { at = 0.5 }\nentries.b = { at = 0 }"),
      "line 5, column 15: shape.acts.entries.a.at: first interval must start at 0",
    ],
    [
      "intervals sharing a start",
      intervalsFromLine5(
        "entries.a = { at = 0 }\nentries.b = { at = 0.5 }\nentries.c = { at = 0.5 }",
      ),
      'line 7, column 15: shape.acts.entries.c.at: must be greater than 0.5, where the interval before it ("b") starts',
    ],
    [
      "empty relative position",
      pointsFromLine9("entries.a = { at = {} }"),
      "line 9, column 15: shape.turns.entries.a.at: must not be empty",
    ],
    [
      "two relative edges and an unknown field",
      pointsFromLine9(
        'entries.a = { at.start = "acts.one", at.end = "acts.one", at.offset = 0.1 }',
      ),
      `line 9, column 15: shape.turns.entries.a.at: must have only one of: start, center, end
line 9, column 62: shape.turns.entries.a.at: unknown field "offset"`,
    ],
    [
      "two unknown fields in a relative position",
      pointsFromLine9('entries.a = { at = { before = "acts.one", offset = 0.1 } }'),
      `line 9, column 22: shape.turns.entries.a.at: unknown field "before"
line 9, column 43: shape.turns.entries.a.at: unknown field "offset"`,
    ],
    [
      "reference without a lane",
      pointsFromLine9('entries.a = { at.end = "one" }'),
      "line 9, column 18: shape.turns.entries.a.at.end: must name an entry as lane.entry",
    ],
    [
      "reference to a point",
      pointsFromLine9('entries.a = { at = 0.1 }\nentries.b = { at.end = "turns.a" }'),
      'line 10, column 18: shape.turns.entries.b.at.end: "turns.a" is a point, but must be an interval',
    ],
    [
      "points sharing a position",
      pointsFromLine9('entries.a = { at = 0.25 }\nentries.b = { at.end = "acts.one" }'),
      'line 10, column 15: shape.turns.entries.b.at: same position as "a"',
    ],
    [
      "data naming an inherited property",
      dataFromLine8('acts.constructor = "hi"'),
      'line 8, column 6: data.acts.constructor: no entry "acts.constructor" in shape',
    ],
    [
      "bad key in a lane's data",
      dataFromLine8('acts."a.b" = "hi"'),
      `line 8, column 6: data.acts: bad key "a.b", must be made of ${KEY_RULES}`,
    ],
    [
      "label of only spaces",
      intervalsFromLine5('entries.a = { at = 0, label = "  " }'),
      "line 5, column 23: shape.acts.entries.a.label: is blank",
    ],
    [
      "date as a table",
      dataFromLine8("acts = 1977-05-25"),
      "line 8, column 1: data.acts: must be object",
    ],
    [
      "date as a point's position",
      pointsFromLine9("entries.a = { at = 1977-05-25 }"),
      "line 9, column 15: shape.turns.entries.a.at: must be number or object",
    ],
    [
      "list of tables",
      `${HEADER}[[shape.acts]]\ntype = "interval"\n[shape.acts.entries]\none = { at = 0 }\n`,
      "line 3, column 9: shape.acts: must be object",
    ],
  ])("%s", (_name, source, message) => {
    expect(errorFrom(source).message).toBe(message);
  });

  test("__proto__ is a bad key like any other, and leaves later files alone", () => {
    expect(errorFrom(dataFromLine8('__proto__.one = "hi"')).message).toBe(
      `line 8, column 1: data: bad key "__proto__", must be made of ${KEY_RULES}`,
    );
    expect(() => readTimeline(example)).not.toThrow();
  });

  test("the same key twice has the second one's location", () => {
    expect(
      errorFrom(intervalsFromLine5("entries.a = { at = 0 }\nentries.a = { at = 0.5 }")).errors,
    ).toMatchObject([{ line: 6, column: 9 }]);
  });
});
