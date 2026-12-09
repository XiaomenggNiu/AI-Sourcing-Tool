# Recruiter AI Sourcing Assistant

The spec is in [`docs/DEV_SPEC.md`](docs/DEV_SPEC.md). Work is built phase by phase (§12).

## Layout

| Path              | What                                                                      |
| ----------------- | ------------------------------------------------------------------------- |
| `apps/api`        | Fastify REST API (`/api/v1`), Prisma schema + migrations, LLM layer, jobs |
| `apps/web`        | React recruiter app + public apply page, design tokens, base components   |
| `apps/widget`     | `<techwish-chat>` Web Component (P2-ready)                                |
| `packages/shared` | zod schemas and types shared by api and web                               |
| `config/`         | `ats-field-map.json` (CSV export mapping, placeholder)                    |

## Local development

Requires Node 20+, pnpm 10 and Docker.

```bash
cp .env.example .env
pnpm install
pnpm db:up          # Postgres 16 in Docker (creates `sourcing` and `sourcing_test`)
pnpm db:migrate     # apply Prisma migrations
pnpm db:seed        # seed users, template, KB, campaigns, sample plan
pnpm dev            # api on :3000, web on :5173
```

- Health check: `GET http://localhost:3000/api/v1/health`
- OpenAPI (generated from zod): `GET http://localhost:3000/api/v1/openapi.json`
- Base components gallery: http://localhost:5173/dev/components

## Quality gates (same as CI)

```bash
pnpm format:check
pnpm typecheck
pnpm lint           # ESLint + network-host check (no linkedin.com / Google Search requests, §2.3)
pnpm test           # set TEST_DATABASE_URL to run the Postgres integration tests
pnpm build
```

## LLM

All LLM calls go through `apps/api/src/llm/`. `LLM_PROVIDER=mock` (default) uses
`MockLLMClient`; `LLM_PROVIDER=anthropic` uses the Anthropic Messages API with
`LLM_API_KEY` and `LLM_MODEL`. Each task validates output with zod and retries once
on schema failure (`runLlmTask`).
