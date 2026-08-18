import { describe, expect, it } from 'vitest';
import { ESLint } from 'eslint';
import stylelint from 'stylelint';

/**
 * The enforced rules of `11 §11.2` are guarantees, not conventions. If a config change
 * silently drops one, these fail.
 */
describe('enforced module boundaries', () => {
  it('rejects an import of app/ from core/', async () => {
    const eslint = new ESLint({ ignore: false });
    const [result] = await eslint.lintFiles([
      'src/core/__lint-fixtures__/imports-app.ts',
    ]);

    const ruleIds = result?.messages.map((m) => m.ruleId) ?? [];
    expect(ruleIds).toContain('no-restricted-imports');
  });
});

describe('logical properties only', () => {
  it('rejects margin-left', async () => {
    const { results } = await stylelint.lint({
      code: '.a { margin-left: 1rem; }',
      codeFilename: 'src/probe.css',
    });

    const ruleIds = results[0]?.warnings.map((w) => w.rule) ?? [];
    expect(ruleIds).toContain('property-disallowed-list');
  });
});
