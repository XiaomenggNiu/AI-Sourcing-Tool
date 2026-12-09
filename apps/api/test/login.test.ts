import { describe, expect, it } from "vitest";
import { bootstrapAdmin, resolveLogin, type ExternalIdentity } from "../src/services/login";
import { TEST_DOMAIN } from "./helpers/env";
import { memoryRepos } from "./helpers/memoryRepos";

const now = new Date("2026-12-10T15:00:00Z");
const identity = (over: Partial<ExternalIdentity> = {}): ExternalIdentity => ({
  subject: "google-sub-1",
  email: `riley@${TEST_DOMAIN}`,
  emailVerified: true,
  hostedDomain: TEST_DOMAIN,
  ...over,
});

function setup(
  users = [{ email: `riley@${TEST_DOMAIN}`, name: "Riley", role: "recruiter" as const }],
) {
  const m = memoryRepos(users);
  return { ...m, deps: { repos: m.repos, allowedDomain: TEST_DOMAIN, now } };
}

describe("resolveLogin (§4.4)", () => {
  it("AC-0.1: accepts a verified company account for a pre-provisioned active user; stores sub", async () => {
    const { deps, users } = setup();
    const res = await resolveLogin(identity(), deps);
    expect(res.ok).toBe(true);
    const stored = [...users.values()][0]!;
    expect(stored.ssoSubject).toBe("google-sub-1");
    expect(stored.lastLoginAt).toEqual(now);
  });

  it("later logins match on sub first, even if the email changed", async () => {
    const { deps } = setup([
      {
        email: `old@${TEST_DOMAIN}`,
        name: "R",
        role: "recruiter",
        ssoSubject: "google-sub-1",
      } as never,
    ]);
    const res = await resolveLogin(identity({ email: `renamed@${TEST_DOMAIN}` }), deps);
    expect(res.ok && res.user.email).toBe(`old@${TEST_DOMAIN}`);
  });

  it("AC-0.2: personal Gmail (no hd) and other domains are rejected; no user created", async () => {
    const { deps, users } = setup();
    expect(
      await resolveLogin(identity({ hostedDomain: undefined, email: "riley@gmail.com" }), deps),
    ).toEqual({
      ok: false,
      code: "domain_not_allowed",
    });
    expect(
      await resolveLogin(identity({ hostedDomain: "other.com", email: "riley@other.com" }), deps),
    ).toEqual({
      ok: false,
      code: "domain_not_allowed",
    });
    // hd claim right but email in another domain is still rejected
    expect((await resolveLogin(identity({ email: "riley@other.com" }), deps)).ok).toBe(false);
    expect(users.size).toBe(1);
  });

  it("AC-0.3: company email without a User row is rejected; no user created", async () => {
    const { deps, users } = setup();
    const res = await resolveLogin(
      identity({ subject: "new-sub", email: `unknown@${TEST_DOMAIN}` }),
      deps,
    );
    expect(res).toEqual({ ok: false, code: "not_provisioned" });
    expect(users.size).toBe(1);
  });

  it("AC-0.4: email_verified = false is rejected", async () => {
    const { deps } = setup();
    expect(await resolveLogin(identity({ emailVerified: false }), deps)).toEqual({
      ok: false,
      code: "email_not_verified",
    });
  });

  it("AC-0.5: a deactivated user cannot log in", async () => {
    const { deps } = setup([
      { email: `riley@${TEST_DOMAIN}`, name: "Riley", role: "recruiter", active: false } as never,
    ]);
    expect(await resolveLogin(identity(), deps)).toEqual({ ok: false, code: "deactivated" });
  });

  it("does not let another Google account take over an email already bound to a sub", async () => {
    const { deps } = setup([
      {
        email: `riley@${TEST_DOMAIN}`,
        name: "R",
        role: "recruiter",
        ssoSubject: "original",
      } as never,
    ]);
    expect(await resolveLogin(identity({ subject: "intruder" }), deps)).toEqual({
      ok: false,
      code: "not_provisioned",
    });
  });
});

describe("bootstrapAdmin (AC-0.6)", () => {
  it("creates the bootstrap admin when no admin exists", async () => {
    const { repos, users, audit } = memoryRepos();
    expect((await bootstrapAdmin(repos, `Boss@${TEST_DOMAIN}`)).created).toBe(true);
    const admin = [...users.values()][0]!;
    expect(admin).toMatchObject({ email: `boss@${TEST_DOMAIN}`, role: "admin", active: true });
    expect(audit.map((a) => a.action)).toEqual(["auth.bootstrap_admin"]);
  });

  it("promotes an existing user with that email when no admin exists", async () => {
    const { repos, users } = memoryRepos([
      { email: `boss@${TEST_DOMAIN}`, name: "Boss", role: "recruiter" } as never,
    ]);
    await bootstrapAdmin(repos, `boss@${TEST_DOMAIN}`);
    expect([...users.values()][0]!.role).toBe("admin");
  });

  it("does nothing when an admin already exists", async () => {
    const { repos, users } = memoryRepos([
      { email: `first@${TEST_DOMAIN}`, name: "First", role: "admin" } as never,
    ]);
    expect((await bootstrapAdmin(repos, `boss@${TEST_DOMAIN}`)).created).toBe(false);
    expect(users.size).toBe(1);
  });

  it("does nothing without BOOTSTRAP_ADMIN_EMAIL", async () => {
    const { repos, users } = memoryRepos();
    expect((await bootstrapAdmin(repos, undefined)).created).toBe(false);
    expect(users.size).toBe(0);
  });
});
