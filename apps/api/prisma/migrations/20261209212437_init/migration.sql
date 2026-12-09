-- CreateEnum
CREATE TYPE "Role" AS ENUM ('recruiter', 'manager', 'admin');

-- CreateEnum
CREATE TYPE "PlanMode" AS ENUM ('campus', 'experienced');

-- CreateEnum
CREATE TYPE "PlanStatus" AS ENUM ('active', 'archived');

-- CreateEnum
CREATE TYPE "SliceTier" AS ENUM ('hot', 'medium', 'cold', 'unrated');

-- CreateEnum
CREATE TYPE "SliceStatus" AS ENUM ('unassigned', 'active', 'exhausted');

-- CreateEnum
CREATE TYPE "AssignmentMethod" AS ENUM ('random', 'stratified', 'manual');

-- CreateEnum
CREATE TYPE "SearchChannel" AS ENUM ('recruiter_lite', 'linkedin', 'google_xray', 'github');

-- CreateEnum
CREATE TYPE "CandidateSource" AS ENUM ('outreach', 'apply_page', 'referral', 'resume_inbox', 'batch', 'dice', 'wechat', 'xiaohongshu', '1point3acres');

-- CreateEnum
CREATE TYPE "MatchLevel" AS ENUM ('high', 'medium', 'low');

-- CreateEnum
CREATE TYPE "ContactChannel" AS ENUM ('inmail', 'connection_request', 'email');

-- CreateEnum
CREATE TYPE "OutreachStatus" AS ENUM ('contacted', 'replied', 'interested', 'call_booked', 'not_a_fit', 'no_response');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('draft', 'approved', 'retired');

-- CreateEnum
CREATE TYPE "CampaignChannel" AS ENUM ('handshake', 'indeed_followup', 'community', 'referral', 'other');

-- CreateEnum
CREATE TYPE "Language" AS ENUM ('en', 'zh');

-- CreateEnum
CREATE TYPE "ChatRole" AS ENUM ('user', 'assistant');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('new', 'contacted', 'closed');

-- CreateEnum
CREATE TYPE "BatchStatus" AS ENUM ('running', 'done', 'partial');

-- CreateEnum
CREATE TYPE "BatchDecision" AS ENUM ('pending', 'added', 'discarded');

-- CreateEnum
CREATE TYPE "DailyListGroup" AS ENUM ('must_do', 'suggested');

-- CreateEnum
CREATE TYPE "DailyListReason" AS ENUM ('follow_up_due', 'new_application', 'new_referral', 'inbox_resume', 'batch', 'reengage', 'protection_expired');

-- CreateEnum
CREATE TYPE "DailyListStatus" AS ENUM ('open', 'done', 'skipped');

-- CreateEnum
CREATE TYPE "InboxStatus" AS ENUM ('parsed', 'needs_review', 'ignored');

-- CreateEnum
CREATE TYPE "TaskType" AS ENUM ('follow_up', 'escalation', 'new_application', 'inbox_review');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "ssoSubject" TEXT,
    "lastLoginAt" TIMESTAMPTZ(3),
    "hasLiteSeat" BOOLEAN NOT NULL DEFAULT false,
    "inmailMonthlyQuota" INTEGER NOT NULL DEFAULT 30,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SearchPlan" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "mode" "PlanMode" NOT NULL,
    "jdText" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT,
    "experience" TEXT,
    "majors" TEXT,
    "gradYears" TEXT,
    "workAuth" TEXT,
    "status" "PlanStatus" NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SearchPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TermLibrary" (
    "id" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "terms" JSONB NOT NULL,

    CONSTRAINT "TermLibrary_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SharedTerm" (
    "id" UUID NOT NULL,
    "stackKey" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "synonyms" TEXT[],
    "usageCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SharedTerm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Slice" (
    "id" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "dimensions" JSONB NOT NULL,
    "tier" "SliceTier" NOT NULL DEFAULT 'unrated',
    "status" "SliceStatus" NOT NULL DEFAULT 'unassigned',
    "savedSearchName" TEXT NOT NULL,
    "liteSavedSearchSetAt" TIMESTAMPTZ(3),
    "liteSavedSearchSetBy" UUID,
    "liteCleanupDueAt" TIMESTAMPTZ(3),
    "liteCleanupDoneAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Slice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SliceAssignment" (
    "id" UUID NOT NULL,
    "sliceId" UUID NOT NULL,
    "recruiterId" UUID NOT NULL,
    "round" INTEGER NOT NULL,
    "method" "AssignmentMethod" NOT NULL,
    "manualReason" TEXT,
    "assignedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMPTZ(3),

    CONSTRAINT "SliceAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SearchString" (
    "id" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "sliceId" UUID,
    "channel" "SearchChannel" NOT NULL,
    "query" TEXT NOT NULL,
    "filters" JSONB,
    "wordCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SearchString_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Candidate" (
    "id" UUID NOT NULL,
    "fullName" TEXT,
    "linkedinUrl" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "wechatId" TEXT,
    "headline" TEXT,
    "location" TEXT,
    "source" "CandidateSource" NOT NULL,
    "rawProfileText" TEXT,
    "parsed" JSONB,
    "externalId" TEXT,
    "lastActivityAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "anonymizedAt" TIMESTAMPTZ(3),

    CONSTRAINT "Candidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchScore" (
    "id" UUID NOT NULL,
    "candidateId" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "level" "MatchLevel" NOT NULL,
    "criteria" JSONB NOT NULL,
    "suggestedChannel" "ContactChannel" NOT NULL,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MatchScore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutreachRecord" (
    "id" UUID NOT NULL,
    "candidateId" UUID NOT NULL,
    "recruiterId" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "sliceId" UUID,
    "searchStringId" UUID,
    "channel" "ContactChannel" NOT NULL,
    "status" "OutreachStatus" NOT NULL DEFAULT 'contacted',
    "matchLevel" "MatchLevel",
    "messageText" TEXT NOT NULL,
    "contactedAt" TIMESTAMPTZ(3) NOT NULL,
    "followUpStep" INTEGER NOT NULL DEFAULT 0,
    "nextFollowUpAt" TIMESTAMPTZ(3),
    "protectionUntil" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "OutreachRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessageTemplate" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "guidance" TEXT NOT NULL,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'draft',
    "createdBy" UUID NOT NULL,
    "approvedBy" UUID,
    "approvedAt" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "MessageTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KbArticle" (
    "id" UUID NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "sensitive" BOOLEAN NOT NULL DEFAULT false,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'draft',
    "createdBy" UUID NOT NULL,
    "approvedBy" UUID,
    "approvedAt" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "KbArticle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Campaign" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "channel" "CampaignChannel" NOT NULL,
    "label" TEXT NOT NULL,
    "planId" UUID,
    "recruiterPool" TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatSession" (
    "id" UUID NOT NULL,
    "campaignId" UUID,
    "utm" JSONB NOT NULL,
    "language" "Language" NOT NULL DEFAULT 'en',
    "candidateId" UUID,
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "role" "ChatRole" NOT NULL,
    "content" TEXT NOT NULL,
    "kbArticleIds" TEXT[],
    "escalated" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Application" (
    "id" UUID NOT NULL,
    "candidateId" UUID NOT NULL,
    "sessionId" UUID,
    "campaignId" UUID,
    "prescreen" JSONB NOT NULL,
    "resumeFileKey" TEXT,
    "assignedRecruiterId" UUID NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'new',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Application_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BatchScore" (
    "id" UUID NOT NULL,
    "recruiterId" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "status" "BatchStatus" NOT NULL DEFAULT 'running',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BatchScore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BatchScoreItem" (
    "id" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "index" INTEGER NOT NULL,
    "rawText" TEXT NOT NULL,
    "candidateId" UUID,
    "linkedinUrl" TEXT,
    "matchLevel" "MatchLevel",
    "criteria" JSONB,
    "duplicate" JSONB,
    "draftMessage" TEXT,
    "decision" "BatchDecision" NOT NULL DEFAULT 'pending',
    "error" TEXT,

    CONSTRAINT "BatchScoreItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyListItem" (
    "id" UUID NOT NULL,
    "recruiterId" UUID NOT NULL,
    "candidateId" UUID NOT NULL,
    "listDate" DATE NOT NULL,
    "group" "DailyListGroup" NOT NULL,
    "reason" "DailyListReason" NOT NULL,
    "matchLevel" "MatchLevel",
    "suggestedChannel" "ContactChannel",
    "draftMessage" TEXT,
    "sourceLabel" TEXT NOT NULL,
    "status" "DailyListStatus" NOT NULL DEFAULT 'open',
    "carriedOverDays" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyListItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InboxMessage" (
    "id" UUID NOT NULL,
    "gmailMessageId" TEXT NOT NULL,
    "receivedAt" TIMESTAMPTZ(3) NOT NULL,
    "fromAddress" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "status" "InboxStatus" NOT NULL,
    "candidateId" UUID,
    "attachmentKeys" TEXT[],
    "error" TEXT,
    "processedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InboxMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Task" (
    "id" UUID NOT NULL,
    "type" "TaskType" NOT NULL,
    "ownerId" UUID NOT NULL,
    "candidateId" UUID,
    "outreachId" UUID,
    "applicationId" UUID,
    "dueAt" TIMESTAMPTZ(3) NOT NULL,
    "doneAt" TIMESTAMPTZ(3),
    "note" TEXT,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "readAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "actorId" UUID,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "meta" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Setting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "Event" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "name" TEXT NOT NULL,
    "props" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_ssoSubject_key" ON "User"("ssoSubject");

-- CreateIndex
CREATE INDEX "SearchPlan_ownerId_status_idx" ON "SearchPlan"("ownerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "TermLibrary_planId_key" ON "TermLibrary"("planId");

-- CreateIndex
CREATE UNIQUE INDEX "SharedTerm_stackKey_category_term_key" ON "SharedTerm"("stackKey", "category", "term");

-- CreateIndex
CREATE INDEX "Slice_planId_idx" ON "Slice"("planId");

-- CreateIndex
CREATE INDEX "SliceAssignment_recruiterId_endedAt_idx" ON "SliceAssignment"("recruiterId", "endedAt");

-- CreateIndex
CREATE INDEX "SliceAssignment_sliceId_idx" ON "SliceAssignment"("sliceId");

-- CreateIndex
CREATE INDEX "SearchString_planId_channel_idx" ON "SearchString"("planId", "channel");

-- CreateIndex
CREATE UNIQUE INDEX "Candidate_linkedinUrl_key" ON "Candidate"("linkedinUrl");

-- CreateIndex
CREATE UNIQUE INDEX "Candidate_email_key" ON "Candidate"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Candidate_wechatId_key" ON "Candidate"("wechatId");

-- CreateIndex
CREATE INDEX "Candidate_source_createdAt_idx" ON "Candidate"("source", "createdAt");

-- CreateIndex
CREATE INDEX "Candidate_lastActivityAt_idx" ON "Candidate"("lastActivityAt");

-- CreateIndex
CREATE INDEX "MatchScore_candidateId_idx" ON "MatchScore"("candidateId");

-- CreateIndex
CREATE INDEX "OutreachRecord_candidateId_idx" ON "OutreachRecord"("candidateId");

-- CreateIndex
CREATE INDEX "OutreachRecord_recruiterId_nextFollowUpAt_idx" ON "OutreachRecord"("recruiterId", "nextFollowUpAt");

-- CreateIndex
CREATE INDEX "KbArticle_status_category_idx" ON "KbArticle"("status", "category");

-- CreateIndex
CREATE UNIQUE INDEX "Campaign_slug_key" ON "Campaign"("slug");

-- CreateIndex
CREATE INDEX "ChatMessage_sessionId_createdAt_idx" ON "ChatMessage"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX "Application_assignedRecruiterId_status_idx" ON "Application"("assignedRecruiterId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "BatchScoreItem_batchId_index_key" ON "BatchScoreItem"("batchId", "index");

-- CreateIndex
CREATE INDEX "DailyListItem_recruiterId_listDate_idx" ON "DailyListItem"("recruiterId", "listDate");

-- CreateIndex
CREATE UNIQUE INDEX "DailyListItem_candidateId_listDate_key" ON "DailyListItem"("candidateId", "listDate");

-- CreateIndex
CREATE UNIQUE INDEX "InboxMessage_gmailMessageId_key" ON "InboxMessage"("gmailMessageId");

-- CreateIndex
CREATE INDEX "Task_ownerId_doneAt_dueAt_idx" ON "Task"("ownerId", "doneAt", "dueAt");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");

-- CreateIndex
CREATE INDEX "AuditLog_entity_entityId_idx" ON "AuditLog"("entity", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");

-- CreateIndex
CREATE INDEX "Event_name_createdAt_idx" ON "Event"("name", "createdAt");

-- AddForeignKey
ALTER TABLE "SearchPlan" ADD CONSTRAINT "SearchPlan_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TermLibrary" ADD CONSTRAINT "TermLibrary_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SearchPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Slice" ADD CONSTRAINT "Slice_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SearchPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Slice" ADD CONSTRAINT "Slice_liteSavedSearchSetBy_fkey" FOREIGN KEY ("liteSavedSearchSetBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SliceAssignment" ADD CONSTRAINT "SliceAssignment_sliceId_fkey" FOREIGN KEY ("sliceId") REFERENCES "Slice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SliceAssignment" ADD CONSTRAINT "SliceAssignment_recruiterId_fkey" FOREIGN KEY ("recruiterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SearchString" ADD CONSTRAINT "SearchString_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SearchPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SearchString" ADD CONSTRAINT "SearchString_sliceId_fkey" FOREIGN KEY ("sliceId") REFERENCES "Slice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchScore" ADD CONSTRAINT "MatchScore_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchScore" ADD CONSTRAINT "MatchScore_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SearchPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchScore" ADD CONSTRAINT "MatchScore_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutreachRecord" ADD CONSTRAINT "OutreachRecord_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutreachRecord" ADD CONSTRAINT "OutreachRecord_recruiterId_fkey" FOREIGN KEY ("recruiterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutreachRecord" ADD CONSTRAINT "OutreachRecord_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SearchPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutreachRecord" ADD CONSTRAINT "OutreachRecord_sliceId_fkey" FOREIGN KEY ("sliceId") REFERENCES "Slice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutreachRecord" ADD CONSTRAINT "OutreachRecord_searchStringId_fkey" FOREIGN KEY ("searchStringId") REFERENCES "SearchString"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageTemplate" ADD CONSTRAINT "MessageTemplate_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageTemplate" ADD CONSTRAINT "MessageTemplate_approvedBy_fkey" FOREIGN KEY ("approvedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KbArticle" ADD CONSTRAINT "KbArticle_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KbArticle" ADD CONSTRAINT "KbArticle_approvedBy_fkey" FOREIGN KEY ("approvedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SearchPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatSession" ADD CONSTRAINT "ChatSession_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatSession" ADD CONSTRAINT "ChatSession_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ChatSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ChatSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_assignedRecruiterId_fkey" FOREIGN KEY ("assignedRecruiterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BatchScore" ADD CONSTRAINT "BatchScore_recruiterId_fkey" FOREIGN KEY ("recruiterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BatchScore" ADD CONSTRAINT "BatchScore_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SearchPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BatchScoreItem" ADD CONSTRAINT "BatchScoreItem_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "BatchScore"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BatchScoreItem" ADD CONSTRAINT "BatchScoreItem_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyListItem" ADD CONSTRAINT "DailyListItem_recruiterId_fkey" FOREIGN KEY ("recruiterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyListItem" ADD CONSTRAINT "DailyListItem_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InboxMessage" ADD CONSTRAINT "InboxMessage_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_outreachId_fkey" FOREIGN KEY ("outreachId") REFERENCES "OutreachRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
