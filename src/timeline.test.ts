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

  test("Save the Cat has fifteen beats, each at its page of a 110-page screenplay", () => {
    const [acts, stretches, moments] = readTimeline(saveTheCat).lanes;
    const pages = (lane: typeof acts) =>
      lane!.entries.map((entry) =>
        Math.round(110 * ("position" in entry ? entry.position : entry.start)),
      );
    expect(pages(acts)).toEqual([0, 25, 85]);
    expect(pages(stretches)).toEqual([0, 12, 25, 55, 75, 85]);
    expect(pages(moments)).toEqual([0, 5, 12, 25, 30, 55, 75, 85, 110]);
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

describe("a broken file", () => {
  const interval = (entries: string) => `{ acts: { type: interval, entries: { ${entries} } } }`;

  test.each([
    ["bad YAML", "version: [1", /line 1/],
    ["duplicate key", "version: 1\nversion: 1", /unique at line 2/],
    [
      "text starting with *",
      `version: 1\nkind: timeline\nshape: { ${ACTS} }\ndata:\n  acts.one: *sigh\n`,
      /^line 5, column 13: .*"\*sigh".* quotes/,
    ],
    ["empty file", "", /^file is empty$/],
    ["missing version", `kind: timeline\nshape: { ${ACTS} }`, /^missing "version"$/],
    ["missing kind", `version: 1\nshape: { ${ACTS} }`, /^missing "kind"$/],
    ["missing shape", "version: 1\nkind: timeline", /^missing "shape"$/],
    ["missing entries", file("{ acts: { type: interval } }"), /^shape\.acts: missing "entries"$/],
    [
      "unknown field at the top",
      `version: 1\nkind: timeline\nshape: { ${ACTS} }\nfoo: 1`,
      /^unknown field "foo"$/,
    ],
    [
      "unknown field in meta",
      `version: 1\nkind: timeline\nmeta: { foo: 1 }\nshape: { ${ACTS} }`,
      /^meta: unknown field "foo"$/,
    ],
    [
      "unknown field in a lane",
      file("{ acts: { type: interval, foo: 1, entries: { a: { at: 0 } } } }"),
      /^shape\.acts: unknown field "foo"$/,
    ],
    ["wrong version", `version: 2\nkind: timeline\nshape: { ${ACTS} }`, /^version: must be 1$/],
    ["wrong kind", `version: 1\nkind: map\nshape: { ${ACTS} }`, /^kind: must be "timeline"$/],
    ["no lanes", file("{}"), /^shape: must not be empty$/],
    ["empty lane", file(interval("")), /^shape\.acts\.entries: must not be empty$/],
    [
      "missing type",
      file("{ acts: { entries: { a: { at: 0 } } } }"),
      /^shape\.acts: missing "type"$/,
    ],
    [
      "missing type, no entry at 0",
      file("{ turns: { entries: { a: { at: 0.1 } } } }"),
      /^shape\.turns: missing "type"$/,
    ],
    [
      "missing type, relative position",
      file(`{ ${ACTS}, turns: { entries: { a: { at: { end: acts.one } } } } }`),
      /^shape\.turns: missing "type"$/,
    ],
    [
      "wrong type",
      file("{ acts: { type: points, entries: { a: { at: 0 } } } }"),
      /^shape\.acts\.type: must be one of: interval, point$/,
    ],
    [
      "unknown field",
      file(interval("a: { at: 0, lable: A }")),
      /entries\.a: unknown field "lable"$/,
    ],
    ["missing at", file(interval("a: {}")), /entries\.a: missing "at"$/],
    [
      "key with a dot",
      file("{ 'a.b': { type: point, entries: { a: { at: 0 } } } }"),
      /^shape: bad key "a\.b"/,
    ],
    ["key starting with _", file(interval("_a: { at: 0 }")), /entries: bad key "_a"/],
    ["duplicate entry key", file(interval("a: { at: 0 }, a: { at: 0.5 }")), /unique at line 3/],
    ["accented key", file(interval("été: { at: 0 }")), /letters \(A to Z\)/],
    ["numeric key", file(interval("1: { at: 0 }")), /entries: bad key "1"/],
    ["position below 0", file(points("a: { at: -0.1 }")), /a\.at: must be >= 0$/],
    ["position above 1", file(points("a: { at: 1.1 }")), /a\.at: must be <= 1$/],
    ["interval starting at 1", file(interval("a: { at: 0 }, b: { at: 1 }")), /b\.at: must be < 1$/],
    [
      "relative interval",
      file(interval("a: { at: 0 }, b: { at: { end: acts.a } }")),
      /b\.at: must be number$/,
    ],
    ["text as interval position", file(interval("a: { at: '0' }")), /a\.at: must be number$/],
    [
      "first interval not at 0",
      file(interval("a: { at: 0.1 }")),
      /^shape\.acts\.entries\.a\.at: first interval must start at 0$/,
    ],
    [
      "first interval not at 0, but a later one is",
      file(interval("a: { at: 0.5 }, b: { at: 0 }")),
      /^shape\.acts\.entries\.a\.at: first interval must start at 0$/,
    ],
    [
      "intervals out of order",
      file(interval("a: { at: 0 }, b: { at: 0.5 }, c: { at: 0.2 }")),
      /c\.at: must be greater than 0\.5/,
    ],
    [
      "intervals sharing a start",
      file(interval("a: { at: 0 }, b: { at: 0.5 }, c: { at: 0.5 }")),
      /c\.at: must be greater than 0\.5/,
    ],
    [
      "old relative name",
      file(points("a: { at: { before: acts.one } }")),
      /a\.at: unknown field "before"$/,
    ],
    ["empty relative position", file(points("a: { at: {} }")), /a\.at: must not be empty$/],
    [
      "two relative edges",
      file(points("a: { at: { start: acts.one, end: acts.one } }")),
      /a\.at: must have only one of/,
    ],
    [
      "reference without a lane",
      file(points("a: { at: { end: one } }")),
      /at\.end: must name an entry as lane\.entry$/,
    ],
    [
      "unknown interval",
      file(points("a: { at: { end: acts.six } }")),
      /at\.end: no interval "acts\.six"/,
    ],
    [
      "reference in the wrong case",
      file(points("a: { at: { end: acts.One } }")),
      /at\.end: no interval "acts\.One"/,
    ],
    [
      "reference to a point",
      file(points("a: { at: 0.1 }, b: { at: { end: turns.a } }")),
      /"turns\.a" is a point/,
    ],
    [
      "points sharing a position",
      file(points("a: { at: 0.25 }, b: { at: { end: acts.one } }")),
      /b\.at: same position as "a"$/,
    ],
    ["data for no entry", file(`{ ${ACTS} }`, "{ acts.six: hi }"), /^data\.acts\.six: no entry/],
    [
      "data naming an inherited property",
      file(`{ ${ACTS} }`, "{ acts.constructor: hi }"),
      /no entry/,
    ],
    ["data without a lane", file(`{ ${ACTS} }`, "{ one: hi }"), /^data: bad key "one"/],
    [
      "blank text",
      `version: 1\nkind: timeline\nshape: { ${ACTS} }\ndata:\n  acts.one:\n`,
      /^data\.acts\.one: is blank$/,
    ],
    [
      "blank type",
      file("{ acts: { type: , entries: { a: { at: 0 } } } }"),
      /^shape\.acts\.type: is blank$/,
    ],
    ["blank data", `version: 1\nkind: timeline\nshape: { ${ACTS} }\ndata:\n`, /^data: is blank$/],
    [
      "data that isn't text",
      file(`{ ${ACTS} }`, "{ acts.one: 1977 }"),
      /^data\.acts\.one: must be string$/,
    ],
  ])("%s", (_name, source, message) => {
    expect(() => readTimeline(source)).toThrow(TimelineError);
    expect(() => readTimeline(source)).toThrow(message);
  });
});
