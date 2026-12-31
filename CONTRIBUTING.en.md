# Contributing

[日本語](CONTRIBUTING.md) | [English](CONTRIBUTING.en.md)

This repository follows a unified development workflow. Work moves in one
direction: **Issue → branch → Pull Request → CI green → Rebase and merge**.
Direct pushes to `main` are not part of the workflow.

## Workflow

1. **Open an Issue first.** Every change starts as an Issue that states the
   problem or goal. Do not start implementation work without one.
2. **Branch from `main`** using `<type>/<issue-number>-<slug>`,
   for example `feat/12-add-glossary-module` or `fix/9-job-retry-409`.
3. **Commit in English Conventional Commits**:
   `feat:`, `fix:`, `docs:`, `test:`, `ci:`, `chore:`, `refactor:`.
   Keep each commit to one logical change.
4. **Open a Pull Request** against `main` and link the Issue with
   `Closes #<number>` so it closes automatically on merge.
5. **Wait for CI to go green.** A red CI is never merged around; fix the
   cause, do not weaken the check.
6. **Merge with "Rebase and merge"** to keep `main` history linear.

## Local development

```bash
pnpm install
pnpm dev        # development server with the Vite middleware
pnpm verify     # type check + tests + build + e2e (the CI gate)
```

- Node.js 20+ and pnpm 10 are required (`packageManager` is pinned in
  `package.json`). npm is not a supported path for this repository.
- Run `pnpm verify` before opening a Pull Request. It runs the same steps
  as CI, including the browser E2E suite when a Chromium binary is
  available (it skips cleanly when none is).

## Project-specific rules

- **API changes update the contract.** Any endpoint, request/response
  shape, or error-code change must update `server/openapi.ts` and the
  probes in `test/contract.mjs` in the same PR. The contract test fails if
  a documented operation has no probe, or a probe has no operation.
- **Authentication is a server-side guarantee.** Never rely on the UI to
  hide an operation the API would accept. When `AUTH_REQUIRED=true`,
  every execution path — including `POST /api/run` and `POST /api/ask` —
  must reject unauthenticated calls, and that behaviour stays pinned by
  the AUTH_REQUIRED suite in `test/contract.mjs`.
- **Runtime data never enters git or the Docker image.** Files under
  `data/` (recipes, run history, `auth.json` with password hashes and
  session digests) are local state. `.gitignore` and `.dockerignore` must
  keep covering `data/` and `.env`; `test/security.mjs` pins this.
- **Secrets stay out of the repository.** API keys and tokens belong in
  `.env` (see `.env.example`) or the deployment environment — never in
  source, tests, fixtures, or documentation examples with real values.
- **Storage formats are a compatibility surface.** The JSON shapes under
  `data/` are read by existing deployments; change them only with a
  migration note in `CHANGELOG.md`.

## Dependencies

- `pnpm-lock.yaml` is the lockfile of record. CI installs with
  `pnpm install --frozen-lockfile` and audits the locked tree with
  `pnpm audit --audit-level high`.
- Dependabot proposes weekly updates: minor/patch updates are grouped
  into one PR per ecosystem, major updates arrive as separate PRs and
  are reviewed one by one.
- To update manually, run `pnpm update` (or `pnpm add <pkg>@<version>`
  for a major bump), commit `package.json` and `pnpm-lock.yaml`
  together, and run `pnpm verify`.
- To roll back a dependency update, revert the update commit (both
  `package.json` and `pnpm-lock.yaml`) and reinstall with
  `pnpm install --frozen-lockfile`.

## Comments and documentation

- Source comments are written in Japanese, with a banner header per file
  and emoji markers matched to each comment's subject (for example 🔐 for
  authentication, ⚠️ for pitfalls). Commit subjects stay in English.
- The README, CONTRIBUTING and SECURITY are bilingual: Japanese in
  `README.md` / `CONTRIBUTING.md` / `SECURITY.md` (canonical),
  English in `README.en.md` / `CONTRIBUTING.en.md` /
  `SECURITY.en.md`, with a language
  switcher at the top of
  each. Keep both sides in step when you change one. Other project
  documents are written in Japanese. Design decisions are recorded in
  `DESIGN.md` as they are made, not reconstructed later.
