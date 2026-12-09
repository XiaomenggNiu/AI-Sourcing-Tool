import * as oidc from "openid-client";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { LoginErrorCode } from "@ast/shared";
import type { Repositories } from "../repositories";
import { resolveLogin, type ExternalIdentity } from "../services/login";
import type { SessionManager } from "./session";
import { SessionAuth } from "./sessionAuth";
import type { AuthProvider } from "./types";

export const OIDC_TX_COOKIE = "ast_oidc";
const OIDC_TX_PATH = "/api/v1/auth/google";
const TX_MAX_AGE_S = 10 * 60;

export interface GoogleOidcOptions {
  issuerUrl: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  allowedDomain: string;
  /** Web app origin; login redirects land on `${webAppUrl}/search-strategy` or `/login?error=`. */
  webAppUrl: string;
  secureCookies: boolean;
  now: () => Date;
  /** Tests only: allow an http:// mock issuer. */
  allowInsecureIssuer?: boolean;
}

interface Transaction {
  state: string;
  nonce: string;
  verifier: string;
}

/**
 * Company Google accounts via OpenID Connect (§4.4): authorization code flow
 * with PKCE, scopes `openid email profile`. Talks only to the configured
 * Google issuer (official OIDC endpoints), never to Google Search.
 */
export class GoogleOidcProvider extends SessionAuth implements AuthProvider {
  readonly id = "google";
  private config?: Promise<oidc.Configuration>;

  constructor(
    repos: Repositories,
    sessions: SessionManager,
    private readonly opts: GoogleOidcOptions,
  ) {
    super(repos, sessions);
  }

  private configuration(): Promise<oidc.Configuration> {
    this.config ??= oidc
      .discovery(
        new URL(this.opts.issuerUrl),
        this.opts.clientId,
        { redirect_uris: [this.opts.redirectUri], response_types: ["code"] },
        oidc.ClientSecretPost(this.opts.clientSecret),
        this.opts.allowInsecureIssuer ? { execute: [oidc.allowInsecureRequests] } : undefined,
      )
      .catch((err) => {
        this.config = undefined; // retry discovery on the next login
        throw err;
      });
    return this.config;
  }

  async startLogin(_req: FastifyRequest, reply: FastifyReply) {
    const config = await this.configuration();
    const tx: Transaction = {
      state: oidc.randomState(),
      nonce: oidc.randomNonce(),
      verifier: oidc.randomPKCECodeVerifier(),
    };
    const url = oidc.buildAuthorizationUrl(config, {
      redirect_uri: this.opts.redirectUri,
      scope: "openid email profile",
      state: tx.state,
      nonce: tx.nonce,
      code_challenge: await oidc.calculatePKCECodeChallenge(tx.verifier),
      code_challenge_method: "S256",
      // A hint for Google's account chooser only; the `hd` claim is verified on return.
      hd: this.opts.allowedDomain,
      prompt: "select_account",
    });
    reply.setCookie(OIDC_TX_COOKIE, Buffer.from(JSON.stringify(tx)).toString("base64url"), {
      signed: true,
      httpOnly: true,
      secure: this.opts.secureCookies,
      sameSite: "lax",
      path: OIDC_TX_PATH,
      maxAge: TX_MAX_AGE_S,
    });
    return reply.redirect(url.href, 302);
  }

  async handleCallback(req: FastifyRequest, reply: FastifyReply) {
    const tx = this.readTransaction(req);
    reply.clearCookie(OIDC_TX_COOKIE, { path: OIDC_TX_PATH });
    if (!tx) return this.fail(reply, "login_failed", req, "missing or invalid login transaction");

    let identity: ExternalIdentity;
    try {
      const config = await this.configuration();
      const current = new URL(this.opts.redirectUri);
      current.search = new URL(req.url, "http://placeholder").search;
      const tokens = await oidc.authorizationCodeGrant(config, current, {
        expectedState: tx.state,
        expectedNonce: tx.nonce,
        pkceCodeVerifier: tx.verifier,
        idTokenExpected: true,
      });
      const claims = tokens.claims();
      if (!claims || typeof claims.email !== "string")
        throw new Error("ID token has no email claim");
      identity = {
        subject: claims.sub,
        email: claims.email,
        emailVerified: claims.email_verified === true,
        hostedDomain: typeof claims.hd === "string" ? claims.hd : undefined,
        name: typeof claims.name === "string" ? claims.name : undefined,
      };
    } catch (err) {
      return this.fail(reply, "login_failed", req, err instanceof Error ? err.name : "error");
    }

    const result = await resolveLogin(identity, {
      repos: this.repos,
      allowedDomain: this.opts.allowedDomain,
      now: this.opts.now(),
    });
    if (!result.ok) return this.fail(reply, result.code, req);
    this.sessions.start(reply, result.user.id);
    return reply.redirect(`${this.opts.webAppUrl}/search-strategy`, 302);
  }

  private readTransaction(req: FastifyRequest): Transaction | null {
    const raw = req.cookies[OIDC_TX_COOKIE];
    if (!raw) return null;
    const unsigned = req.unsignCookie(raw);
    if (!unsigned.valid || !unsigned.value) return null;
    try {
      const tx = JSON.parse(
        Buffer.from(unsigned.value, "base64url").toString("utf8"),
      ) as Transaction;
      return tx.state && tx.nonce && tx.verifier ? tx : null;
    } catch {
      return null;
    }
  }

  private fail(reply: FastifyReply, code: LoginErrorCode, req: FastifyRequest, reason?: string) {
    // Log the outcome code only — never emails or tokens (§11).
    req.log.info({ loginError: code, reason }, "login rejected");
    this.sessions.clear(reply);
    return reply.redirect(`${this.opts.webAppUrl}/login?error=${code}`, 302);
  }
}
