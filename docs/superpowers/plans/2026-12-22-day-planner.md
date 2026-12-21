# Day planner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Give Task Reminder its day-planner identity. **Spec:** `docs/superpowers/specs/2026-12-22-day-planner-design.md`
**Tech:** React 19, CSS modules, lucide-react, `@fontsource-variable/figtree`.

## Global Constraints
- No change to `src/tasks/taskService.ts`, `src/auth/*` or API shapes. Light theme is the default when nothing is stored.
- Yellow only marks "due today". Reduced motion: no check-draw or ring animation.

## Review Focus
- Timezone edges: a task due 23:30 today is "Today", 00:10 tomorrow is "Tomorrow".
- Empty groups are not shown; an empty list shows a friendly prompt.
- Ring with nothing due today and nothing done shows "Nothing due today", not 0/0.
- Phone (390 px): timeline rail and items fit without sideways scroll.
- Keyboard: check buttons, edit and delete stay reachable and labelled.

Verification per task: `npm run build` and `npm run lint` clean; screenshots at 1440 and 390 px in light and dark with mocked API data.

### Task 1: Tokens, type, light default — `src/index.css`, `src/main.tsx`, `src/context/ThemeContext.tsx`
### Task 2: Grouping — create `src/tasks/groups.ts` with `groupOpenTasks(tasks: Task[], now: Date): { key: 'overdue'|'today'|'tomorrow'|'week'|'later'|'none'; label: string; tasks: Task[] }[]` (non-empty groups, in that order); `src/components/TaskList.tsx` renders groups on a timeline for OPEN.
### Task 3: Today ring — create `src/components/TodayRing.tsx` (`{ done: number; total: number }`), used in `src/pages/Tasks.tsx` header with the date; Tasks page loads all tasks to count due-today/overdue open vs completed today.
### Task 4: Item, quick add, guest page — `TaskItem`, `TaskForm` (compact mode), `pages/Tasks.tsx` guest view, `Page.module.css`, shell CSS (`Header`, `Sidebar`, `BottomNav`).
### Task 5: Run locally for the owner.
