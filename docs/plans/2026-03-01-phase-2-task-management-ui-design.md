# Phase 2 Design — Task Management UI

**Date**: 2026-03-01
**Phase**: 2 of 7
**Approach**: Minimal (Approach A) — flat state, 11 files, renderer-only changes

---

## Goal

The core UI exists and data persists. Users can create, edit, reorder, and delete tasks within named tracks. Tracks persist across app restarts.

**Done when**: A 3-task track can be created, the app closed and reopened, and the same track reappears with correct names, durations, soundscapes, and order.

---

## Architecture

All changes are renderer-only. No main process, preload, or IPC changes needed — the existing `window.api.db.*` surface already exposes all required track/task CRUD.

State lives in `App.tsx` via three `useState` hooks. No contexts, no service abstraction. Optimistic local updates with IPC fire-and-forget persistence.

---

## Layout

Sidebar (224px) + main area. Left sidebar shows track list. Main area shows selected track's tasks.

```
+----------+------------------------+
| Tracks   |  Track: "Morning Work" |
|          |  3 tasks               |
| > Morning|                        |
|   Aftern.|  drag Write report 25m |
|   Evening|  drag Code review  45m |
|          |  drag Email reply  15m |
| [+ New]  |  [+ Add task]          |
|          |                        |
|          |  [Start Track] disabled |
+----------+------------------------+
```

---

## Components

### File Map

**Modify (4 files)**:

| File                               | Change                                         |
| ---------------------------------- | ---------------------------------------------- |
| `electron.vite.config.ts`          | Add `@tailwindcss/vite` plugin to renderer     |
| `src/renderer/src/assets/main.css` | Replace with Tailwind import + shadcn CSS vars |
| `src/renderer/src/App.tsx`         | Full replacement — layout shell + state owner  |
| `src/renderer/index.html`          | Add `class="dark"` to `<html>`                 |

**Create (7 files)**:

| File                                           | Purpose                                |
| ---------------------------------------------- | -------------------------------------- |
| `src/renderer/src/lib/utils.ts`                | `cn()` utility (clsx + tailwind-merge) |
| `src/renderer/src/components/ui/button.tsx`    | shadcn-style Button                    |
| `src/renderer/src/components/ui/input.tsx`     | shadcn-style Input                     |
| `src/renderer/src/components/ui/select.tsx`    | Radix-based Select                     |
| `src/renderer/src/components/TrackSidebar.tsx` | Track list with create/rename/delete   |
| `src/renderer/src/components/TaskList.tsx`     | DnD container + add task button        |
| `src/renderer/src/components/TaskRow.tsx`      | Draggable task row with inline editing |

### Component Responsibilities

| Component      | Responsibility                                                                         |
| -------------- | -------------------------------------------------------------------------------------- |
| `App.tsx`      | State owner (tracks, selectedTrackId, tasks). All handlers. Layout shell.              |
| `TrackSidebar` | Track list. Single-click selects, double-click renames, hover reveals delete.          |
| `TaskList`     | DnD context (`@dnd-kit`). Renders `TaskRow` items + "Add task" button.                 |
| `TaskRow`      | Single draggable row. Inline edit name/duration. Dropdown soundscape. Delete on hover. |

---

## State & Data Flow

```
App.tsx
  useState: tracks: Track[]
  useState: selectedTrackId: number | null
  useState: tasks: Task[]

  useEffect([], loadTracks) -> getAllTracks -> setTracks, auto-select first
  useEffect([selectedTrackId], loadTasks) -> getTasksByTrack -> setTasks

  Handlers (all async, optimistic local update + IPC fire):
    handleCreateTrack -> db.createTrack -> prepend to tracks, auto-select
    handleRenameTrack -> optimistic update -> db.updateTrack
    handleDeleteTrack -> db.deleteTrack -> filter tracks, reselect
    handleAddTask -> db.createTask({name:'New Task', 1500s, 'none'}) -> append
    handleUpdateTask -> optimistic update -> db.updateTask
    handleDeleteTask -> db.deleteTask -> filter tasks
    handleReorder -> optimistic reorder -> db.reorderTasks
```

---

## Task Fields

| Field      | Input               | Commit trigger       | Storage                                  |
| ---------- | ------------------- | -------------------- | ---------------------------------------- |
| Name       | Text `<Input>`      | Blur or Enter        | `string`                                 |
| Duration   | Number `<Input>`    | Blur or Enter        | Minutes in UI, `durationSec` in DB (x60) |
| Soundscape | `<Select>` dropdown | onChange (immediate) | `Soundscape` type                        |

Soundscape options: None, Brown Noise, Rain, Waves, Fire, Electronic.

---

## Track Interactions

| Action | Trigger                  | Behavior                                            |
| ------ | ------------------------ | --------------------------------------------------- |
| Select | Single-click             | Sets `selectedTrackId`, loads tasks                 |
| Rename | Double-click name        | Inline edit, commit on blur/Enter, cancel on Escape |
| Create | Click `+` button         | Creates "New Track", auto-selects                   |
| Delete | Click trash icon (hover) | Deletes track + cascaded tasks, reselects           |

---

## Dependencies

```
@dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities  — drag-and-drop
@radix-ui/react-select                               — accessible select
tailwindcss @tailwindcss/vite                         — Tailwind v4 via Vite plugin
clsx tailwind-merge                                   — cn() utility
lucide-react                                          — icons
```

---

## Dark Mode

- Tailwind v4 via `@tailwindcss/vite` plugin (no PostCSS needed)
- shadcn/ui CSS variables in `main.css` (zinc-based dark theme)
- `class="dark"` on `<html>` tag
- Existing `nativeTheme.themeSource = 'dark'` in main process unchanged
- Background: `#09090b` (zinc-950), text: `#fafafa` (zinc-50)

---

## Design Decisions

1. **No contexts/state management**: Data shape is simple (track list + selection + task list). Three `useState` hooks suffice. Contexts can be extracted in Phase 3 when playback state needs shared access.

2. **No DB service abstraction**: `window.api.db.*` is already typed via preload. An extra wrapper adds indirection without benefit at this scale.

3. **Hand-crafted shadcn components**: The shadcn CLI may not work cleanly in an Electron project. Copy the three needed components (Button, Input, Select) manually with the standard patterns.

4. **Optimistic updates**: UI updates instantly, IPC persists in background. If IPC fails, state is stale until next reload. Acceptable for local SQLite.

5. **Radix Select over native**: Native `<select>` renders inconsistently in Electron dark mode. Radix gives full style control.

6. **Tailwind v4 over v3**: Uses Vite plugin instead of PostCSS. Simpler config, one fewer file.

---

## Out of Scope

- Undo/redo
- Track deletion confirmation dialog
- Loading spinners or error toasts
- Session management
- Playback logic (placeholder button only)
- Voice commands
- Visual effects
