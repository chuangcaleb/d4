import saveTheCat1 from "./save_the_cat@1.toml?raw";
import storyCircle1 from "./story_circle@1.toml?raw";

export interface Preset {
  name: string;
  version: number;
  title: string;
  description: string;
  shapeSource: string;
}

export const presets: Preset[] = [
  {
    name: "story_circle",
    version: 1,
    title: "Story Circle",
    description: "Dan Harmon's eight steps, from comfort to change",
    shapeSource: storyCircle1,
  },
  {
    name: "save_the_cat",
    version: 1,
    title: "Save the Cat",
    description: "Blake Snyder's fifteen beats, over three acts",
    shapeSource: saveTheCat1,
  },
];

export function newestPresets(): Preset[] {
  return presets.filter(
    ({ name, version }) => !presets.some((other) => other.name === name && other.version > version),
  );
}

export function presetId({ name, version }: Preset): string {
  return `${name}@${version}`;
}

export function findPreset(id: string): Preset | undefined {
  return presets.find((preset) => presetId(preset) === id);
}

export function describeUnknownPreset(id: string): string {
  const [name, version] = id.split("@");
  return presets.some((preset) => preset.name === name)
    ? `no version ${version} of "${name}"`
    : `no preset "${name}"`;
}
