import { randomUUID } from "node:crypto";
import type { AuditEntry, NewUser, Repositories, UserRecord } from "../../src/repositories";

/** In-memory repositories for tests that don't need Postgres. */
export function memoryRepos(seed: Partial<UserRecord>[] = []) {
  const users = new Map<string, UserRecord>();
  const settings = new Map<string, unknown>();
  const audit: AuditEntry[] = [];
  const add = (u: Partial<UserRecord> & NewUser) => {
    const rec: UserRecord = {
      id: u.id ?? randomUUID(),
      email: u.email.toLowerCase(),
      name: u.name,
      role: u.role,
      ssoSubject: u.ssoSubject ?? null,
      lastLoginAt: u.lastLoginAt ?? null,
      hasLiteSeat: u.hasLiteSeat ?? false,
      inmailMonthlyQuota: u.inmailMonthlyQuota ?? 30,
      active: u.active ?? true,
      createdAt: u.createdAt ?? new Date(),
    };
    if ([...users.values()].some((x) => x.email === rec.email)) {
      throw Object.assign(new Error("unique"), { code: "P2002" });
    }
    users.set(rec.id, rec);
    return rec;
  };
  for (const s of seed) add(s as Partial<UserRecord> & NewUser);

  const repos: Repositories = {
    users: {
      findById: async (id) => users.get(id) ?? null,
      findByEmail: async (email) =>
        [...users.values()].find((u) => u.email === email.toLowerCase()) ?? null,
      findBySsoSubject: async (sub) =>
        [...users.values()].find((u) => u.ssoSubject === sub) ?? null,
      list: async ({ limit, active }) => ({
        items: [...users.values()]
          .filter((u) => active === undefined || u.active === active)
          .slice(0, limit),
        nextCursor: null,
      }),
      create: async (data) => add(data),
      update: async (id, patch) => {
        const u = users.get(id);
        if (!u) throw new Error("not found");
        const next = { ...u, ...patch };
        users.set(id, next);
        return next;
      },
      countActiveAdmins: async () =>
        [...users.values()].filter((u) => u.role === "admin" && u.active).length,
      countAdmins: async () => [...users.values()].filter((u) => u.role === "admin").length,
    },
    settings: {
      getAll: async () => Object.fromEntries(settings),
      setMany: async (values) => {
        for (const [k, v] of Object.entries(values)) settings.set(k, v);
      },
    },
    audit: {
      write: async (e) => {
        audit.push(e);
      },
    },
  };
  return { repos, users, settings, audit };
}
