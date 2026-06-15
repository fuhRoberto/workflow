# Workflow — CLAUDE.md

## Stack
- React 19 + Vite 6 + TypeScript
- Tailwind CSS v4 (`@import "tailwindcss"` — pas de config file, dark mode via `@custom-variant dark`)
- React Router v7
- Cloudflare Pages + Pages Functions (API dans `functions/`)
- Cloudflare D1 (SQLite) — binding `DB`, database `workflow-db` (ID: `ddb28677-fbb4-478d-984f-9b4354f1eb83`)
- Auth : Cloudflare Access (externe, aucun code)
- Tests : Vitest + Testing Library (47 tests)

## Scripts
```
npm run dev               # Frontend Vite (hot reload)
npm run build             # Build prod → dist/
npm run test              # Tests unitaires (run once)
npm run cf:dev            # Stack complète locale (Workers + D1)
npm run db:migrate:local  # Appliquer migrations D1 en local
```

## Déploiement
```
npm run build && npx wrangler pages deploy dist --project-name workflow --branch master
```
Auto-deploy GitHub → Cloudflare Pages actif (délai ~2 min après push).

## Structure
```
src/
  components/layout/   # Sidebar (nav + dark mode toggle)
  context/             # ThemeContext (dark mode, localStorage)
  pages/               # HabitsPage, KanbanPage, AgendaPage
  habits/              # streakUtils.ts + tests
  agenda/              # agendaUtils.ts + tests
  types/index.ts       # Types partagés
  test/setup.ts        # Setup vitest
functions/api/
  habits.ts                   # GET /api/habits, POST
  habits/[id].ts              # PUT, DELETE
  habits/[id]/logs.ts         # POST log
  habits/[id]/logs/[date].ts  # DELETE log
  tasks.ts                    # GET /api/tasks, POST
  tasks/[id].ts               # PUT, DELETE
  events.ts                   # GET /api/events, POST
  events/[id].ts              # PUT, DELETE
migrations/            # SQL migrations D1
```

## Conventions
- Composants : PascalCase, fichiers `.tsx`
- Pas de `any` TypeScript
- Kanban colonnes : `idea | todo | in_progress | done | archived`
- Dates : `YYYY-MM-DD` (SQLite TEXT), datetimes : ISO 8601 UTC
- Dark mode : classe `.dark` sur `<html>`, toggle via `useTheme()`
- Couleurs dark : zinc-900/950 bg, zinc-50/100/200 text, zinc-700/800 borders

## État actuel — toutes phases complètes
- Habit Tracker : CRUD, streaks, stats 7j/30j, calendrier, notifications navigateur
- Kanban : 5 colonnes, drag-and-drop (dnd-kit), priorités, filtre, archivage
- Agenda : vue semaine + mois, CRUD événements, badge today dans sidebar
- Dark mode : toggle persisté localStorage, couvre toutes les pages
- Déployé : https://workflow-6t2.pages.dev
