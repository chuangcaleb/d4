import { expect, test } from "vitest";
import { updateParseState } from "./parseState";
import { storyCircle } from "../draft/templates";

const valid = storyCircle.source;

test("valid text shows its timeline without an error", () => {
  const parsed = updateParseState(undefined, valid);
  expect(parsed.timeline?.title).toBe("Star Wars: A New Hope");
  expect(parsed.errors).toEqual([]);
});

test("text with an error keeps the last valid timeline", () => {
  const before = updateParseState(undefined, valid);
  const after = updateParseState(before, "version = 2");
  expect(after.timeline).toBe(before.timeline);
  expect(after.errors).not.toHaveLength(0);
});

test("text with an error and no earlier timeline shows only the error", () => {
  const parsed = updateParseState(undefined, "");
  expect(parsed.timeline).toBeUndefined();
  expect(parsed.errors).not.toHaveLength(0);
});

test("fixing the error clears it", () => {
  const broken = updateParseState(undefined, "");
  expect(updateParseState(broken, valid).errors).toEqual([]);
});
