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

## État actuel — Phase 5 complète

### Habitudes
- CRUD, streaks, stats 7j/30j, calendrier, notifications navigateur
- Icônes Lucide par habitude (picker 20 presets, stocké comme nom string)
- Statistiques globales : taux aujourd'hui, moyenne 30j, meilleure série, record
- Desktop : popup calendar à droite de la carte (flèche ◂, toggle mois/année)
- Vue année : heatmap GitHub-style 53×7 jours, 400j de logs fetched
- Mobile : expand in-place conservé

### Kanban
- 5 colonnes toujours visibles (dont Archivé sans toggle)
- Drag full-card (PointerSensor, mobile-compatible), plus de grip handle
- Tags : chip input, badges colorés sur les cartes, filtre par tag dans toolbar
- Dropdowns custom (priority, colonne) remplacent les `<select>` natifs
- Sous-tâches : inline quick-add par carte, checkbox done/todo
- Tags stockés JSON en D1, subtasks = tasks avec `parent_task_id`

### Agenda
- Vue semaine : grille temporelle 1px/min, blocs positionnés absolument par start_at + height par duration_minutes
- Formulaire : toggle durée-minutes / heure-de-fin (calcule duration_minutes)
- Color picker (12 couleurs preset), blocs colorés en conséquence
- Vue mois : inchangée + dots colorés

### Infra
- Migration D1 `0002_phase5.sql` : colonnes icon, tags, parent_task_id, color
- 47 tests Vitest passants
- Déployé : https://workflow-6t2.pages.dev
