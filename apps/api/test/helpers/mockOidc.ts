import { createHash, randomBytes } from "node:crypto";
import Fastify, { type FastifyInstance } from "fastify";
import { SignJWT, exportJWK, generateKeyPair } from "jose";

export interface IdClaims {
  sub: string;
  email: string;
  email_verified?: boolean;
  hd?: string;
  name?: string;
}

interface PendingCode {
  claims: IdClaims;
  nonce: string;
  codeChallenge: string;
  redirectUri: string;
}

/**
 * Minimal OpenID Connect issuer for tests (§6.0: "use a mocked OIDC issuer").
 * Discovery, JWKS and a token endpoint that verifies PKCE and signs RS256 ID tokens.
 * Tests simulate the browser hop by calling `issueCode` with the parameters from
 * the authorization URL the API redirected to.
 */
export class MockOidcIssuer {
  readonly clientId = "test-client";
  readonly clientSecret = "test-secret";
  private app!: FastifyInstance;
  private codes = new Map<string, PendingCode>();
  url = "";

  static async start(): Promise<MockOidcIssuer> {
    const issuer = new MockOidcIssuer();
    await issuer.listen();
    return issuer;
  }

  private async listen() {
    const { privateKey, publicKey } = await generateKeyPair("RS256");
    const jwk = { ...(await exportJWK(publicKey)), kid: "test-key", alg: "RS256", use: "sig" };
    this.app = Fastify();
    this.app.addContentTypeParser(
      "application/x-www-form-urlencoded",
      { parseAs: "string" },
      (_req, body, done) => done(null, Object.fromEntries(new URLSearchParams(body as string))),
    );
    this.app.get("/.well-known/openid-configuration", async () => ({
      issuer: this.url,
      authorization_endpoint: `${this.url}/authorize`,
      token_endpoint: `${this.url}/token`,
      jwks_uri: `${this.url}/jwks`,
      response_types_supported: ["code"],
      subject_types_supported: ["public"],
      id_token_signing_alg_values_supported: ["RS256"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["client_secret_post"],
    }));
    this.app.get("/jwks", async () => ({ keys: [jwk] }));
    this.app.post("/token", async (req, reply) => {
      const b = req.body as Record<string, string>;
      const pending = this.codes.get(b.code ?? "");
      const challenge = createHash("sha256")
        .update(b.code_verifier ?? "")
        .digest("base64url");
      if (
        b.grant_type !== "authorization_code" ||
        b.client_id !== this.clientId ||
        b.client_secret !== this.clientSecret ||
        !pending ||
        pending.codeChallenge !== challenge ||
        pending.redirectUri !== b.redirect_uri
      ) {
        return reply.status(400).send({ error: "invalid_grant" });
      }
      this.codes.delete(b.code!);
      const idToken = await new SignJWT({ ...pending.claims, nonce: pending.nonce })
        .setProtectedHeader({ alg: "RS256", kid: "test-key" })
        .setIssuer(this.url)
        .setAudience(this.clientId)
        .setSubject(pending.claims.sub)
        .setIssuedAt()
        .setExpirationTime("5m")
        .sign(privateKey);
      return { access_token: "at", token_type: "Bearer", expires_in: 300, id_token: idToken };
    });
    const address = await this.app.listen({ port: 0, host: "127.0.0.1" });
    this.url = address;
  }

  /** Simulate the user approving at Google: returns the callback query for the API. */
  issueCode(authorizationUrl: string, claims: IdClaims): { code: string; state: string } {
    const u = new URL(authorizationUrl);
    const code = randomBytes(16).toString("hex");
    this.codes.set(code, {
      claims,
      nonce: u.searchParams.get("nonce") ?? "",
      codeChallenge: u.searchParams.get("code_challenge") ?? "",
      redirectUri: u.searchParams.get("redirect_uri") ?? "",
    });
    return { code, state: u.searchParams.get("state") ?? "" };
  }

  close() {
    return this.app.close();
  }
}
