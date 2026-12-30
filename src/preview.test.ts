import { expect, test } from "vitest";
import { updatePreview } from "./preview";
import { storyCircle } from "./templates";

const valid = storyCircle.source;

test("valid text shows its timeline without an error", () => {
  const preview = updatePreview(undefined, valid);
  expect(preview.timeline?.title).toBe("Star Wars: A New Hope");
  expect(preview.error).toBeUndefined();
});

test("text with an error keeps the last valid timeline", () => {
  const before = updatePreview(undefined, valid);
  const after = updatePreview(before, "version: 2");
  expect(after.timeline).toBe(before.timeline);
  expect(after.error).toBeTruthy();
});

test("text with an error and no earlier timeline shows only the error", () => {
  const preview = updatePreview(undefined, "");
  expect(preview.timeline).toBeUndefined();
  expect(preview.error).toBeTruthy();
});

test("fixing the error clears it", () => {
  const broken = updatePreview(undefined, "");
  expect(updatePreview(broken, valid).error).toBeUndefined();
});
