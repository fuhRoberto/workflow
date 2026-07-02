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

**Revised after implementation investigation (no new dependency).** Both `SortableTaskCard` (Kanban) and `SortableHabitCard` (Habits) apply dnd-kit's own `transform`/`transition` via inline `style` on the sortable node (`src/pages/KanbanPage.tsx:557-563`, `src/pages/HabitsPage.tsx:648-657`). A library like Motion composes `transform` itself for `whileTap`/`layout`, which would overwrite or fight that inline style on the exact elements meant to be animated — directly risking the "don't break the application" constraint. It's also mostly redundant: dnd-kit's own `transition` already animates sibling displacement during a drag (to verify empirically, not assumed), and the codebase's existing bounce curves (`cubic-bezier(0.34,1.56,0.64,1)`, `cubic-bezier(0.16,1,0.3,1)`) are visually indistinguishable from a spring for discrete (non-gesture) interactions.

Two properties make this safe to do in pure CSS:
- dnd-kit only writes an inline `transform` while an item is actively being dragged (`CSS.Transform.toString(null)` is `undefined` at rest) — so CSS-driven `transform` (via `:active` or `@keyframes`) on the same element is conflict-free at every moment except mid-drag, and add/delete/tap never co-occur with a drag in this app's UX.
- Exit animation (the one thing pure CSS can't do alone, since React unmounts synchronously) is handled with a small manual `exitingIds` state + `setTimeout`, not a library.

### Changes

**Tap/press feedback** — Tailwind `active:scale-[0.97] transition-transform duration-150` added directly to the existing card root elements (`TaskCard`'s div, `SortableHabitCard`'s `<li>`). Works identically for touch and mouse (`:active` fires on both).

**Entrance animation** — new `@keyframes card-enter` in `src/index.css`, mirroring the existing `.modal-sheet` pattern (fade + slight translateY + scale). Applied only to the just-added item via a `justAddedId` piece of state, not to items already present on load.

**Exit animation** — new `@keyframes card-exit` (fade + slight scale-down) in `src/index.css`. On delete confirm, the id is added to an `exitingIds` Set (triggering the CSS class), then after the animation duration a `setTimeout` performs the actual state removal that already existed. Deletion in this codebase is pessimistic (removal only happens after the API call succeeds), so there's no rollback interaction to wire.

**Reduced motion** — `card-enter`/`card-exit` added to the existing `prefers-reduced-motion: reduce` block in `src/index.css` alongside `modal-overlay`, `modal-sheet`, etc.

### Mobile
- Touch targets on changed interactive elements verified ≥44px.
- `:active` is the feedback signal, not `:hover` (which doesn't exist on touch) — already true of the chosen approach.

## Non-goals

- No page-transition/router animations.
- No sound/vibration feedback.
- No color/typography/layout redesign.
- No changes to context-menu CSS (already fixed in recent commits: `dd87aff`, `773a47c`).

## Verification

No new business logic is introduced, so no new unit tests are required. Verification is manual: run the dev server, exercise add/delete/reorder on both pages at desktop and mobile-emulated viewport widths, confirm no regressions in existing drag-and-drop behavior, and confirm `prefers-reduced-motion` still disables animation.

## Constraint from user

"Proceed as long as it doesn't break the application" — any change here must be additive/visual only; existing drag-and-drop, CRUD, and optimistic-UI rollback behavior must continue to work exactly as before.
