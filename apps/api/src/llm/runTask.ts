import type { z } from "zod";
import { toOutputJsonSchema } from "./jsonSchema";
import { LLMProviderError, type LLMClient, type LLMRequest, type LLMUsage } from "./types";

export const JSON_ONLY_INSTRUCTION = "Output JSON only, matching this schema.";

export type LlmTaskErrorCode =
  "SCHEMA_INVALID" | "TIMEOUT" | "REFUSAL" | "TRUNCATED" | "PROVIDER_ERROR";

export class LlmTaskError extends Error {
  constructor(
    public readonly task: string,
    public readonly code: LlmTaskErrorCode,
    message: string,
    public readonly attempts: number,
  ) {
    super(message);
    this.name = "LlmTaskError";
  }
}

export interface LlmTaskMeta {
  task: string;
  model: string;
  attempts: number;
  latencyMs: number;
  usage: LLMUsage;
}

export type LlmTaskResult<T> =
  { ok: true; data: T; meta: LlmTaskMeta } | { ok: false; error: LlmTaskError };

/** Metrics sink. Never receives prompt contents (§11: no PII in logs). */
export interface LlmTaskLogger {
  info(obj: Record<string, unknown>, msg: string): void;
  warn(obj: Record<string, unknown>, msg: string): void;
}

export interface RunTaskOptions<S extends z.ZodType> {
  task: string;
  system: string;
  prompt: string;
  schema: S;
  maxTokens?: number;
  effort?: LLMRequest["effort"];
  timeoutMs?: number;
  logger?: LlmTaskLogger;
}

const MAX_ATTEMPTS = 2; // §4.1: retry once on schema failure.

/**
 * Run one LLM task: call the client, parse JSON, validate with zod.
 * On schema failure retry once, then return a typed error (§4.1).
 * Provider failures (timeout, refusal, HTTP errors) are not retried here —
 * the provider SDK already retries transient transport errors.
 */
export async function runLlmTask<S extends z.ZodType>(
  client: LLMClient,
  opts: RunTaskOptions<S>,
): Promise<LlmTaskResult<z.infer<S>>> {
  const outputSchema = toOutputJsonSchema(opts.schema);
  const request: LLMRequest = {
    task: opts.task,
    system: `${opts.system}\n\n${JSON_ONLY_INSTRUCTION}\n${JSON.stringify(outputSchema)}`,
    prompt: opts.prompt,
    outputSchema,
    maxTokens: opts.maxTokens,
    effort: opts.effort,
    timeoutMs: opts.timeoutMs,
  };

  let totalLatency = 0;
  const usage: LLMUsage = { inputTokens: 0, outputTokens: 0 };
  let lastIssue = "";

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let res;
    try {
      res = await client.complete(request);
    } catch (err) {
      const code = providerCode(err);
      opts.logger?.warn({ task: opts.task, attempt, code }, "llm task provider error");
      return {
        ok: false,
        error: new LlmTaskError(
          opts.task,
          code,
          err instanceof Error ? err.message : String(err),
          attempt,
        ),
      };
    }
    totalLatency += res.latencyMs;
    usage.inputTokens += res.usage.inputTokens;
    usage.outputTokens += res.usage.outputTokens;

    const parsed = parseJson(res.text);
    const validated = parsed.ok ? opts.schema.safeParse(parsed.value) : null;
    if (validated?.success) {
      const meta: LlmTaskMeta = {
        task: opts.task,
        model: res.model,
        attempts: attempt,
        latencyMs: totalLatency,
        usage,
      };
      opts.logger?.info({ ...meta }, "llm task completed");
      return { ok: true, data: validated.data, meta };
    }
    lastIssue = parsed.ok
      ? (validated?.error.issues
          .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
          .join("; ") ?? "")
      : "output is not valid JSON";
    opts.logger?.warn(
      { task: opts.task, attempt, latencyMs: res.latencyMs },
      "llm task schema failure",
    );
  }

  return {
    ok: false,
    error: new LlmTaskError(
      opts.task,
      "SCHEMA_INVALID",
      `Model output did not match the schema after ${MAX_ATTEMPTS} attempts: ${lastIssue}`,
      MAX_ATTEMPTS,
    ),
  };
}

function providerCode(err: unknown): LlmTaskErrorCode {
  if (err instanceof LLMProviderError) {
    if (err.kind === "timeout") return "TIMEOUT";
    if (err.kind === "refusal") return "REFUSAL";
    if (err.kind === "truncated") return "TRUNCATED";
  }
  return "PROVIDER_ERROR";
}

function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  const trimmed = text.trim();
  // Tolerate a fenced block if a provider without constrained decoding adds one.
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(trimmed);
  try {
    return { ok: true, value: JSON.parse(fenced?.[1] ?? trimmed) };
  } catch {
    return { ok: false };
  }
}
