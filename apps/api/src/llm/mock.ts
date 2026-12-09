import type { LLMClient, LLMRequest, LLMResponse } from "./types";

/** A canned reply: an object (serialized to JSON), raw text, an Error to throw, or a function. */
export type MockReply = unknown | ((req: LLMRequest) => unknown);

/**
 * Deterministic `LLMClient` for tests and local development.
 * - `responses[task]` may be a single reply (reused) or an array (consumed in order).
 * - Every request is recorded in `calls` so tests can assert on the payload
 *   (e.g. AC-1.9: shared-term hints are passed to the LLM).
 */
export class MockLLMClient implements LLMClient {
  readonly name = "mock";
  readonly calls: LLMRequest[] = [];
  private readonly queues = new Map<string, MockReply[]>();
  private readonly fixed = new Map<string, MockReply>();

  constructor(
    responses: Record<string, MockReply | MockReply[]> = {},
    private readonly opts: { latencyMs?: number; model?: string } = {},
  ) {
    for (const [task, reply] of Object.entries(responses)) this.set(task, reply);
  }

  /** Replace the reply (or queue of replies) for a task. */
  set(task: string, reply: MockReply | MockReply[]): this {
    if (Array.isArray(reply)) {
      this.queues.set(task, [...reply]);
      this.fixed.delete(task);
    } else {
      this.fixed.set(task, reply);
      this.queues.delete(task);
    }
    return this;
  }

  callsFor(task: string): LLMRequest[] {
    return this.calls.filter((c) => c.task === task);
  }

  async complete(req: LLMRequest): Promise<LLMResponse> {
    this.calls.push(req);
    const queue = this.queues.get(req.task);
    let reply: MockReply;
    if (queue && queue.length > 0) {
      reply = queue.length > 1 ? queue.shift() : queue[0];
    } else if (this.fixed.has(req.task)) {
      reply = this.fixed.get(req.task);
    } else {
      throw new Error(`MockLLMClient: no response configured for task "${req.task}"`);
    }
    if (typeof reply === "function") reply = (reply as (r: LLMRequest) => unknown)(req);
    if (reply instanceof Error) throw reply;
    if (this.opts.latencyMs) await new Promise((r) => setTimeout(r, this.opts.latencyMs));
    const text = typeof reply === "string" ? reply : JSON.stringify(reply);
    return {
      text,
      model: this.opts.model ?? "mock",
      usage: {
        inputTokens: Math.ceil((req.system.length + req.prompt.length) / 4),
        outputTokens: Math.ceil(text.length / 4),
      },
      latencyMs: this.opts.latencyMs ?? 0,
    };
  }
}
