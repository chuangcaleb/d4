import { describe, expect, test } from "vitest";
import { readTimeline } from "../timeline";
import { expandPreset } from "./expandPreset";
import { presetId, presets } from "./presets";

const FIELDS = `version = 1
kind = "timeline"
`;

const STORY_CIRCLE = `[shape.story_circle]
label = "Story Circle Stages"
type = "interval"
entries.you = { at = 0 }
entries.need = { at = 0.125 }
entries.go = { at = 0.25 }
entries.search = { at = 0.375 }
entries.find = { at = 0.5 }
entries.take = { at = 0.625 }
entries.return = { at = 0.75 }
entries.change = { at = 0.875 }
`;

test.each(presets.map(presetId))("%s expands to the same timeline", (id) => {
  const source = `${FIELDS}preset = "${id}"\nmeta.title = "Below the preset"\n`;
  const expanded = expandPreset(source)?.source ?? "";
  expect(readTimeline(expanded)).toEqual(readTimeline(source));
});

test("the lanes, comments included, go above the first header and its own comment", () => {
  const source = `# My story
${FIELDS}  preset = "save_the_cat@1" # by Snyder
meta.title = """
[data]
# not a comment"""

# Act by act
[data]
acts.one = "Luke  is <stuck>" # for now
`;
  const { shapeSource } = presets.find(({ name }) => name === "save_the_cat")!;
  expect(expandPreset(source)?.source).toBe(`# My story
${FIELDS}#   preset = "save_the_cat@1" # by Snyder
meta.title = """
[data]
# not a comment"""

${shapeSource}
# Act by act
[data]
acts.one = "Luke  is <stuck>" # for now
`);
});

test.each(["", "\n", "\n\n"])("without a header, the lanes go at the end, after %j", (ending) => {
  expect(expandPreset(`${FIELDS}preset = "story_circle@1"${ending}`)?.source).toBe(
    `${FIELDS}# preset = "story_circle@1"\n\n${STORY_CIRCLE}`,
  );
});

test("a preset ID written over several lines is commented out whole", () => {
  const expanded = expandPreset(`${FIELDS}preset = """\nstory_circle@1"""\n`);
  expect(expanded?.source).toBe(`${FIELDS}# preset = """\n# story_circle@1"""\n\n${STORY_CIRCLE}`);
});

test("errors in data don't prevent expanding", () => {
  expect(expandPreset(`preset = "story_circle@1"\ndata.story_circle.won = 1`)).toBeDefined();
});

describe("nothing to expand", () => {
  test.each([
    ["invalid TOML", 'preset = "story_circle@1"\nkind = ['],
    ["a shape beside the preset", 'preset = "story_circle@1"\nshape.acts.type = "interval"'],
    ["no preset", FIELDS],
    ["an unknown preset", 'preset = "story_circle@9"'],
    ["a preset that isn't text", 'preset = ["story_circle@1"]'],
    ["a preset field below a header", '[data]\npreset = "story_circle@1"'],
  ])("%s", (_name, source) => {
    expect(expandPreset(source)).toBeUndefined();
  });
});
