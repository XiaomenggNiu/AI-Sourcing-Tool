import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, SettingsSchema } from "./settings";
import { ApiErrorBody } from "./errors";
import { ListQuery } from "./pagination";

describe("shared schemas", () => {
  it("default settings match §10 and validate", () => {
    expect(SettingsSchema.parse(DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS.protectionDays).toBe(30);
    expect(DEFAULT_SETTINGS.connectionNoteMaxChars).toBe(200);
    expect(DEFAULT_SETTINGS.batchMaxProfiles).toBe(20);
  });

  it("error envelope accepts the spec shape", () => {
    expect(ApiErrorBody.safeParse({ error: { code: "X", message: "m" } }).success).toBe(true);
    expect(ApiErrorBody.safeParse({ code: "X" }).success).toBe(false);
  });

  it("list query coerces and bounds limit", () => {
    expect(ListQuery.parse({ limit: "10" })).toEqual({ limit: 10 });
    expect(ListQuery.parse({})).toEqual({ limit: 50 });
    expect(ListQuery.safeParse({ limit: "0" }).success).toBe(false);
  });
});
