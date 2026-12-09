import type { Prisma, PrismaClient } from "@prisma/client";
import type { Settings } from "@ast/shared";
import type { SettingRepository } from "../types";

export class PrismaSettingRepository implements SettingRepository {
  constructor(private readonly db: PrismaClient) {}

  async getAll() {
    const rows = await this.db.setting.findMany();
    return Object.fromEntries(rows.map((r) => [r.key, r.value])) as Partial<
      Record<keyof Settings, unknown>
    >;
  }

  async setMany(values: Partial<Settings>) {
    await this.db.$transaction(
      Object.entries(values).map(([key, value]) =>
        this.db.setting.upsert({
          where: { key },
          create: { key, value: value as Prisma.InputJsonValue },
          update: { value: value as Prisma.InputJsonValue },
        }),
      ),
    );
  }
}
