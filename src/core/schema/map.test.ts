import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { LIMITS } from '../limits.js';
import { Edge, Edges, MapData, MapDocument, MapFrame, Node, Nodes } from './map.js';

function compiler() {
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  return ajv;
}

describe('Node', () => {
  const validate = compiler().compile(Node);

  it('accepts identity, label, at, and icon (02 §2.1)', () => {
    expect(validate({ label: 'Thesis', at: [1, 1], icon: 'anchor' })).toBe(true);
  });

  it('accepts bare `at`, no other fields', () => {
    expect(validate({ at: [1, 1] })).toBe(true);
  });

  it('rejects `at` outside 1..10', () => {
    expect(validate({ at: [0, 1] })).toBe(false);
    expect(validate({ at: [1, 11] })).toBe(false);
  });

  it('rejects a fractional coordinate', () => {
    expect(validate({ at: [1.5, 1] })).toBe(false);
  });

  it('rejects a third coordinate', () => {
    expect(validate({ at: [1, 1, 1] })).toBe(false);
  });

  it('rejects a missing `at`', () => {
    expect(validate({ label: 'Thesis' })).toBe(false);
  });

  it('rejects an unknown key', () => {
    expect(validate({ at: [1, 1], color: 'red' })).toBe(false);
  });
});

describe('Nodes', () => {
  const validate = compiler().compile(Nodes);

  it('accepts an empty mapping', () => {
    expect(validate({})).toBe(true);
  });

  it('rejects more nodes than LIMITS.nodes', () => {
    const nodes = Object.fromEntries(
      Array.from({ length: LIMITS.nodes + 1 }, (_, i) => [
        `n${String(i)}`,
        { at: [1, 1] },
      ]),
    );
    expect(validate(nodes)).toBe(false);
  });
});

describe('Edge', () => {
  const validate = compiler().compile(Edge);

  it('accepts a pair of node keys', () => {
    expect(validate(['thesis', 'anti'])).toBe(true);
  });

  it('rejects a self-pair (inner uniqueItems, DR-043)', () => {
    expect(validate(['thesis', 'thesis'])).toBe(false);
  });

  it('rejects a single-element or three-element array', () => {
    expect(validate(['thesis'])).toBe(false);
    expect(validate(['thesis', 'anti', 'notAnti'])).toBe(false);
  });
});

describe('Edges', () => {
  const validate = compiler().compile(Edges);

  it('rejects an exact duplicate pair (outer uniqueItems, DR-043)', () => {
    expect(
      validate([
        ['thesis', 'anti'],
        ['thesis', 'anti'],
      ]),
    ).toBe(false);
  });

  it('accepts a reversed duplicate — no 2020-12 comparator between array items', () => {
    expect(
      validate([
        ['thesis', 'anti'],
        ['anti', 'thesis'],
      ]),
    ).toBe(true);
  });

  it('rejects more edges than LIMITS.edges', () => {
    const edges = Array.from({ length: LIMITS.edges + 1 }, (_, i) => [
      `a${String(i)}`,
      `b${String(i)}`,
    ]);
    expect(validate(edges)).toBe(false);
  });
});

describe('MapFrame', () => {
  const validate = compiler().compile(MapFrame);

  it('accepts a blank frame — no nodes (02)', () => {
    expect(validate({})).toBe(true);
  });

  it('rejects an unknown key', () => {
    expect(validate({ grid: {} })).toBe(false);
  });
});

describe('MapData', () => {
  const validate = compiler().compile(MapData);

  it('accepts author-chosen keys not closed by additionalProperties (DR-037)', () => {
    expect(validate({ thesis: { title: 'Loyalty above all' }, anti: {} })).toBe(true);
  });

  it('rejects an unknown key inside an entry, whatever the entry key looks like', () => {
    expect(validate({ thesis: { color: 'red' } })).toBe(false);
    expect(validate({ ' leading space': { color: 'red' } })).toBe(false);
  });
});

describe('MapDocument', () => {
  const validate = compiler().compile(MapDocument);

  it('accepts a minimal document', () => {
    expect(validate({ version: 1, kind: 'map' })).toBe(true);
  });

  it('accepts the full example (02 §2.1)', () => {
    expect(
      validate({
        version: 1,
        kind: 'map',
        frame: {
          nodes: {
            thesis: { label: 'Thesis', at: [1, 1] },
            anti: { label: 'Antithesis', at: [4, 1] },
          },
          edges: [['thesis', 'anti']],
        },
        data: { thesis: { title: 'Loyalty above all' } },
      }),
    ).toBe(true);
  });

  it('rejects a document missing `version` or `kind`', () => {
    expect(validate({ kind: 'map' })).toBe(false);
    expect(validate({ version: 1 })).toBe(false);
  });

  it('rejects `kind: timeline` — pinned by const (DR-040, DR-041)', () => {
    expect(validate({ version: 1, kind: 'timeline' })).toBe(false);
  });

  it('rejects an unknown top-level key', () => {
    expect(validate({ version: 1, kind: 'map', extensions: {} })).toBe(false);
  });

  it('fuzz: never throws on arbitrary garbage', () => {
    fc.assert(
      fc.property(fc.anything(), (garbage) => {
        expect(() => validate(garbage)).not.toThrow();
      }),
    );
  });
});
