# Browser automation

Next.js (App Router) + React + Tailwind CSS v4 + shadcn/ui, written in TypeScript. A visual workflow editor for browser automation: build a flow on a shared canvas, run it as a Trigger.dev task, and drive a Browserbase browser session.

## Getting started

Requirements: Node.js 20.9+, npm and Docker (with Compose).

```bash
npm install            # also installs the Husky git hooks via the "prepare" script
cp .env.example .env.local   # then fill in the keys (see Environment variables below)
npm run db:up          # start Postgres in Docker and wait until it is healthy
npm run db:migrate     # apply migrations in lib/db/migrations/
npm run dev            # http://localhost:3000
```

## Environment variables

Set these in `.env.local` (template: [.env.example](.env.example)). Never commit real keys.

| Variable                                                                           | Used for                                                                                                    |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_CLERK_*_URL` | Clerk auth and organizations                                                                                |
| `DATABASE_URL`                                                                     | Postgres connection                                                                                         |
| `TRIGGER_SECRET_KEY`                                                               | Triggering runs and minting the realtime run token (Development key)                                        |
| `NEXT_PUBLIC_LIVEBLOCKS_PUBLIC_KEY`, `LIVEBLOCKS_SECRET_KEY`                       | Realtime canvas (rooms, presence, cursors)                                                                  |
| `BROWSERBASE_API_KEY`                                                              | Browser sessions and the LLM gateway used by browser steps. Read by the run task; not in `.env.example` yet |
| `RESEND_API_KEY`                                                                   | Sending email ([Resend](https://resend.com)). Not used by any node yet; not in `.env.example` yet           |

## Database

PostgreSQL 17 runs in Docker ([docker-compose.yml](docker-compose.yml)) and is accessed with [Drizzle ORM](https://orm.drizzle.team).

- Connection: `DATABASE_URL` in `.env.local` (see `.env.example`). The dev credentials are local only and the port is bound to `127.0.0.1`.
- Host port is `5433`. To change it, set `POSTGRES_PORT` in your shell (or a `.env` file, which Compose reads; it does not read `.env.local`) and update `DATABASE_URL` to match.
- Tables go in `lib/db/schema.ts`. After editing, run `npm run db:generate`, review the SQL in `lib/db/migrations/`, then `npm run db:migrate`. Commit the `lib/db/migrations/` folder. `npm run db:push` syncs the schema without writing a migration file; use it for throwaway experiments only.
- Query from server code only:

  ```ts
  import { db } from "@/lib/db"
  ```

- `npm run db:down` stops the database and keeps the data. `docker compose down -v` also **deletes** it.

## Workflows

Workflows belong to the active Clerk organization. The sidebar lists them, creates new ones and highlights the one that is open.

| Route             | Shows                                    |
| ----------------- | ---------------------------------------- |
| `/`               | "No workflow selected" empty state       |
| `/workflows/[id]` | Editor: Canvas, Logs and a right sidebar |

`/workflows/[id]` loads the workflow by ID and the active organization, calls `notFound()` when there is no match, and opens a Liveblocks room (room ID = workflow ID, access limited to the organization).

### Editor

- **Canvas**: a React Flow graph synced live between collaborators through Liveblocks (presence, cursors, avatars). Every workflow starts with one `Start` trigger node. Nodes list their filled-in fields and reflect the latest run.
- **Right sidebar**: a header with the actions menu (delete) and the **Run** button, plus two tabs. **Toolbar** adds nodes to the canvas. **Editor** edits the selected node's fields.
- **Logs**: below the canvas. Lists the last 24 hours of runs, newest first, each with its steps and how long they took. A running step spins, a failed one is red and one that never ran is dimmed. Click a step to select it and see its output as JSON, or its error if it failed, beside the list; click it again to deselect.

### Nodes

Node types are declared in [features/workflows/nodes/node-registry.ts](features/workflows/nodes/node-registry.ts): label, icon, editable `fields` and the `outputs` the node produces. Executors sit next to it in `node-executors.ts` (one per action node, e.g. `open-url.ts`). To add a node, add a registry entry and an executor.

| Node       | Field       | Does                                                               | Outputs                               |
| ---------- | ----------- | ------------------------------------------------------------------ | ------------------------------------- |
| `Start`    | none        | Trigger; every workflow has one                                    | none                                  |
| `Open URL` | URL         | Loads a page                                                       | `url`, `title`                        |
| `Act`      | Instruction | One action on the page (click, type, scroll)                       | `success`, `message`, `url`           |
| `Extract`  | Instruction | Reads the described data off the page                              | `result`                              |
| `Observe`  | Instruction | Finds actionable elements                                          | `matches` (`selector`, `description`) |
| `Agent`    | Instruction | Multi-step task: decides and performs one step at a time, up to 10 | `success`, `message`, `completed`     |

`Act`, `Extract`, `Observe` and `Agent` use [Stagehand](https://docs.stagehand.dev) with a model served through Browserbase's Model Gateway. An `Act` or `Agent` step that returns `success: false` still shows as done; a later node can read the value. Stagehand v4 has no built-in agent, so `Agent` is our own loop in [agent.ts](features/workflows/nodes/agent.ts).

`Agent` chooses actions and URLs based on page content, so a hostile page could try to steer it. Don't point it at untrusted sites while the session can reach anything sensitive.

**Send email is not available yet.** [send-email.ts](features/workflows/nodes/send-email.ts) sends an email through Resend (`to`, `subject`, `body` as HTML; returns `id`), but it has no registry entry or executor, so you cannot add it to a workflow. It sends from `onboarding@resend.dev`, a sandbox address that only delivers to your own Resend account's email; to reach anyone else, verify a domain and change `from`.

### Passing data between nodes

A field can reference the output of any node upstream of it with `{{ <nodeId>.<path> }}`. In the Editor tab, the **Connections** chips list every upstream output; click one to insert its token into the last focused field. At run time [features/workflows/lib/interpolate.ts](features/workflows/lib/interpolate.ts) replaces each token with the value from that node's output. A token that points at nothing becomes an empty string, and an object or array is inserted as JSON.

### Running

**Run** validates the graph in the browser ([validate-graph.ts](features/workflows/lib/validate-graph.ts): exactly one Start, at least one edge, no cycles). The `runWorkflowAction` server action then re-validates, saves the graph to `workflows.graph` and triggers the `run-workflow` Trigger.dev task. The task loads the saved graph, runs the connected nodes in dependency order (topological sort) and keeps one Browserbase session open for the whole run.

A failed run is retried (up to 3 attempts, see `retries` in [trigger.config.ts](trigger.config.ts)) from the first node, so clicks and form submissions can happen more than once.

### Live run status

The task publishes each node's status (`pending`, `running`, `done`, `failed`) to the run's metadata. The page mints a read-only Trigger.dev public token scoped to the `workflow:<id>` tag (valid for 1 hour; reload the page after that), and [workflow-runs-provider.tsx](features/workflows/components/workflow-runs-provider.tsx) subscribes to the matching runs. On the canvas, the running node shows a spinner and a blue border, and a failed node shows a red border. Only the latest run is shown.

Files in `app/(dashboard)/workflows/[id]/`:

- `page.tsx`: authenticates, loads the workflow, creates the room and renders `WorkflowShell`
- `loading.tsx`: spinner
- `error.tsx`: error state with a "Try again" button
- `not-found.tsx`: "Workflow not found" state

## Background tasks

Background tasks run on [Trigger.dev](https://trigger.dev). Config is in [trigger.config.ts](trigger.config.ts). The workflow runner is [features/workflows/tasks/run-workflow.ts](features/workflows/tasks/run-workflow.ts); [trigger/example.ts](trigger/example.ts) is the starter sample.

```bash
npx trigger.dev@4.9.3 login   # once per machine
npx trigger.dev@4.9.3 dev     # local worker; keep it running next to npm run dev
```

`trigger.config.ts` scans `features/workflows/tasks/` for `run-workflow` and builds with the `react-server` condition, which the task needs to import the `server-only` database client. Restart the worker after changing `dirs` or `build`.

Keep the CLI version, `@trigger.dev/sdk` and the Trigger.dev extensions package in step. The app needs a Development `TRIGGER_SECRET_KEY` in `.env.local` to trigger runs, and the task needs `BROWSERBASE_API_KEY` in its environment.

## Scripts

| Script                 | Description                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `npm run dev`          | Start the dev server                                                                              |
| `npm run build`        | Production build                                                                                  |
| `npm run start`        | Serve the production build                                                                        |
| `npm run lint`         | ESLint (`eslint-config-next`); currently crashes, typescript-eslint does not support TypeScript 7 |
| `npm run format`       | Format `**/*.{ts,tsx}` with Prettier                                                              |
| `npm run format:check` | Check formatting without writing (used by CI)                                                     |
| `npm run typecheck`    | `tsc --noEmit`                                                                                    |
| `npm run db:up`        | Start Postgres (Docker)                                                                           |
| `npm run db:down`      | Stop Postgres, keeping data                                                                       |
| `npm run db:generate`  | Create a SQL migration from the schema                                                            |
| `npm run db:migrate`   | Apply pending migrations                                                                          |
| `npm run db:push`      | Push the schema without a migration file                                                          |
| `npm run db:studio`    | Open Drizzle Studio                                                                               |
| `npm run trigger`      | Trigger.dev dev worker (runs `trigger.dev@latest`; pin 4.9.3 to match the SDK)                    |

## Project structure

```
app/                  Next.js routes, layout, global styles
app/api/liveblocks/   Liveblocks auth and user-lookup route handlers
components/           App components (theme-provider, ...)
components/ui/        shadcn/ui components
features/workflows/   components/, hooks/, lib/ (validate, interpolate), nodes/ (registry, executors),
                      tasks/ (Trigger.dev run task), actions.ts, data.ts
hooks/                React hooks
lib/                  Utilities (cn, Liveblocks and Resend server clients, ...)
lib/db/               Drizzle client, schema and migrations/
trigger/              Trigger.dev sample task
templates/            Reference copies of node-registry and right-sidebar
design/               UI mockups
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
- **Pre-commit**: the Husky `pre-commit` hook (`.husky/pre-commit`) formats staged `*.{ts,tsx}` files with Prettier through `lint-staged`, then type-checks the whole project. A type error blocks the commit.
- **CI**: `.github/workflows/ci.yml` runs `format:check` and `typecheck` on pushes to `main`/`master` and on pull requests. Run both locally before pushing.
- **Security**: `.github/workflows/security.yml` runs CodeQL, `npm audit` (prod deps, high+), dependency review (PRs) and Gitleaks on push, PRs and weekly. Dependabot (`.github/dependabot.yml`) opens PRs only for security fixes (npm and GitHub Actions); routine version bumps are off, so upgrade by hand when a bug requires it. Security-fix PRs need "Dependabot security updates" enabled in the repository settings.
- **Line endings**: `.gitattributes` forces LF so Prettier results match between Windows and CI.

## Editor setup (VS Code)

`.vscode/` is committed. It enables Prettier format-on-save, ESLint fix-on-save and the workspace TypeScript version. Install the recommended extensions when VS Code prompts (Prettier, ESLint, Tailwind CSS IntelliSense).
