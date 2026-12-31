# mojuleagent

[日本語](README.md) | [English](README.en.md)

An AI agent assembled from modules. Knowledge, transformation and
reasoning are handled as small modules and rearranged into recipes
(the execution order of modules) in this self-contained web service.

| Item | Detail |
| --- | --- |
| Status | Rebuilt edition (keeps the feature set and compatibility of the previous implementation) |
| Runs on | Local machine / Docker (start it in your own environment) |
| Implementation | TypeScript / Express 4 / React 19 + Vite 7 / zod |

The Japanese README ([README.md](README.md)) carries the full,
detailed feature and API description. This page is the English
overview; the OpenAPI contract (`GET /api/openapi.json`) is the
reference for exact API shapes.

## Overview

- **Module registry**: nine modules across input, knowledge,
  reasoning, transformation, control and output, connected through
  validated input/output ports. The registry list supports rich
  filtering and sorting, including complete category (full category
  by description whitespace), category/version length, median field
  length, and name/description word counts.
- **Marketplace**: the bundled catalog, plus an external catalog
  (`schemaVersion: 1` JSON) only when `MOJULE_MARKETPLACE_CATALOG_URL`
  and an allowed domain (`MOJULE_FETCH_ALLOWED_HOSTS`) are explicitly
  configured. Entries are validated individually; invalid entries and
  bundled-ID collisions are not imported. External module code is
  never fetched or executed — only entries mapped to existing modules
  can be added to recipes, the rest are metadata-only. On fetch
  failure the bundled catalog is used alone. The list supports rich
  keyword/category/tag/author/license/version filtering and sorting,
  including complete category (full category by description
  whitespace), category/version length, median field length, and
  name/description word counts. Counts are computed before filtering
  and never include secret or description values.
- **External data fetching**: off by default; only domains explicitly
  allowed in `MOJULE_FETCH_ALLOWED_HOSTS` can be fetched, with SSRF
  protections (see [SECURITY.en.md](SECURITY.en.md)).
- **Recipes**: a recipe builder with conditional branching, pinning
  (favorites), single-recipe export/import, duplication, version
  history with restore, undo/redo and draft autosave.
- **Execution**: synchronous runs, asynchronous jobs with SSE
  progress, per-recipe and server-default timeouts, a concurrency
  limit with a wait queue, job/run retention policies, a searchable
  job history list, and run history search with JSON/CSV export.
- **LLM connection**: off by default (demo mode). With
  `MOJULE_LLM_ENABLED=true` and an API key it connects to an
  OpenAI-compatible endpoint, with optional fallback models and a
  fallback endpoint.
- **Authentication and workspaces**: accounts, sessions, TOTP
  two-factor authentication, login lockout protection, scoped API
  keys with per-key rate limits, workspace roles
  (owner / editor / viewer), invitations (optionally by SMTP mail) with a searchable list,
  an audit log, searchable usage statistics, and workspace
  backup/restore.
- **Automation**: webhook triggers with a searchable webhook list,
  scheduled (periodic) execution with a searchable schedule list,
  and webhook notifications of run results — all off unless
  explicitly configured.
- **UI**: theme and display-density switching, print view, offline
  display, home-screen install, browser notifications on run
  completion, accessibility support, keyboard shortcuts, and
  Japanese/English display-language switching.
- **OpenAPI as contract**: `GET /api/openapi.json` (OpenAPI 3.1) is
  kept in step with the implementation and pinned by contract tests.

## Quick start

```bash
pnpm install
pnpm dev          # development server (http://localhost:3000)
```

Production-style run:

```bash
pnpm build
pnpm start
```

With Docker:

```bash
docker build -t mojuleagent .
docker run -p 3000:3000 mojuleagent
```

Node.js 20+ and pnpm 10 are required.

## Environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | Listen port (1–65535) |
| `NODE_ENV` | - | `production` enables static serving and Secure cookies |
| `RECIPES_FILE` | `./data/recipes.json` | Recipe storage |
| `RUN_HISTORY_FILE` | `./data/runs.json` | Run-history storage |
| `JOB_HISTORY_FILE` | `./data/jobs.json` | Finished-job history storage |
| `AUTH_FILE` | `./data/auth.json` | Users, sessions, API keys and 2FA storage (treat as secret) |
| `WEBHOOK_TRIGGERS_FILE` | `./data/triggers.json` | Webhook triggers (token hashes) |
| `SCHEDULES_FILE` | `./data/schedules.json` | Schedule storage |
| `AUDIT_LOG_FILE` | `./data/audit.json` | Audit log (latest 1000 entries) |
| `MOJULE_SCHEDULE_TICK_MS` | `15000` | Schedule due-check interval (100–60000 ms) |
| `MOJULE_RUN_RETENTION_MAX` | `100` | Run-history count limit (0–1000, 0 = unlimited) |
| `MOJULE_RUN_RETENTION_DAYS` | `0` | Run-history retention days (0–3650, 0 = no time limit) |
| `MOJULE_JOB_RETENTION_MAX` | `100` | Finished-job count limit (0–1000, 0 = unlimited) |
| `MOJULE_JOB_RETENTION_DAYS` | `0` | Finished-job retention days (0–3650, 0 = no time limit) |
| `MOJULE_RUN_CONCURRENCY` | `4` | Concurrent-run limit (0–100, 0 = unlimited; shared by all execution paths, invalid values fail at startup) |
| `MOJULE_RUN_QUEUE_MAX` | `20` | Wait-queue size beyond the limit (0–1000, 0 = reject immediately) |
| `MOJULE_RUN_TIMEOUT_MS` | `0` | Default whole-run timeout (0 or 100–3600000 ms, 0 = unlimited; a recipe's own `timeoutMs` wins, and 0 there cancels the default; invalid values fail at startup) |
| `AUTH_REQUIRED` | `false` | `true` requires authentication for APIs including execution |
| `MOJULE_SESSION_TTL_DAYS` | `7` | Session lifetime (1–365 days; not retroactive) |
| `MOJULE_LOGIN_MAX_FAILURES` | `5` | Failures before login lockout (0–100, 0 = disabled; per email + source IP pair) |
| `MOJULE_LOGIN_LOCKOUT_MINUTES` | `15` | Lockout duration (1–1440 min; attempts do not extend it) |
| `MOJULE_LOGIN_FAILURE_WINDOW_MINUTES` | `15` | Window in which login failures are counted (1–1440 min) |
| `MOJULE_LLM_ENABLED` | `false` | `true` plus an API key connects to the LLM |
| `OPENAI_API_KEY` | - | OpenAI-compatible API key |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | Endpoint (http/https only) |
| `OPENAI_MODEL` | `gpt-4o-mini` | Model to use |
| `MOJULE_LLM_FALLBACK_MODELS` | - | Fallback models on the same endpoint (comma-separated, tried in order) |
| `MOJULE_LLM_FALLBACK_BASE_URL` | - | Fallback endpoint (OpenAI-compatible, http/https only) |
| `MOJULE_LLM_FALLBACK_API_KEY` | - | Fallback endpoint key (defaults to `OPENAI_API_KEY`) |
| `MOJULE_LLM_FALLBACK_MODEL` | - | Fallback endpoint model (defaults to `OPENAI_MODEL`) |
| `MOJULE_MAIL_ENABLED` | `false` | `true` sends invitation mail over SMTP (requires `MOJULE_MAIL_FROM` and `MOJULE_MAIL_SMTP_HOST`) |
| `MOJULE_MAIL_FROM` | - | Invitation mail sender address |
| `MOJULE_MAIL_SMTP_HOST` | - | SMTP server host |
| `MOJULE_MAIL_SMTP_PORT` | `587` | SMTP port |
| `MOJULE_MAIL_SMTP_SECURE` | `false` | `true` for TLS from connect (e.g. port 465) |
| `MOJULE_MAIL_SMTP_STARTTLS` | `true` | Upgrade plain connections to STARTTLS when offered |
| `MOJULE_MAIL_SMTP_USER` | - | SMTP auth user (AUTH LOGIN only when set) |
| `MOJULE_MAIL_SMTP_PASSWORD` | - | SMTP auth password |
| `MOJULE_APP_URL` | - | Base URL for invitation links (e.g. `https://example.com`) |
| `MOJULE_FETCH_ALLOWED_HOSTS` | - | Domains allowed for external fetching (comma-separated; `*.example.com` matches subdomains only). Unset disables fetching |
| `MOJULE_FETCH_MAX_BYTES` | `262144` | External-fetch response size limit (1024–1048576) |
| `MOJULE_FETCH_TIMEOUT_MS` | `10000` | External-fetch timeout (1000–30000) |
| `MOJULE_FETCH_ALLOW_PRIVATE` | `false` | Development/testing only. `true` allows private destinations and non-standard ports (never in production) |
| `MOJULE_MARKETPLACE_CATALOG_URL` | - | External marketplace catalog URL. Unset means bundled catalog only; the host must also be in `MOJULE_FETCH_ALLOWED_HOSTS` |
| `MOJULE_MARKETPLACE_CACHE_TTL_MS` | `300000` | External catalog cache TTL (0–3600000, 0 = disabled) |
| `MOJULE_NOTIFY_WEBHOOK_URL` | - | Run-result notification URL. Unset disables notifications; URLs with credentials are rejected |
| `MOJULE_NOTIFY_EVENTS` | `failed` | Events to notify: `failed` only, or `all` including successes |
| `MOJULE_NOTIFY_WEBHOOK_SECRET` | - | When set, signs the body with HMAC-SHA256 in the `x-mojule-signature` header |
| `MOJULE_NOTIFY_TIMEOUT_MS` | `10000` | Notification timeout (1000–30000) |
| `MOJULE_NOTIFY_ALLOW_PRIVATE` | `false` | Development/testing only. `true` allows private destinations and non-standard ports (never in production) |

A template is in `.env.example`. Runtime data (under `data/`) is
included in neither git nor the Docker image.

## API entry points

- `GET /api/health` — liveness, version, LLM mode, feature toggles
  (mail / external fetch / external catalog / run notifications),
  active schedule count, server-default run timeout, retention
  policies, session TTL and login-lockout settings
- `GET /api/docs` — endpoint list (HTML)
- `GET /api/openapi.json` — OpenAPI 3.1 contract
- `GET /api/modules` / `GET /api/marketplace` — module list and
  marketplace search (keyword, category, tag, author, license,
  version and many other filters, with counts)
- `POST /api/run` / `POST /api/ask` — synchronous execution
  (timeout expiry returns `504 RUN_TIMEOUT`)
- `POST /api/jobs` — asynchronous execution (`GET /api/jobs/:id/events`
  for SSE progress), plus list / get / cancel / retry
- `/api/recipes` / `/api/runs` — recipes and run history, including
  recipe search (complete-category, created/updated-second,
  median-field length, and name/description word-count filters with
  pre-filter counts) and run search (complete-category, run-second,
  median-field length, and actor-name/message word-count filters
  with pre-filter counts),
  per-recipe statistics (`GET /api/runs/stats`) and export
  (`GET /api/runs/export?format=json|csv`)
- `PUT /api/recipes/:id/pin` — pin/unpin a recipe (owner / editor)
- `GET /api/recipes/:id/export` / `POST /api/recipes/import` —
  single-recipe export (viewer allowed) and import (owner / editor)
- `POST /api/recipes/:id/duplicate` — duplicate a recipe
  (owner / editor)
- `GET /api/recipes/:id/versions` — searchable version history (viewer allowed; complete-category, saved-second, median-field length, and name/description word-count filters with pre-filter counts)
- `/api/recipes/:id/triggers` — webhook trigger issue/list/revoke
  (owner only); `POST /api/webhooks/:id/run` runs a recipe with a
  trigger token (Bearer or `x-mojule-trigger-token` header)
- `/api/recipes/:id/schedules` — scheduled execution (owner only)
- `/api/auth/*` / `/api/workspace/*` — authentication and workspace
  management (backup/restore, audit log with complete-category,
  entry-millisecond, median-field length, and operator-name/detail
  word-count filters with pre-filter counts, usage statistics, and
  member list with complete-category, joined-millisecond,
  top-level-domain length, local-part segment, email word-count, and
  longest name word filters with pre-filter counts, and API key list
  with complete-category, created-millisecond, prefix suffix length,
  prefix segment, combined word-count, and longest name word filters
  with pre-filter counts are owner-only)

Errors are unified as `{ error: { code, message }, requestId }`.

## Development

```bash
pnpm verify   # type check + tests + build + E2E (same as CI; CI runs Node 20 / 22)
```

See [DEVELOPMENT.md](DEVELOPMENT.md) and [TESTING.md](TESTING.md)
(Japanese) for details.

## Documents

Most project documents are currently written in Japanese.

- [DESIGN.md](DESIGN.md) — design decisions and rebuild mapping
- [ARCHITECTURE.md](ARCHITECTURE.md) — structure and data flow
- [SECURITY.en.md](SECURITY.en.md) ([日本語](SECURITY.md)) —
  authentication model and data handling
- [ROADMAP.md](ROADMAP.md) — future plans
- [CHANGELOG.md](CHANGELOG.md) — changelog
- [CONTRIBUTING.en.md](CONTRIBUTING.en.md) ([日本語](CONTRIBUTING.md)) —
  development workflow

## License

MIT
