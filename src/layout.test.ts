import { describe, expect, test } from "vitest";
import saveTheCat from "../examples/save-the-cat.yaml?raw";
import { layOut, shareLines } from "./layout";
import { readTimeline } from "./timeline";

/** Lays out one lane, naming each block by the entries that share it. */
const layLane = (type: "interval" | "point", ats: Record<string, number>) => {
  const entries = Object.entries(ats).map(([key, at]) => `${key}: { at: ${at} }`);
  const source = `version: 1\nkind: timeline\nshape: { lane: { type: ${type}, entries: { ${entries.join(", ")} } } }`;
  const { positions, lanes } = layOut(readTimeline(source));
  const blocks = lanes[0]!.blocks.map(({ entries, ...block }) => ({
    keys: entries.map(({ key }) => key).join("+"),
    ...block,
  }));
  return { positions, blocks };
};

describe("points", () => {
  test("each has the space up to the next point, and the last up to the end", () => {
    expect(layLane("point", { a: 0.2, b: 0.6 }).blocks).toEqual([
      { keys: "a", start: 0.2, end: 0.6, reserves: "text" },
      { keys: "b", start: 0.6, end: 1, reserves: "text" },
    ]);
  });

  test("points too close together share one block, which reserves only their labels", () => {
    expect(layLane("point", { a: 0.1, b: 0.5, c: 0.505, d: 0.51, e: 0.8 }).blocks).toEqual([
      { keys: "a", start: 0.1, end: 0.5, reserves: "text" },
      { keys: "b+c+d", start: 0.5, end: 0.8, reserves: "labels" },
      { keys: "e", start: 0.8, end: 1, reserves: "text" },
    ]);
  });

  test("text at or very near the end goes past the end", () => {
    expect(layLane("point", { a: 0.5, b: 1 }).blocks[1]).toEqual({
      keys: "b",
      start: 1,
      end: "past the end",
      reserves: "text",
    });
    expect(layLane("point", { a: 0.5, b: 0.98, c: 0.99 }).blocks[1]).toEqual({
      keys: "b+c",
      start: 0.98,
      end: "past the end",
      reserves: "text",
    });
  });
});

describe("intervals", () => {
  test("each has its own block, and a very short one reserves nothing", () => {
    expect(layLane("interval", { a: 0, b: 0.5, c: 0.505 }).blocks).toEqual([
      { keys: "a", start: 0, end: 0.5, reserves: "text" },
      { keys: "b", start: 0.5, end: 0.505, reserves: "nothing" },
      { keys: "c", start: 0.505, end: 1, reserves: "text" },
    ]);
  });
});

test("positions include both ends of the timeline, once each and in order", () => {
  expect(layLane("point", { b: 0.6, a: 0.2 }).positions).toEqual([0, 0.2, 0.6, 1]);
  expect(layLane("interval", { a: 0, b: 0.4 }).positions).toEqual([0, 0.4, 1]);
});

test("no Save the Cat beats are close enough to share a block", () => {
  const [acts, stretches, moments] = layOut(readTimeline(saveTheCat)).lanes;
  expect(acts!.blocks).toHaveLength(3);
  expect(stretches!.blocks).toHaveLength(6);
  expect(moments!.blocks).toHaveLength(9);
});

describe("sharing lines", () => {
  test("everyone gets what they need when there is room", () => {
    expect(shareLines(5, [1, 3])).toEqual([1, 3]);
  });

  test("lines a short text doesn't need go to a longer one", () => {
    expect(shareLines(5, [1, 9])).toEqual([1, 4]);
  });

  test("an uneven remainder goes to the earlier text", () => {
    expect(shareLines(3, [9, 9])).toEqual([2, 1]);
  });

  test("no room means no lines", () => {
    expect(shareLines(-2, [1, 2])).toEqual([0, 0]);
  });
});
