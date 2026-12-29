import { defineConfig } from 'vitest/config';

// Needs a local Supabase server, so it runs separately from `npm test`.
export default defineConfig({
  test: { include: ['supabase/tests/*.integration.test.ts'] },
});
