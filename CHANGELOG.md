# Changelog

## Phase 0 — Scaffold (2026-12-09)

- pnpm monorepo: `apps/api`, `apps/web`, `apps/widget`, `packages/shared`; strict TypeScript.
- `docker-compose.yml` with Postgres 16 (`sourcing` + `sourcing_test` databases); `.env.example` documents every variable in §3.
- Prisma schema for every model in §5 plus the §9 `Event` table; initial migration.
- Idempotent seed: 1 admin, 1 manager, 3 recruiters (one Lite seat), 1 approved template, 6 approved KB articles (4 sensitive, marked `[TO BE APPROVED BY LEGAL]`), 1 campaign per channel (only Handshake and community are active), the sample plan "Java Full Stack Developer · Dallas" with terms and 3 slices, §10 settings, and candidates/outreach/application covering the follow-up, re-engage, protection-expired and new-application Today reasons.
- API: Fastify 5 + zod type provider, `/api/v1/health`, OpenAPI at `/api/v1/openapi.json`, the §6 error envelope for every error, and env validation that never echoes secret values.
- LLM layer: provider-neutral `LLMClient`, `AnthropicLLMClient` (JSON-schema constrained output, 20 s timeout, model from `LLM_MODEL`, server-side refusal fallback), `MockLLMClient` (records calls for payload assertions), and `runLlmTask` (zod validation, one retry on schema failure, typed errors, metrics without prompt contents).
- Web: §8 design tokens, IBM Plex fonts self-hosted, base components (Nav, Panel, Chip, Tabs, Table, Field, Button) and a component gallery at `/dev/components`; placeholder routes for each screen.
- Widget: `<techwish-chat>` custom element shell with shadow DOM.
- CI (GitHub Actions): format, typecheck, ESLint, network-host check (§2.3), unit + Postgres integration tests, build.
