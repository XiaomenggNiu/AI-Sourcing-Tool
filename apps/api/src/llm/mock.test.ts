import { describe, expect, it } from "vitest";
import { MockLLMClient } from "./mock";
import type { LLMRequest } from "./types";

const req = (task: string, prompt = "p"): LLMRequest => ({
  task,
  system: "s",
  prompt,
  outputSchema: {},
});

describe("MockLLMClient", () => {
  it("records calls and returns fixed replies", async () => {
    const llm = new MockLLMClient({ a: { x: 1 } });
    expect((await llm.complete(req("a"))).text).toBe('{"x":1}');
    expect((await llm.complete(req("a"))).text).toBe('{"x":1}');
    expect(llm.callsFor("a")).toHaveLength(2);
  });

  it("consumes queued replies in order and repeats the last", async () => {
    const llm = new MockLLMClient({ a: ["one", "two"] });
    expect((await llm.complete(req("a"))).text).toBe("one");
    expect((await llm.complete(req("a"))).text).toBe("two");
    expect((await llm.complete(req("a"))).text).toBe("two");
  });

  it("supports function replies and thrown errors", async () => {
    const llm = new MockLLMClient({
      echo: (r: LLMRequest) => ({ got: r.prompt }),
      fail: new Error("boom"),
    });
    expect(JSON.parse((await llm.complete(req("echo", "hi"))).text)).toEqual({ got: "hi" });
    await expect(llm.complete(req("fail"))).rejects.toThrow("boom");
  });

  it("throws for unconfigured tasks", async () => {
    await expect(new MockLLMClient().complete(req("missing"))).rejects.toThrow(
      /no response configured/,
    );
  });
});
