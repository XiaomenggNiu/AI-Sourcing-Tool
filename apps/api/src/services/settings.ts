import {
  DEFAULT_SETTINGS,
  SettingsSchema,
  type Settings,
  type UpdateSettingsBody,
} from "@ast/shared";
import type { Repositories } from "../repositories";

/** Configurable settings (§10): stored values merged over defaults. */
export class SettingsService {
  constructor(private readonly repos: Repositories) {}

  async get(): Promise<Settings> {
    const stored = await this.repos.settings.getAll();
    const merged = { ...DEFAULT_SETTINGS };
    for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
      if (!(key in stored)) continue;
      // Ignore stored values that no longer validate; fall back to the default.
      const field = SettingsSchema.shape[key].safeParse(stored[key]);
      if (field.success) (merged as Record<string, unknown>)[key] = field.data;
    }
    return merged;
  }

  async update(actorId: string, patch: UpdateSettingsBody): Promise<Settings> {
    const keys = Object.keys(patch);
    if (keys.length) {
      await this.repos.settings.setMany(patch);
      await this.repos.audit.write({
        actorId,
        action: "settings.updated",
        entity: "Setting",
        entityId: keys.join(","),
        meta: { keys },
      });
    }
    return this.get();
  }
}
