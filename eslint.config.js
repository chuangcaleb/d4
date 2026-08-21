import { defineConfig, globalIgnores } from 'eslint/config';
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';

/** `core/` must run in Node and in a Worker: no React, no app state, no DOM globals. */
const coreForbidden = [
  {
    group: ['**/render/**', '**/app/**'],
    message: 'core/ may not import render/ or app/.',
  },
  {
    group: ['react', 'react-dom', 'react/*', 'react-dom/*'],
    message: 'core/ is React-free.',
  },
];

/** `render/` takes a layout object and props. It never reaches into the store. */
const renderForbidden = [
  { group: ['**/app/**'], message: 'render/ may not import app/. It takes props only.' },
];

export default defineConfig(
  globalIgnores(['dist/', 'node_modules/', 'coverage/', 'src/**/__lint-fixtures__/**']),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // House style is `type`, not `interface`: the format's types are unions,
    // intersections, and `z.infer` aliases, none of which an interface expresses.
    rules: { '@typescript-eslint/consistent-type-definitions': 'off' },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { react, 'react-hooks': reactHooks },
    // Pinned, not 'detect': version detection uses the removed ESLint 9 context API.
    settings: { react: { version: '19.2' } },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      'react/react-in-jsx-scope': 'off',
      // DR-013, DR-026: no HTML is ever constructed from document content.
      'react/no-danger': 'error',
    },
  },
  {
    files: ['src/core/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: {
      'no-restricted-imports': ['error', { patterns: coreForbidden }],
      // layout/ is pure: no clock, no randomness (DR-014).
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'core/ must run in Node and in a Worker.' },
        { name: 'document', message: 'core/ must run in Node and in a Worker.' },
      ],
    },
  },
  {
    files: ['src/core/layout/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'layout/ is pure (DR-014).' },
        { object: 'Date', property: 'now', message: 'layout/ is pure (DR-014).' },
      ],
    },
  },
  {
    files: ['src/render/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', { patterns: renderForbidden }] },
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  {
    files: ['vite.config.ts', 'scripts/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    // This file is plain JS and outside the TS program, so type-aware rules cannot run.
    files: ['eslint.config.js'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
);
