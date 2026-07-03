# Visual Polish — "Premium" Design System Pass

**Date:** 2026-07-03
**Scope:** Habits and Kanban pages (shared tokens in `src/index.css`).

## Problem

The interaction layer (animations, drag, tap feedback) is done, but the app still doesn't read as premium visually: cards are flat (`border` + `shadow-sm`, no elevation hierarchy), typography is uniform (`text-sm`/`text-xs` everywhere, no clear hierarchy), and the single flat indigo accent (`#6366f1`) is applied identically everywhere (badges, buttons, active states) rather than reserved for emphasis.

## Approach

Introduce a small set of CSS custom properties in `src/index.css` (alongside the existing `--color-accent` token) rather than hand-tuning Tailwind utility strings on every card independently — consistent with the fact that the accent color is already token-based. Apply these tokens across both pages' card/header/button markup.

## Design tokens (new, in `src/index.css`)

```css
@theme {
  --color-accent: #6366f1;
  --color-accent-hover: #4f46e5;
  --shadow-card: 0 1px 2px rgba(0,0,0,.04), 0 6px 16px rgba(0,0,0,.05);
  --shadow-card-dark: 0 1px 2px rgba(0,0,0,.2), 0 6px 20px rgba(0,0,0,.3);
  --surface-2: #f3f3f5;        /* light: elevated-above-card surface (modals, popovers) */
  --surface-2-dark: #18181b;   /* dark: zinc-900 already used for cards, this is one step up */
}
```

## Changes

### 1. Depth/shadows
- Cards (`TaskCard`, `SortableHabitCard`, `SortableCategoryItem`) drop their `border border-gray-100 dark:border-zinc-800` and instead use `shadow-[var(--shadow-card)] dark:shadow-[var(--shadow-card-dark)]` for elevation. This is additive to the existing conditional `isDragging` shadow (`shadow-lg`), which stays as the "lifted further" state during drag.
- Modals/popovers (already `bg-white dark:bg-zinc-900`) get a background one step lighter than cards to read as "above" them: introduce `bg-[var(--surface-2)] dark:bg-[var(--surface-2-dark)]` on modal/dropdown containers specifically (not on cards).

### 2. Typography/spacing
- Card titles: `text-sm font-medium` → `text-[15px] font-semibold`.
- Card padding: `p-3` → `p-3.5`.
- Metadata rows (priority badge, date, tags): tighten internal `gap-1.5` → `gap-1`, but increase the `mt-2` separating them from the title to `mt-2.5` for more breathing room.
- Page header icon size stays as-is (already changed this session); no further typography change needed there.

### 3. Color/accent
- Primary action buttons ("+ Nouvelle", "+ Ajouter dans <colonne>"): flat `bg-[#6366f1]` → a subtle two-stop gradient `bg-gradient-to-b from-[#6366f1] to-[#4f46e5]` for a touch of depth, matching iOS system-button conventions.
- Badges/tags that are purely informational (priority, tag chips) keep their current muted colors — the indigo accent is reserved for: primary buttons, active nav/filter state, and the selected/checked state (already the case for checkboxes) — no change needed there, just confirming no new indigo usage is added to non-emphasis elements.

## Non-goals

- No new dependency, no font family change (system font stack stays).
- No change to the animation/drag work already shipped this session.
- No redesign of layout/information architecture — this is a token/styling pass on existing structure.

## Verification

No new business logic — verification is `npm run build` (confirms no CSS/class errors) plus manual visual check on both pages, light and dark mode, desktop and mobile viewport, comparing before/after screenshots.
