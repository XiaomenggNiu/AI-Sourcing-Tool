import { z } from "zod";
import { Role } from "./enums";

/** Login failure codes passed to the web app as `/login?error=<code>` (§6.0). */
export const LoginErrorCode = z.enum([
  "domain_not_allowed",
  "email_not_verified",
  "not_provisioned",
  "deactivated",
  "login_failed",
  "session_expired",
]);
export type LoginErrorCode = z.infer<typeof LoginErrorCode>;

export const LOGIN_ERROR_MESSAGES: Record<LoginErrorCode, string> = {
  domain_not_allowed: "Please sign in with your company Google account.",
  email_not_verified:
    "Your Google email address isn't verified. Please sign in with your company Google account.",
  not_provisioned: "Your account hasn't been set up yet. Ask your manager to add you.",
  deactivated:
    "Your account has been deactivated. Ask your manager if you think this is a mistake.",
  login_failed: "Sign-in didn't complete. Please try again.",
  session_expired: "Your session has ended. Please sign in again.",
};

/** Header carrying the per-session CSRF token on state-changing requests (§11). */
export const CSRF_HEADER = "x-csrf-token";

export const UserDto = z.object({
  id: z.string().uuid(),
  email: z.string(),
  name: z.string(),
  role: Role,
  active: z.boolean(),
  hasLiteSeat: z.boolean(),
  inmailMonthlyQuota: z.number().int(),
  lastLoginAt: z.string().nullable(),
  createdAt: z.string(),
});
export type UserDto = z.infer<typeof UserDto>;

export const MeResponse = z.object({
  user: UserDto,
  csrfToken: z.string(),
});
export type MeResponse = z.infer<typeof MeResponse>;

export const CreateUserBody = z.object({
  email: z.string().trim().toLowerCase().email(),
  name: z.string().trim().min(1).max(120),
  role: Role,
  hasLiteSeat: z.boolean().optional(),
  inmailMonthlyQuota: z.number().int().min(0).max(1000).optional(),
});
export type CreateUserBody = z.infer<typeof CreateUserBody>;

export const UpdateUserBody = z
  .object({
    name: z.string().trim().min(1).max(120),
    role: Role,
    active: z.boolean(),
    hasLiteSeat: z.boolean(),
    inmailMonthlyQuota: z.number().int().min(0).max(1000),
  })
  .partial()
  .strict();
export type UpdateUserBody = z.infer<typeof UpdateUserBody>;

export const DevLoginUser = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: Role,
});
export type DevLoginUser = z.infer<typeof DevLoginUser>;
