import { describe, expect, it } from "vitest";
import { z } from "zod";
import { JSON_ONLY_INSTRUCTION, runLlmTask } from "./runTask";
import { MockLLMClient } from "./mock";
import { LLMProviderError } from "./types";

const Schema = z.object({ planName: z.string().min(1), count: z.number().int() });
const task = { task: "demo", system: "You generate plans.", prompt: "JD text", schema: Schema };

describe("runLlmTask", () => {
  it("returns validated data and metrics on success", async () => {
    const llm = new MockLLMClient({ demo: { planName: "Java Developer · Dallas", count: 5 } });
    const res = await runLlmTask(llm, task);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data).toEqual({ planName: "Java Developer · Dallas", count: 5 });
    expect(res.meta.attempts).toBe(1);
    expect(res.meta.usage.outputTokens).toBeGreaterThan(0);
  });

  it("states the JSON-only instruction and passes the JSON schema (§6.6)", async () => {
    const llm = new MockLLMClient({ demo: { planName: "x", count: 1 } });
    await runLlmTask(llm, task);
    const call = llm.calls[0]!;
    expect(call.system).toContain(JSON_ONLY_INSTRUCTION);
    expect(call.outputSchema).toMatchObject({ type: "object", required: ["planName", "count"] });
    expect(call.prompt).toBe("JD text");
  });

  it("retries once on schema failure, then succeeds", async () => {
    const llm = new MockLLMClient({
      demo: [
        { planName: "", count: 1 },
        { planName: "ok", count: 2 },
      ],
    });
    const res = await runLlmTask(llm, task);
    expect(res.ok && res.meta.attempts).toBe(2);
    expect(llm.calls).toHaveLength(2);
  });

  it("returns a typed SCHEMA_INVALID error after two failures", async () => {
    const llm = new MockLLMClient({ demo: ["not json", { planName: 3 }] });
    const res = await runLlmTask(llm, task);
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error.code).toBe("SCHEMA_INVALID");
    expect(res.error.attempts).toBe(2);
    expect(llm.calls).toHaveLength(2);
  });

  it("accepts JSON wrapped in a code fence", async () => {
    const llm = new MockLLMClient({ demo: '```json\n{"planName":"a","count":1}\n```' });
    expect((await runLlmTask(llm, task)).ok).toBe(true);
  });

  it("maps provider errors without retrying", async () => {
    const llm = new MockLLMClient({ demo: new LLMProviderError("timeout", "timed out") });
    const res = await runLlmTask(llm, task);
    expect(!res.ok && res.error.code).toBe("TIMEOUT");
    expect(llm.calls).toHaveLength(1);

    llm.set("demo", new LLMProviderError("refusal", "declined"));
    const refused = await runLlmTask(llm, task);
    expect(!refused.ok && refused.error.code).toBe("REFUSAL");
  });

  it("logs metrics but never prompt contents (§11)", async () => {
    const logged: unknown[] = [];
    const logger = { info: (o: unknown) => logged.push(o), warn: (o: unknown) => logged.push(o) };
    const llm = new MockLLMClient({ demo: { planName: "x", count: 1 } });
    await runLlmTask(llm, { ...task, prompt: "Jane Doe jane@example.com", logger });
    expect(JSON.stringify(logged)).not.toContain("jane@example.com");
    expect(logged[0]).toMatchObject({ task: "demo", attempts: 1 });
  });
});
