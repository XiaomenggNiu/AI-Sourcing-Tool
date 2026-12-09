import { Prisma, type PrismaClient, type User } from "@prisma/client";
import type { NewUser, Page, UserPatch, UserRecord, UserRepository } from "../types";

const toRecord = (u: User): UserRecord => ({ ...u });

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly db: PrismaClient) {}

  async findById(id: string) {
    const u = await this.db.user.findUnique({ where: { id } });
    return u && toRecord(u);
  }

  async findByEmail(email: string) {
    const u = await this.db.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    return u && toRecord(u);
  }

  async findBySsoSubject(sub: string) {
    const u = await this.db.user.findUnique({ where: { ssoSubject: sub } });
    return u && toRecord(u);
  }

  async list(opts: {
    cursor?: string;
    limit: number;
    active?: boolean;
  }): Promise<Page<UserRecord>> {
    const rows = await this.db.user.findMany({
      where: opts.active === undefined ? {} : { active: opts.active },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: opts.limit + 1,
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
    });
    const items = rows.slice(0, opts.limit).map(toRecord);
    return { items, nextCursor: rows.length > opts.limit ? (items.at(-1)?.id ?? null) : null };
  }

  async create(data: NewUser) {
    return toRecord(
      await this.db.user.create({ data: { ...data, email: data.email.trim().toLowerCase() } }),
    );
  }

  async update(id: string, patch: UserPatch) {
    return toRecord(await this.db.user.update({ where: { id }, data: patch }));
  }

  countActiveAdmins() {
    return this.db.user.count({ where: { role: "admin", active: true } });
  }

  countAdmins() {
    return this.db.user.count({ where: { role: "admin" } });
  }
}

export function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}
