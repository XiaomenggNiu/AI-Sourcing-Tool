import type { FastifyReply, FastifyRequest } from "fastify";
import { devLoginEnabled, secureCookies, type Env } from "../config/env";
import type { Repositories } from "../repositories";
import { DevLoginProvider } from "./dev";
import { GoogleOidcProvider } from "./google";
import { SessionManager } from "./session";
import { SessionAuth } from "./sessionAuth";
import type { AuthProvider } from "./types";

/** Used when Google OAuth isn't configured (local dev without credentials). */
class UnconfiguredLoginProvider extends SessionAuth implements AuthProvider {
  readonly id = "none";
  constructor(
    repos: Repositories,
    sessions: SessionManager,
    private readonly webAppUrl: string,
  ) {
    super(repos, sessions);
  }
  async startLogin(_req: FastifyRequest, reply: FastifyReply) {
    return reply.redirect(`${this.webAppUrl}/login?error=login_failed`, 302);
  }
  async handleCallback(_req: FastifyRequest, reply: FastifyReply) {
    return reply.redirect(`${this.webAppUrl}/login?error=login_failed`, 302);
  }
}

export interface AuthSetup {
  provider: AuthProvider;
  /** Present only when dev login is enabled (development + DEV_LOGIN=true). */
  devLogin: DevLoginProvider | null;
}

export function createAuth(
  env: Env,
  repos: Repositories,
  opts: { now?: () => Date; allowInsecureIssuer?: boolean } = {},
): AuthSetup {
  const now = opts.now ?? (() => new Date());
  const sessions = new SessionManager({ secure: secureCookies(env), now });
  const configured =
    env.GOOGLE_CLIENT_ID &&
    env.GOOGLE_CLIENT_SECRET &&
    env.GOOGLE_REDIRECT_URI &&
    env.ALLOWED_GOOGLE_DOMAIN;
  const provider: AuthProvider = configured
    ? new GoogleOidcProvider(repos, sessions, {
        issuerUrl: env.GOOGLE_ISSUER_URL,
        clientId: env.GOOGLE_CLIENT_ID!,
        clientSecret: env.GOOGLE_CLIENT_SECRET!,
        redirectUri: env.GOOGLE_REDIRECT_URI!,
        allowedDomain: env.ALLOWED_GOOGLE_DOMAIN!,
        webAppUrl: env.WEB_APP_URL,
        secureCookies: secureCookies(env),
        now,
        allowInsecureIssuer: opts.allowInsecureIssuer,
      })
    : new UnconfiguredLoginProvider(repos, sessions, env.WEB_APP_URL);
  return {
    provider,
    devLogin: devLoginEnabled(env) ? new DevLoginProvider(repos, sessions) : null,
  };
}
