import { defineConfig } from "vitest/config";

// Real renders: slow, so kept apart from the unit tests and run one file at a time.
export default defineConfig({
  test: {
    include: ["packages/*/tests/**/*.render.test.ts"],
    fileParallelism: false,
    testTimeout: 300_000,
    hookTimeout: 300_000,
  },
});
