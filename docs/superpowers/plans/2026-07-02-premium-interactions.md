# Premium Interaction Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Habits and Kanban pages feel premium (tactile press feedback, smooth add/delete instead of instant pop/vanish) using pure CSS — no new dependency.

**Architecture:** Tap feedback uses Tailwind's `active:` pseudo-class (safe because dnd-kit only writes an inline `transform` while an item is actively being dragged — see `docs/superpowers/specs/2026-07-02-premium-interactions-design.md`). Entrance uses a CSS `@keyframes` class applied only to the just-created item via a `justAddedId` state value. Exit delays the existing delete logic by the animation duration behind a `card-exit` CSS class, tracked via an `exitingIds` state Set — the delete logic itself (including Habits' optimistic-removal-with-rollback) is unchanged, just deferred.

**Tech Stack:** React 19, TypeScript, Tailwind CSS v4, existing `@dnd-kit` (unchanged), plain CSS `@keyframes`.

## Global Constraints

- No new npm dependency (per spec: Motion was evaluated and rejected — conflicts with dnd-kit's inline `transform`).
- Existing drag-and-drop, CRUD, and optimistic-UI rollback behavior must be unchanged in outcome, only visually deferred where noted.
- All new animation classes must be included in the existing `prefers-reduced-motion: reduce` block in `src/index.css:103-108`.
- Match existing code style: no new shared component/util file — page-local state and constants, consistent with this codebase's existing pattern of duplicating the `api<T>` helper per page (see `CLAUDE.md` "Key conventions").

---

### Task 1: Add shared CSS keyframes

**Files:**
- Modify: `src/index.css:101-108`

**Interfaces:**
- Produces: CSS classes `.card-enter` and `.card-exit`, consumed by Task 3, 4, 6, 7.

- [ ] **Step 1: Add the keyframes and classes**

In `src/index.css`, insert immediately after the `.dropdown-in` block (line 101, before the `@media (prefers-reduced-motion: reduce)` block):

```css
@keyframes card-enter-in {
  from { opacity: 0; transform: translateY(6px) scale(0.98); }
  to   { opacity: 1; transform: none; }
}
@keyframes card-exit-out {
  from { opacity: 1; transform: none; }
  to   { opacity: 0; transform: scale(0.96); }
}

.card-enter { animation: card-enter-in 0.22s cubic-bezier(0.16, 1, 0.3, 1) both; }
.card-exit  { animation: card-exit-out 0.18s ease-in both; }
```

- [ ] **Step 2: Add the new classes to the reduced-motion block**

Change the existing block (currently lines 103-108):

```css
@media (prefers-reduced-motion: reduce) {
  .modal-overlay, .modal-sheet, .modal-centered, .context-menu-in,
  .count-pop, .dropdown-in {
    animation: none;
  }
}
```

to:

```css
@media (prefers-reduced-motion: reduce) {
  .modal-overlay, .modal-sheet, .modal-centered, .context-menu-in,
  .count-pop, .dropdown-in, .card-enter, .card-exit {
    animation: none;
  }
}
```

- [ ] **Step 3: Verify the build still compiles**

Run: `npm run build`
Expected: succeeds with no errors (pure CSS addition, nothing consumes the classes yet).

- [ ] **Step 4: Commit**

```bash
git add src/index.css
git commit -m "feat: add card enter/exit CSS keyframes"
```

---

### Task 2: Kanban — tap/press feedback

**Files:**
- Modify: `src/pages/KanbanPage.tsx:420-422`

- [ ] **Step 1: Add active-state scale to the card root**

Change:

```tsx
    <div data-task-id={task.id}
      className={`bg-white dark:bg-zinc-900 border rounded-lg p-3 select-none transition-shadow
        ${isDragging ? 'shadow-lg rotate-1 opacity-80' : 'shadow-sm border-gray-100 dark:border-zinc-800 hover:border-gray-200 dark:hover:border-zinc-700'}`}>
```

to:

```tsx
    <div data-task-id={task.id}
      className={`bg-white dark:bg-zinc-900 border rounded-lg p-3 select-none transition-shadow transition-transform duration-150 active:scale-[0.97]
        ${isDragging ? 'shadow-lg rotate-1 opacity-80' : 'shadow-sm border-gray-100 dark:border-zinc-800 hover:border-gray-200 dark:hover:border-zinc-700'}`}>
```

- [ ] **Step 2: Manually verify**

Run: `npm run cf:dev` (or `npm run dev` if the API isn't needed for this check)
Expected: open `/kanban`, press-and-hold a card with the mouse (and via touch-emulation in devtools) — card visibly shrinks slightly (~3%) while pressed, returns to normal on release. Dragging still works unaffected (this only affects the non-dragging `:active` state).

- [ ] **Step 3: Commit**

```bash
git add src/pages/KanbanPage.tsx
git commit -m "feat(kanban): add tap/press feedback to task cards"
```

---

### Task 3: Kanban — entrance animation for new cards

**Files:**
- Modify: `src/pages/KanbanPage.tsx` (state near line 692, `TaskCard` at 400-422, `SortableTaskCard` at 541-573, `Column` at 576-626, add handler at 782-785, render call at 975-980)

**Interfaces:**
- Consumes: `.card-enter` from Task 1.
- Produces: `justAddedId: string | null` state, threaded as a prop through `Column` → `SortableTaskCard` → `TaskCard`.

- [ ] **Step 1: Add `justAddedId` state**

In the `KanbanPage` component, after the existing `statsTask` state declaration (`src/pages/KanbanPage.tsx:692`):

```tsx
  const [statsTask, setStatsTask] = useState<Task | null>(null)
  const [justAddedId, setJustAddedId] = useState<string | null>(null)
```

- [ ] **Step 2: Set it when a task is created**

Change the add branch of the save handler (`src/pages/KanbanPage.tsx:773-786`):

```tsx
        if (drafts?.length) {
          const subtasks: Task[] = []
          for (const title of drafts) {
            const sr = await api<{ task: Task }>('/api/tasks', {
              method: 'POST',
              body: JSON.stringify({ title, column_id: 'todo', priority: 'medium', parent_task_id: r.task.id, tags: [], position: 0 }),
            })
            subtasks.push(sr.task)
          }
          setTasks(prev => [...prev, { ...r.task, subtasks }])
        } else {
          setTasks(prev => [...prev, r.task])
        }
      }
      window.dispatchEvent(new CustomEvent('workflow-data-changed'))
      setFormOpen(false)
      setEditingTask(null)
```

to:

```tsx
        if (drafts?.length) {
          const subtasks: Task[] = []
          for (const title of drafts) {
            const sr = await api<{ task: Task }>('/api/tasks', {
              method: 'POST',
              body: JSON.stringify({ title, column_id: 'todo', priority: 'medium', parent_task_id: r.task.id, tags: [], position: 0 }),
            })
            subtasks.push(sr.task)
          }
          setTasks(prev => [...prev, { ...r.task, subtasks }])
        } else {
          setTasks(prev => [...prev, r.task])
        }
        setJustAddedId(r.task.id)
        setTimeout(() => setJustAddedId(id => id === r.task.id ? null : id), 220)
      }
      window.dispatchEvent(new CustomEvent('workflow-data-changed'))
      setFormOpen(false)
      setEditingTask(null)
```

- [ ] **Step 3: Thread the prop through `Column`**

In `Column`'s props type (`src/pages/KanbanPage.tsx:576-586`), add `justAddedId`:

```tsx
function Column({
  col, tasks, onAdd, onEdit, onShowStats, onSubtaskToggle, onSubtaskAdd, justAddedId,
}: {
  col: typeof COLUMNS[number]
  tasks: Task[]
  onAdd: (col: TaskColumn) => void
  onEdit: (t: Task) => void
  onShowStats: (t: Task) => void
  onSubtaskToggle: (subtask: Task) => void
  onSubtaskAdd: (parentId: string, title: string) => void
  justAddedId: string | null
}) {
```

In the same function's render (`src/pages/KanbanPage.tsx:612-621`), pass it to `SortableTaskCard`:

```tsx
          {tasks.map(t => (
            <SortableTaskCard
              key={t.id}
              task={t}
              onEdit={onEdit}
              onShowStats={onShowStats}
              onSubtaskToggle={onSubtaskToggle}
              onSubtaskAdd={onSubtaskAdd}
              justAddedId={justAddedId}
            />
          ))}
```

- [ ] **Step 4: Thread the prop through `SortableTaskCard`**

In `SortableTaskCard`'s props type (`src/pages/KanbanPage.tsx:541-549`):

```tsx
function SortableTaskCard({
  task, onEdit, onShowStats, onSubtaskToggle, onSubtaskAdd, justAddedId,
}: {
  task: Task
  onEdit: (t: Task) => void
  onShowStats: (t: Task) => void
  onSubtaskToggle: (subtask: Task) => void
  onSubtaskAdd: (parentId: string, title: string) => void
  justAddedId: string | null
}) {
```

In the same function's render (`src/pages/KanbanPage.tsx:564-571`), pass `isJustAdded` to `TaskCard`:

```tsx
      <TaskCard
        task={task}
        onEdit={onEdit}
        onShowStats={onShowStats}
        onSubtaskToggle={onSubtaskToggle}
        onSubtaskAdd={onSubtaskAdd}
        dragHandleProps={desktop ? undefined : listeners}
        isJustAdded={task.id === justAddedId}
      />
```

- [ ] **Step 5: Consume it in `TaskCard`**

In `TaskCard`'s props type (`src/pages/KanbanPage.tsx:400-410`):

```tsx
function TaskCard({
  task, onEdit, onShowStats, onSubtaskToggle, onSubtaskAdd, isDragging = false, dragHandleProps, isJustAdded = false,
}: {
  task: Task
  onEdit: (t: Task) => void
  onShowStats: (t: Task) => void
  onSubtaskToggle?: (subtask: Task) => void
  onSubtaskAdd?: (parentId: string, title: string) => void
  isDragging?: boolean
  dragHandleProps?: React.HTMLAttributes<HTMLElement>
  isJustAdded?: boolean
}) {
```

Apply the class on the root `div` (`src/pages/KanbanPage.tsx:420-422`, already edited in Task 2 — append `isJustAdded` conditionally):

```tsx
    <div data-task-id={task.id}
      className={`bg-white dark:bg-zinc-900 border rounded-lg p-3 select-none transition-shadow transition-transform duration-150 active:scale-[0.97]
        ${isDragging ? 'shadow-lg rotate-1 opacity-80' : 'shadow-sm border-gray-100 dark:border-zinc-800 hover:border-gray-200 dark:hover:border-zinc-700'}
        ${isJustAdded ? 'card-enter' : ''}`}>
```

- [ ] **Step 6: Pass `justAddedId` at the `Column` call site**

At `src/pages/KanbanPage.tsx:975-980`:

```tsx
            {COLUMNS.map(col => (
              <Column
                key={col.id}
                col={col}
                tasks={grouped[col.id]}
                justAddedId={justAddedId}
```

(keep the remaining existing props on the following lines unchanged).

- [ ] **Step 7: Manually verify**

Run: `npm run cf:dev`
Expected: open `/kanban`, click the `+` on a column, fill the form, submit — new card fades and slides in from below instead of appearing instantly. Existing cards are unaffected.

- [ ] **Step 8: Commit**

```bash
git add src/pages/KanbanPage.tsx
git commit -m "feat(kanban): animate new task card entrance"
```

---

### Task 4: Kanban — exit animation for deleted cards

**Files:**
- Modify: `src/pages/KanbanPage.tsx` (state near `justAddedId`, `confirmDeleteTask` at 799-812, and the same `Column`/`SortableTaskCard`/`TaskCard` chain from Task 3)

**Interfaces:**
- Consumes: `.card-exit` from Task 1.
- Produces: `exitingIds: Set<string>` state, threaded the same way as `justAddedId`.

- [ ] **Step 1: Add `exitingIds` state**

Next to `justAddedId` (added in Task 3):

```tsx
  const [justAddedId, setJustAddedId] = useState<string | null>(null)
  const [exitingIds, setExitingIds] = useState<Set<string>>(new Set())
```

- [ ] **Step 2: Defer the delete behind the exit animation**

Change `confirmDeleteTask` (`src/pages/KanbanPage.tsx:799-812`) from:

```tsx
  async function confirmDeleteTask() {
    const target = deleteTarget
    if (!target) return
    setDeleteTarget(null)
    setFormOpen(false)
    setEditingTask(null)
    try {
      await api(`/api/tasks/${target.id}`, { method: 'DELETE' })
      setTasks(prev => prev.filter(t => t.id !== target.id))
      window.dispatchEvent(new CustomEvent('workflow-data-changed'))
    } catch (e) {
      setError(String(e))
    }
  }
```

to:

```tsx
  async function confirmDeleteTask() {
    const target = deleteTarget
    if (!target) return
    setDeleteTarget(null)
    setFormOpen(false)
    setEditingTask(null)
    setExitingIds(prev => new Set(prev).add(target.id))
    setTimeout(async () => {
      try {
        await api(`/api/tasks/${target.id}`, { method: 'DELETE' })
        setTasks(prev => prev.filter(t => t.id !== target.id))
        window.dispatchEvent(new CustomEvent('workflow-data-changed'))
      } catch (e) {
        setError(String(e))
      } finally {
        setExitingIds(prev => {
          const next = new Set(prev)
          next.delete(target.id)
          return next
        })
      }
    }, 180)
  }
```

- [ ] **Step 3: Thread `exitingIds` through `Column`**

In `Column`'s props type (already modified by Task 3 Step 3 to include `justAddedId`), add `exitingIds`:

```tsx
function Column({
  col, tasks, onAdd, onEdit, onShowStats, onSubtaskToggle, onSubtaskAdd, justAddedId, exitingIds,
}: {
  col: typeof COLUMNS[number]
  tasks: Task[]
  onAdd: (col: TaskColumn) => void
  onEdit: (t: Task) => void
  onShowStats: (t: Task) => void
  onSubtaskToggle: (subtask: Task) => void
  onSubtaskAdd: (parentId: string, title: string) => void
  justAddedId: string | null
  exitingIds: Set<string>
}) {
```

In the same function's render (already modified by Task 3 Step 3 to pass `justAddedId`), add `exitingIds`:

```tsx
          {tasks.map(t => (
            <SortableTaskCard
              key={t.id}
              task={t}
              onEdit={onEdit}
              onShowStats={onShowStats}
              onSubtaskToggle={onSubtaskToggle}
              onSubtaskAdd={onSubtaskAdd}
              justAddedId={justAddedId}
              exitingIds={exitingIds}
            />
          ))}
```

- [ ] **Step 4: Thread `exitingIds` through `SortableTaskCard`**

In `SortableTaskCard`'s props type (already modified by Task 3 Step 4 to include `justAddedId`), add `exitingIds`:

```tsx
function SortableTaskCard({
  task, onEdit, onShowStats, onSubtaskToggle, onSubtaskAdd, justAddedId, exitingIds,
}: {
  task: Task
  onEdit: (t: Task) => void
  onShowStats: (t: Task) => void
  onSubtaskToggle: (subtask: Task) => void
  onSubtaskAdd: (parentId: string, title: string) => void
  justAddedId: string | null
  exitingIds: Set<string>
}) {
```

In the same function's render (already modified by Task 3 Step 4 to pass `isJustAdded`), add `isExiting`:

```tsx
      <TaskCard
        task={task}
        onEdit={onEdit}
        onShowStats={onShowStats}
        onSubtaskToggle={onSubtaskToggle}
        onSubtaskAdd={onSubtaskAdd}
        dragHandleProps={desktop ? undefined : listeners}
        isJustAdded={task.id === justAddedId}
        isExiting={exitingIds.has(task.id)}
      />
```

- [ ] **Step 5: Consume `isExiting` in `TaskCard`**

In `TaskCard`'s props type (already modified by Task 3 Step 5 to include `isJustAdded`), add `isExiting`:

```tsx
function TaskCard({
  task, onEdit, onShowStats, onSubtaskToggle, onSubtaskAdd, isDragging = false, dragHandleProps, isJustAdded = false, isExiting = false,
}: {
  task: Task
  onEdit: (t: Task) => void
  onShowStats: (t: Task) => void
  onSubtaskToggle?: (subtask: Task) => void
  onSubtaskAdd?: (parentId: string, title: string) => void
  isDragging?: boolean
  dragHandleProps?: React.HTMLAttributes<HTMLElement>
  isJustAdded?: boolean
  isExiting?: boolean
}) {
```

On the root `div` (already modified by Task 3 Step 5 to include `isJustAdded`), add the `isExiting` class:

```tsx
    <div data-task-id={task.id}
      className={`bg-white dark:bg-zinc-900 border rounded-lg p-3 select-none transition-shadow transition-transform duration-150 active:scale-[0.97]
        ${isDragging ? 'shadow-lg rotate-1 opacity-80' : 'shadow-sm border-gray-100 dark:border-zinc-800 hover:border-gray-200 dark:hover:border-zinc-700'}
        ${isJustAdded ? 'card-enter' : ''} ${isExiting ? 'card-exit' : ''}`}>
```

- [ ] **Step 6: Pass `exitingIds` at the `Column` call site**

At `src/pages/KanbanPage.tsx:975-980` (already modified by Task 3 Step 6 to pass `justAddedId`):

```tsx
            {COLUMNS.map(col => (
              <Column
                key={col.id}
                col={col}
                tasks={grouped[col.id]}
                justAddedId={justAddedId}
                exitingIds={exitingIds}
```

(keep the remaining existing props on the following lines unchanged).

- [ ] **Step 7: Manually verify**

Run: `npm run cf:dev`
Expected: open `/kanban`, delete a card via the existing delete flow — card fades and shrinks in place for ~180ms, then is removed. Confirm the task is actually gone from the column after the animation (check DB via reload, or the task count badge) and that `workflow-data-changed` still fires (habits page badge, if any, still updates).

- [ ] **Step 8: Commit**

```bash
git add src/pages/KanbanPage.tsx
git commit -m "feat(kanban): animate task card deletion"
```

---

### Task 5: Habits — tap/press feedback

**Files:**
- Modify: `src/pages/HabitsPage.tsx:662`

- [ ] **Step 1: Add active-state scale to the card root**

Change:

```tsx
      className={`bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-800 p-3 select-none cursor-pointer hover:border-gray-200 dark:hover:border-zinc-700 transition-shadow ${isDragging ? 'shadow-lg' : 'shadow-sm'}`}
```

to:

```tsx
      className={`bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-800 p-3 select-none cursor-pointer hover:border-gray-200 dark:hover:border-zinc-700 transition-shadow transition-transform duration-150 active:scale-[0.97] ${isDragging ? 'shadow-lg' : 'shadow-sm'}`}
```

- [ ] **Step 2: Manually verify**

Run: `npm run cf:dev`
Expected: open `/habits`, press-and-hold a habit card — visibly shrinks slightly, returns on release. Drag-reorder still works unaffected.

- [ ] **Step 3: Commit**

```bash
git add src/pages/HabitsPage.tsx
git commit -m "feat(habits): add tap/press feedback to habit cards"
```

---

### Task 6: Habits — entrance animation for new habits

**Files:**
- Modify: `src/pages/HabitsPage.tsx` (state near line 1058, `saveHabit` at 1127-1149, `SortableHabitCard` at 617-663, render call at 1280-1287)

**Interfaces:**
- Consumes: `.card-enter` from Task 1.
- Produces: `justAddedId: string | null` state on `HabitsPage`, passed as a prop to `SortableHabitCard`.

- [ ] **Step 1: Add `justAddedId` state**

After `showCategoryManager` (`src/pages/HabitsPage.tsx:1058`):

```tsx
  const [showCategoryManager, setShowCategoryManager] = useState(false)
  const [justAddedId, setJustAddedId] = useState<string | null>(null)
```

- [ ] **Step 2: Set it when a habit is created**

Change the add branch of `saveHabit` (`src/pages/HabitsPage.tsx:1136-1143`):

```tsx
      } else {
        const position = habits.length > 0 ? Math.min(...habits.map(h => h.position)) - 1000 : 0
        const r = await api<{ habit: Habit }>('/api/habits', {
          method: 'POST',
          body: JSON.stringify({ ...data, tags: [], position, category_id: data.category_id || null }),
        })
        setHabits(prev => [...prev, { ...r.habit, logs: [] }])
      }
```

to:

```tsx
      } else {
        const position = habits.length > 0 ? Math.min(...habits.map(h => h.position)) - 1000 : 0
        const r = await api<{ habit: Habit }>('/api/habits', {
          method: 'POST',
          body: JSON.stringify({ ...data, tags: [], position, category_id: data.category_id || null }),
        })
        setHabits(prev => [...prev, { ...r.habit, logs: [] }])
        setJustAddedId(r.habit.id)
        setTimeout(() => setJustAddedId(id => id === r.habit.id ? null : id), 220)
      }
```

- [ ] **Step 3: Accept the prop in `SortableHabitCard`**

In `SortableHabitCard`'s props type (`src/pages/HabitsPage.tsx:617-625`):

```tsx
function SortableHabitCard({
  habit, today, onSetCount, onCardClick, categoryColor, isJustAdded,
}: {
  habit: HabitWithLogs
  today: string
  onSetCount: (habitId: string, date: string, count: number) => void
  onCardClick: () => void
  categoryColor?: string
  isJustAdded?: boolean
}) {
```

Apply the class on the `<li>` root (`src/pages/HabitsPage.tsx:662`, already edited in Task 5 — append conditionally):

```tsx
      className={`bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-800 p-3 select-none cursor-pointer hover:border-gray-200 dark:hover:border-zinc-700 transition-shadow transition-transform duration-150 active:scale-[0.97] ${isDragging ? 'shadow-lg' : 'shadow-sm'} ${isJustAdded ? 'card-enter' : ''}`}
```

- [ ] **Step 4: Pass the prop at the render call**

At `src/pages/HabitsPage.tsx:1279-1288`:

```tsx
              {displayedHabits.map(habit => (
                <SortableHabitCard
                  key={habit.id}
                  habit={habit}
                  today={today}
                  onSetCount={setHabitCount}
                  onCardClick={() => setDetailHabit(habit)}
                  categoryColor={categories.find(c => c.id === habit.category_id)?.color}
                  isJustAdded={habit.id === justAddedId}
                />
              ))}
```

- [ ] **Step 5: Manually verify**

Run: `npm run cf:dev`
Expected: open `/habits`, add a new habit — it fades and slides in from below instead of appearing instantly.

- [ ] **Step 6: Commit**

```bash
git add src/pages/HabitsPage.tsx
git commit -m "feat(habits): animate new habit card entrance"
```

---

### Task 7: Habits — exit animation for deleted habits

**Files:**
- Modify: `src/pages/HabitsPage.tsx` (state near `justAddedId`, `confirmDeleteHabit` at 1157-1168, `SortableHabitCard`, render call)

**Interfaces:**
- Consumes: `.card-exit` from Task 1.
- Produces: `exitingIds: Set<string>` state, threaded the same way as `justAddedId` in Task 6.

- [ ] **Step 1: Add `exitingIds` state**

Next to `justAddedId` (added in Task 6):

```tsx
  const [justAddedId, setJustAddedId] = useState<string | null>(null)
  const [exitingIds, setExitingIds] = useState<Set<string>>(new Set())
```

- [ ] **Step 2: Defer the delete behind the exit animation**

`confirmDeleteHabit` currently removes the habit optimistically (before the API call), then reloads on failure to roll back. Preserve that exact ordering — just delay entry into it by the animation duration. Change (`src/pages/HabitsPage.tsx:1157-1168`) from:

```tsx
  async function confirmDeleteHabit() {
    const target = deleteHabitTarget
    if (!target) return
    setDeleteHabitTarget(null)
    setDetailHabit(null)
    setHabits(prev => prev.filter(h => h.id !== target.id))
    try {
      await api(`/api/habits/${target.id}`, { method: 'DELETE' })
    } catch {
      loadHabits()
    }
  }
```

to:

```tsx
  async function confirmDeleteHabit() {
    const target = deleteHabitTarget
    if (!target) return
    setDeleteHabitTarget(null)
    setDetailHabit(null)
    setExitingIds(prev => new Set(prev).add(target.id))
    setTimeout(async () => {
      setHabits(prev => prev.filter(h => h.id !== target.id))
      try {
        await api(`/api/habits/${target.id}`, { method: 'DELETE' })
      } catch {
        loadHabits()
      } finally {
        setExitingIds(prev => {
          const next = new Set(prev)
          next.delete(target.id)
          return next
        })
      }
    }, 180)
  }
```

- [ ] **Step 3: Thread `exitingIds` through `SortableHabitCard`**

In `SortableHabitCard`'s props type (already modified by Task 6 Step 3 to include `isJustAdded`), add `isExiting`:

```tsx
function SortableHabitCard({
  habit, today, onSetCount, onCardClick, categoryColor, isJustAdded, isExiting,
}: {
  habit: HabitWithLogs
  today: string
  onSetCount: (habitId: string, date: string, count: number) => void
  onCardClick: () => void
  categoryColor?: string
  isJustAdded?: boolean
  isExiting?: boolean
}) {
```

On the `<li>` root (already modified by Task 6 Step 3 to include `isJustAdded`), add the `isExiting` class:

```tsx
      className={`bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-800 p-3 select-none cursor-pointer hover:border-gray-200 dark:hover:border-zinc-700 transition-shadow transition-transform duration-150 active:scale-[0.97] ${isDragging ? 'shadow-lg' : 'shadow-sm'} ${isJustAdded ? 'card-enter' : ''} ${isExiting ? 'card-exit' : ''}`}
```

- [ ] **Step 4: Pass `isExiting` at the render call site**

At `src/pages/HabitsPage.tsx:1279-1288` (already modified by Task 6 Step 4 to pass `isJustAdded`):

```tsx
              {displayedHabits.map(habit => (
                <SortableHabitCard
                  key={habit.id}
                  habit={habit}
                  today={today}
                  onSetCount={setHabitCount}
                  onCardClick={() => setDetailHabit(habit)}
                  categoryColor={categories.find(c => c.id === habit.category_id)?.color}
                  isJustAdded={habit.id === justAddedId}
                  isExiting={exitingIds.has(habit.id)}
                />
              ))}
```

- [ ] **Step 5: Manually verify**

Run: `npm run cf:dev`
Expected: open `/habits`, delete a habit via the existing delete flow — card fades and shrinks in place for ~180ms before disappearing. Confirm it's actually deleted (reload page, habit stays gone). Simulate a failed delete (e.g. stop the dev API mid-flow) to confirm `loadHabits()` still restores the list correctly.

- [ ] **Step 6: Commit**

```bash
git add src/pages/HabitsPage.tsx
git commit -m "feat(habits): animate habit card deletion"
```

---

### Task 8: Full regression pass

**Files:** none (verification only)

- [ ] **Step 1: Run unit tests**

Run: `npm run test`
Expected: all existing tests pass (`streakUtils.test.ts`, `kanbanUtils.test.ts` — untouched by this plan).

- [ ] **Step 2: Run the build/typecheck**

Run: `npm run build`
Expected: succeeds with no TypeScript errors (verifies every threaded prop is correctly typed end-to-end).

- [ ] **Step 3: Run E2E tests**

Run: `npm run test:e2e`
Expected: `tests/e2e/kanban.spec.ts` and `tests/e2e/habits.spec.ts` pass unchanged — confirms drag-and-drop, add, and delete flows still work functionally, not just visually.

- [ ] **Step 4: Manual mobile check**

Run: `npm run cf:dev`, open Chrome DevTools device toolbar (e.g. iPhone 12 viewport), and on both `/habits` and `/kanban`:
- Add an item — confirm entrance animation plays.
- Delete an item — confirm exit animation plays.
- Drag-reorder an item via touch emulation — confirm it still works and isn't visually broken by the new classes.
- Tap (don't drag) a card — confirm the press-scale feedback fires and releases cleanly.

- [ ] **Step 5: Manual reduced-motion check**

In Chrome DevTools, open the Rendering tab → "Emulate CSS media feature prefers-reduced-motion" → "reduce". Repeat add/delete on both pages — confirm items appear/disappear instantly with no animation (existing modal/menu animations should also be disabled, confirming the media query still works).

No commit for this task — it's verification only. If any step fails, fix the specific broken task and re-run this checklist before considering the plan complete.
