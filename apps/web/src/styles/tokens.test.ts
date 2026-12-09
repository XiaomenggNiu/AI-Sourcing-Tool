import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Vitest runs with cwd = apps/web.
const here = join(process.cwd(), "src/styles");
const tokens = readFileSync(join(here, "tokens.css"), "utf8");

function cssFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? cssFiles(join(dir, e.name))
      : e.name.endsWith(".css")
        ? [join(dir, e.name)]
        : [],
  );
}

describe("design tokens (§8)", () => {
  it.each([
    ["--tw-canvas", "#f6f6f0"],
    ["--tw-card", "#efefe6"],
    ["--tw-ink", "#111010"],
    ["--tw-mid", "#6e6e64"],
    ["--tw-red", "#c8252c"],
    ["--tw-teal", "#49c9c3"],
    ["--tw-hairline", "rgba(17, 16, 16, 0.14)"],
    ["--tw-teal-quiet", "rgba(73, 201, 195, 0.16)"],
  ])("%s = %s", (name, value) => {
    expect(tokens).toMatch(new RegExp(`${name}:\\s*${value.replace(/[().]/g, "\\$&")};`, "i"));
  });

  it("no stylesheet uses shadows, gradients, or radius above 6px", () => {
    for (const file of cssFiles(join(here, ".."))) {
      const css = readFileSync(file, "utf8");
      expect(css, file).not.toMatch(/box-shadow|text-shadow|gradient\(/);
      for (const m of css.matchAll(/border-radius:\s*(\d+)px/g)) {
        expect(Number(m[1]), file).toBeLessThanOrEqual(6);
      }
    }
  });

  it("red is only a fill on button hover", () => {
    for (const file of cssFiles(join(here, ".."))) {
      const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
        if (/background(-color)?:\s*var\(--tw-red\)/.test(body ?? "")) {
          expect(selector, file).toMatch(/\.tw-btn[^,]*:hover/);
        }
      }
    }
  });
});
