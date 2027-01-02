import { expect, test } from "vitest";
import { readTimeline } from "../timeline";
import { presetId, presets } from "./presets";

test.each(presets.map((preset) => ({ id: presetId(preset), ...preset })))(
  "$id gives the same timeline as its shape written out",
  ({ id, shapeSource }) => {
    const top = 'version = 1\nkind = "timeline"\n';
    expect(readTimeline(`${top}preset = "${id}"`)).toEqual(readTimeline(top + shapeSource));
  },
);
