@AGENTS.md

# Project guide

Next.js App Router + React + Tailwind CSS v4 + shadcn/ui, TypeScript, npm. See [README.md](README.md) for setup and structure.

## Commands

- `npm run dev` / `build` / `start`: Next.js
- `npm run lint`: ESLint
- `npm run format`: Prettier write (`**/*.{ts,tsx}`)
- `npm run format:check`: Prettier check (CI)
- `npm run typecheck`: `tsc --noEmit` (CI)
- `npm run db:up` / `db:down`: local Postgres via Docker Compose (host port 5433)
- `npm run db:generate` / `db:migrate` / `db:studio`: Drizzle. Schema in `lib/db/schema.ts`, client `db` from `@/lib/db` (server only), commit `drizzle/`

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

- Code lives in `features/workflows` (`components/`, `lib/`, `data.ts`, `actions.ts`); files under `app/(dashboard)/workflows/` stay thin.
- `/workflows/[id]` is a shell only: `page.tsx` passes the ID to `WorkflowShell` (placeholder Canvas, Logs, Inspector) without fetching. When adding the lookup, filter by both ID and the active `orgId`, and call `notFound()` on no match.
- `error.tsx` files take the `retry` prop (stable since Next.js 16.3).
- Sidebar links to a workflow go through `SidebarMenuButton asChild` + `Link`, with `isActive` derived from `usePathname()`.

## Commits

- Conventional Commits, enforced by commitlint via the Husky `commit-msg` hook: `type(scope): subject` with types such as `feat`, `fix`, `docs`, `refactor`, `test`, `chore`.
- Husky hooks install via the `prepare` script on `npm install`. Never bypass with `--no-verify`.
- Don't add AI/tool attribution to commit messages.
- There is no `pre-commit` hook and no `test` script yet.

## Editor

`.vscode/settings.json` sets Prettier as formatter with format-on-save and ESLint fix-on-save. Keep it in sync with `.prettierrc` and `eslint.config.mjs` when those change.
