import { describe, expect, it } from "vitest";
// @ts-expect-error -- plain ESM script without type declarations
import { findViolations } from "../../../scripts/check-network-hosts.mjs";

describe("network-host check (§2.3, AC-1.11 groundwork)", () => {
  it("allows search text and normalized LinkedIn URLs", () => {
    expect(findViolations('const q = "site:linkedin.com/in (java) -recruiter";')).toEqual([]);
    expect(findViolations('const handle = "linkedin.com/in/jane-doe";')).toEqual([]);
    expect(findViolations('const issuer = "https://accounts.google.com";')).toEqual([]);
    expect(findViolations('const gmail = "https://gmail.googleapis.com/gmail/v1";')).toEqual([]);
  });

  it("flags outbound URLs to LinkedIn and Google Search", () => {
    expect(findViolations('await fetch("https://www.linkedin.com/in/jane")')).not.toEqual([]);
    expect(findViolations('const u = "https://www.google.com/search?q=x";')).not.toEqual([]);
    expect(findViolations('http.get("//linkedin.com/voyager/api")')).not.toEqual([]);
  });
});
