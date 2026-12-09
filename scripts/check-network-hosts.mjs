#!/usr/bin/env node
// §2.3 / AC-1.11 / AC-10.2: the server never requests linkedin.com or Google Search.
// Fails CI when server-side code references a forbidden host in a way that could
// become an outbound request. Allowed: search text that *mentions* the host
// (e.g. `site:linkedin.com/in`) and LinkedIn URL normalization, which never
// carry an http(s) scheme.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const SCAN_DIRS = ["apps/api/src", "apps/widget/src", "packages/shared/src"];
const EXT = /\.(ts|tsx|js|mjs|cjs)$/;
const SKIP = /(\.test\.|\.spec\.|__fixtures__|__tests__)/;

// A forbidden host used as a URL (scheme or protocol-relative) or passed to a
// network API. Google APIs used officially (accounts.google.com for OIDC,
// *.googleapis.com for Gmail) are not matched.
const FORBIDDEN = [
  { name: "linkedin.com URL", re: /(https?:)?\/\/([a-z0-9-]+\.)*linkedin\.com/i },
  { name: "google.com search URL", re: /(https?:)?\/\/(www\.)?google\.[a-z.]+\/(search|url)/i },
  { name: "google.com host", re: /(https?:)?\/\/(www\.)?google\.com(?![a-z.]*apis)/i },
  {
    name: "network call to linkedin/google",
    re: /\b(fetch|request|get|post|axios|got|undici)\s*\([^)]*\b(linkedin\.com|www\.google\.com)/i,
  },
];

function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    if (name === "node_modules" || name === "dist") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (EXT.test(name) && !SKIP.test(name)) out.push(p);
  }
  return out;
}

export function findViolations(source) {
  const hits = [];
  source.split("\n").forEach((line, i) => {
    for (const rule of FORBIDDEN) {
      if (rule.re.test(line)) hits.push({ line: i + 1, rule: rule.name, text: line.trim() });
    }
  });
  return hits;
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  const files = SCAN_DIRS.flatMap((d) => walk(join(ROOT, d)));
  let failed = 0;
  for (const f of files) {
    for (const h of findViolations(readFileSync(f, "utf8"))) {
      failed++;
      console.error(`${relative(ROOT, f)}:${h.line}  [${h.rule}]  ${h.text}`);
    }
  }
  if (failed) {
    console.error(`\n✗ ${failed} forbidden network host reference(s). See docs/DEV_SPEC.md §2.3.`);
    process.exit(1);
  }
  console.log(`✓ network-host check passed (${files.length} files scanned)`);
}
