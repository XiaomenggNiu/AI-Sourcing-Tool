import Anthropic from "@anthropic-ai/sdk";
import { LLMProviderError, type LLMClient, type LLMRequest, type LLMResponse } from "./types";

export interface AnthropicLLMClientOptions {
  apiKey: string;
  model: string;
  timeoutMs: number;
  /** Server-side refusal fallback; "default" lets the API pick by refusal category. */
  refusalFallback: "default" | "off";
  /** Inject a preconfigured SDK client (tests). */
  sdk?: Anthropic;
}

const FALLBACK_BETA = "server-side-fallback-2026-07-01";

/**
 * Default `LLMClient`: Anthropic Messages API with JSON-schema constrained output.
 * Use an enterprise API configuration with no training on our data (§2.3.7).
 */
export class AnthropicLLMClient implements LLMClient {
  readonly name = "anthropic";
  private readonly sdk: Anthropic;

  constructor(private readonly opts: AnthropicLLMClientOptions) {
    this.sdk =
      opts.sdk ??
      new Anthropic({
        apiKey: opts.apiKey,
        timeout: opts.timeoutMs, // §11: 20 s
        maxRetries: 1,
      });
  }

  async complete(req: LLMRequest): Promise<LLMResponse> {
    const started = Date.now();
    const timeout = req.timeoutMs ?? this.opts.timeoutMs;
    const fallback = this.opts.refusalFallback === "default";
    let message;
    try {
      message = await this.sdk.beta.messages.create(
        {
          model: this.opts.model,
          max_tokens: req.maxTokens ?? 16_000,
          system: req.system,
          messages: [{ role: "user", content: req.prompt }],
          output_config: {
            effort: req.effort ?? "low",
            format: { type: "json_schema", schema: req.outputSchema },
          },
          ...(fallback ? { betas: [FALLBACK_BETA], fallbacks: "default" as const } : {}),
        },
        { timeout },
      );
    } catch (err) {
      if (err instanceof Anthropic.APIConnectionTimeoutError) {
        throw new LLMProviderError("timeout", `LLM request timed out after ${timeout} ms`);
      }
      if (err instanceof Anthropic.APIError) {
        throw new LLMProviderError(
          "provider",
          `LLM API error ${err.status ?? ""}`.trim(),
          err.status,
        );
      }
      throw new LLMProviderError("provider", err instanceof Error ? err.message : String(err));
    }

    if (message.stop_reason === "refusal") {
      throw new LLMProviderError("refusal", "The model declined this request");
    }
    if (message.stop_reason === "max_tokens") {
      throw new LLMProviderError("truncated", "LLM output hit max_tokens");
    }
    const text = message.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join("");
    return {
      text,
      model: message.model,
      usage: { inputTokens: message.usage.input_tokens, outputTokens: message.usage.output_tokens },
      latencyMs: Date.now() - started,
    };
  }
}
