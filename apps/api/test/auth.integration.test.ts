import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance, LightMyRequestResponse } from "fastify";
import { CSRF_HEADER } from "@ast/shared";
import { createPrismaRepositories, type Repositories } from "../src/repositories";
import { IDLE_TIMEOUT_MS, OIDC_TX_COOKIE, SESSION_COOKIE } from "../src/auth";
import { bootstrapAdmin } from "../src/services/login";
import { buildTestApp, cookieHeader } from "./helpers/app";
import { resetDb, testPrisma } from "./helpers/db";
import { TEST_DOMAIN, testEnv } from "./helpers/env";
import { MockOidcIssuer, type IdClaims } from "./helpers/mockOidc";

const API = "/api/v1";
const WEB = "http://web.test";

/**
 * §6.0 login with company Google accounts against a mocked OIDC issuer and
 * the real test database. Covers AC-0.1 → AC-0.6.
 */
describe.skipIf(!process.env.TEST_DATABASE_URL)("Google login (§6.0)", () => {
  let issuer: MockOidcIssuer;
  let app: FastifyInstance;
  let repos: Repositories;
  let clock = Date.now();
  const prisma = process.env.TEST_DATABASE_URL ? testPrisma() : (undefined as never);

  beforeAll(async () => {
    issuer = await MockOidcIssuer.start();
    repos = createPrismaRepositories(prisma);
    app = await buildTestApp(
      testEnv({
        GOOGLE_ISSUER_URL: issuer.url,
        GOOGLE_CLIENT_ID: issuer.clientId,
        GOOGLE_CLIENT_SECRET: issuer.clientSecret,
      }),
      repos,
      { now: () => new Date(clock) },
    );
  });
  afterAll(async () => {
    await app?.close();
    await issuer?.close();
  });
  beforeEach(async () => {
    clock = Date.now();
    await resetDb(prisma);
    await prisma.user.create({
      data: { email: `riley@${TEST_DOMAIN}`, name: "Riley", role: "recruiter" },
    });
  });

  /** Drive start → (mock Google) → callback; returns the callback response and cookie jar. */
  async function login(claims: Partial<IdClaims> = {}) {
    const start = await app.inject({ method: "GET", url: `${API}/auth/google/start` });
    expect(start.statusCode).toBe(302);
    const authUrl = start.headers.location as string;
    const { code, state } = issuer.issueCode(authUrl, {
      sub: "sub-riley",
      email: `riley@${TEST_DOMAIN}`,
      email_verified: true,
      hd: TEST_DOMAIN,
      name: "Riley",
      ...claims,
    });
    const jar = cookieHeader(start);
    const callback = await app.inject({
      method: "GET",
      url: `${API}/auth/google/callback?code=${code}&state=${state}`,
      headers: { cookie: jar },
    });
    return { start, callback, cookies: cookieHeader(callback, jar), authUrl };
  }

  const me = (cookie: string) =>
    app.inject({ method: "GET", url: `${API}/auth/me`, headers: { cookie } });
  const sessionCookie = (res: LightMyRequestResponse) =>
    res.cookies.find((c) => c.name === SESSION_COOKIE);

  it("start redirects to the issuer with PKCE S256, state, nonce and openid email profile scopes", async () => {
    const { authUrl, start } = await login();
    const u = new URL(authUrl);
    expect(u.origin + u.pathname).toBe(`${issuer.url}/authorize`);
    expect(u.searchParams.get("scope")).toBe("openid email profile");
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("state")).toBeTruthy();
    expect(u.searchParams.get("nonce")).toBeTruthy();
    const tx = start.cookies.find((c) => c.name === OIDC_TX_COOKIE)!;
    expect(tx).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  });

  it("AC-0.1: verified company account → session + redirect to Search strategy", async () => {
    const { callback, cookies } = await login();
    expect(callback.statusCode).toBe(302);
    expect(callback.headers.location).toBe(`${WEB}/search-strategy`);
    expect(sessionCookie(callback)).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
      path: "/",
    });

    const res = await me(cookies);
    expect(res.statusCode).toBe(200);
    expect(res.json().user).toMatchObject({ email: `riley@${TEST_DOMAIN}`, role: "recruiter" });
    expect(res.json().csrfToken).toBeTruthy();
    const stored = await prisma.user.findUniqueOrThrow({
      where: { email: `riley@${TEST_DOMAIN}` },
    });
    expect(stored.ssoSubject).toBe("sub-riley");
    expect(stored.lastLoginAt).not.toBeNull();
  });

  it.each([
    ["personal Gmail (no hd)", { email: "riley@gmail.com", hd: undefined }],
    ["another Workspace domain", { email: "riley@other.com", hd: "other.com" }],
  ])(
    "AC-0.2: %s is rejected with the company-account message; no session, no user",
    async (_n, claims) => {
      const before = await prisma.user.count();
      const { callback } = await login(claims);
      expect(callback.headers.location).toBe(`${WEB}/login?error=domain_not_allowed`);
      expect(sessionCookie(callback)?.value ?? "").toBe("");
      expect(await prisma.user.count()).toBe(before);
    },
  );

  it("AC-0.3: company email with no User row → not_provisioned; no user created", async () => {
    const { callback } = await login({ sub: "sub-new", email: `newbie@${TEST_DOMAIN}` });
    expect(callback.headers.location).toBe(`${WEB}/login?error=not_provisioned`);
    expect(await prisma.user.findUnique({ where: { email: `newbie@${TEST_DOMAIN}` } })).toBeNull();
  });

  it("AC-0.4: email_verified = false is rejected", async () => {
    const { callback } = await login({ email_verified: false });
    expect(callback.headers.location).toBe(`${WEB}/login?error=email_not_verified`);
    expect(sessionCookie(callback)?.value ?? "").toBe("");
  });

  it("AC-0.5: a deactivated user cannot log in, and existing sessions stop on the next request", async () => {
    const { cookies } = await login();
    expect((await me(cookies)).statusCode).toBe(200);

    await prisma.user.update({ where: { email: `riley@${TEST_DOMAIN}` }, data: { active: false } });
    const after = await me(cookies);
    expect(after.statusCode).toBe(401);
    expect(after.json().error.code).toBe("UNAUTHORIZED");

    const again = await login();
    expect(again.callback.headers.location).toBe(`${WEB}/login?error=deactivated`);
  });

  it("AC-0.6: BOOTSTRAP_ADMIN_EMAIL becomes admin only when no admin exists", async () => {
    expect((await bootstrapAdmin(repos, `boss@${TEST_DOMAIN}`)).created).toBe(true);
    expect(
      await prisma.user.findUniqueOrThrow({ where: { email: `boss@${TEST_DOMAIN}` } }),
    ).toMatchObject({
      role: "admin",
      active: true,
    });
    expect((await bootstrapAdmin(repos, `second@${TEST_DOMAIN}`)).created).toBe(false);
    expect(await prisma.user.findUnique({ where: { email: `second@${TEST_DOMAIN}` } })).toBeNull();
    expect(await prisma.auditLog.count({ where: { action: "auth.bootstrap_admin" } })).toBe(1);
  });

  it("rejects a callback with a tampered state or a missing login transaction", async () => {
    const start = await app.inject({ method: "GET", url: `${API}/auth/google/start` });
    const { code } = issuer.issueCode(start.headers.location as string, {
      sub: "sub-riley",
      email: `riley@${TEST_DOMAIN}`,
      email_verified: true,
      hd: TEST_DOMAIN,
    });
    const jar = cookieHeader(start);
    const tampered = await app.inject({
      method: "GET",
      url: `${API}/auth/google/callback?code=${code}&state=evil`,
      headers: { cookie: jar },
    });
    expect(tampered.headers.location).toBe(`${WEB}/login?error=login_failed`);

    const noTx = await app.inject({
      method: "GET",
      url: `${API}/auth/google/callback?code=${code}&state=x`,
    });
    expect(noTx.headers.location).toBe(`${WEB}/login?error=login_failed`);
  });

  it("sessions expire after 12 hours idle and slide while active", async () => {
    const { cookies } = await login();
    clock += IDLE_TIMEOUT_MS - 60_000;
    const stillIn = await me(cookies);
    expect(stillIn.statusCode).toBe(200);
    const refreshed = cookieHeader(stillIn, cookies); // rolling cookie re-issued

    clock += IDLE_TIMEOUT_MS - 60_000; // > 12h since login, < 12h since last activity
    expect((await me(refreshed)).statusCode).toBe(200);
    clock += IDLE_TIMEOUT_MS + 1;
    expect((await me(refreshed)).statusCode).toBe(401);
  });

  it("rejects a forged session cookie", async () => {
    const forged = Buffer.from(JSON.stringify({ u: "x", c: "y", i: clock, a: clock })).toString(
      "base64url",
    );
    expect((await me(`${SESSION_COOKIE}=${forged}.bogus-signature`)).statusCode).toBe(401);
  });

  it("logout clears the session", async () => {
    const { cookies } = await login();
    const out = await app.inject({
      method: "POST",
      url: `${API}/auth/logout`,
      headers: { cookie: cookies },
    });
    expect(out.statusCode).toBe(204);
    expect((await me(cookieHeader(out, cookies))).statusCode).toBe(401);
  });

  it("state-changing requests need the session's CSRF token (§11)", async () => {
    await prisma.user.update({ where: { email: `riley@${TEST_DOMAIN}` }, data: { role: "admin" } });
    const { cookies } = await login();
    const csrf = (await me(cookies)).json().csrfToken as string;
    const patch = (headers: Record<string, string>) =>
      app.inject({
        method: "PATCH",
        url: `${API}/settings`,
        headers: { cookie: cookies, ...headers },
        payload: { protectionDays: 31 },
      });
    expect((await patch({})).json().error.code).toBe("CSRF_INVALID");
    expect((await patch({ [CSRF_HEADER]: "wrong" })).statusCode).toBe(403);
    expect((await patch({ [CSRF_HEADER]: csrf })).statusCode).toBe(200);
  });
});
