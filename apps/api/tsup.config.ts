import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/server.ts"],
  format: ["esm"],
  target: "node20",
  outDir: "dist",
  clean: true,
  // Workspace package ships TS source; bundle it into the server build.
  noExternal: ["@ast/shared"],
});
