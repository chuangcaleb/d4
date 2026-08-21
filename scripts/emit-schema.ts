/**
 * `pnpm schema:emit`. Writes the two published JSON Schema artifacts from their TypeBox
 * source. CI runs this and diffs against the committed files, so neither artifact can
 * drift from its schema (`01 §1.1`, DR-031, DR-041).
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import prettier from 'prettier';
import { mapJsonSchema, timelineJsonSchema } from '../src/core/schema/jsonSchema.js';

const schemaDir = fileURLToPath(new URL('../src/core/schema', import.meta.url));

for (const [kind, artifact] of [
  ['map', mapJsonSchema],
  ['timeline', timelineJsonSchema],
] as const) {
  const path = `${schemaDir}/d4.${kind}.schema.json`;
  const formatted = await prettier.format(JSON.stringify(artifact), { filepath: path });
  writeFileSync(path, formatted);
}
