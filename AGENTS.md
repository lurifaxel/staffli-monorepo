# AGENTS.md

## Repo overview
- Monorepo managed by pnpm workspaces.
- Apps live in `apps/`:
  - `staffli-backend`: Hono API with Drizzle + drizzle-zod.
  - `staffli-web`: React + Vite frontend.
  - `staffli-pdf-api`: FastAPI + Modal service for PDF generation.
- Shared packages live in `packages/` (eslint config, shared code).

## Setup and common commands (run from repo root)
```sh
pnpm i
pnpm run dev
pnpm run lint
pnpm run test
pnpm run build
```

## App-specific notes
### staffli-pdf-api (Python + Modal)
- Read `apps/staffli-pdf-api/README.md` for local setup and Modal usage.
- Local run: `python apps/staffli-pdf-api/src/pdf_service.py`
- Deploy: `modal deploy apps/staffli-pdf-api/src/pdf_api.py`

## Conventions
- Prefer repo-wide tooling from the root `package.json`.
- Keep changes scoped to the app or package you are working on.
- Avoid touching generated files or `node_modules/`.
