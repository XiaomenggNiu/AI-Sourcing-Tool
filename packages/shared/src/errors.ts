import { z } from "zod";

/** API error envelope (§6): `{ error: { code, message, details? } }`. */
export const ApiErrorBody = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBody>;

/** Error codes named in the spec. Extend as phases add more. */
export const ErrorCode = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  NOT_FOUND: "NOT_FOUND",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  INTERNAL: "INTERNAL",
  FIELD_NOT_WRITABLE: "FIELD_NOT_WRITABLE",
  GENERATION_INCOMPLETE: "GENERATION_INCOMPLETE",
  CANDIDATE_PROTECTED: "CANDIDATE_PROTECTED",
  TEMPLATE_NOT_APPROVED: "TEMPLATE_NOT_APPROVED",
  GUARDRAIL_BLOCKED: "GUARDRAIL_BLOCKED",
  BATCH_TOO_LARGE: "BATCH_TOO_LARGE",
  RATE_LIMITED: "RATE_LIMITED",
  LLM_ERROR: "LLM_ERROR",
} as const;
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

/** Error codes added in Phase 1. */
export const AuthErrorCode = {
  CSRF_INVALID: "CSRF_INVALID",
  EMAIL_DOMAIN_NOT_ALLOWED: "EMAIL_DOMAIN_NOT_ALLOWED",
  USER_EXISTS: "USER_EXISTS",
  CANNOT_MODIFY_SELF: "CANNOT_MODIFY_SELF",
  LAST_ADMIN: "LAST_ADMIN",
} as const;
