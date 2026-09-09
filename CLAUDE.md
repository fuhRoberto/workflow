# CLAUDE.md — workflow

Personal productivity app: habit tracker + Kanban board. Single user, French UI, dark theme only.
Global behavioral guidelines (`~/.claude/CLAUDE.md`) apply — this file only adds project specifics.

## Commands

| Task | Command |
|------|---------|
| Frontend only, no API (:5173) | `npm run dev` |
| Full stack + D1 (:8788, Vite proxies `/api` here) | `npm run db:migrate:local` then `npm run cf:dev` |
| Unit tests (Vitest) | `npm test` |
| Typecheck + prod build | `npm run build` |
| Deploy | push `master` → Cloudflare Pages auto-deploy |

`npm run build` (`tsc -b && vite build`) is the real check for anything touching types, CSS,
or assets — the unit suite only covers `src/habits/streakUtils` and `src/kanban/kanbanUtils`.

## Architecture

- **Frontend**: React 19, Vite 6, TS, Tailwind v4. Router is **HashRouter**, not Browser. Drag-drop is `@dnd-kit`.
- **API**: Cloudflare Pages Functions under `functions/api/`. File-based routing — the
  `onRequestGet/Post/Put/Delete/Patch` exports ARE the entry points. `knip`/`ts-prune` wrongly
  report them (and the files) as unused; do not delete.
- **DB**: Cloudflare D1 (SQLite). `migrations/` is **append-only** — never edit a past migration, add a new one.
- Shared helpers: frontend in `src/lib/api.ts`, API-side in `functions/api/_utils.ts`. Kept
  separate on purpose (browser vs Workers runtime).

## Conventions

- Commits: Conventional Commits, lowercase imperative (`feat(ui):`, `fix(ui):`, `refactor:`, `chore:`). History is direct-to-`master`.
- **Dark theme only** — light mode was removed deliberately (522f6f6). Don't reintroduce theme switching.
- Dates are UTC everywhere (`todayUTC()`); weeks start Monday (`weekStart()`).
- Desktop vs mobile via `isDesktop()` = `matchMedia('(pointer: fine)')`: native `<input type=date>`
  on mobile, custom picker on desktop; right-click context menus are desktop-only.
- Mutations: optimistic UI, then reload-on-error rollback.
- List ordering: fractional positions, 1000-spaced, midpoint insert (`kanbanUtils.ts`).
- `tailwindcss` dep is required (`@import "tailwindcss"` in `index.css`); `depcheck` false-positives it.

## Known state — deliberate, don't "fix"

- `tests/e2e/*.spec.ts` (Playwright) are **stale**: they target removed UI (`Ajouter` button,
  `dark` class, drag handles, card-level stat lines). Need a rewrite, not trust. Unit tests are current.
- `notes` table (migration 0003), `custom` frequency, habit `custom_days`/`reminder_time`:
  vestigial, still carried by DB + API, unused by the frontend.
- README "Stats globales" section describes a panel that no longer exists.
- No CI — deploy is Cloudflare's native Git integration.

## Agent skills

### Issue tracker

Markdown under `.scratch/<feature-slug>/` — this repo does not use GitHub Issues. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: `CONTEXT.md` + `docs/adr/` at the repo root (created lazily by `domain-modeling`). See `docs/agents/domain.md`.
