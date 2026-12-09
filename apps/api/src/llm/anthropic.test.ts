import { describe, expect, it, vi } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";
import { AnthropicLLMClient } from "./anthropic";
import { LLMProviderError, type LLMRequest } from "./types";

function fakeSdk(response: unknown) {
  const create = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  return { sdk: { beta: { messages: { create } } } as unknown as Anthropic, create };
}

const req: LLMRequest = {
  task: "t",
  system: "sys",
  prompt: "hello",
  outputSchema: { type: "object" },
};
const ok = {
  model: "claude-opus-5-5",
  stop_reason: "end_turn",
  content: [
    { type: "thinking", thinking: "" },
    { type: "text", text: '{"a":1}' },
  ],
  usage: { input_tokens: 10, output_tokens: 5 },
};

describe("AnthropicLLMClient", () => {
  it("sends model from config, JSON-schema output and refusal fallback; returns text only", async () => {
    const { sdk, create } = fakeSdk(ok);
    const client = new AnthropicLLMClient({
      apiKey: "k",
      model: "claude-opus-5-5",
      timeoutMs: 20_000,
      refusalFallback: "default",
      sdk,
    });
    const res = await client.complete(req);
    expect(res.text).toBe('{"a":1}');
    expect(res.usage).toEqual({ inputTokens: 10, outputTokens: 5 });
    const [body, options] = create.mock.calls[0] as unknown as [
      Record<string, any>,
      Record<string, any>,
    ];
    expect(body.model).toBe("claude-opus-5-5");
    expect(body.system).toBe("sys");
    expect(body.messages).toEqual([{ role: "user", content: "hello" }]);
    expect(body.output_config.format).toEqual({ type: "json_schema", schema: { type: "object" } });
    expect(body.fallbacks).toBe("default");
    expect(body.temperature).toBeUndefined();
    expect(options.timeout).toBe(20_000);
  });

  it("omits fallbacks when turned off", async () => {
    const { sdk, create } = fakeSdk(ok);
    await new AnthropicLLMClient({
      apiKey: "k",
      model: "m",
      timeoutMs: 1000,
      refusalFallback: "off",
      sdk,
    }).complete(req);
    const [body] = create.mock.calls[0] as unknown as [Record<string, any>];
    expect(body.fallbacks).toBeUndefined();
    expect(body.betas).toBeUndefined();
  });

  it("maps refusal and max_tokens stop reasons to provider errors", async () => {
    for (const [stop, kind] of [
      ["refusal", "refusal"],
      ["max_tokens", "truncated"],
    ] as const) {
      const { sdk } = fakeSdk({ ...ok, stop_reason: stop });
      const client = new AnthropicLLMClient({
        apiKey: "k",
        model: "m",
        timeoutMs: 1000,
        refusalFallback: "off",
        sdk,
      });
      await expect(client.complete(req)).rejects.toMatchObject({ kind });
    }
  });

  it("wraps SDK errors as LLMProviderError", async () => {
    const { sdk } = fakeSdk(new Error("network down"));
    const client = new AnthropicLLMClient({
      apiKey: "k",
      model: "m",
      timeoutMs: 1000,
      refusalFallback: "off",
      sdk,
    });
    await expect(client.complete(req)).rejects.toBeInstanceOf(LLMProviderError);
  });
});
