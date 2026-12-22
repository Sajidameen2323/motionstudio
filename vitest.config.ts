import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["packages/*/tests/**/*.test.ts"], exclude: ["**/*.render.test.ts"], testTimeout: 20_000 },
});
