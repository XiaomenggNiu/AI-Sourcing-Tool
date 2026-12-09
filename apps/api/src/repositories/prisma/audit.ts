import type { Prisma, PrismaClient } from "@prisma/client";
import type { AuditEntry, AuditLogRepository } from "../types";

export class PrismaAuditLogRepository implements AuditLogRepository {
  constructor(private readonly db: PrismaClient) {}

  async write(entry: AuditEntry) {
    await this.db.auditLog.create({
      data: { ...entry, meta: (entry.meta ?? {}) as Prisma.InputJsonValue },
    });
  }
}
