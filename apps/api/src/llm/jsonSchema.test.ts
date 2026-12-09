import { describe, expect, it } from "vitest";
import { z } from "zod";
import { toOutputJsonSchema } from "./jsonSchema";

describe("toOutputJsonSchema", () => {
  it("drops $schema, closes objects and moves constraints into descriptions", () => {
    const schema = z.object({
      evidence: z.string().max(120),
      items: z.array(z.object({ term: z.string() })).min(1),
    });
    const out = toOutputJsonSchema(schema) as Record<string, any>;
    expect(out.$schema).toBeUndefined();
    expect(out.additionalProperties).toBe(false);
    expect(out.properties.evidence.maxLength).toBeUndefined();
    expect(out.properties.evidence.description).toContain("maxLength: 120");
    expect(out.properties.items.items.additionalProperties).toBe(false);
  });
});
