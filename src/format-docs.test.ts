import { expect, test } from "vitest";
import docs from "../docs/format.md?raw";
import { readTimeline } from "./timeline";

/** Each YAML example, with the error message shown right after it, if any. */
const examples = [...docs.matchAll(/```yaml\n(.*?)```(?:\n\n```text\n(.*?)\n```)?/gs)].map(
  ([, yaml, error]) => ({
    // Shorter examples leave out the first two lines.
    source: yaml!.startsWith("version:") ? yaml! : `version: 1\nkind: timeline\n${yaml}`,
    error,
  }),
);

test("the format docs have examples with and without errors", () => {
  expect(examples.filter(({ error }) => error)).not.toHaveLength(0);
  expect(examples.filter(({ error }) => !error)).not.toHaveLength(0);
});

test.each(examples)("format docs example %#", ({ source, error }) => {
  if (error)
    expect(() => readTimeline(source)).toThrow(expect.objectContaining({ message: error }));
  else expect(() => readTimeline(source)).not.toThrow();
});
