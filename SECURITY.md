# SECURITY

[English](SECURITY.md) | [日本語](SECURITY.ja.md)

This page is the English summary. The full, detailed policy is in
[SECURITY.ja.md](SECURITY.ja.md) (Japanese); where the two differ in
detail, the Japanese text is the reference.

## Authentication model

- Passwords are hashed with scrypt (random salt); plaintext is never
  stored.
- Sessions travel in cookies (HttpOnly / SameSite=Lax, Secure in
  production); only the SHA-256 digest of the session token is stored
  server-side. Lifetime defaults to 7 days
  (`MOJULE_SESSION_TTL_DAYS`, 1–365).
- API keys (`mj_` prefix) are stored as digests plus a display
  prefix, can be scoped (`read` / `run` / `write` / `admin`), and
  revocation takes effect immediately. Unscoped and pre-existing keys
  are treated as full-access for compatibility — reissue with an
  explicit scope to restrict them.
- Login failures are counted per email + source IP pair (default: 5
  failures in 15 minutes locks for 15 minutes) and locked attempts
  are rejected with `429 LOGIN_LOCKED`. Unknown accounts behave the
  same as known ones.
- Session management and password change are cookie-session-only;
  API keys cannot perform them. Changing the password revokes all
  other sessions.
- Optional TOTP two-factor authentication (RFC 6238), off by
  default, with one-time recovery codes stored as SHA-256 hashes.
  The TOTP secret lives only in `auth.json` — treat that file as
  secret.
- Invitation tokens are stored as digests and expire after 7 days;
  in production they are delivered only through the mail adapter,
  which is off unless explicitly configured.

## Authorization

- Workspace APIs always require login. With `AUTH_REQUIRED=true`,
  execution endpoints (`POST /api/run`, `POST /api/ask`) also reject
  unauthenticated calls.
- Roles are owner / editor / viewer. Saving recipes requires editor
  or above; deletion and workspace management are owner-only.
  Backup/restore, the audit log, webhook triggers and schedules are
  owner-only regardless of `AUTH_REQUIRED`.
- Secrets (tokens, passwords) are never written to the audit log,
  responses, or run history.

## Rate limits

- Execution APIs: 60/minute per IP. Authentication endpoints:
  20/minute. API keys can carry their own per-minute limit. Excess
  returns 429 with `retryAfterSeconds` / `Retry-After`.

## External connections

Everything outbound is off by default and opt-in only:

- **LLM**: only with `MOJULE_LLM_ENABLED=true` and an API key, to
  the explicitly configured endpoints. Keys never appear in logs,
  responses, or history.
- **Marketplace catalog**: only with an explicit catalog URL and
  allowed domain. Entries are strictly validated; external module
  code is never fetched or executed.
- **Run-result webhook notifications**: only with an explicit URL.
  Bodies contain no input, output, tokens or API keys, and SSRF
  protections apply (http/https only, no credentialed URLs, private
  / loopback / reserved destinations rejected, DNS results fully
  validated and pinned, standard ports only, no redirects).
- **External data fetching** (`knowledge.fetch`): only to domains
  explicitly allowed in `MOJULE_FETCH_ALLOWED_HOSTS`, with the same
  SSRF protections, response-size limits, timeouts, and text-only
  responses.
- `MOJULE_FETCH_ALLOW_PRIVATE` / `MOJULE_NOTIFY_ALLOW_PRIVATE` are
  for development and testing only — never enable them in
  production.

## Data handling

- Runtime data is JSON files under `data/`; `auth.json` contains
  password hashes, session digests and TOTP secrets and must be
  treated as secret.
- Run history is pruned by the retention policy (default: latest 100
  entries, no time limit).
- `data/` and `.env` are excluded by both `.gitignore` and
  `.dockerignore` (pinned by `test/security.mjs`). The Docker image
  runs as a non-root user (`USER node`).

## Reporting a vulnerability

Please contact the maintainer directly instead of opening a public
issue. Reproduction steps and the affected scope (endpoint, whether
`AUTH_REQUIRED` was on) help a lot.
