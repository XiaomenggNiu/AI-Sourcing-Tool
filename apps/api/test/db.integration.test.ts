import { beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { resetDb, testPrisma } from "./helpers/db";
import { SEED_IDS, seed } from "../prisma/seedData";

/**
 * Integration test against a real Postgres (§3: Vitest against a test Postgres).
 * Migrations are applied in globalSetup; this file empties the DB, then seeds twice.
 */
describe.skipIf(!process.env.TEST_DATABASE_URL)("database schema + seed", () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = testPrisma();
    await resetDb(prisma);
  });

  it("seed is idempotent and matches §12", async () => {
    await seed(prisma);
    await seed(prisma);
    const users = await prisma.user.groupBy({ by: ["role"], _count: true });
    const byRole = Object.fromEntries(users.map((u) => [u.role, u._count]));
    expect(byRole).toEqual({ admin: 1, manager: 1, recruiter: 3 });
    expect(await prisma.user.count({ where: { hasLiteSeat: true } })).toBe(1);
    expect(await prisma.messageTemplate.count({ where: { status: "approved" } })).toBe(1);
    expect(await prisma.kbArticle.count({ where: { status: "approved" } })).toBe(6);
    const sensitive = await prisma.kbArticle.findMany({ where: { sensitive: true } });
    expect(sensitive.map((k) => k.category).sort()).toEqual([
      "contract",
      "fees",
      "placement",
      "visa",
    ]);
    expect(sensitive.every((k) => k.answer.includes("[TO BE APPROVED BY LEGAL]"))).toBe(true);
    expect(await prisma.campaign.count()).toBe(5);
    expect((await prisma.searchPlan.findUniqueOrThrow({ where: { id: SEED_IDS.plan } })).name).toBe(
      "Java Full Stack Developer · Dallas",
    );
    expect(await prisma.setting.count()).toBeGreaterThanOrEqual(22);
  });

  it("enforces unique(candidateId, listDate) on DailyListItem (§5)", async () => {
    const item = {
      recruiterId: SEED_IDS.recruiter2,
      candidateId: SEED_IDS.candidate(5),
      listDate: new Date("2026-12-10"),
      group: "suggested" as const,
      reason: "new_referral" as const,
      sourceLabel: "Referral",
    };
    await prisma.dailyListItem.create({ data: item });
    await expect(
      prisma.dailyListItem.create({ data: { ...item, recruiterId: SEED_IDS.recruiter3 } }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("enforces normalized-identity uniqueness on Candidate", async () => {
    await expect(
      prisma.candidate.create({
        data: { linkedinUrl: "linkedin.com/in/alex-chen-dev", source: "batch" },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("stores the 1point3acres source under its spec value", async () => {
    const c = await prisma.candidate.create({ data: { source: "onepoint3acres" } });
    const [row] = await prisma.$queryRaw<
      { source: string }[]
    >`SELECT source::text FROM "Candidate" WHERE id = ${c.id}::uuid`;
    expect(row?.source).toBe("1point3acres");
  });
});
