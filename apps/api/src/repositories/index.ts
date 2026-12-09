/**
 * Repository interfaces (§4.1, P2-3). Services depend on these; the Prisma
 * implementations live in `./prisma/`. An ATS-backed implementation can be
 * added later without touching services.
 */
import type { PrismaClient } from "@prisma/client";
import { PrismaAuditLogRepository } from "./prisma/audit";
import { PrismaSettingRepository } from "./prisma/settings";
import { PrismaUserRepository } from "./prisma/users";
import type { Repositories } from "./types";

export * from "./types";
export { createPrismaClient, pingDatabase } from "./prisma/client";
export { isUniqueViolation } from "./prisma/users";

export function createPrismaRepositories(db: PrismaClient): Repositories {
  return {
    users: new PrismaUserRepository(db),
    settings: new PrismaSettingRepository(db),
    audit: new PrismaAuditLogRepository(db),
  };
}
