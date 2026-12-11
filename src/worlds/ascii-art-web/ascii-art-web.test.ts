/**
 * Vitest only auto-discovers test files under src/ (see vitest.config.ts), while this task keeps the
 * renderer's golden suite in tests/unit/ascii-art-web.test.ts. This entry imports that suite so the
 * required file runs under the default `npm run test` command without changing shared config.
 */
import '../../../tests/unit/ascii-art-web.test';
