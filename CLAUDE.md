# Workflow — CLAUDE.md

## Stack
- React 19 + Vite 6 + TypeScript
- Tailwind CSS v4 (`@import "tailwindcss"` — pas de config file, dark mode via `@custom-variant dark`)
- React Router v7
- Cloudflare Pages + Pages Functions (API dans `functions/`)
- Cloudflare D1 (SQLite) — binding `DB`, database `workflow-db` (ID: `ddb28677-fbb4-478d-984f-9b4354f1eb83`)
- Auth : Cloudflare Access (externe, aucun code)
- Tests : Vitest + Testing Library

## Scripts
```
npm run dev               # Frontend Vite (hot reload)
npm run build             # Build prod → dist/
npm run test              # Tests unitaires (run once)
npm run cf:dev            # Stack complète locale (Workers + D1)
npm run db:migrate:local  # Appliquer migrations D1 en local
```

## Déploiement
Auto-deploy GitHub → Cloudflare Pages (~2 min après push).
Build command défini dans `wrangler.toml` → `[build] command = "npm run build"`.
Déployé : https://workflow-6t2.pages.dev

## Structure
```
src/
  components/layout/   # Sidebar (nav + dark mode toggle)
  components/TagInput.tsx
  context/             # ThemeContext (dark mode, localStorage)
  pages/               # HabitsPage, KanbanPage, NotesPage
  habits/              # streakUtils.ts + tests
  types/index.ts
  test/setup.ts
functions/api/
  habits.ts / habits/[id].ts / habits/[id]/logs.ts / habits/[id]/logs/[date].ts
  habits/reorder.ts
  tasks.ts / tasks/[id].ts
  notes.ts / notes/[id].ts
migrations/
```

## Conventions
- Composants : PascalCase, fichiers `.tsx`
- Pas de `any` TypeScript
- Kanban colonnes : `idea | todo | in_progress | done | archived`
- Dates : `YYYY-MM-DD` (SQLite TEXT), datetimes : ISO 8601 UTC
- Dark mode : classe `.dark` sur `<html>`, toggle via `useTheme()`
- Couleurs dark : zinc-900/950 bg, zinc-50/100/200 text, zinc-700/800 borders

## État actuel

### Habitudes
- CRUD, streaks, stats 7j/30j/1an, notifications navigateur
- Icônes Lucide (picker 20 presets, stocké comme nom string)
- Champs : description, position, tags (JSON D1)
- `TagInput` composant réutilisable
- Statistiques globales : taux aujourd'hui, cette année
- Expand unifié PC+mobile : heatmap "1 an" (53×7) inline sous la carte, auto-scroll vers la droite

### Kanban
- 5 colonnes toujours visibles (dont Archivé)
- Drag full-card (TouchSensor + PointerSensor), layout mobile dédié
- Context menu, delete dialog avec confirmation
- Tags (JSON D1), sous-tâches (`parent_task_id`), filtre par tag
- Dropdowns custom (priority, colonne)

### Notes
- CRUD via API : GET/POST `/api/notes`, PUT/DELETE `/api/notes/:id`
- Sidebar tags : filtre par tag

### Infra
- Migrations D1 : `0002_phase5.sql` (icon, tags, parent_task_id, color), `0003_phase6.sql` (habits description/position/tags + notes)
