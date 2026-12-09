import { z } from "zod";
import type { JsonSchema } from "./types";

/**
 * Convert a zod schema to a JSON Schema suitable for constrained decoding.
 * Strips keywords that structured-output decoders commonly reject and keeps
 * them as description hints; zod still enforces them after the call.
 */
const MOVED_KEYWORDS = [
  "minLength",
  "maxLength",
  "pattern",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "multipleOf",
  "minItems",
  "maxItems",
  "format",
] as const;

export function toOutputJsonSchema(schema: z.ZodType): JsonSchema {
  const raw = z.toJSONSchema(schema, { io: "output", unrepresentable: "any" }) as JsonSchema;
  return sanitize(raw) as JsonSchema;
}

function sanitize(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(sanitize);
  if (!node || typeof node !== "object") return node;
  const out: Record<string, unknown> = {};
  const hints: string[] = [];
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (key === "$schema") continue;
    if ((MOVED_KEYWORDS as readonly string[]).includes(key)) {
      hints.push(`${key}: ${JSON.stringify(value)}`);
      continue;
    }
    out[key] = sanitize(value);
  }
  if (out.type === "object") out.additionalProperties = false;
  if (hints.length) {
    const base = typeof out.description === "string" ? `${out.description} ` : "";
    out.description = `${base}(${hints.join(", ")})`;
  }
  return out;
}
