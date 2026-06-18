# Workflow

Personal productivity app — habit tracker, Kanban board, and notes. Built for personal use, deployed on Cloudflare Pages.

## Features

**Habitudes**
- Daily/weekly habit tracking with live streaks (flame icon persists until a day is actually missed)
- YearGrid heatmap — 26 weeks on mobile, 53 weeks (full year) on desktop
- Lucide icon picker per habit (20 presets)
- Description, target count, frequency, position, and tags per habit
- Global stats recap: today's completion rate, 30-day average, best streak, all-time record
- Calendar month view with day-by-day completion toggle
- Drag-and-drop reorder
- Right-click context menu (new / edit / delete)
- Delete confirmation modal

**Tâches (Kanban)**
- 5 fixed columns: Idée → À faire → En cours → Fait → Archivé
- Full-card drag-and-drop across columns (TouchSensor + PointerSensor)
- Tags: chip input, colored badges, toolbar filter
- Priority levels (Basse / Moyenne / Haute) with color coding
- Subtasks: add in form + inline quick-add per card, checkbox toggle
- Due date with overdue highlight
- Time-per-column stats modal
- Right-click context menu (new task / edit)
- Delete confirmation modal

**Notes**
- Full CRUD, sidebar tag filter

**UI / General**
- Dark mode (persisted in localStorage)
- Modal animations: slide-up on mobile, scale-in on desktop, backdrop blur
- Context menu fade-in animation
- `prefers-reduced-motion` respected
- PWA-ready: anthracite app icon, standalone display
- iOS no-zoom on inputs

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React 19 + Vite 6 + TypeScript |
| Styling | Tailwind CSS v4 |
| Routing | React Router v7 |
| Drag-and-drop | @dnd-kit/core + @dnd-kit/sortable |
| API | Cloudflare Pages Functions |
| Database | Cloudflare D1 (SQLite) |
| Auth | Cloudflare Access (Zero Trust) |
| Tests | Vitest |

## Local development

```bash
npm install

# Frontend only (no API, port 5173)
npm run dev

# Full stack with D1 (requires wrangler login)
npm run db:migrate:local
npm run cf:dev          # port 8788, proxied by Vite
```

## Deploy

Auto-deploy via GitHub → Cloudflare Pages on push to `master`.

```bash
# Manual
npm run build
npx wrangler pages deploy dist --project-name workflow --branch master
```

## Tests

```bash
npm run test        # 30 unit tests (streak logic, kanban utils)
npm run test:e2e    # Playwright E2E
```
