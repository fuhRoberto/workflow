# Workflow — CLAUDE.md

## Stack
- React 19 + Vite 6 + TypeScript
- Tailwind CSS v4 (`@import "tailwindcss"` — pas de config file)
- React Router v7
- Cloudflare Pages + Pages Functions (API dans `functions/`)
- Cloudflare D1 (SQLite) — binding `DB`
- Auth : Cloudflare Access (externe, aucun code)
- Tests : Vitest + Testing Library + Playwright (E2E)

## Scripts
```
npm run dev          # Frontend Vite (hot reload)
npm run build        # Build prod → dist/
npm run test         # Tests unitaires (run once)
npm run cf:dev       # Stack complète locale (Workers + D1)
npm run db:migrate:local   # Appliquer migrations D1 en local
```

## Structure
```
src/
  components/layout/   # Sidebar, navigation
  pages/               # HabitsPage, KanbanPage, AgendaPage
  types/index.ts       # Types partagés
  test/setup.ts        # Setup vitest
functions/api/         # Cloudflare Pages Functions (API routes)
migrations/            # SQL migrations D1
```

## Conventions
- Composants : PascalCase, fichiers `.tsx`
- Pas de `any` TypeScript
- Chaque colonne Kanban : `idea | todo | in_progress | done | archived`
- Dates : `YYYY-MM-DD` (SQLite TEXT), datetimes : ISO 8601

## Workflow phases
- Phase 1 : Setup ✅
- Phase 2 : Habit Tracker (tests Vitest → implémentation → /code-review)
- Phase 3 : Kanban 5 colonnes
- Phase 4 : Agenda
- Phase 5 : E2E + déploiement Cloudflare Pages
