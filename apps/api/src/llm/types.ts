/**
 * Provider-neutral LLM interface (docs/DEV_SPEC.md §3, §4.1, §6.6).
 * Swap providers by implementing `LLMClient` — TODO(open-item-2).
 */

export type JsonSchema = Record<string, unknown>;

export interface LLMRequest {
  /** Task name for logging/metrics, e.g. "generateSearchPlan". */
  task: string;
  system: string;
  /** User-turn content. Send the minimum text needed (§2.3.7). */
  prompt: string;
  /** JSON Schema the output must match (derived from the task's zod schema). */
  outputSchema: JsonSchema;
  maxTokens?: number;
  /**
   * Reasoning depth. §6.6 asks for low temperature (≤0.4, messages ≤0.7);
   * current Claude models reject sampling parameters, so tasks express this
   * as effort instead. Providers that support temperature may map it.
   */
  effort?: "low" | "medium" | "high";
  timeoutMs?: number;
}

export interface LLMUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface LLMResponse {
  /** Raw text output (expected to be JSON). */
  text: string;
  model: string;
  usage: LLMUsage;
  latencyMs: number;
}

export type LLMProviderErrorKind = "timeout" | "refusal" | "truncated" | "provider";

/** Raised by `LLMClient` implementations for provider-level failures. */
export class LLMProviderError extends Error {
  constructor(
    public readonly kind: LLMProviderErrorKind,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "LLMProviderError";
  }
}

export interface LLMClient {
  readonly name: string;
  complete(req: LLMRequest): Promise<LLMResponse>;
}
