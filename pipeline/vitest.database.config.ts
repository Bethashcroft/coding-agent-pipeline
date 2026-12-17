import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    dir: "database-tests",
    globalSetup: "database-tests/startMysql.ts",
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
