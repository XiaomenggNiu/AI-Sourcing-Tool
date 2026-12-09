import type { PrismaClient } from "@prisma/client";
import { createPrismaClient } from "../../src/repositories";

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

let client: PrismaClient | undefined;

/** Shared client for the test database (migrations are applied in globalSetup). */
export function testPrisma(): PrismaClient {
  if (!TEST_DATABASE_URL) throw new Error("TEST_DATABASE_URL is not set");
  client ??= createPrismaClient(TEST_DATABASE_URL);
  return client;
}

/** Empty every table except Prisma's migrations table. */
export async function resetDb(prisma: PrismaClient = testPrisma()) {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length) {
    await prisma.$executeRawUnsafe(
      `TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`,
    );
  }
}
