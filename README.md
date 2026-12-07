# The staffli monorepo

Staffli Monorepo contains the web client and backend services for Staffli's coloring-book
workflow. It brings the applications and shared TypeScript packages into one pnpm workspace.

## How it works

The React and Vite client calls the Hono API for backend operations. The API uses Drizzle for
database access, Zod schemas for validation, and background tasks for work such as image and
PDF generation and order processing. Shared packages provide UI components, common types and
validators, and TypeScript and ESLint configuration. A Python PDF API is also included.

## Project layout

- `apps/staffli-web/`: React client built with Vite and TanStack Router.
- `apps/staffli-backend/`: Hono API, Drizzle database access, and background tasks.
- `apps/staffli-pdf-api/`: Python service for PDF operations.
- `packages/`: shared UI, validation, and development configuration.

All pnpm commands run from the repository root.

## Local Setup

### Install dependencies

```sh
pnpm i
```

### Start Apps

```sh
pnpm run dev
```

Visit [http://localhost:5173](http://localhost:5173)

All requests to `/api` will be proxied to the hono server running on [http://localhost:3000](http://localhost:3000)

## Tasks

### Lint

```sh
pnpm run lint
```

### Test

```sh
pnpm run test
```

### Build

```sh
pnpm run build
```

## Copyright and use

Copyright © 2026 Axel Norell. All rights reserved. This repository is shared publicly for viewing and evaluation. No permission is granted to use, copy, modify, distribute, or create derivative works from its contents.
