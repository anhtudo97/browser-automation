@AGENTS.md

# Project guide

Next.js App Router + React + Tailwind CSS v4 + shadcn/ui, TypeScript, npm. See [README.md](README.md) for setup and structure.

## Commands

- `npm run dev` / `build` / `start`: Next.js
- `npm run lint`: ESLint (currently crashes before linting: typescript-eslint does not support TypeScript 7)
- `npm run format`: Prettier write (`**/*.{ts,tsx}`)
- `npm run format:check`: Prettier check (CI)
- `npm run typecheck`: `tsc --noEmit` (CI)
- `npm run db:up` / `db:down`: local Postgres via Docker Compose (host port 5433)
- `npm run db:generate` / `db:migrate` / `db:studio`: Drizzle. Schema in `lib/db/schema.ts`, client `db` from `@/lib/db` (server only), commit `lib/db/migrations/` (the `drizzle/` folder at the root is not the output dir). `db:push` skips migration files; don't use it for changes that ship.
- `npm run trigger`: Trigger.dev dev worker. It runs `trigger.dev@latest`; the SDK is pinned to 4.9.3, so prefer `npx trigger.dev@4.9.3 dev`.

Before finishing a change, run `npm run format:check` and `npm run typecheck`. Both must pass; CI runs them on every PR.

## Conventions

- Prettier config is in `.prettierrc`: no semicolons, double quotes, LF, Tailwind class sorting (`cn`, `cva`). Don't hand-format; run `npm run format`.
- Use the `@/*` import alias (e.g. `@/components/ui/button`).
- shadcn/ui components live in `components/ui`; add new ones with `npx shadcn@latest add <name>`. Use `cn` from `lib/utils.ts` for class merging.
- Package manager is npm. Keep `package-lock.json` committed; don't introduce other lockfiles.
- Line endings are LF (`.gitattributes`). Don't commit CRLF.

## Authentication

- `proxy.ts` keeps `clerkMiddleware()` bare; it no longer decides which routes need auth. `createRouteMatcher` is deprecated in `@clerk/nextjs` 7 — don't add it back.
- Protect each page, Route Handler, and Server Action individually with `await auth.protect()` (redirects to sign-in from a page, returns `401` from a Server Action, `404` from a Route Handler). `/sign-in`, `/sign-up` and the `/organizations` choose-organization task page are intentionally left unprotected.
- A layout-level check is an addition, never a substitute — Next.js doesn't always re-render a layout when the page under it changes.

## Workflows feature

- Code lives in `features/workflows` (`components/`, `hooks/`, `lib/`, `nodes/`, `tasks/`, `data.ts`, `actions.ts`); files under `app/(dashboard)/workflows/` stay thin.
- `/workflows/[id]` `page.tsx` reads `orgId` from `auth()` (it should use `auth.protect()` per Authentication below; signed-out visitors currently get a 404), loads the workflow with `getWorkflow(orgId, id)` (always filter by both ID and the active `orgId`), calls `notFound()` on no match, then creates the Liveblocks room, mints a Trigger.dev public token and renders `WorkflowShell` inside `Room` > `ReactFlowProvider` > `WorkflowRunsProvider`. The room ID is the workflow ID and access is granted to the org group; `deleteWorkflowAction` also deletes the room. The Logs panel is `components/console-panel.tsx` (owns the step selection, keyed by run id + node id) around `components/logs-panel.tsx` (the runs list) and `components/inspector-panel.tsx` (the selected step's output or error).
- The canvas is a React Flow graph synced through Liveblocks (`useLiveblocksFlow`). The live copy is in the room; `workflows.graph` (jsonb) is only the snapshot saved by the Run action for the server to read.
- Node types live in `nodes/node-registry.ts` (`nodeRegistry`: fields, outputs, kind, icon). Add a node with a registry entry plus an executor in `nodes/node-executors.ts` (the `satisfies Record<ActionNodeType, NodeExecutor>` check enforces one per action node). Node data must stay plain JSON since it syncs through Liveblocks.
- Run flow: `RunButton` pre-flights with `validateGraph` (`lib/validate-graph.ts`), then `runWorkflowAction` re-validates in `saveWorkflowGraph`, saves, and triggers the `run-workflow` task (`tasks/run-workflow.ts`). The task topologically sorts the connected nodes and shares one Browserbase/Stagehand session across steps (needs `BROWSERBASE_API_KEY`, which `.env.example` lacks).
- `trigger.config.ts` scans `./features/workflows/tasks` and sets `build.conditions: ["react-server"]` (the task imports the `server-only` db client); restart the worker after changing either. Its `retries` default (3 attempts) replays a failed run from the first node, including browser actions.
- Stagehand is v4: there is no `agent()`, and `act`/`extract`/`observe` return `{ data, metadata }`. `nodes/agent.ts` is our own step-limited loop over `extract` + `act`.
- Email: `nodes/send-email.ts` (client in `lib/resend.ts`) is not in `nodeRegistry` or `nodeExecutors` yet. Mind when wiring it: `lib/resend.ts` constructs the client at import and throws without `RESEND_API_KEY` (`.env.example` lacks it), so importing it from the executors would break every run, not only email steps; run retries would send the email again (no idempotency key); `body` is sent as HTML, so interpolated page content goes in unescaped.
- `zod` is pinned to the exact version Stagehand depends on (4.6.6). A different version installs a second copy and passing a schema to `extract` stops type-checking; bump both together.
- Run data: the task publishes `RunStep[]` (node id, type, title, status, duration, output, error) to run metadata under `steps` (call `metadata.flush()` after `running` and `failed`, or the state is lost) and returns it as output. Publish through `lib/cap-run-steps.ts`: metadata over 256KB is rejected without an error in the task, so only the run output holds complete step outputs. Runs are tagged `workflow:<id>`; `components/workflow-runs-provider.tsx` holds the one realtime subscription (24h lookback), read it with `useWorkflowRuns()` / `useLatestRunSteps()` instead of subscribing again. Nodes without an executor (`Start`) are marked `done` with no duration.
- Data passthrough: fields hold `{{ <nodeId>.<path> }}` tokens. The Editor tab's Connections chips come from `hooks/use-upstream-connections.ts` (all ancestors, not just direct parents), and `lib/interpolate.ts` resolves tokens at run time from each node's returned output. Keep a node's `outputs` in the registry in step with what its executor returns.
- `error.tsx` files take the `retry` prop (stable since Next.js 16.3).
- Sidebar links to a workflow go through `SidebarMenuButton asChild` + `Link`, with `isActive` derived from `usePathname()`.

## Commits

- Conventional Commits, enforced by commitlint via the Husky `commit-msg` hook: `type(scope): subject` with types such as `feat`, `fix`, `docs`, `refactor`, `test`, `chore`.
- Husky hooks install via the `prepare` script on `npm install`. Never bypass with `--no-verify`.
- Don't add AI/tool attribution to commit messages.
- The Husky `pre-commit` hook runs `lint-staged` (Prettier write on staged `*.{ts,tsx}`, config in `package.json`), then `npm run typecheck` on the whole project. There is no `test` script yet.

## Editor

`.vscode/settings.json` sets Prettier as formatter with format-on-save and ESLint fix-on-save. Keep it in sync with `.prettierrc` and `eslint.config.mjs` when those change.
