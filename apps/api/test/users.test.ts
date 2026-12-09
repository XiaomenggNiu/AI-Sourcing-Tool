import { describe, expect, it } from "vitest";
import { UsersService } from "../src/services/users";
import { TEST_DOMAIN } from "./helpers/env";
import { memoryRepos } from "./helpers/memoryRepos";

describe("UsersService guards", () => {
  it("never removes the last active admin (LAST_ADMIN)", async () => {
    const { repos, users } = memoryRepos([
      { email: `admin@${TEST_DOMAIN}`, name: "Admin", role: "admin" },
      { email: `ops@${TEST_DOMAIN}`, name: "Ops", role: "manager" },
    ] as never);
    const [admin, ops] = [...users.values()];
    const service = new UsersService(repos, TEST_DOMAIN);
    await expect(service.update(ops!.id, admin!.id, { active: false })).rejects.toMatchObject({
      code: "LAST_ADMIN",
    });
    await expect(service.update(ops!.id, admin!.id, { role: "recruiter" })).rejects.toMatchObject({
      code: "LAST_ADMIN",
    });
    expect(users.get(admin!.id)).toMatchObject({ role: "admin", active: true });
  });

  it("audits the changed field names only", async () => {
    const { repos, users, audit } = memoryRepos([
      { email: `admin@${TEST_DOMAIN}`, name: "Admin", role: "admin" },
      { email: `sam@${TEST_DOMAIN}`, name: "Sam", role: "recruiter" },
    ] as never);
    const [admin, sam] = [...users.values()];
    await new UsersService(repos, TEST_DOMAIN).update(admin!.id, sam!.id, {
      inmailMonthlyQuota: 10,
    });
    expect(audit).toEqual([
      {
        actorId: admin!.id,
        action: "user.updated",
        entity: "User",
        entityId: sam!.id,
        meta: { changed: ["inmailMonthlyQuota"] },
      },
    ]);
  });
});
