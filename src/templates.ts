import aNewHope from "../examples/a-new-hope.yaml?raw";
import saveTheCat from "../examples/save-the-cat.yaml?raw";

export const storyCircle = { name: "Story Circle", source: withoutSchemaLine(aNewHope) };

export const templates = [
  storyCircle,
  { name: "Save the Cat", source: withoutSchemaLine(saveTheCat) },
];

function withoutSchemaLine(source: string): string {
  return source.replace(/^# yaml-language-server:.*\n/, "");
}
