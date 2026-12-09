/// <reference types="vitest/config" />
import { defineConfig } from "vite";

// Builds <techwish-chat> as a standalone ES module for host pages (§7.4, P2-1).
export default defineConfig({
  build: {
    lib: {
      entry: "src/index.ts",
      name: "TechwishChat",
      formats: ["es"],
      fileName: "techwish-chat",
    },
  },
  test: { environment: "jsdom" },
});
