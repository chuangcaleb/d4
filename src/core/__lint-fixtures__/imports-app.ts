// Lint-guard fixture for src/toolchain.test.ts. Deliberately breaks the `core/` import
// boundary (11 §11.2). ESLint-ignored, so `pnpm lint` stays green; the test lints it
// explicitly.
import '../../app/main';
