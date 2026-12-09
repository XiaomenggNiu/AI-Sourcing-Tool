import { describe, expect, it } from "vitest";
import { devLoginEnabled, loadEnv } from "../src/config/env";

const base = {
  DATABASE_URL: "postgresql://x@localhost/db",
  SESSION_SECRET: "x".repeat(32),
};

const google = {
  GOOGLE_CLIENT_ID: "id",
  GOOGLE_CLIENT_SECRET: "secret",
  GOOGLE_REDIRECT_URI: "https://sourcing.example/api/v1/auth/google/callback",
  ALLOWED_GOOGLE_DOMAIN: "example.com",
};

describe("loadEnv", () => {
  it("applies defaults from §3", () => {
    const env = loadEnv(base);
    expect(env.APP_TIMEZONE).toBe("America/New_York");
    expect(env.LLM_PROVIDER).toBe("mock");
    expect(env.LLM_TIMEOUT_MS).toBe(20_000);
  });

  it("names invalid keys without echoing secret values", () => {
    expect(() => loadEnv({ ...base, SESSION_SECRET: "short-secret-value" })).toThrowError(
      /SESSION_SECRET/,
    );
    try {
      loadEnv({ ...base, SESSION_SECRET: "short-secret-value" });
    } catch (e) {
      expect((e as Error).message).not.toContain("short-secret-value");
    }
  });

  it("requires LLM_API_KEY for the anthropic provider", () => {
    expect(() => loadEnv({ ...base, LLM_PROVIDER: "anthropic" })).toThrowError(/LLM_API_KEY/);
    expect(loadEnv({ ...base, LLM_PROVIDER: "anthropic", LLM_API_KEY: "k" }).LLM_PROVIDER).toBe(
      "anthropic",
    );
  });

  it("enables dev login only in development with DEV_LOGIN=true (§4.4)", () => {
    expect(devLoginEnabled(loadEnv({ ...base, NODE_ENV: "development", DEV_LOGIN: "true" }))).toBe(
      true,
    );
    expect(
      devLoginEnabled(loadEnv({ ...base, ...google, NODE_ENV: "production", DEV_LOGIN: "true" })),
    ).toBe(false);
    expect(devLoginEnabled(loadEnv({ ...base, NODE_ENV: "development" }))).toBe(false);
  });

  it("production requires the Google OAuth settings and the company domain", () => {
    expect(() => loadEnv({ ...base, NODE_ENV: "production" })).toThrowError(
      /GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI, ALLOWED_GOOGLE_DOMAIN/,
    );
    expect(loadEnv({ ...base, ...google, NODE_ENV: "production" }).NODE_ENV).toBe("production");
  });
});
