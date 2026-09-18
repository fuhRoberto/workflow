# Workflow

Personal productivity app — habit tracker and Kanban board. Built for personal use, deployed on Cloudflare Pages.

## Features

### Habitudes

**Suivi quotidien / hebdomadaire**
- Fréquence quotidienne ou hebdomadaire par habitude
- Objectif quotidien : N fois par jour (compteur +/−, shading progressif sur la grille)
- Objectif hebdomadaire : N jours distincts par semaine (max 7) — compteur +/− figé après le log du jour, réactivé le lendemain
- Streak en jours (`j`) ou semaines (`s`) selon la fréquence, avec logique live (la semaine/journée en cours compte même si pas encore terminée)

**Visualisation**
- YearGrid heatmap — 26 sem. sur les cartes, 53 sem. dans le modal détail ; shading progressif pour les habitudes multi-count, couleur pleine binaire pour les hebdomadaires
- WeekGrid (52 cellules par semaine, shading progressif) — affiché dans le modal détail pour les habitudes hebdomadaires
- Calendrier mensuel : log manuel par jour (toggle ou compteur), navigation mois par mois
- Taux de complétion annuel (%)

**Stats**
- Nombre d'habitudes complétées aujourd'hui (sous-titre de la page)

**Organisation**
- Catégories avec couleur personnalisée et réordonnage drag-and-drop
- Icône Lucide par habitude (24 presets)
- Description libre
- Drag-and-drop pour réordonner les habitudes ; nouvelle habitude → haut de liste
- Clic carte → modal détail (WeekGrid + calendrier + stats)

**Interactions**
- Clic droit → menu contextuel (nouvelle habitude / modifier) ; suppression depuis le formulaire
- Modal confirmation avant suppression
- Optimistic UI sur les toggles, rollback sur erreur
- Drag-and-drop full-card (pas de poignée dédiée) : appui long sur mobile, clic-glisser sur desktop
- Animations d'entrée/sortie des cartes, feedback tactile au clic — désactivées si `prefers-reduced-motion`

---

### Kanban

**5 colonnes fixes** : Idée → À faire → En cours → Fait → Archivé

**Tâches**
- Titre, description, priorité (Basse / Moyenne / Haute), date d'échéance
- Tags avec chips colorés
- Sous-tâches : ajout à la création + quick-add inline par carte, toggle done/not done
- Surlignage rouge si date d'échéance dépassée
- Stats temps par colonne (modal) — historique des transitions de colonne horodatées

**Navigation**
- Drag-and-drop full-card intra et inter-colonnes (MouseSensor + TouchSensor, appui long sur mobile)
- Filtre par priorité (toolbar)
- Filtre par tag (toolbar + `?tag=` dans l'URL)
- Clic droit → menu contextuel (nouvelle tâche / modifier)
- Modal confirmation avant suppression
- Position fractionnaire pour insertion sans réordonnage global
- Animations d'entrée/sortie des cartes, feedback tactile au clic — désactivées si `prefers-reduced-motion`

---

## Stack

| Couche | Tech |
|--------|------|
| Frontend | React 19 + Vite 6 + TypeScript |
| Styles | Tailwind CSS v4 |
| Routing | React Router v7 |
| Drag-and-drop | @dnd-kit/core + @dnd-kit/sortable |
| API | Cloudflare Pages Functions |
| Base de données | Cloudflare D1 (SQLite) |
| Auth | Cloudflare Access (Zero Trust) |
| Tests | Vitest |

## Développement local

```bash
npm install

# Frontend only (sans API, port 5173)
npm run dev

# Stack complète avec D1 (nécessite wrangler login)
npm run db:migrate:local
npm run cf:dev          # port 8788, proxié par Vite
```

## Déploiement

Auto-deploy via GitHub → Cloudflare Pages sur push sur `master`.

```bash
# Manuel
npm run build
npx wrangler pages deploy dist --project-name workflow --branch master
```

## Tests

```bash
npm run test        # tests unitaires (streak logic, kanban utils)
npm run test:watch  # mode watch
npm run test:e2e    # Playwright E2E
```

## Schema DB

8 migrations dans `migrations/` :

| Table | Rôle |
|-------|------|
| `habits` | Habitudes (fréquence, objectif, icône, tags, catégorie, position) |
| `habit_logs` | Logs par jour avec compteur (`count`) |
| `habit_categories` | Catégories avec couleur et position |
| `tasks` | Tâches Kanban (priorité, colonne, tags, sous-tâches via `parent_task_id`) |
| `task_column_history` | Historique des transitions de colonne (base des stats temps) |
| `notes` | Notes (table en DB, non implémentées en frontend — feature Notes retirée) |

`events` a existé puis a été supprimée (migration `0008_drop_events.sql`).
