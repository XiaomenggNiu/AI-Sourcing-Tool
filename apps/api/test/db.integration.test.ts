import { execSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createPrismaClient } from "../src/repositories";
import { SEED_IDS, seed } from "../prisma/seedData";

const url = process.env.TEST_DATABASE_URL;

/**
 * Integration test against a real Postgres (§3: Vitest against a test Postgres).
 * Applies migrations to TEST_DATABASE_URL, empties it, then seeds twice.
 */
describe.skipIf(!url)("database schema + seed", () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    execSync("pnpm exec prisma migrate deploy", {
      cwd: new URL("..", import.meta.url).pathname,
      env: { ...process.env, DATABASE_URL: url },
      stdio: "pipe",
    });
    prisma = createPrismaClient(url);
    // Start from empty tables (keeps the migrations table).
    const tables = await prisma.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
    if (tables.length) {
      await prisma.$executeRawUnsafe(
        `TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`,
      );
    }
  }, 60_000);
  afterAll(() => prisma?.$disconnect());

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
