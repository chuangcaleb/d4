import { expect, test } from "vitest";
import { templates } from "./templates";
import { readTimeline } from "./timeline";

test.each(templates)("$name is a valid timeline without a repo-only schema line", ({ source }) => {
  expect(() => readTimeline(source)).not.toThrow();
  expect(source).not.toContain("yaml-language-server");
});
