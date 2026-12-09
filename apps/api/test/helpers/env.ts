import { loadEnv, type Env } from "../../src/config/env";

export const TEST_DOMAIN = "antra.test";

export function testEnv(overrides: Record<string, string> = {}): Env {
  return loadEnv({
    NODE_ENV: "test",
    DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://unused@localhost/unused",
    SESSION_SECRET: "test-session-secret-that-is-long-enough-123",
    ALLOWED_GOOGLE_DOMAIN: TEST_DOMAIN,
    WEB_APP_URL: "http://web.test",
    GOOGLE_REDIRECT_URI: "http://api.test/api/v1/auth/google/callback",
    ...overrides,
  });
}
