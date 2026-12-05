# browser-automation

Next.js (App Router) + React + Tailwind CSS v4 + shadcn/ui, written in TypeScript.

## Getting started

Requirements: Node.js 20.9+, npm and Docker (with Compose).

```bash
npm install            # also installs the Husky git hooks via the "prepare" script
cp .env.example .env.local   # then fill in the Clerk keys; if you already have .env.local, just add DATABASE_URL
npm run db:up          # start Postgres in Docker and wait until it is healthy
npm run db:migrate     # apply migrations in drizzle/
npm run dev            # http://localhost:3000
```

## Database

PostgreSQL 17 runs in Docker ([docker-compose.yml](docker-compose.yml)) and is accessed with [Drizzle ORM](https://orm.drizzle.team).

- Connection: `DATABASE_URL` in `.env.local` (see `.env.example`). The dev credentials are local only and the port is bound to `127.0.0.1`.
- Host port is `5433`. To change it, set `POSTGRES_PORT` in your shell (or a `.env` file, which Compose reads; it does not read `.env.local`) and update `DATABASE_URL` to match.
- Tables go in `lib/db/schema.ts`. After editing, run `npm run db:generate`, review the SQL in `drizzle/`, then `npm run db:migrate`. Commit the `drizzle/` folder.
- Query from server code only:

  ```ts
  import { db } from "@/lib/db"
  ```

- `npm run db:down` stops the database and keeps the data. `docker compose down -v` also **deletes** it.

## Workflows

Workflows belong to the active Clerk organization. The sidebar lists them, creates new ones and highlights the one that is open.

| Route             | Shows                                                           |
| ----------------- | --------------------------------------------------------------- |
| `/`               | "No workflow selected" empty state                              |
| `/workflows/[id]` | Editor shell with resizable Canvas, Logs and Inspector sections |

The editor sections are placeholders. `/workflows/[id]` does not load the workflow from the database yet, so it renders the same shell for any ID.

Files in `app/(dashboard)/workflows/[id]/`:

- `page.tsx`: reads the ID from the URL and passes it to `WorkflowShell`
- `loading.tsx`: spinner
- `error.tsx`: error state with a "Try again" button
- `not-found.tsx`: "Workflow not found" state, shown only when the route calls `notFound()` (nothing does yet)

## Background tasks

Background tasks run on [Trigger.dev](https://trigger.dev). Config is in [trigger.config.ts](trigger.config.ts) and tasks live in `src/trigger/`.

```bash
npx trigger.dev@4.9.3 login   # once per machine
npx trigger.dev@4.9.3 dev     # local worker; keep it running next to npm run dev
```

Keep the CLI version, `@trigger.dev/sdk` and `@trigger.dev/build` in step. Nothing in the app triggers a task yet; doing so needs a Development `TRIGGER_SECRET_KEY` in `.env.local`.

## Scripts

| Script                 | Description                                  |
| ---------------------- | -------------------------------------------- |
| `npm run dev`          | Start the dev server                         |
| `npm run build`        | Production build                             |
| `npm run start`        | Serve the production build                   |
| `npm run lint`         | ESLint (`eslint-config-next`)                |
| `npm run format`       | Format `**/*.{ts,tsx}` with Prettier         |
| `npm run format:check` | Check formatting without writing (used by CI) |
| `npm run typecheck`    | `tsc --noEmit`                               |
| `npm run db:up`        | Start Postgres (Docker)                      |
| `npm run db:down`      | Stop Postgres, keeping data                  |
| `npm run db:generate`  | Create a SQL migration from the schema       |
| `npm run db:migrate`   | Apply pending migrations                     |
| `npm run db:studio`    | Open Drizzle Studio                          |

## Project structure

```
app/            Next.js routes, layout, global styles
components/     App components (theme-provider, ...)
components/ui/  shadcn/ui components
features/       Feature code (workflows: components, server actions, data access)
hooks/          React hooks
lib/            Utilities (e.g. cn)
lib/db/         Drizzle client and schema
drizzle/        Generated SQL migrations
```

Path alias: `@/*` maps to the project root.

## shadcn/ui

Add components:

```bash
npx shadcn@latest add button
```

Components are placed in `components/ui`. Use them like this:

```tsx
import { Button } from "@/components/ui/button"
```

## Code quality

- **Prettier**: config in `.prettierrc` (no semicolons, double quotes, LF line endings, Tailwind class sorting).
- **Commit messages**: [Conventional Commits](https://www.conventionalcommits.org/), enforced by commitlint through the Husky `commit-msg` hook (`.husky/commit-msg`, `commitlint.config.js`). Example: `feat: add login page`.
- **CI**: `.github/workflows/ci.yml` runs `format:check` and `typecheck` on pushes to `main`/`master` and on pull requests. Run both locally before pushing.
- **Security**: `.github/workflows/security.yml` runs CodeQL, `npm audit` (prod deps, high+), dependency review (PRs) and Gitleaks on push, PRs and weekly. Dependabot (`.github/dependabot.yml`) opens PRs only for security fixes (npm and GitHub Actions); routine version bumps are off, so upgrade by hand when a bug requires it. Security-fix PRs need "Dependabot security updates" enabled in the repository settings.
- **Line endings**: `.gitattributes` forces LF so Prettier results match between Windows and CI.

## Editor setup (VS Code)

`.vscode/` is committed. It enables Prettier format-on-save, ESLint fix-on-save and the workspace TypeScript version. Install the recommended extensions when VS Code prompts (Prettier, ESLint, Tailwind CSS IntelliSense).
