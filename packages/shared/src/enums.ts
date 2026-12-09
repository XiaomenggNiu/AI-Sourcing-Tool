import { z } from "zod";

// Enum values mirror the Prisma schema (docs/DEV_SPEC.md §5). Keep in sync.
export const Role = z.enum(["recruiter", "manager", "admin"]);
export type Role = z.infer<typeof Role>;

export const PlanMode = z.enum(["campus", "experienced"]);
export type PlanMode = z.infer<typeof PlanMode>;

export const PlanStatus = z.enum(["active", "archived"]);
export const SliceTier = z.enum(["hot", "medium", "cold", "unrated"]);
export const SliceStatus = z.enum(["unassigned", "active", "exhausted"]);
export const AssignmentMethod = z.enum(["random", "stratified", "manual"]);

export const SearchChannel = z.enum(["recruiter_lite", "linkedin", "google_xray", "github"]);
export type SearchChannel = z.infer<typeof SearchChannel>;

export const CandidateSource = z.enum([
  "outreach",
  "apply_page",
  "referral",
  "resume_inbox",
  "batch",
  "dice",
  "wechat",
  "xiaohongshu",
  "1point3acres",
]);
export type CandidateSource = z.infer<typeof CandidateSource>;

export const MatchLevel = z.enum(["high", "medium", "low"]);
export type MatchLevel = z.infer<typeof MatchLevel>;

export const ContactChannel = z.enum(["inmail", "connection_request", "email"]);
export type ContactChannel = z.infer<typeof ContactChannel>;

export const OutreachStatus = z.enum([
  "contacted",
  "replied",
  "interested",
  "call_booked",
  "not_a_fit",
  "no_response",
]);
export type OutreachStatus = z.infer<typeof OutreachStatus>;

export const ApprovalStatus = z.enum(["draft", "approved", "retired"]);
export type ApprovalStatus = z.infer<typeof ApprovalStatus>;

export const CampaignChannel = z.enum([
  "handshake",
  "indeed_followup",
  "community",
  "referral",
  "other",
]);
export type CampaignChannel = z.infer<typeof CampaignChannel>;

export const Language = z.enum(["en", "zh"]);
export type Language = z.infer<typeof Language>;

export const ChatRole = z.enum(["user", "assistant"]);
export const ApplicationStatus = z.enum(["new", "contacted", "closed"]);
export const BatchStatus = z.enum(["running", "done", "partial"]);
export const BatchDecision = z.enum(["pending", "added", "discarded"]);
export const DailyListGroup = z.enum(["must_do", "suggested"]);
export const DailyListReason = z.enum([
  "follow_up_due",
  "new_application",
  "new_referral",
  "inbox_resume",
  "batch",
  "reengage",
  "protection_expired",
]);
export const DailyListStatus = z.enum(["open", "done", "skipped"]);
export const InboxStatus = z.enum(["parsed", "needs_review", "ignored"]);
export const TaskType = z.enum(["follow_up", "escalation", "new_application", "inbox_review"]);
export const SensitiveTopic = z.enum(["fees", "contract", "visa", "placement", "other"]);
