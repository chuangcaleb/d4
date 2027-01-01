import { expect, test } from "vitest";
import docs from "../docs/format.md?raw";
import { readTimeline } from "./timeline";

/** Each TOML example, with the error message shown right after it, if any. */
const examples = [...docs.matchAll(/```toml\n(.*?)```(?:\n\n```text\n(.*?)\n```)?/gs)].map(
  ([, toml, error]) => ({
    // Shorter examples leave out `version` and `kind`.
    source: /^(version|kind) =/.test(toml!) ? toml! : `version = 1\nkind = "timeline"\n${toml}`,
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
