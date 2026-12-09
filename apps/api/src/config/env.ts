import { z } from "zod";

const bool = z
  .enum(["true", "false", "1", "0", ""])
  .optional()
  .transform((v) => v === "true" || v === "1");

/**
 * Environment variables (docs/DEV_SPEC.md §3). Secrets are read from env only
 * and must never be logged.
 */
export const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(32),
  APP_TIMEZONE: z.string().default("America/New_York"),

  LLM_PROVIDER: z.enum(["anthropic", "mock"]).default("mock"),
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().default("claude-opus-5-5"),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(20_000),
  // Server-side refusal fallback (Anthropic). "default" routes by refusal category.
  LLM_REFUSAL_FALLBACK: z.enum(["default", "off"]).default("default"),

  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REDIRECT_URI: z.string().optional(),
  ALLOWED_GOOGLE_DOMAIN: z.string().optional(),
  BOOTSTRAP_ADMIN_EMAIL: z.string().optional(),
  DEV_LOGIN: bool,

  FILE_STORE_DRIVER: z.enum(["local", "s3"]).default("local"),
  FILE_STORE_LOCAL_DIR: z.string().default("./storage"),

  SMTP_HOST: z.string().optional(),
  PUBLIC_APPLY_BASE_URL: z.string().optional(),
  GMAIL_INBOX_ADDRESS: z.string().optional(),
  GMAIL_SERVICE_ACCOUNT_JSON: z.string().optional(),
});
export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    // Report which keys are wrong, never their values.
    const keys = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid environment configuration: ${keys}`);
  }
  const env = parsed.data;
  if (env.LLM_PROVIDER === "anthropic" && !env.LLM_API_KEY) {
    throw new Error(
      "Invalid environment configuration: LLM_API_KEY is required for LLM_PROVIDER=anthropic",
    );
  }
  return env;
}

/** Dev login is reachable only in development with DEV_LOGIN=true (§4.4). */
export function devLoginEnabled(env: Pick<Env, "NODE_ENV" | "DEV_LOGIN">): boolean {
  return env.NODE_ENV === "development" && env.DEV_LOGIN === true;
}
