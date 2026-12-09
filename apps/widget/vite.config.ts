/// <reference types="vitest/config" />
import { defineConfig } from "vite";

// Builds <antra-chat> as a standalone ES module for host pages (§7.4, P2-1).
export default defineConfig({
  build: {
    lib: {
      entry: "src/index.ts",
      name: "AntraChat",
      formats: ["es"],
      fileName: "antra-chat",
    },
  },
  test: { environment: "jsdom" },
});
