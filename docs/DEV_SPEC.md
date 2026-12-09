# Recruiter AI Sourcing Assistant — Development Spec (MVP)

> Source documents: PRD "Recruiter AI Sourcing 助手（独立工具 MVP）" and the UI design canvas "Recruiter AI Sourcing Assistant UI".
> This spec is written to be handed to Claude Code. Build in the order given in §12. Every feature section ends with acceptance criteria (AC); a phase is done only when all of its AC pass as automated tests.

---

## 0. How to use this spec with Claude Code

1. Put this file at the repo root as `docs/DEV_SPEC.md`.
2. Create `CLAUDE.md` at the repo root with:
   ```
   Read docs/DEV_SPEC.md before any work. Build phase by phase (§12).
   For each phase: implement, write the tests listed in its AC, run them, and stop for review.
   Never add code that accesses linkedin.com or automates any third-party site (§2.3).
   Ask before changing the data model in §5 or the API contracts in §6.
   ```
3. Start each Claude Code session with: "Implement Phase N of docs/DEV_SPEC.md."

---

## 1. Product summary

**Problem.** Recruiters at a consulting/staffing company spend most of their day manually sourcing on LinkedIn because inbound applications are low. Outreach history is scattered across personal LinkedIn accounts, so the team cannot de-duplicate, share learnings or measure what works.

**Users.**

| Role | Uses |
| --- | --- |
| Recruiter | Search strategy, messages + match score, outreach tracking, follow-ups |
| Manager | Everything a recruiter can, plus: all records, slice assignment overrides, template and knowledge-base approval, metrics |
| Admin | User management, configuration |
| Candidate (public, no login) | Apply page + AI chatbot |

**MVP goals (measured during a 6-week pilot).**

| Goal | Target |
| --- | --- |
| Manual sourcing hours per recruiter per week | −30% vs baseline |
| Outreach reply rate | +50% vs baseline |
| Qualified applications from the apply page | ≥20% of pilot recruiters' new candidates |
| Time from application to first contact (business hours) | ≤1 hour |
| Effort for the ATS team to embed the tool later | ≤2 weeks |

The product must log the events in §9 so these can be measured.

**Pilot channels (campus / OPT line).** During the pilot only three inbound channels are live: Handshake (external apply link to the apply page), WeChat groups (posted manually, with a tracking QR code per group, campaign channel `community`), and recruiting-inbox resume parsing (P0-11). Indeed applicant follow-up, 1point3acres paid listings and Xiaohongshu stay off until after the pilot. Seed one campaign each for `handshake` and `community`.

---

## 2. Scope

### 2.1 In scope (P0 — this build)

| ID | Feature | UI screen |
| --- | --- | --- |
| P0-1 | Search strategy generator (2 modes, 4 channels, plan name from JD, term library, slices) | Search strategy |
| P0-1a | Slice assignment (random → stratified random, rotation, protection, fairness metrics) | Search strategy › Slice assignment |
| P0-2 | Message generator (first message + 2 follow-ups) | Messages |
| P0-3 | Outreach tracking (lightweight CRM, de-duplication, follow-up reminders, channel field, InMail quota) | Outreach |
| P0-4 | Public apply page + AI chatbot (approved knowledge base only, pre-screen, resume upload, UTM) | Apply page (mobile-first) |
| P0-5 | Internal admin (candidate list, notifications, CSV export, RBAC, template + KB editing with approval) | (no design yet; follow §8 tokens) |
| P0-6 | Candidate match score + suggested contact channel | Messages |
| P0-7 | Batch scoring (up to 20 pasted profiles at once) | Today › Batch scoring |
| P0-8 | Nightly job + Today's list (home screen) | Today |
| P0-9 | Recruiter Lite saved-search management per slice | Search strategy › Slice assignment |
| P0-10 | Google X-ray "Open in Google" (client-side link only) | Search strategy › Search strings |
| P0-11 | Recruiting-inbox resume parsing via the Gmail API | Today (source "Inbox"), Admin › Inbox review |

### 2.2 Out of scope (do not build; design so they can be added)

| ID | Item | What to prepare now |
| --- | --- | --- |
| P1 | Calendar booking, applicant scoring for apply-page candidates, Indeed applicant auto-follow-up, referral links, metrics dashboard, search-string effectiveness analytics, InMail pacing, template sync to Lite, Lite Projects naming, InMail nomination queue, Chinese-platform channels (content studio, tracking links/QR/campaign codes, DM lead intake, WeChat ID, content calendar), source connectors + Dice | Log the events in §9; keep `search_string_id` on outreach records; see Appendix D for the P1 specs |
| P2-1 | Embedding in the in-house ATS | All business logic behind the REST API (§6); chatbot also built as a Web Component (§7.4) |
| P2-2 | Shared login with the ATS | Auth behind an `AuthProvider` interface (§4.4); MVP already uses company Google accounts |
| P2-3 | Two-way ATS sync | All persistence behind a `Repository` adapter layer; every candidate has nullable `external_id` |
| P2-4 | Reactivating old ATS candidates | — |
| P2-5 | SMS / WhatsApp | Outbound messaging behind a `Notifier` interface |

### 2.3 Hard constraints (non-negotiable)

1. **No LinkedIn access.** The system never calls, scrapes, or automates LinkedIn or any other third-party site. It only generates text (search strings, messages) and processes text a recruiter pastes in. No browser extensions.
2. **AI never rejects a candidate.** Match scores and rankings are advisory; there is no automatic rejection, filtering-out, or status change based on AI output.
3. **The chatbot only answers from approved knowledge-base articles.** Fees, contracts, visa sponsorship and placement guarantees always get the approved standard answer or an escalation to a human. The bot never improvises on these.
4. **AI disclosure.** The chatbot says it is an AI assistant in its first message.
5. **No automatic sending.** The tool never sends LinkedIn messages. Email notifications to recruiters are allowed.
6. **Background jobs never touch third-party sites.** The nightly job, inbox parsing and batch scoring only process data already in our database, the company's own Gmail inbox (official API) or text a recruiter pasted. "Open in Google" is a plain link the recruiter's own browser opens; the server never requests Google.
7. **LLM data handling.** Use an enterprise API configuration with no training on our data. Send the minimum text needed. Never send candidate data to the LLM in the chatbot flow except the candidate's own current question.

---

## 3. Tech stack (defaults — change only if the IT/ATS team requires it)

| Layer | Choice |
| --- | --- |
| Language | TypeScript everywhere |
| Repo | pnpm monorepo: `apps/web`, `apps/api`, `apps/widget`, `packages/shared` |
| Frontend | React 18 + Vite + React Router; CSS variables from §8; no UI kit that adds shadows or gradients |
| API | Node 20 + Fastify; zod validation; OpenAPI generated from zod schemas |
| DB | PostgreSQL 16 + Prisma |
| Jobs | `node-cron` inside the API process (follow-up reminders, slice rotation, quota refunds, retention) |
| LLM | `LLMClient` interface; default implementation calls the Anthropic Messages API; model name from env `LLM_MODEL` |
| Files | Local disk in dev, S3-compatible storage in prod behind a `FileStore` interface; `pdf-parse` and `mammoth` for text extraction |
| Tests | Vitest (unit + API integration against a test Postgres), Playwright (E2E) |
| Local dev | `docker compose up` for Postgres; `pnpm dev` runs web + api |

| Auth | Google OAuth 2.0 / OpenID Connect (company Google Workspace accounts), via `openid-client` |

Environment variables (document all in `.env.example`): `DATABASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `SESSION_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `ALLOWED_GOOGLE_DOMAIN` (the company domain, e.g. `example.com`), `BOOTSTRAP_ADMIN_EMAIL`, `FILE_STORE_*`, `SMTP_*` (optional), `PUBLIC_APPLY_BASE_URL`, `APP_TIMEZONE` (default `America/New_York`), `GMAIL_INBOX_ADDRESS`, `GMAIL_SERVICE_ACCOUNT_JSON` (service account with domain-wide delegation limited to that mailbox).

---

## 4. Architecture

```
apps/web (recruiter app + public apply page)  ─┐
apps/widget (chatbot Web Component, P2-ready) ─┼─>  apps/api (REST, all business logic)
future: ATS embeds / calls                     ─┘        │
                                                        ├─> LLMClient (enterprise API)
                                                        ├─> Repository adapters ─> PostgreSQL (now) / ATS (P2)
                                                        ├─> FileStore
                                                        └─> Notifier (in-app + email)
```

### 4.1 Rules

- The frontend contains no business rules beyond display formatting. Slice assignment, de-duplication, protection, quota, scoring levels and plan names are computed in the API.
- Services never import Prisma directly. They use repository interfaces in `apps/api/src/repositories/`. A `prisma/` implementation is the only one for now.
- All LLM calls go through `apps/api/src/llm/` with one function per task (§6.6). Each validates the model output against a zod schema; on schema failure it retries once, then returns a typed error.

### 4.2 Suggested layout

```
apps/api/src/
  routes/          # Fastify route modules, one per resource
  services/        # business logic (searchPlans, slices, outreach, matching, messages, chat, applications, export)
  repositories/    # interfaces + prisma implementations
  llm/             # LLMClient, prompts, output schemas, guardrails
  jobs/            # cron jobs
  auth/            # AuthProvider interface, local password provider, RBAC middleware
packages/shared/   # zod schemas + TS types shared by api and web
apps/web/src/
  pages/ (SearchStrategy, Messages, Outreach, Admin/*, Apply)
  components/      # Nav, Panel, Chip, Tabs, Table, Field, Button — styled per §8
```

### 4.3 Time and IDs

UUID primary keys. Store timestamps in UTC; display in `APP_TIMEZONE`. "Business hours" = Mon–Fri 09:00–18:00 in `APP_TIMEZONE` (configurable).

### 4.4 Auth — company Google accounts

Recruiters, managers and admins sign in with their **company Gmail / Google Workspace account**. There are no passwords in this system.

- `AuthProvider` interface with `startLogin`, `handleCallback`, `logout`, `currentUser`. MVP implementation: `GoogleOidcProvider` (authorization code flow with PKCE, scopes `openid email profile`).
- **Domain restriction:** accept a login only if the ID token has `email_verified = true` **and** the `hd` claim equals `ALLOWED_GOOGLE_DOMAIN`. Do not rely on the `hd` URL parameter alone; check the token.
- **Pre-provisioned users only:** the email must belong to an active `User` created by an admin (Users screen, "Add user by email"). Unknown emails in the company domain see "Your account hasn't been set up yet. Ask your manager to add you." and no user is created.
- **First admin:** on first start, if no admin exists, the user with `BOOTSTRAP_ADMIN_EMAIL` is created as admin.
- On first successful login, store the Google `sub` in `User.ssoSubject`; later logins match on `sub` first, then email.
- Session: HTTP-only, secure cookie; 12-hour idle timeout; deactivating a user ends their sessions.
- Roles: `recruiter`, `manager`, `admin`, stored in our database (not in Google).
- **Local development:** a `DevLoginProvider` (pick a seeded user) is enabled only when `NODE_ENV=development` and `DEV_LOGIN=true`; the build fails a test if it is reachable in production config.
- The public apply page and chatbot need no login.
- Swapping to the ATS's login later must not touch services.

---

## 5. Data model

Prisma models (field names are normative; add indexes as noted).

```
User           id, email (unique, company domain), name, role [recruiter|manager|admin], ssoSubject? (Google sub, unique), lastLoginAt?,
               hasLiteSeat bool default false, inmailMonthlyQuota int default 30, active bool, createdAt

SearchPlan     id, ownerId→User, mode [campus|experienced], jdText, name, location?, experience?,
               majors?, gradYears?, workAuth?, status [active|archived], createdAt, updatedAt

TermLibrary    id, planId→SearchPlan (unique), terms Json   // shape: §6.6.1 `terms`
SharedTerm     id, stackKey (e.g. "java"), category, term, synonyms String[], usageCount int
               unique(stackKey, category, term)

Slice          id, planId→SearchPlan, label, dimensions Json {location?, titleGroup?, companyGroup?, seniority?},
               tier [hot|medium|cold|unrated] default unrated, status [unassigned|active|exhausted],
               savedSearchName (generated, §6.11), liteSavedSearchSetAt?, liteSavedSearchSetBy?,
               liteCleanupDueAt?, liteCleanupDoneAt?, createdAt
SliceAssignment id, sliceId→Slice, recruiterId→User, round int, method [random|stratified|manual],
               manualReason?, assignedAt, endedAt?
               index(recruiterId, endedAt)

SearchString   id, planId, sliceId?, channel [recruiter_lite|linkedin|google_xray|github],
               query, filters Json?, wordCount int, createdAt

Candidate      id, fullName?, linkedinUrl? (unique, normalized §6.3.1), email? (unique, lowercased), phone?,
               wechatId? (unique; P1), headline?, location?,
               source [outreach|apply_page|referral|resume_inbox|batch|dice|wechat|xiaohongshu|1point3acres],
               rawProfileText?, parsed Json?, externalId?, lastActivityAt, createdAt, anonymizedAt?

MatchScore     id, candidateId, planId, level [high|medium|low], criteria Json, suggestedChannel
               [inmail|connection_request|email], createdBy→User, createdAt

OutreachRecord id, candidateId, recruiterId, planId, sliceId?, searchStringId?, channel [inmail|connection_request|email],
               status [contacted|replied|interested|call_booked|not_a_fit|no_response],
               matchLevel?, messageText, contactedAt, followUpStep int (0..2), nextFollowUpAt?,
               protectionUntil, createdAt, updatedAt
               index(candidateId), index(recruiterId, nextFollowUpAt)

MessageTemplate id, name, category, guidance (text the LLM must follow), status [draft|approved|retired],
               createdBy, approvedBy?, approvedAt?, version int

KbArticle      id, question, answer, category, sensitive bool, status [draft|approved|retired],
               createdBy, approvedBy?, approvedAt?, version int

Campaign       id, slug (unique), channel [handshake|indeed_followup|community|referral|other], label,
               planId?, recruiterPool String[] (user ids), active bool
ChatSession    id, campaignId?, utm Json, language [en|zh], candidateId?, startedAt
ChatMessage    id, sessionId, role [user|assistant], content, kbArticleIds String[], escalated bool, createdAt
Application    id, candidateId, sessionId?, campaignId?, prescreen Json, resumeFileKey?,
               assignedRecruiterId, status [new|contacted|closed], createdAt

BatchScore     id, recruiterId, planId, status [running|done|partial], createdAt
BatchScoreItem id, batchId, index int, rawText, candidateId?, linkedinUrl?, matchLevel?, criteria Json?,
               duplicate Json?, draftMessage?, decision [pending|added|discarded], error?

DailyListItem  id, recruiterId, candidateId, listDate (date, APP_TIMEZONE), group [must_do|suggested],
               reason [follow_up_due|new_application|new_referral|inbox_resume|batch|reengage|protection_expired],
               matchLevel?, suggestedChannel?, draftMessage?, sourceLabel, status [open|done|skipped],
               carriedOverDays int default 0, createdAt
               unique(candidateId, listDate)   // one recruiter per candidate per day

InboxMessage   id, gmailMessageId (unique), receivedAt, fromAddress, subject, status [parsed|needs_review|ignored],
               candidateId?, attachmentKeys String[], error?, processedAt

Task           id, type [follow_up|escalation|new_application|inbox_review], ownerId, candidateId?, outreachId?,
               applicationId?, dueAt, doneAt?, note?
Notification   id, userId, kind, payload Json, readAt?, createdAt
AuditLog       id, actorId?, action, entity, entityId, meta Json, createdAt
Setting        key (pk), value Json   // all configurable numbers in §10
```

---

## 6. Features, API and acceptance criteria

API base: `/api/v1`. JSON only. Errors: `{ "error": { "code": string, "message": string, "details"?: any } }`. Every list endpoint supports `?cursor=&limit=`.

### 6.0 Login (company Google accounts)

**Endpoints:** `GET /auth/google/start` (redirect to Google), `GET /auth/google/callback`, `POST /auth/logout`, `GET /auth/me`.

**Acceptance criteria** (use a mocked OIDC issuer in tests)

- AC-0.1 A verified token with `hd = ALLOWED_GOOGLE_DOMAIN` for an active, pre-provisioned user creates a session and redirects to Search strategy.
- AC-0.2 A personal Gmail account or another domain (`hd` missing or different) is rejected with "Please sign in with your company Google account."; no session, no user created.
- AC-0.3 A company-domain email with no `User` row is rejected with the "account hasn't been set up" message; no user created.
- AC-0.4 `email_verified = false` is rejected.
- AC-0.5 A deactivated user cannot log in, and their existing sessions stop working on the next request.
- AC-0.6 `BOOTSTRAP_ADMIN_EMAIL` becomes admin on first start only when no admin exists.
- AC-0.7 With production config, the dev login route returns 404.

### 6.1 P0-1 Search strategy generator

**Endpoints**

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/search-plans` | Create a plan from `{mode, jdText, location?, experience?, majors?, gradYears?, workAuth?}`; runs generation |
| POST | `/search-plans/:id/regenerate` | Regenerate name, terms, slices, strings from the current JD and fields |
| GET | `/search-plans?status=active` | Current user's plans (managers: `?all=true`) |
| GET | `/search-plans/:id` | Plan with terms, slices, strings grouped by channel |
| PATCH | `/search-plans/:id/terms` | Edit the term library; edits are merged into `SharedTerm` |
| PATCH | `/search-plans/:id` | Update JD/fields or archive. **`name` is not writable.** |

**Behaviour**

1. **Plan name is generated, never typed.** Format `"<role> · <location>"`, seniority words (Senior, Sr., Junior, Jr., Lead, Principal, Staff) removed, role title otherwise kept as written (e.g. "Senior Java Full Stack Developer — Dallas, TX (Hybrid)" → "Java Full Stack Developer · Dallas"). The LLM proposes it; if its value is empty or longer than 60 characters, use the deterministic fallback in Appendix A. If no role can be found: `"Untitled search plan"`. The name updates only when the plan is (re)generated.
2. **Term library** categories: `mustHave`, `niceToHave`, `relatedTitles`, `seniority`, `targetCompanyGroups`, `certifications`, `exclude`. Each item is `{term, synonyms[]}`. Before calling the LLM, load `SharedTerm` rows for the detected stack and pass them as hints.
3. **Channels and output.** At least 5 strings per channel (3 is acceptable for GitHub when the role is not engineering — then omit the channel):
   - `recruiter_lite`: Boolean keyword string + `filters` object `{location, yearsMin?, yearsMax?, seniority?, function?, companySize?, industry?}`.
   - `linkedin` (free search): Boolean string using AND / OR / NOT, quotes and parentheses.
   - `google_xray`: must start with `site:linkedin.com/in`; **≤32 words**; if the LLM's string is longer, split it into several valid strings (Appendix B).
   - `github`: GitHub user-search qualifiers only (`language:`, `location:`, `followers:`, `repos:`).
4. **Validation (server side, after the LLM):** balanced parentheses and quotes; no empty groups; `exclude` terms appear as NOT / `-term`; Google strings ≤32 words. Invalid strings are repaired or dropped; a plan must still meet the minimum count, otherwise retry the LLM once, then error `GENERATION_INCOMPLETE`.
5. **Slices.** Generation proposes 4–12 slices along location, title group, company group and seniority. Every string is linked to one slice. New slices start `unrated` / `unassigned`.
6. **Campus/OPT mode** uses majors, graduation years and work authorization instead of experience and target companies.

**Acceptance criteria**

- AC-1.1 Given a JD whose first line is "Senior Java Full Stack Developer — Dallas, TX (Hybrid)", when a plan is created, then its name is "Java Full Stack Developer · Dallas".
- AC-1.2 Given a JD with no recognizable role, the name is "Untitled search plan".
- AC-1.3 `PATCH /search-plans/:id` with a `name` field returns 400 `FIELD_NOT_WRITABLE`.
- AC-1.4 After editing the JD and calling regenerate, the name reflects the new JD.
- AC-1.5 The response contains ≥5 strings each for `recruiter_lite`, `linkedin`, `google_xray`; every `recruiter_lite` string has a non-empty `filters` object.
- AC-1.6 Every `google_xray` string starts with `site:linkedin.com/in` and has ≤32 words (unit test on the splitter with a 50-word input → ≥2 valid strings).
- AC-1.7 Every string has balanced parentheses and quotes (property test on the validator).
- AC-1.8 Every string references a slice that belongs to the same plan.
- AC-1.9 Editing terms adds/updates `SharedTerm` rows; a second plan for the same stack receives them as hints (assert on the LLM call payload with a mocked `LLMClient`).
- AC-1.10 P95 latency of plan creation ≤10 s with the real LLM (manual check, logged in §9); with a mocked LLM ≤500 ms.
- AC-1.11 No code path performs an HTTP request to any `linkedin.com` host (test: a lint rule / grep check in CI that fails on `linkedin.com` outside string literals used for search text and URL normalization).

### 6.2 P0-1a Slice assignment

**Endpoints**

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/slices?planId=` | Slices with tier, owner, status, contacted, reply rate, delta vs slice average |
| POST | `/slices/:id/exhausted` | Owner marks a slice exhausted; ends the assignment |
| POST | `/slices/request-new` | Recruiter requests a replacement; creates a manager-visible `Task` and auto-assigns per the current phase |
| POST | `/slices/:id/assign` | Manager only: `{recruiterId, reason}` — `reason` required, stored and shown to the team |
| POST | `/slices/rotate` | Manager/admin manual trigger of the rotation job |
| GET | `/slices/rules` | Current settings (phase, weeks, rotation days, protection days) for the "Assignment rules" view |

**Algorithm (in `services/slices.ts`, pure functions with injected RNG for tests)**

- *Phase*: `random` while `now < pilotStart + randomPhaseWeeks` (default 2 weeks), then `stratified`.
- *Random phase*: shuffle unassigned, non-exhausted slices; deal them round-robin until each active recruiter has `slicesPerRecruiter` (default 3).
- *Tiering* (runs at the start of each stratified round): for slices with ≥`minContactsForTier` (default 10) contacts, score = reply rate; otherwise use the LLM's estimated pool size rank. Split scored slices into tertiles → `hot` / `medium` / `cold`.
- *Stratified phase*: each recruiter draws one random slice from each tier. If a tier is empty, draw from the next tier (hot → medium → cold → medium) and record `meta.fallback` in the audit log.
- *Rotation*: every `rotationDays` (default 14) the job ends all active assignments, keeps exhausted slices out, and runs a new round.
- *Manual*: manager override always wins until the next rotation; reason is mandatory.
- *Fairness metric*: for a recruiter on a slice, `delta = recruiterReplyRate(slice) − sliceAverageReplyRate(slice)` in percentage points, where the average covers all recruiters on that slice.

**Acceptance criteria**

- AC-1a.1 In the random phase with 3 recruiters and 9 slices, each recruiter gets exactly 3 slices and no slice is assigned twice (seeded RNG).
- AC-1a.2 In the stratified phase with ≥1 slice per tier available, each recruiter gets exactly one hot, one medium and one cold slice.
- AC-1a.3 When the cold tier is empty, the fallback is used and an audit entry with `meta.fallback` is written.
- AC-1a.4 Exhausted slices are never assigned again.
- AC-1a.5 Manager assignment without `reason` returns 400; with reason, the reason is returned by `GET /slices` to every user.
- AC-1a.6 Recruiters cannot call `/slices/:id/assign` (403).
- AC-1a.7 Rotation ends active assignments and creates a new round; the round number increments.
- AC-1a.8 `delta` is computed as specified (unit test with fixture data: recruiter 18% vs slice 15% → "+3 pts").

### 6.3 P0-3 Outreach tracking

**Endpoints**

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/outreach/check` | `{linkedinUrl?, email?}` → `{status: "new" \| "own" \| "protected", owner?, contactedAt?, protectionUntil?}` |
| POST | `/outreach` | Create a record `{candidate{...}, planId, sliceId?, searchStringId?, channel, messageText, matchLevel?}` |
| PATCH | `/outreach/:id` | Update status, channel, follow-up step, note |
| GET | `/outreach?status=&due=today` | Current user's records (managers: `?all=true`) |
| GET | `/outreach/summary` | This week: reply rate overall and by channel, contacted (this week, last week), InMails left, due today, overdue |
| GET | `/tasks?due=today` | Follow-up and escalation tasks |

#### 6.3.1 De-duplication and protection

- Normalize LinkedIn URLs: lowercase; strip protocol, `www.`, query string, fragment and trailing slash; keep `linkedin.com/in/<handle>`. Emails are lowercased and trimmed.
- On create, if another recruiter has a record for the same candidate with `protectionUntil > now`, return 409 `CANDIDATE_PROTECTED` with owner name, contact date and protection end. Only a manager can reassign (`PATCH /outreach/:id` with `recruiterId`, audited).
- `protectionUntil = contactedAt + protectionDays` (default 30).
- Candidates a recruiter finds outside their slices (no `sliceId`) are allowed and count toward that recruiter.

#### 6.3.2 Follow-ups

- Statuses: `contacted`, `replied`, `interested`, `call_booked`, `not_a_fit`, `no_response`.
- On create with status `contacted`: `followUpStep = 0`, `nextFollowUpAt = contactedAt + 7 days` for InMail, `+3 days` for connection request or email (both configurable). A `Task` of type `follow_up` is created.
- Completing follow-up 1 sets `nextFollowUpAt = +7 days`; completing follow-up 2 with no reply sets status `no_response` automatically and closes tasks.
- Any status other than `contacted` clears `nextFollowUpAt` and closes open follow-up tasks.
- For InMail with no reply after 7 days, the task note says the InMail credit has been returned and suggests a follow-up or switching to a connection request.

#### 6.3.3 InMail quota (approximation shown in UI)

`inmailsLeft = inmailMonthlyQuota − inmailsSentThisCalendarMonth + inmailsRefundedThisMonth`, where refunded = InMails sent this month with status still `contacted` 7+ days after sending. Show it only for users with `hasLiteSeat = true`. Label it as an estimate in a tooltip ("LinkedIn shows the exact number").

**Acceptance criteria**

- AC-3.1 `https://www.LinkedIn.com/in/Jane-Doe/?trk=x` and `linkedin.com/in/jane-doe` normalize to the same value.
- AC-3.2 Recruiter B creating a record for a candidate protected by recruiter A gets 409 with A's name, date and protection end; nothing is written.
- AC-3.3 After `protectionUntil`, recruiter B can create a record.
- AC-3.4 A manager can reassign; an audit entry is written.
- AC-3.5 Creating an InMail record sets `nextFollowUpAt` to +7 days; a connection-request record to +3 days; each creates one `follow_up` task.
- AC-3.6 Completing follow-up 2 without a reply sets status `no_response` and closes tasks.
- AC-3.7 Setting status `replied` clears `nextFollowUpAt` and closes follow-up tasks.
- AC-3.8 `GET /outreach/summary` returns reply rate split by channel; fixture: 4 InMails with 1 reply and 7 connection requests with 1 reply → 25% and 14%.
- AC-3.9 InMail quota fixture: quota 30, 20 sent this month, 2 of them without reply for 7+ days → 12 left.
- AC-3.10 Every record stores `channel`, `planId`, and (when created from a generated string) `searchStringId` and `sliceId`.
- AC-3.11 Recruiters can only edit their own records (403 otherwise); managers can edit all.

### 6.4 P0-6 Match score and suggested channel

**Endpoint:** `POST /match` `{planId, profileText, linkedinUrl?}` → `{level, criteria[], metCount, totalCount, suggestedChannel, inmailsLeft?, duplicate: <result of /outreach/check>}`.

**Rules**

- The LLM returns per-criterion judgements only: `[{criterion, type: "must"|"nice", met: "yes"|"no"|"unknown", evidence: string ≤120 chars}]`, one per `mustHave` and `niceToHave` term.
- **The level is computed in code, not by the LLM:** `high` = every must-have `yes`; `medium` = at most one must-have `no`/`unknown`; `low` = otherwise.
- Suggested channel: `high` → `inmail` if the user has a Lite seat and `inmailsLeft > 0`, else `connection_request`; `medium` → `connection_request`; `low` → `connection_request` with a note "Low match — consider skipping".
- The response always includes the advisory text "A guide only: you decide whether to reach out."
- The match result is stored in `MatchScore` when the recruiter saves outreach.

**Acceptance criteria**

- AC-6.1 Level computation unit tests cover all three levels, including `unknown` handling.
- AC-6.2 High match + Lite seat + quota left → `inmail`; same with quota 0 → `connection_request`.
- AC-6.3 Each criterion has non-empty `evidence` when `met = yes`.
- AC-6.4 No endpoint changes a candidate's status based on `level` (test: create low-match → status unchanged, no task closed).
- AC-6.5 The response includes the duplicate-check result; for a protected candidate, the UI shows the protection banner (E2E).

### 6.5 P0-2 Message generator

**Endpoint:** `POST /messages` `{planId, profileText, templateId, tone: "professional"|"casual", language: "en"|"zh", channel}` → `{first, followUp1, followUp2, meta: {firstLength, channel}}`.

**Rules**

- Only templates with status `approved` can be used (400 `TEMPLATE_NOT_APPROVED`).
- `first` must mention at least one specific detail from the profile (skill, company, project or school). Validate by checking that at least one token from the profile's extracted skills/companies appears; otherwise regenerate once.
- Length: for `connection_request`, `first` ≤ `connectionNoteMaxChars` (default 200, configurable). For `inmail`, ≤ 600 characters.
- **Banned-claims guardrail**: reject and regenerate once if the text mentions fees/cost/payment, guaranteed placement/job, visa sponsorship promises, or salary figures not in the JD. Phrase list in `llm/guardrails.ts`, case-insensitive, plus an LLM self-check. If the second attempt also fails, return 422 `GUARDRAIL_BLOCKED`.
- Follow-up guidance in `meta`: follow-up 1 after 7 days for InMail (credit returned) or 3 days otherwise; follow-up 2 after 7 more days, then mark no response.
- Copy-to-clipboard only. "Save to outreach" calls `POST /outreach`.

**Acceptance criteria**

- AC-2.1 A draft template returns 400.
- AC-2.2 A mocked LLM response containing "guaranteed placement" triggers one regeneration; two failures → 422.
- AC-2.3 `first` for `connection_request` never exceeds the configured limit (truncation is not allowed; regenerate instead).
- AC-2.4 `first` contains at least one profile detail (fixture test).
- AC-2.5 There is no endpoint or code that sends messages to LinkedIn.

### 6.6 LLM task contracts (`apps/api/src/llm/`)

Each task = prompt builder + zod output schema + guardrail post-check. Temperature ≤0.4 except messages (≤0.7). All prompts state: "Output JSON only, matching this schema."

#### 6.6.1 `generateSearchPlan`
Input: mode, JD, fields, shared-term hints. Output:
```json
{
  "planName": "Java Full Stack Developer · Dallas",
  "stackKey": "java",
  "terms": {
    "mustHave": [{"term": "Java", "synonyms": ["J2EE"]}],
    "niceToHave": [], "relatedTitles": [], "seniority": [],
    "targetCompanyGroups": [], "certifications": [], "exclude": []
  },
  "slices": [{"label": "Dallas · Java Developer", "dimensions": {"location": "Dallas", "titleGroup": "Java Developer"}, "poolSizeRank": 1}],
  "strings": [{"channel": "recruiter_lite", "sliceLabel": "Dallas · Java Developer", "query": "...", "filters": {"location": "Dallas–Fort Worth", "yearsMin": 7}}]
}
```

#### 6.6.2 `scoreMatch`
Input: plan terms + pasted profile text. Output: `{"criteria": [...]}` as in §6.4. No level in the output.

#### 6.6.3 `generateMessages`
Input: profile text, plan summary, approved template guidance, tone, language, channel, limits. Output: `{"first": "...", "followUp1": "...", "followUp2": "..."}`.

#### 6.6.4 `answerCandidateQuestion`
Input: the candidate's question + the top 5 approved KB articles by text similarity (Postgres full-text search is enough for MVP). Output: `{"answer": "...", "kbArticleIds": ["..."], "escalate": false, "sensitiveTopic": null | "fees" | "contract" | "visa" | "placement" | "other"}`. Rules in §6.7.

#### 6.6.5 `parseResume`
Input: extracted text. Output: `{fullName?, email?, phone?, location?, workAuth?, optEndDate?, major?, degree?, gradDate?, skills: string[]}`.

### 6.7 P0-4 Public apply page + chatbot

**Routes:** web `GET /apply/:campaignSlug` (public). Query string UTM params are stored on the session.

**Public API (no auth, rate-limited 30 req/min/IP, CAPTCHA-ready hook)**

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/public/chat/sessions` | `{campaignSlug, utm, language}` → session + first assistant message (AI disclosure) |
| POST | `/public/chat/sessions/:id/messages` | Candidate question → assistant answer |
| POST | `/public/chat/sessions/:id/prescreen` | Structured answers from the pre-screen steps |
| POST | `/public/chat/sessions/:id/resume` | Upload (PDF, DOC, DOCX; ≤10 MB) → parsed fields for confirmation |
| POST | `/public/chat/sessions/:id/apply` | Confirm fields + contact details → creates Candidate, Application, Task, Notification |

**Chat rules**

1. First assistant message (fixed text, not LLM): "Hi, I'm Antra's AI assistant. I can answer questions about the training, the process and applying. For fees and contracts, a recruiter will give you an exact answer." (Chinese version when `language = zh`.)
2. Questions are answered **only** from approved KB articles. If no article matches above a similarity threshold, or the LLM sets `escalate = true`, reply with the fixed escalation text ("A recruiter will answer that one directly. Leave your email or phone and we'll contact you within [time frame].") and create an `escalation` task.
3. If `sensitiveTopic` is fees, contract, visa or placement: return the approved article's answer verbatim if one is marked `sensitive` for that topic; otherwise escalate. Never return LLM-written text for these topics.
4. **Pre-screen is a scripted state machine, not LLM:** work authorization (F-1 OPT, STEM OPT, H-1B, Green card / Citizen, Other) → OPT/EAD end date (if OPT) → major → graduation date → willing to relocate (yes/no) → earliest start date → contact (email required, phone optional). Answers are quick-reply buttons where possible.
5. Resume upload parses the file and pre-fills the pre-screen fields; the candidate confirms or edits before applying.
6. Footer text: "Chats are recorded to follow up on your application · Privacy" with a link to the privacy notice (URL from settings).
7. Language toggle EN / 中文 switches fixed texts and the language passed to the LLM.

**On apply**

- De-duplicate the candidate by email (§6.3.1). Existing candidate → attach the new application.
- Assign a recruiter round-robin from the campaign's `recruiterPool` (fallback: all active recruiters).
- Create a `new_application` task due within the first-contact target (1 business hour) and a `Notification` (in-app; email if SMTP is configured).

**Acceptance criteria**

- AC-4.1 The first assistant message contains the AI disclosure in both languages.
- AC-4.2 A question with no matching approved article returns the escalation text and creates an escalation task.
- AC-4.3 A question about fees with an approved sensitive fees article returns that article's answer exactly; with no such article, it escalates. In both cases the returned text does not come from the LLM (assert the LLM client is not used for the final text, or its output is discarded).
- AC-4.4 Draft or retired KB articles are never used.
- AC-4.5 Pre-screen order and options match rule 4; the OPT end date step appears only for F-1 OPT / STEM OPT.
- AC-4.6 Uploading a fixture PDF resume pre-fills name, email and skills; files over 10 MB or of other types return 400.
- AC-4.7 Applying stores UTM source/campaign on the session and application; the application appears in the internal candidate list with source `apply_page`.
- AC-4.8 Applying creates exactly one task and one notification for the assigned recruiter.
- AC-4.9 Public endpoints return 429 after the rate limit.
- AC-4.10 The page works at 390 px wide; all interactive elements are ≥44 px tall (Playwright mobile viewport).

### 6.8 P0-5 Internal admin

**Screens** (no design yet: reuse the nav, panels, tables and tokens from §8)

1. **Candidates** — list with source (outreach / apply page / referral), assigned recruiter, latest status, created date; filters + search; detail view shows pre-screen answers, chat transcript, outreach history, match scores.
2. **Templates** — CRUD for message templates; recruiters can propose (`draft`); only managers approve.
3. **Knowledge base** — CRUD for KB articles with the `sensitive` flag; only managers approve; each edit creates a new version and returns to `draft`.
4. **Users** (admin) — add users by company email, deactivate, set role, Lite seat and InMail quota. Emails outside `ALLOWED_GOOGLE_DOMAIN` are rejected.
5. **Settings** (admin) — all values in §10.

**Endpoints**: standard REST under `/candidates`, `/templates`, `/kb`, `/users`, `/settings`, plus:

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/export/candidates.csv` | CSV export; columns from `config/ats-field-map.json` (placeholder mapping until the ATS field list arrives) |
| DELETE | `/candidates/:id` | Manager only: delete or anonymize on candidate request |
| GET | `/notifications` / POST `/notifications/:id/read` | In-app notifications |

**Acceptance criteria**

- AC-5.1 RBAC matrix test: recruiter cannot approve templates/KB, export all candidates, manage users or settings (403); manager can do all but users/settings; admin can do everything.
- AC-5.2 A KB edit creates a new version in `draft`; the chatbot keeps using the previous approved version until approval.
- AC-5.3 CSV export uses the column order and headers from the mapping file and includes `external_id`; every export writes an audit entry with the row count.
- AC-5.4 New-application notifications appear for the assigned recruiter within 5 s of applying (in-app).
- AC-5.5 Candidate deletion removes PII fields (name, email, phone, LinkedIn URL, raw text, resume file) or anonymizes them, keeps aggregate counts, and writes an audit entry.

### 6.9 P0-7 Batch scoring

**Endpoints**

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/batches` | `{planId, profiles: string[]}` (1–20 items) or `{planId, text}` with profiles separated by a line of `---`; returns `batchId` and starts scoring |
| GET | `/batches/:id` | Items with status, match level, criteria, duplicate check, draft message |
| POST | `/batches/:id/items/:index/decision` | `{decision: "added" \| "discarded"}`; `added` creates a `DailyListItem` (group `suggested`, reason `batch`) for today |

**Rules**

- Splitting: by the `---` separator, or by detecting a new LinkedIn URL / name line when no separator is given; the UI shows the split for confirmation before scoring.
- Each item reuses §6.4 (scoring) and §6.3.1 (duplicate check). Items are processed with concurrency 4; one failed item never fails the batch (`status: partial`).
- Protected candidates (another recruiter's protection is active) are marked and cannot be added.
- Draft messages are generated only for `high` and `medium` items (§6.5 rules and guardrails apply).

**Acceptance criteria**

- AC-7.1 A paste of 3 profiles separated by `---` produces 3 items; 21 profiles returns 400 `BATCH_TOO_LARGE`.
- AC-7.2 With a mocked LLM, a 20-item batch completes in ≤60 s; with one item forced to fail, the other 19 are scored and the batch is `partial`.
- AC-7.3 An item whose candidate is protected by another recruiter shows the owner and end date, and `decision: added` returns 409.
- AC-7.4 Only `high`/`medium` items get a draft message.
- AC-7.5 `added` creates exactly one `DailyListItem` for today; adding the same candidate again does not create a duplicate.

### 6.10 P0-8 Nightly job + Today's list

**Job** `jobs/nightly.ts`, cron at `nightlyJobTime` (default 22:00, `APP_TIMEZONE`). Builds tomorrow's list; idempotent per `listDate`.

1. Score unscored candidates from `apply_page`, `referral`, `resume_inbox` against the active plans (best plan wins).
2. `must_do` items: follow-ups with `nextFollowUpAt` on the list date (and overdue), new applications without first contact.
3. `suggested` items: new referrals and inbox resumes (high/medium); re-engagement candidates — `no_response` for ≥`reengageAfterDays` (default 90), or protection expired and the owner made no contact in the last 14 days.
4. Assignment: candidates already owned (active protection) go to their owner; others to the recruiter who owns the matching slice or plan; otherwise round-robin among active recruiters on that plan. A candidate appears on at most one list per day.
5. Draft messages for `high`/`medium` suggested items.
6. Carry-over: open items from the previous day move to the new date with `carriedOverDays + 1`.
7. Write an audit entry with counts per group and reason.

**Endpoints**

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/today` | Current user's list for today: groups, items, counts, InMail pacing hint (P1 shows the hint; P0 returns `inmailsLeft`) |
| POST | `/today/items/:id/done` | Mark done (also allowed implicitly when an outreach is saved for that candidate) |
| POST | `/today/items/:id/skip` | Skip with optional reason |
| POST | `/jobs/nightly/run` | Admin only: run now for a given `listDate` (testing) |

**Acceptance criteria**

- AC-8.1 Running the job twice for the same date produces the same list (no duplicates).
- AC-8.2 A follow-up due on the list date and a new application without contact appear in `must_do`; a `no_response` candidate contacted 91 days ago appears in `suggested` with reason `reengage`; one contacted 89 days ago does not.
- AC-8.3 A candidate protected by recruiter A is only ever placed on A's list.
- AC-8.4 Saving an outreach for a listed candidate marks the item `done`.
- AC-8.5 An open item is carried over with `carriedOverDays` incremented by 1.
- AC-8.6 The job makes no outbound HTTP request except to the LLM API (test with a network stub that fails on any other host).

### 6.11 P0-9 Recruiter Lite saved-search management

- `savedSearchName` = `"<plan name> / <slice label> / <tier>"`, max 80 characters (truncate the plan name first); regenerated when the tier changes.
- Endpoints: `POST /slices/:id/lite-saved-search` (`{done: true}` sets `liteSavedSearchSetAt/By`), `POST /slices/:id/lite-cleanup` (`{done: true}`).
- When a slice becomes `exhausted` or its assignment ends at rotation, and `liteSavedSearchSetAt` is set, set `liteCleanupDueAt = now` and create a task for the previous owner: "Turn off the Lite alert for <savedSearchName>".
- `GET /slices` returns `liteSavedSearch: "not_set" | "set" | "cleanup_due"` per slice. Managers can filter assigned slices with `not_set`.

**Acceptance criteria**

- AC-9a.1 The name follows the format and is ≤80 characters (unit test with a long plan name).
- AC-9a.2 Marking a slice exhausted when its saved search is set creates exactly one cleanup task for the owner.
- AC-9a.3 Managers can list all assigned slices whose saved search is `not_set`; recruiters see only their own.

### 6.12 P0-10 Google X-ray "Open in Google"

- Frontend only: `https://www.google.com/search?q=<encodeURIComponent(query)>` opened with `target="_blank" rel="noopener noreferrer"`. Emit `xray_opened`.
- **No server code may request any Google host.**

**Acceptance criteria**

- AC-10.1 The link for a query containing quotes, parentheses and `-` operators round-trips exactly (unit test on the encoder).
- AC-10.2 The CI network-host lint (AC-1.11) also fails on server-side requests to `google.com`.

### 6.13 P0-11 Recruiting-inbox resume parsing

- Gmail API with a service account and domain-wide delegation restricted to `GMAIL_INBOX_ADDRESS`. Scope `gmail.modify`, used only to read messages and add the label `Sourcing/Processed`; if IT approves only `gmail.readonly`, skip labelling and rely on `InboxMessage.gmailMessageId` uniqueness.
- Poll every 15 minutes for messages newer than the last processed one with a PDF/DOC/DOCX attachment.
- Per message: store the attachment (`FileStore`), extract text, run `parseResume` (§6.6.5), de-duplicate by email (§6.3.1), create or update the candidate with source `resume_inbox`, store `InboxMessage`.
- No email address or unparseable resume → status `needs_review` and an `inbox_review` task for the manager. Messages without attachments are `ignored`.
- New inbox candidates are scored and listed by the nightly job (§6.10).

**Acceptance criteria**

- AC-11.1 With a stubbed Gmail client returning one message with a fixture PDF, a candidate with source `resume_inbox` is created and the message is labelled (or recorded) as processed.
- AC-11.2 Re-running the poll does not process the same `gmailMessageId` twice.
- AC-11.3 A resume with no email creates a `needs_review` record and one `inbox_review` task.
- AC-11.4 An existing candidate (same email) is updated, not duplicated.
- AC-11.5 The Gmail credentials are read from env/secret storage only and never logged.

---

## 7. UI implementation notes

The UI design canvas is the visual reference. Screens, in nav order: **Today** (home), **Search strategy**, **Messages**, **Outreach**, **Content** (P1), **Apply page preview** (links to the public page). Product UI language: English. The apply page also supports Chinese.

### 7.1 Search strategy
- Header: eyebrow "Search strategy generator"; H1 = generated plan name (read-only; no edit control); meta "Plan name generated from the JD (role · location) · Week N (<phase> phase)".
- Mode switch: "Campus / OPT" | "Experienced · tech stack" (switches the field set).
- Left panel "Requirements": JD textarea, mode-specific fields, Work authorization, primary button "Generate search plan" (shows a loading state; ≤10 s target), helper text about not accessing LinkedIn.
- "Search term library": chips per category; add/remove; meta about the shared library.
- "Search strings": tabs Recruiter Lite (default) | LinkedIn | Google X-ray | GitHub; each item shows the query in mono, filters (Lite), slice label, and a Copy button; Google X-ray items also have "Open in Google"; per-channel note.
- "Slice assignment": table Slice | Tier | Owner | Status | Lite saved search | Contacted | Reply rate | Vs. slice avg. The Lite column shows Set / Not set (with "Copy name" and "Mark set") / Turn off alert; buttons "Request a new slice", "Assignment rules"; meta line with protection days.

### 7.2 Messages
- Left: profile textarea, LinkedIn URL, Tone, Language, primary "Score and write message".
- Duplicate banner (teal) when `/outreach/check` returns `protected`.
- Match panel: level as the stat (red), "N of M criteria met", advisory text, Suggested channel + InMails left, criteria list (✓ teal for met, — grey for not mentioned).
- Generated message: tabs First message | Follow-up 1 | Follow-up 2; meta (channel, length, timing); template name; buttons Copy message, Save to outreach, Regenerate; note "Nothing is sent automatically."

### 7.3 Outreach
- Header with today's due count; buttons Export CSV, New outreach.
- Summary row: Reply rate this week (red stat, with InMail vs connection request split), Contacted this week, InMails left, Due today.
- "Due today" panel with suggested next step per item.
- Records table: Candidate | Slice | Channel | Status | Match | Last contact | Next step; status filters.

### 7.4 Apply page + chatbot
- Mobile-first (390 × 844 reference), works on desktop.
- Header with brand and EN / 中文 toggle; program block with `[Program name]` from campaign/settings; chat area with assistant bubbles (card fill) and candidate bubbles (ink fill); quick-reply chips; resume upload tile; input + Send; privacy footer.
- Also build the chat as a Web Component `<antra-chat campaign="slug" lang="en">` in `apps/widget` reusing the same API (P2 readiness). It must work inside an iframe-free host page.

### 7.6 Today (home)
- Header: date, counts ("N must do · M suggested"), InMails left; button "Batch score profiles".
- Group "Must do today": follow-ups due/overdue and new applications, each with reason, source, match, suggested channel, carried-over badge, actions Open message / Mark done / Skip.
- Group "Suggested": sorted by match; source labels (Inbox, Referral, Apply page, Batch, Re-engage).
- Batch scoring panel: paste area (profiles separated by `---`), "Score N profiles", results list with match, duplicate warning, Add to today / Discard.

### 7.7 Content (P1)
- Topic input, platform tabs (WeChat group, WeChat article, Xiaohongshu, 1point3acres), generated draft, platform rule checks, tracking link / QR / campaign code, status (Draft / Awaiting approval / Approved / Published), and a small per-platform results table.

### 7.5 States every screen needs
Loading (skeletons, no spinners over 300 ms without text), empty states with a single next action, error states with the API error message and a retry, and disabled buttons while a request is in flight.

---

## 8. Design tokens (Antra design system)

| Token | Value | Use |
| --- | --- | --- |
| `--antra-canvas` | `#F6F6F0` | Page background (never pure white) |
| `--antra-card` | `#EFEFE6` | Inset fills, message boxes, assistant bubbles |
| `--antra-ink` | `#111010` | Text, primary buttons, candidate bubbles |
| `--antra-mid` | `#6E6E64` | Labels, captions, meta |
| `--antra-red` | `#C8252C` | Stat numerals and button hover only — never a fill or default button |
| `--antra-teal` | `#49C9C3` | Secondary emphasis: active tab underline, ticks, info banners, focus border |
| Hairline | `rgba(17,16,16,.14)` | 1 px borders and table rules |
| Teal quiet | `rgba(73,201,195,.16)` | Info banner and selected-chip fill |

- Fonts: IBM Plex Sans (UI) and IBM Plex Mono (labels, meta, search strings, numbers). Labels are uppercase mono with letter-spacing.
- Radius: 6 px max (panels 6, buttons/fields 4, chips 2). **No shadows, no gradients.**
- Primary button: ink fill, canvas text, red on hover. Outline button: hairline border, red on hover. Focus: 1 px teal border.
- Spacing in multiples of 4; page padding 32–40 px; panel padding 24 px.
- Accessibility: WCAG 2.1 AA contrast; real `<button>`, `<a>`, `<label>`; visible focus; touch targets ≥44 px; icon-only buttons need `aria-label`.

---

## 9. Analytics events (for the pilot metrics)

Write to an `Event` table `{id, userId?, name, props Json, createdAt}`:

`plan_generated` (latencyMs, mode), `string_copied` (channel, searchStringId), `match_scored` (level, latencyMs), `message_generated` (channel, templateId), `message_copied`, `outreach_saved` (channel, matchLevel, sliceId), `outreach_status_changed` (from, to), `duplicate_blocked`, `slice_exhausted`, `slice_requested`, `chat_session_started` (utm), `chat_escalated` (sensitiveTopic), `application_submitted` (campaign, utm), `first_contact_made` (minutesSinceApplication), `csv_exported` (rows), `batch_scored` (items, high, medium, low, protected), `batch_item_added`, `today_item_done` (reason, carriedOverDays), `today_item_skipped`, `nightly_job_completed` (counts), `lite_saved_search_marked`, `lite_cleanup_done`, `xray_opened`, `inbox_resume_parsed` (status).

AC-9.1 Each event is emitted by the action named (integration tests assert presence and required props).

---

## 10. Configurable settings (defaults)

| Key | Default |
| --- | --- |
| `pilotStartDate` | set by admin |
| `randomPhaseWeeks` | 2 |
| `slicesPerRecruiter` | 3 |
| `rotationDays` | 14 |
| `minContactsForTier` | 10 |
| `protectionDays` | 30 |
| `followUpDays.inmail` | 7 |
| `followUpDays.other` | 3 |
| `followUp2Days` | 7 |
| `connectionNoteMaxChars` | 200 |
| `inmailMaxChars` | 600 |
| `chat.similarityThreshold` | tuned in Phase 6; start 0.3 |
| `chat.escalationTimeFrameText` | "[time frame]" (manager edits) |
| `businessHours` | Mon–Fri 09:00–18:00 |
| `retentionMonths` | 12 |
| `privacyNoticeUrl` | set by admin |
| `nightlyJobTime` | 22:00 |
| `reengageAfterDays` | 90 |
| `protectionExpiredIdleDays` | 14 |
| `batchMaxProfiles` | 20 |
| `inboxPollMinutes` | 15 |
| `inboxProcessedLabel` | Sourcing/Processed |

---

## 11. Non-functional requirements

- **Security**: HTTPS only; HTTP-only, secure, SameSite=Lax cookies; CSRF protection on state-changing recruiter routes; input validation with zod everywhere; parameterized queries (Prisma); file uploads type-checked by magic bytes and stored outside the web root; hook for virus scanning.
- **Privacy**: cloud disk encryption + TLS; a daily retention job anonymizes candidates with no activity for `retentionMonths`; audit log for exports, deletions, reassignments and manual slice assignments; no candidate PII in application logs.
- **LLM**: timeouts 20 s; one retry on schema failure; log latency and token counts, never prompt contents containing PII.
- **Performance**: plan generation ≤10 s P95; match + messages ≤8 s P95; list endpoints ≤300 ms P95 at 50k outreach records.
- **Reliability**: jobs are idempotent (safe to run twice); every job run writes an audit entry.
- **Quality gates in CI**: typecheck, lint (including the no-LinkedIn-requests rule), unit + integration tests, Playwright E2E for the happy path of each screen.

---

## 12. Build order (phases) and definition of done

Each phase ends with: all AC listed for it implemented as automated tests and passing in CI, seed data updated, and a short `CHANGELOG.md` entry.

**Schedule and scope.** There is no fixed pilot start date: the pilot starts as soon as all phases below are done. All 11 P0 features stay in scope, including the apply-page chatbot (it launches with manager-approved KB articles; sensitive topics escalate until legal-approved answers exist, per §6.7). Scope freeze: any new requirement raised before the pilot starts goes to P1 (Appendix D), not into these phases.

| Phase | Deliverable | AC that must pass |
| --- | --- | --- |
| 0 | Monorepo scaffold, Docker Postgres, Prisma schema (§5), CI, design tokens + base components (§8), `LLMClient` with a mock | Typecheck/lint/test pipeline green; Storybook-style page showing base components (optional) |
| 1 | Google login, users, RBAC middleware, settings | AC-0.1 → AC-0.7, AC-5.1 (auth part) |
| 2 | P0-1 Search strategy generator (API + screen) | AC-1.1 → AC-1.11 |
| 3 | P0-1a Slice assignment + rotation job | AC-1a.1 → AC-1a.8 |
| 4 | P0-6 Match score + P0-2 Message generator (API + Messages screen) | AC-6.1 → AC-6.5, AC-2.1 → AC-2.5 |
| 5 | P0-3 Outreach tracking, follow-up jobs, InMail quota, summary (API + Outreach screen) | AC-3.1 → AC-3.11 |
| 6 | P0-9 Lite saved-search management + P0-10 Open in Google | AC-9a.1 → AC-9a.3, AC-10.1 → AC-10.2 |
| 7 | P0-7 Batch scoring + P0-8 Nightly job + Today screen | AC-7.1 → AC-7.5, AC-8.1 → AC-8.6 |
| 8 | P0-4 Apply page + chatbot + Web Component | AC-4.1 → AC-4.10 |
| 9 | P0-11 Recruiting-inbox resume parsing | AC-11.1 → AC-11.5 |
| 10 | P0-5 Admin: candidates, templates, KB, users, settings, CSV, notifications, deletion, inbox review | AC-5.1 → AC-5.5 |
| 11 | Analytics events, retention job, hardening, performance checks | AC-9.1, §11 checks |

Seed data (Phase 0 onward): 1 admin, 1 manager, 3 recruiters (one with a Lite seat), 1 approved template, 6 approved KB articles (including sensitive ones for fees, contract, visa, placement — answers marked `[TO BE APPROVED BY LEGAL]`), 1 campaign per channel, the sample plan "Java Full Stack Developer · Dallas", 5 inbox fixture resumes (one without an email), and outreach records that trigger each Today reason.

---

## 13. Open items (build with the default; flag in code with `// TODO(open-item-N)`)

| # | Item | Default until answered |
| --- | --- | --- |
| 1 | Where candidate data may be stored (cloud account) | Local Postgres in dev; prod target TBD by IT |
| 2 | LLM provider and enterprise agreement | Anthropic API via `LLMClient`; swap by implementing the interface |
| 3 | Approved chatbot answers for fees, contract, visa, placement | Seeded placeholders marked `[TO BE APPROVED BY LEGAL]`; chatbot escalates while they are drafts |
| 4 | ATS candidate field list | `config/ats-field-map.json` placeholder |
| 5 | Number of Recruiter Lite seats and who holds them | `hasLiteSeat` per user, set by admin |
| 6 | Public domain for the apply page | `PUBLIC_APPLY_BASE_URL` |
| 7 | Tier thresholds, rotation, protection length, evaluation rules | Settings in §10 |
| 8 | Google OAuth client (Internal app) created by the Google Workspace admin; company domain | `GOOGLE_*` env vars; dev uses `DevLoginProvider` |
| 9 | Recruiting inbox address and Gmail API approval (`gmail.modify` vs `gmail.readonly`) | Stubbed Gmail client in dev; readonly fallback per §6.13 |
| 10 | Whether training is fully free (no fees, deposits or penalties) — decides whether Xiaohongshu may carry hiring posts (P1) | Content studio blocks Xiaohongshu hiring posts until a manager records legal sign-off |

---

## Appendix A — Plan name fallback (deterministic)

```ts
export function planNameFromJd(jd: string): string {
  const first = (jd ?? "").split("\n")[0];
  const [rolePart = "", locPart = ""] = first.split(/\s+[—–-]\s+/);
  const role = rolePart
    .replace(/\b(Senior|Sr\.?|Junior|Jr\.?|Lead|Principal|Staff)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const loc = locPart.split(",")[0].replace(/\(.*?\)/g, "").trim();
  if (!role) return "Untitled search plan";
  return loc ? `${role} · ${loc}` : role;
}
// "Senior Java Full Stack Developer — Dallas, TX (Hybrid)" → "Java Full Stack Developer · Dallas"
// "Lead Data Engineer - Atlanta, GA"                        → "Data Engineer · Atlanta"
// "Salesforce Developer"                                     → "Salesforce Developer"
```

## Appendix B — Google X-ray splitter

- Count words by splitting on whitespace; quoted phrases count each word.
- Keep `site:linkedin.com/in` and all `-exclude` terms in every split string.
- Split the longest OR-group into halves until every string is ≤32 words; drop optional nice-to-have terms before splitting must-have groups.
- Every output must pass the Boolean validator (balanced quotes/parentheses).

## Appendix C — Sample search strings (from the design)

| Channel | Query | Filters / slice |
| --- | --- | --- |
| Recruiter Lite | `("Java" OR "J2EE") AND ("Spring Boot" OR "SpringBoot") AND ("React" OR "Angular")` | Dallas–Fort Worth · 7–10 yrs · Senior · Engineering · 1,001+ employees |
| LinkedIn | `("Java" OR "J2EE") AND ("Spring Boot" OR "SpringBoot") AND ("React" OR "Angular") NOT (recruiter OR intern)` | Dallas · Java Developer |
| Google X-ray | `site:linkedin.com/in ("java developer" OR "java full stack") "spring boot" ("react" OR "angular") aws ("Dallas" OR "Texas") -recruiter -jobs` | Dallas · Java Developer |
| GitHub | `language:Java location:Dallas followers:>10` | Dallas · Java Developer |

## Appendix D — P1 specs (not in this build; design the data model so they fit)

| ID | Feature | Behaviour | Key rules |
| --- | --- | --- | --- |
| P1-7 | InMail pacing | Suggested InMails per remaining business day = `floor(inmailsLeft / businessDaysLeftInMonth)`, min 0; warn when below 1/day; reply rate by template and match level | Shown on Today and Messages |
| P1-8 | Template sync to Lite | "Copy for Lite" formats an approved template (subject + body ≤ Lite limits); when a template version changes, notify users who copied the old version | Only approved templates |
| P1-9 | Lite Projects naming | Show "Lite project name" = plan name with a copy button | Tool remains the source of truth |
| P1-10 | InMail nomination queue | Recruiters nominate high-match candidates; seat holders review and mark "Sent by me" | Never share LinkedIn logins; the seat holder sends personally |
| P1-11 | Content studio | One topic → drafts for WeChat group, WeChat article, Xiaohongshu note, 1point3acres post; platform rule checks; manager approval; manual publishing | Xiaohongshu: verified company account only, no links/QR/contact details, no hiring posts if training has fees/deposits/penalties, legal sign-off required; 1point3acres: paid "企业招聘广告" channel only, no contact details, approve before posting (posts cannot be edited after 30 min); no personal-account automation anywhere |
| P1-12 | Tracking links, QR codes, campaign codes | Each content item gets a `Campaign` (new channels: `wechat`, `xiaohongshu`, `1point3acres`, `dice`); platforms that forbid links use a short campaign code the candidate enters on the apply page | Source attribution on Application |
| P1-13 | DM lead intake | Paste a DM conversation → intent, suggested reply from approved KB answers, one-click candidate creation | Replies use KB standard answers only |
| P1-14 | WeChat ID | `Candidate.wechatId` unique; included in duplicate checks | Normalize: trim, lowercase |
| P1-15 | Content calendar + channel results | Planned posts per week with owner and due date; leads, applications and training starts per platform and content item | Uses Campaign attribution |
| P1-16 | Source connectors + Dice | `SourceConnector` interface `{id, enabled, dailyCallLimit, budgetLimit, complianceApprovedAt, search(plan) → CandidateDraft[]}`; nightly job calls enabled connectors, then cross-source de-duplication (email, phone, LinkedIn URL, name + location fuzzy match) before scoring | A connector cannot be enabled without `complianceApprovedAt`; first connector: Dice resume database via its integration program |
