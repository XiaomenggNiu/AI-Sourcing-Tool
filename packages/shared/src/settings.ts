import { z } from "zod";

/** Configurable settings (§10). Stored in the `Setting` table as key → JSON value. */
export const SettingsSchema = z.object({
  pilotStartDate: z.string().nullable(), // ISO date; set by admin
  randomPhaseWeeks: z.number().int().min(0),
  slicesPerRecruiter: z.number().int().min(1),
  rotationDays: z.number().int().min(1),
  minContactsForTier: z.number().int().min(1),
  protectionDays: z.number().int().min(0),
  "followUpDays.inmail": z.number().int().min(1),
  "followUpDays.other": z.number().int().min(1),
  followUp2Days: z.number().int().min(1),
  connectionNoteMaxChars: z.number().int().min(1),
  inmailMaxChars: z.number().int().min(1),
  "chat.similarityThreshold": z.number().min(0).max(1),
  "chat.escalationTimeFrameText": z.string(),
  businessHours: z.object({
    days: z.array(z.number().int().min(0).max(6)), // 0 = Sunday
    start: z.string().regex(/^\d{2}:\d{2}$/),
    end: z.string().regex(/^\d{2}:\d{2}$/),
  }),
  retentionMonths: z.number().int().min(1),
  privacyNoticeUrl: z.string().nullable(),
  nightlyJobTime: z.string().regex(/^\d{2}:\d{2}$/),
  reengageAfterDays: z.number().int().min(1),
  protectionExpiredIdleDays: z.number().int().min(1),
  batchMaxProfiles: z.number().int().min(1),
  inboxPollMinutes: z.number().int().min(1),
  inboxProcessedLabel: z.string(),
});
export type Settings = z.infer<typeof SettingsSchema>;
export type SettingKey = keyof Settings;

export const DEFAULT_SETTINGS: Settings = {
  pilotStartDate: null,
  randomPhaseWeeks: 2,
  slicesPerRecruiter: 3,
  rotationDays: 14,
  minContactsForTier: 10,
  protectionDays: 30,
  "followUpDays.inmail": 7,
  "followUpDays.other": 3,
  followUp2Days: 7,
  connectionNoteMaxChars: 200,
  inmailMaxChars: 600,
  "chat.similarityThreshold": 0.3,
  "chat.escalationTimeFrameText": "[time frame]",
  businessHours: { days: [1, 2, 3, 4, 5], start: "09:00", end: "18:00" },
  retentionMonths: 12,
  privacyNoticeUrl: null,
  nightlyJobTime: "22:00",
  reengageAfterDays: 90,
  protectionExpiredIdleDays: 14,
  batchMaxProfiles: 20,
  inboxPollMinutes: 15,
  inboxProcessedLabel: "Sourcing/Processed",
};

/** PATCH /settings body: any subset of keys; unknown keys are rejected. */
export const UpdateSettingsBody = SettingsSchema.partial().strict();
export type UpdateSettingsBody = z.infer<typeof UpdateSettingsBody>;
