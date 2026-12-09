import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Role } from "@ast/shared";
import { CSRF_HEADER, DEFAULT_SETTINGS } from "@ast/shared";
import { createPrismaRepositories } from "../src/repositories";
import { buildTestApp, cookieHeader } from "./helpers/app";
import { resetDb, testPrisma } from "./helpers/db";
import { TEST_DOMAIN, testEnv } from "./helpers/env";

const API = "/api/v1";

/**
 * AC-5.1 (auth part): recruiters and managers cannot manage users or settings
 * (403); admins can. Plus the Users and Settings behaviour from §6.8.
 * Sessions are created through the dev login so every request runs the real
 * session, CSRF and RBAC code against Postgres.
 */
describe.skipIf(!process.env.TEST_DATABASE_URL)("RBAC, users and settings", () => {
  const prisma = process.env.TEST_DATABASE_URL ? testPrisma() : (undefined as never);
  let app: FastifyInstance;
  const as: Record<Role, { cookie: string; csrf: string; id: string }> = {} as never;

  beforeAll(async () => {
    app = await buildTestApp(
      testEnv({ NODE_ENV: "development", DEV_LOGIN: "true" }),
      createPrismaRepositories(prisma),
    );
  });
  afterAll(() => app?.close());

  beforeEach(async () => {
    await resetDb(prisma);
    for (const role of ["recruiter", "manager", "admin"] as const) {
      const u = await prisma.user.create({
        data: { email: `${role}@${TEST_DOMAIN}`, name: role, role },
      });
      const login = await app.inject({
        method: "POST",
        url: `${API}/auth/dev/login`,
        payload: { userId: u.id },
      });
      const cookie = cookieHeader(login);
      const me = await app.inject({ method: "GET", url: `${API}/auth/me`, headers: { cookie } });
      as[role] = { cookie, csrf: me.json().csrfToken, id: u.id };
    }
  });

  const call = (
    role: Role | null,
    method: "GET" | "POST" | "PATCH",
    url: string,
    payload?: object,
  ) =>
    app.inject({
      method,
      url: `${API}${url}`,
      headers: role ? { cookie: as[role].cookie, [CSRF_HEADER]: as[role].csrf } : {},
      ...(payload ? { payload } : {}),
    });

  const endpoints = (): [string, "GET" | "POST" | "PATCH", string, object?][] => [
    ["list users", "GET", "/users"],
    ["get user", "GET", `/users/${as.recruiter.id}`],
    ["add user", "POST", "/users", { email: `new@${TEST_DOMAIN}`, name: "New", role: "recruiter" }],
    ["update user", "PATCH", `/users/${as.recruiter.id}`, { hasLiteSeat: true }],
    ["read settings", "GET", "/settings"],
    ["update settings", "PATCH", "/settings", { protectionDays: 45 }],
  ];

  it("AC-5.1 matrix: recruiter 403, manager 403, admin allowed, anonymous 401", async () => {
    for (const [name, method, url, payload] of endpoints()) {
      expect((await call(null, method, url, payload)).statusCode, `anonymous ${name}`).toBe(401);
      expect((await call("recruiter", method, url, payload)).statusCode, `recruiter ${name}`).toBe(
        403,
      );
      expect((await call("manager", method, url, payload)).statusCode, `manager ${name}`).toBe(403);
      const admin = await call("admin", method, url, payload);
      expect([200, 201], `admin ${name}`).toContain(admin.statusCode);
    }
  });

  it("every signed-in role can read its own profile", async () => {
    for (const role of ["recruiter", "manager", "admin"] as const) {
      expect((await call(role, "GET", "/auth/me")).json().user.role).toBe(role);
    }
  });

  describe("Users (§6.8)", () => {
    it("adds a user by company email (lowercased), with Lite seat and quota; audited", async () => {
      const res = await call("admin", "POST", "/users", {
        email: ` Sam@${TEST_DOMAIN.toUpperCase()} `,
        name: "Sam",
        role: "recruiter",
        hasLiteSeat: true,
        inmailMonthlyQuota: 40,
      });
      expect(res.statusCode).toBe(201);
      expect(res.json()).toMatchObject({
        email: `sam@${TEST_DOMAIN}`,
        active: true,
        hasLiteSeat: true,
        inmailMonthlyQuota: 40,
      });
      expect(
        await prisma.auditLog.count({ where: { action: "user.created", entityId: res.json().id } }),
      ).toBe(1);
    });

    it("rejects emails outside ALLOWED_GOOGLE_DOMAIN and duplicates", async () => {
      const other = await call("admin", "POST", "/users", {
        email: "sam@gmail.com",
        name: "Sam",
        role: "recruiter",
      });
      expect(other.statusCode).toBe(400);
      expect(other.json().error.code).toBe("EMAIL_DOMAIN_NOT_ALLOWED");
      const lookalike = await call("admin", "POST", "/users", {
        email: `sam@evil${TEST_DOMAIN}`,
        name: "S",
        role: "recruiter",
      });
      expect(lookalike.json().error.code).toBe("EMAIL_DOMAIN_NOT_ALLOWED");
      const dup = await call("admin", "POST", "/users", {
        email: `recruiter@${TEST_DOMAIN}`,
        name: "Dup",
        role: "recruiter",
      });
      expect(dup.statusCode).toBe(409);
      expect(dup.json().error.code).toBe("USER_EXISTS");
    });

    it("deactivating a user ends their session immediately (AC-0.5)", async () => {
      expect((await call("recruiter", "GET", "/auth/me")).statusCode).toBe(200);
      const res = await call("admin", "PATCH", `/users/${as.recruiter.id}`, { active: false });
      expect(res.json().active).toBe(false);
      expect((await call("recruiter", "GET", "/auth/me")).statusCode).toBe(401);
      expect(await prisma.auditLog.count({ where: { action: "user.deactivated" } })).toBe(1);
    });

    it("sets role, Lite seat and InMail quota; rejects unknown fields", async () => {
      const res = await call("admin", "PATCH", `/users/${as.recruiter.id}`, {
        role: "manager",
        hasLiteSeat: true,
        inmailMonthlyQuota: 50,
      });
      expect(res.json()).toMatchObject({
        role: "manager",
        hasLiteSeat: true,
        inmailMonthlyQuota: 50,
      });
      expect(
        (await call("admin", "PATCH", `/users/${as.recruiter.id}`, { email: "x@y.z" })).statusCode,
      ).toBe(400);
    });

    it("an admin cannot demote or deactivate themselves, but can change another admin", async () => {
      expect(
        (await call("admin", "PATCH", `/users/${as.admin.id}`, { active: false })).json().error
          .code,
      ).toBe("CANNOT_MODIFY_SELF");
      expect(
        (await call("admin", "PATCH", `/users/${as.admin.id}`, { role: "manager" })).json().error
          .code,
      ).toBe("CANNOT_MODIFY_SELF");
      const other = await prisma.user.create({
        data: { email: `admin2@${TEST_DOMAIN}`, name: "A2", role: "admin" },
      });
      expect(
        (await call("admin", "PATCH", `/users/${other.id}`, { role: "manager" })).json().role,
      ).toBe("manager");
    });

    it("paginates with cursor and limit", async () => {
      const first = await call("admin", "GET", "/users?limit=2");
      expect(first.json().items).toHaveLength(2);
      expect(first.json().nextCursor).toBeTruthy();
      const second = await call("admin", "GET", `/users?limit=2&cursor=${first.json().nextCursor}`);
      expect(second.json().items).toHaveLength(1);
      expect(second.json().nextCursor).toBeNull();
    });
  });

  describe("Settings (§10)", () => {
    it("returns defaults, applies partial updates, validates, and audits", async () => {
      expect((await call("admin", "GET", "/settings")).json()).toEqual(DEFAULT_SETTINGS);
      const res = await call("admin", "PATCH", "/settings", {
        protectionDays: 45,
        "chat.escalationTimeFrameText": "1 business day",
      });
      expect(res.json()).toMatchObject({
        protectionDays: 45,
        "chat.escalationTimeFrameText": "1 business day",
        rotationDays: 14,
      });
      expect((await call("admin", "GET", "/settings")).json().protectionDays).toBe(45);
      expect(await prisma.auditLog.count({ where: { action: "settings.updated" } })).toBe(1);

      expect((await call("admin", "PATCH", "/settings", { protectionDays: -1 })).statusCode).toBe(
        400,
      );
      expect((await call("admin", "PATCH", "/settings", { notASetting: 1 })).statusCode).toBe(400);
    });
  });
});
