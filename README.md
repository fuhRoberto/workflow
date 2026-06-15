# Workflow

Personal productivity app — habit tracker, Kanban board, and agenda. Built for personal use, deployed on Cloudflare Pages.

## Features

- **Habitudes** — daily/weekly habit tracking with streaks, completion stats, and browser notifications
- **Tâches** — Kanban board with 5 columns (idea → todo → in progress → done → archived), drag-and-drop, priority levels
- **Agenda** — week and month views, event CRUD, today's event count in sidebar
- **Dark mode** — toggle persisted in localStorage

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
