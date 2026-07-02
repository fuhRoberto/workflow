# Premium Interaction Layer — Design

**Date:** 2026-07-02
**Scope:** Habits and Kanban pages only (Notes is not in active use).

## Problem

The app is functionally complete but reacts "flatly" — state changes (add/remove/reorder) pop or reflow instantly instead of animating with continuity. The goal is to make it *feel* premium (in the Things 3 / Apple-native sense: spring physics, tactile press feedback, restrained motion) without adding features, and without breaking mobile (touch) or desktop (mouse) usage.

## Premium criteria (defined for this project)

1. **Physical continuity** — elements animate from their previous state to the new one (position/size/opacity), not pop/reflow instantly.
2. **Instant tactile feedback** — every tap/press gets a near-immediate visual response (scale/opacity dip) before the action resolves.
3. **Restraint** — fewer, better-tuned animations over animating everything.
4. **Depth communicates state** — shadow/elevation changes meaningfully during drag/hover.
5. **Boring moments get craft too** — add/delete/empty/loading states are polished, not just the main flow.
6. **Respect constraints** — `prefers-reduced-motion` honored; animations use only `transform`/`opacity` so they stay smooth on low-end mobile.

## Approach

Add **`motion`** (Framer Motion's successor, ~18kb gzip) as a new dependency. It coexists with `@dnd-kit`:
- `@dnd-kit` keeps handling drag mechanics (pointer/touch sensors, collision detection) — unchanged.
- `motion` layers on top for spring physics CSS can't do well: interruptible springs, `layout` animations (siblings glide when a card/habit is added/removed/reordered), and `AnimatePresence` for enter/exit.
- Both work identically on touch and mouse — no separate code paths.

Existing CSS keyframes (`modal-*`, `count-pop`, `menu-scale-in` in `src/index.css`) are left untouched — already well-tuned and non-interruptible, no benefit from Motion.

## Changes

### Shared
- New `src/components/motionPresets.ts`: two spring presets — `SPRING_SNAPPY` (press/tap settle) and `SPRING_GENTLE` (layout reflow) — reused across both pages instead of hand-tuning per component.

### Kanban (`src/pages/KanbanPage.tsx`)
- Cards get `layout` so siblings glide to their new position on move/add/delete instead of jumping.
- Card tap/press gets `whileTap={{ scale: 0.97 }}`.
- New card: fade+slide in via `AnimatePresence`.
- Deleted card: shrink+fade out before removal from the DOM.

### Habits (`src/pages/HabitsPage.tsx`)
- Same `layout` treatment on the habit list for reorder/add/delete.
- Checkbox/streak-pop animation stays CSS (`count-pop` already handles this well) — not touched.

### Mobile
- Touch targets on changed interactive elements verified ≥44px.
- `whileTap` is the primary feedback signal (not `:hover`, which doesn't exist on touch).

## Non-goals

- No page-transition/router animations.
- No sound/vibration feedback.
- No color/typography/layout redesign.
- No changes to context-menu CSS (already fixed in recent commits: `dd87aff`, `773a47c`).

## Verification

No new business logic is introduced, so no new unit tests are required. Verification is manual: run the dev server, exercise add/delete/reorder on both pages at desktop and mobile-emulated viewport widths, confirm no regressions in existing drag-and-drop behavior, and confirm `prefers-reduced-motion` still disables animation.

## Constraint from user

"Proceed as long as it doesn't break the application" — any change here must be additive/visual only; existing drag-and-drop, CRUD, and optimistic-UI rollback behavior must continue to work exactly as before.
