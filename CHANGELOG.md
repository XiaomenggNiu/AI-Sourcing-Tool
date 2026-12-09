# Changelog

## Phase 1 — Login, users, RBAC, settings

- Sign-in with company Google accounts (OIDC authorization code + PKCE via `openid-client`): verifies `email_verified` and the token's `hd` claim against `ALLOWED_GOOGLE_DOMAIN`, accepts only pre-provisioned active users, matches on Google `sub` first and then email, and stores `sub` on first login. Rejections redirect to `/login?error=<code>` with the spec's messages.
- Sessions in a signed, HTTP-only, SameSite=Lax cookie (Secure outside local development) with a 12-hour sliding idle timeout. The user row is re-checked on every request, so deactivating a user ends their sessions immediately.
- CSRF protection: each session has a token (returned by `GET /auth/me`) that state-changing requests must send in `x-csrf-token`.
- `AuthProvider` interface (`startLogin`, `handleCallback`, `logout`, `currentUser`) with `GoogleOidcProvider`. Dev-only `DevLoginProvider` registered only when `NODE_ENV=development` and `DEV_LOGIN=true`; otherwise its routes return 404.
- First admin from `BOOTSTRAP_ADMIN_EMAIL` on startup when no admin exists (audited).
- RBAC middleware (`authenticate`, `requireRole`). Admin-only `/users` (list with cursor paging, get, add by company email, update role/active/Lite seat/InMail quota; audited; guards against self-demotion and removing the last admin) and `/settings` (§10 values over defaults; partial, validated updates; audited).
- User and setting repositories behind interfaces; services no longer touch Prisma.
- Web: login page (Google button, error messages, dev picker), session-aware shell with the user's name and Sign out, API client that sends the CSRF header.
- Tests: mocked OIDC issuer covering AC-0.1 → AC-0.6, dev-login exposure AC-0.7, the AC-5.1 users/settings RBAC matrix, sessions, CSRF and web login flow. Migrations for the test DB now run once in Vitest `globalSetup`.

## Phase 0 — Scaffold (2026-12-09)

- pnpm monorepo: `apps/api`, `apps/web`, `apps/widget`, `packages/shared`; strict TypeScript.
- `docker-compose.yml` with Postgres 16 (`sourcing` + `sourcing_test` databases); `.env.example` documents every variable in §3.
- Prisma schema for every model in §5 plus the §9 `Event` table; initial migration.
- Idempotent seed: 1 admin, 1 manager, 3 recruiters (one Lite seat), 1 approved template, 6 approved KB articles (4 sensitive, marked `[TO BE APPROVED BY LEGAL]`), 1 campaign per channel (only Handshake and community are active), the sample plan "Java Full Stack Developer · Dallas" with terms and 3 slices, §10 settings, and candidates/outreach/application covering the follow-up, re-engage, protection-expired and new-application Today reasons.
- API: Fastify 5 + zod type provider, `/api/v1/health`, OpenAPI at `/api/v1/openapi.json`, the §6 error envelope for every error, and env validation that never echoes secret values.
- LLM layer: provider-neutral `LLMClient`, `AnthropicLLMClient` (JSON-schema constrained output, 20 s timeout, model from `LLM_MODEL`, server-side refusal fallback), `MockLLMClient` (records calls for payload assertions), and `runLlmTask` (zod validation, one retry on schema failure, typed errors, metrics without prompt contents).
- Web: §8 design tokens, IBM Plex fonts self-hosted, base components (Nav, Panel, Chip, Tabs, Table, Field, Button) and a component gallery at `/dev/components`; placeholder routes for each screen.
- Widget: `<antra-chat>` custom element shell with shadow DOM.
- CI (GitHub Actions): format, typecheck, ESLint, network-host check (§2.3), unit + Postgres integration tests, build.
