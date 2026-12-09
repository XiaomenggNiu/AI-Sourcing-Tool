import { PrismaClient } from "@prisma/client";

/**
 * The only place a PrismaClient is constructed. Services must depend on the
 * repository interfaces in `src/repositories/`, never on Prisma (§4.1).
 */
export function createPrismaClient(databaseUrl?: string): PrismaClient {
  return new PrismaClient(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : undefined);
}

export async function pingDatabase(prisma: PrismaClient): Promise<boolean> {
  await prisma.$queryRaw`SELECT 1`;
  return true;
}
