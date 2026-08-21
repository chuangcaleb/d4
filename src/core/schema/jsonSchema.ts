/**
 * `01 §1.1`, `04 §4.3`. Emits the two published JSON Schema artifacts from their TypeBox
 * source. One self-contained artifact per kind, no `d4.schema.json`, no cross-`$ref`
 * (DR-041). TypeBox never emits `$schema` itself, so it is added explicitly here — its
 * absence makes `yaml-language-server` fall back to draft-07 silently (DR-031).
 */
import { MapDocument } from './map.js';
import { TimelineDocument } from './timeline.js';

/** The artifact's own meta-schema, not the document's `$schema` property (DR-048). */
export const JSON_SCHEMA_DRAFT_2020_12 = 'https://json-schema.org/draft/2020-12/schema';

/**
 * Hosting is undecided (DR-027). Relative before deployment, absolute after — one place to
 * flip (DR-031, DR-048).
 */
export const SCHEMA_ORIGIN = '.';

function emit<Document extends object>(kind: 'map' | 'timeline', document: Document) {
  return {
    $schema: JSON_SCHEMA_DRAFT_2020_12,
    $id: `${SCHEMA_ORIGIN}/d4.${kind}.schema.json`,
    ...document,
  };
}

export const mapJsonSchema = emit('map', MapDocument);
export const timelineJsonSchema = emit('timeline', TimelineDocument);
