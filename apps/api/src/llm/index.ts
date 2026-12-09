import type { Env } from "../config/env";
import { AnthropicLLMClient } from "./anthropic";
import { MockLLMClient } from "./mock";
import type { LLMClient } from "./types";

export * from "./types";
export * from "./runTask";
export { MockLLMClient } from "./mock";
export { AnthropicLLMClient } from "./anthropic";
export { toOutputJsonSchema } from "./jsonSchema";

/** All LLM calls go through `apps/api/src/llm/` (§4.1). One function per task is added per phase. */
export function createLLMClient(env: Env): LLMClient {
  if (env.LLM_PROVIDER === "anthropic") {
    return new AnthropicLLMClient({
      apiKey: env.LLM_API_KEY ?? "",
      model: env.LLM_MODEL,
      timeoutMs: env.LLM_TIMEOUT_MS,
      refusalFallback: env.LLM_REFUSAL_FALLBACK,
    });
  }
  return new MockLLMClient();
}
