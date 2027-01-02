import { describe, expect, test } from "vitest";
import saveTheCat from "../../../examples/save-the-cat.toml?raw";
import { computeLayout, shareLines } from "./layout";
import { readTimeline } from "../timeline";

const blocksOfLane = (
  type: "interval" | "point",
  ats: Record<string, number>,
  isExpanded = false,
) => {
  const entries = Object.entries(ats).map(([key, at]) => `entries.${key} = { at = ${at} }`);
  const source = `version = 1\nkind = "timeline"\n[shape.lane]\ntype = "${type}"\n${entries.join("\n")}`;
  const { positions, lanes } = computeLayout(readTimeline(source), isExpanded);
  const blocks = (lanes[0]?.blocks ?? []).map(({ entries, ...block }) => ({
    keys: entries.map(({ key }) => key).join("+"),
    ...block,
  }));
  return { positions, blocks };
};

describe("points", () => {
  test("each has the space up to the next point, and the last can also go past the end", () => {
    expect(blocksOfLane("point", { a: 0.2, b: 0.6 }).blocks).toEqual([
      { keys: "a", start: 0.2, end: 0.6, canPassEnd: false, reserves: "text" },
      { keys: "b", start: 0.6, end: 1, canPassEnd: true, reserves: "text" },
    ]);
  });

  test("points too close together share one block", () => {
    expect(
      blocksOfLane("point", { a: 0.1, b: 0.5, c: 0.505, d: 0.51, e: 0.8 }).blocks,
    ).toMatchObject([
      { keys: "a", start: 0.1, end: 0.5 },
      { keys: "b+c+d", start: 0.5, end: 0.8, reserves: "text" },
      { keys: "e", start: 0.8, end: 1 },
    ]);
  });

  test("a shared block with little space reserves only labels", () => {
    expect(blocksOfLane("point", { a: 0.5, b: 0.505, c: 0.55 }).blocks[0]).toMatchObject({
      keys: "a+b",
      reserves: "labels",
    });
  });

  test("text at or very near the end reserves space past the end instead", () => {
    expect(blocksOfLane("point", { a: 0.5, b: 1 }).blocks[1]).toEqual({
      keys: "b",
      start: 1,
      end: 1,
      canPassEnd: true,
      reserves: "text past the end",
    });
    expect(blocksOfLane("point", { a: 0.5, b: 0.98, c: 0.99 }).blocks[1]).toMatchObject({
      keys: "b+c",
      start: 0.98,
      reserves: "text past the end",
    });
  });
});

describe("intervals", () => {
  test("each has its own block, and a very short one reserves nothing", () => {
    expect(blocksOfLane("interval", { a: 0, b: 0.5, c: 0.505 }).blocks).toEqual([
      { keys: "a", start: 0, end: 0.5, canPassEnd: false, reserves: "text" },
      { keys: "b", start: 0.5, end: 0.505, canPassEnd: false, reserves: "nothing" },
      { keys: "c", start: 0.505, end: 1, canPassEnd: false, reserves: "text" },
    ]);
  });
});

test("expanded, every block reserves its text, and text at the end still goes past it", () => {
  const reserves = (type: "interval" | "point", ats: Record<string, number>) =>
    blocksOfLane(type, ats, true).blocks.map((block) => block.reserves);

  expect(reserves("interval", { a: 0, b: 0.5, c: 0.505 })).toEqual(["text", "text", "text"]);
  expect(reserves("point", { a: 0.5, b: 0.505, c: 0.55, d: 1 })).toEqual([
    "text",
    "text",
    "text past the end",
  ]);
});

test("positions include both ends of the timeline, once each and in order", () => {
  expect(blocksOfLane("point", { b: 0.6, a: 0.2 }).positions).toEqual([0, 0.2, 0.6, 1]);
  expect(blocksOfLane("interval", { a: 0, b: 0.4 }).positions).toEqual([0, 0.4, 1]);
});

test("no Save the Cat entries are close enough to share a block", () => {
  const { lanes } = computeLayout(readTimeline(saveTheCat));
  expect(lanes.map(({ blocks }) => blocks.length)).toEqual([3, 6, 9]);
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
