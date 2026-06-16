# Workflow

Personal productivity app — habit tracker, Kanban board, and notes. Built for personal use, deployed on Cloudflare Pages.

## Features

**Habitudes**
- Daily/weekly habit tracking with streaks, 7-day/30-day stats, browser notifications
- Lucide icon picker per habit (20 presets) for visual identification
- Description, position, and tags per habit (stored as JSON in D1)
- Global stats recap: today's completion rate, 30-day average, best current streak, record
- Desktop: popup calendar to the right of each habit card (month view + yearly GitHub-style heatmap)
- Mobile: in-place expand behavior

**Tâches (Kanban)**
- 5 columns always visible: idea → todo → in progress → done → archived
- Full-card drag-and-drop (TouchSensor + PointerSensor), mobile layout
- Context menu and delete confirmation dialog on cards
- Tags system: chip input, colored badges on cards, tag filter in toolbar
- Custom styled dropdowns for priority and column selection
- Subtasks: shown in creation form + inline quick-add per card, checkbox toggle done/todo

**Notes**
- Full CRUD note management (replaces Agenda)
- Sidebar tag filter for quick navigation

**General**
- Dark mode toggle persisted in localStorage

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React 19 + Vite 6 + TypeScript |
| Styling | Tailwind CSS v4 |
| Routing | React Router v7 |
| API | Cloudflare Pages Functions |
| Database | Cloudflare D1 (SQLite) |
| Auth | Cloudflare Access |
| Tests | Vitest + Testing Library |

## Local development

```bash
npm install

# Frontend only (no API)
npm run dev

# Full stack with D1 (requires wrangler login)
npm run db:migrate:local
npm run cf:dev
```

## Deploy

```bash
npm run build
npx wrangler pages deploy dist --project-name workflow --branch master
```

Auto-deploy is configured via GitHub → Cloudflare Pages on push to `master`.

## Tests

```bash
npm run test   # 47 unit tests
```
