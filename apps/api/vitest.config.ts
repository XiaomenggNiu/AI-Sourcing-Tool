import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "test/**/*.test.ts"],
    // Integration tests share one test database; run files serially.
    fileParallelism: false,
    globalSetup: ["./test/globalSetup.ts"],
  },
});
