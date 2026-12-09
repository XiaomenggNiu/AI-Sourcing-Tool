import type { FastifyInstance, LightMyRequestResponse } from "fastify";
import { buildApp } from "../../src/app";
import { createAuth } from "../../src/auth";
import type { Env } from "../../src/config/env";
import { MockLLMClient } from "../../src/llm";
import type { Repositories } from "../../src/repositories";

export async function buildTestApp(
  env: Env,
  repos: Repositories,
  opts: {
    now?: () => Date;
    dbUp?: () => boolean;
    beforeReady?: (app: FastifyInstance) => void;
  } = {},
): Promise<FastifyInstance> {
  const auth = createAuth(env, repos, { now: opts.now, allowInsecureIssuer: true });
  const app = await buildApp({
    env,
    llm: new MockLLMClient(),
    repos,
    auth: auth.provider,
    devLogin: auth.devLogin,
    dbPing: async () => opts.dbUp?.() ?? true,
  });
  opts.beforeReady?.(app);
  await app.ready();
  return app;
}

/** Collect `name=value` pairs from Set-Cookie headers into a Cookie header value. */
export function cookieHeader(res: LightMyRequestResponse, existing = ""): string {
  const jar = new Map(
    existing
      .split("; ")
      .filter(Boolean)
      .map((c) => [c.slice(0, c.indexOf("=")), c.slice(c.indexOf("=") + 1)] as const),
  );
  for (const c of res.cookies) {
    if (c.value === "" || (c.expires && c.expires.getTime() < Date.now()) || c.maxAge === 0)
      jar.delete(c.name);
    else jar.set(c.name, c.value);
  }
  return [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
}
