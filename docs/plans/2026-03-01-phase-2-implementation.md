# Phase 2: Task Management UI — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build the task management UI so users can create, edit, reorder, and delete tasks within named tracks, with persistence across app restarts.

**Architecture:** Flat state in `App.tsx` via three `useState` hooks. All changes are renderer-only — the existing `window.api.db.*` IPC surface already exposes all track/task CRUD. Optimistic local updates with fire-and-forget IPC persistence.

**Tech Stack:** React 18, Tailwind v4 (via `@tailwindcss/vite`), shadcn-style hand-crafted UI primitives, `@dnd-kit` for drag-and-drop, `@radix-ui/react-select` for accessible select, `lucide-react` for icons.

**Note:** This project has no test framework configured. Verification is via `pnpm typecheck` and manual `pnpm dev` testing. Each task ends with a typecheck and/or manual verification step.

---

## Task 1: Install Dependencies

**Files:**

- Modify: `package.json` (via pnpm)

**Step 1: Install all renderer dependencies**

```bash
pnpm add @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities @radix-ui/react-select clsx tailwind-merge lucide-react
```

These are runtime dependencies used by the renderer. They get bundled by Vite.

**Step 2: Install Tailwind v4 as dev dependency**

```bash
pnpm add -D tailwindcss @tailwindcss/vite
```

Tailwind v4 uses a Vite plugin — no PostCSS config needed.

**Step 3: Verify install succeeded**

```bash
pnpm typecheck
```

Expected: PASS (no type errors — dependencies are installed but not yet imported).

**Step 4: Commit**

```bash
git add package.json pnpm-lock.yaml
git commit -m "chore: add Phase 2 UI dependencies"
```

---

## Task 2: Wire Tailwind Into the Build

**Files:**

- Modify: `electron.vite.config.ts` (add tailwindcss plugin)
- Modify: `src/renderer/src/assets/main.css` (replace with Tailwind + CSS vars)
- Modify: `src/renderer/index.html` (add `class="dark"`)

**Step 1: Add Tailwind Vite plugin to renderer config**

In `electron.vite.config.ts`, add the import and plugin:

```typescript
import { resolve } from 'path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()]
  },
  preload: {
    plugins: [externalizeDepsPlugin()]
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src')
      }
    },
    plugins: [react(), tailwindcss()]
  }
})
```

**Step 2: Replace main.css with Tailwind directives and shadcn CSS variables**

Replace the entire contents of `src/renderer/src/assets/main.css` with:

```css
@import 'tailwindcss';

@theme {
  --color-background: oklch(0.145 0.004 285.82);
  --color-foreground: oklch(0.985 0 0);
  --color-card: oklch(0.145 0.004 285.82);
  --color-card-foreground: oklch(0.985 0 0);
  --color-border: oklch(0.274 0.006 286.03);
  --color-input: oklch(0.274 0.006 286.03);
  --color-ring: oklch(0.871 0.006 286.03);
  --color-muted: oklch(0.274 0.006 286.03);
  --color-muted-foreground: oklch(0.705 0.015 286.07);
  --color-accent: oklch(0.274 0.006 286.03);
  --color-accent-foreground: oklch(0.985 0 0);
  --color-destructive: oklch(0.396 0.141 25.72);
  --color-destructive-foreground: oklch(0.985 0 0);
  --color-primary: oklch(0.985 0 0);
  --color-primary-foreground: oklch(0.205 0.015 286.07);
  --color-secondary: oklch(0.274 0.006 286.03);
  --color-secondary-foreground: oklch(0.985 0 0);
  --color-popover: oklch(0.205 0.015 286.07);
  --color-popover-foreground: oklch(0.985 0 0);
  --radius: 0.5rem;
}

*,
*::before,
*::after {
  box-sizing: border-box;
  border-color: var(--color-border);
}

html,
body,
#root {
  height: 100%;
  margin: 0;
  padding: 0;
  background-color: var(--color-background);
  color: var(--color-foreground);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  -webkit-font-smoothing: antialiased;
}
```

The `@theme` block is Tailwind v4's way to define custom design tokens. These are the standard shadcn/ui zinc dark theme values converted to oklch (Tailwind v4's color format). This makes classes like `bg-background`, `text-foreground`, `border-border`, etc. work.

**Step 3: Add `class="dark"` to HTML**

In `src/renderer/index.html`, change line 2:

```html
<html lang="en" class="dark"></html>
```

**Step 4: Verify Tailwind is working**

```bash
pnpm dev
```

Expected: App opens. Background should be the same dark zinc-950 color as before. No visual change, no errors. If the background is white, Tailwind is not processing correctly.

**Step 5: Verify typecheck**

```bash
pnpm typecheck
```

Expected: PASS.

**Step 6: Commit**

```bash
git add electron.vite.config.ts src/renderer/src/assets/main.css src/renderer/index.html
git commit -m "feat: wire Tailwind v4 into renderer build with dark theme"
```

---

## Task 3: Create Utility and UI Primitives

**Files:**

- Create: `src/renderer/src/lib/utils.ts`
- Create: `src/renderer/src/components/ui/button.tsx`
- Create: `src/renderer/src/components/ui/input.tsx`
- Create: `src/renderer/src/components/ui/select.tsx`

**Step 1: Create `cn()` utility**

Create `src/renderer/src/lib/utils.ts`:

```typescript
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
```

**Step 2: Create Button component**

Create `src/renderer/src/components/ui/button.tsx`:

```tsx
import { forwardRef } from 'react'
import { cn } from '@renderer/lib/utils'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'ghost' | 'destructive'
  size?: 'default' | 'sm' | 'icon'
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors',
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
          'disabled:pointer-events-none disabled:opacity-50',
          variant === 'default' && 'bg-primary text-primary-foreground shadow hover:bg-primary/90',
          variant === 'ghost' && 'hover:bg-accent hover:text-accent-foreground',
          variant === 'destructive' &&
            'bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90',
          size === 'default' && 'h-9 px-4 py-2',
          size === 'sm' && 'h-8 px-3 text-xs',
          size === 'icon' && 'h-8 w-8 p-0',
          className
        )}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export { Button }
```

**Step 3: Create Input component**

Create `src/renderer/src/components/ui/input.tsx`:

```tsx
import { forwardRef } from 'react'
import { cn } from '@renderer/lib/utils'

const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          'flex h-8 w-full rounded-md border border-input bg-transparent px-3 py-1',
          'text-sm shadow-sm transition-colors',
          'placeholder:text-muted-foreground',
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
          'disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
        {...props}
      />
    )
  }
)
Input.displayName = 'Input'

export { Input }
```

**Step 4: Create Select component**

Create `src/renderer/src/components/ui/select.tsx`:

```tsx
import * as SelectPrimitive from '@radix-ui/react-select'
import { ChevronDown, Check } from 'lucide-react'
import { forwardRef } from 'react'
import { cn } from '@renderer/lib/utils'

const Select = SelectPrimitive.Root
const SelectValue = SelectPrimitive.Value

const SelectTrigger = forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    className={cn(
      'flex h-8 w-full items-center justify-between rounded-md border border-input',
      'bg-transparent px-3 py-1 text-sm shadow-sm',
      'focus:outline-none focus:ring-1 focus:ring-ring',
      'disabled:cursor-not-allowed disabled:opacity-50',
      '[&>span]:line-clamp-1',
      className
    )}
    {...props}
  >
    {children}
    <SelectPrimitive.Icon asChild>
      <ChevronDown className="h-4 w-4 opacity-50" />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
))
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName

const SelectContent = forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(({ className, children, position = 'popper', ...props }, ref) => (
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      ref={ref}
      className={cn(
        'relative z-50 min-w-[8rem] overflow-hidden rounded-md border',
        'bg-popover text-popover-foreground shadow-md',
        'data-[state=open]:animate-in data-[state=closed]:animate-out',
        'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
        'data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
        position === 'popper' && 'data-[side=bottom]:translate-y-1 data-[side=top]:-translate-y-1',
        className
      )}
      position={position}
      sideOffset={4}
      {...props}
    >
      <SelectPrimitive.Viewport
        className={cn(
          'p-1',
          position === 'popper' &&
            'h-[var(--radix-select-trigger-height)] w-full min-w-[var(--radix-select-trigger-width)]'
        )}
      >
        {children}
      </SelectPrimitive.Viewport>
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
))
SelectContent.displayName = SelectPrimitive.Content.displayName

const SelectItem = forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      'relative flex w-full cursor-default select-none items-center',
      'rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none',
      'focus:bg-accent focus:text-accent-foreground',
      'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
      className
    )}
    {...props}
  >
    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <SelectPrimitive.ItemIndicator>
        <Check className="h-4 w-4" />
      </SelectPrimitive.ItemIndicator>
    </span>
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
))
SelectItem.displayName = SelectPrimitive.Item.displayName

export { Select, SelectValue, SelectTrigger, SelectContent, SelectItem }
```

**Step 5: Verify typecheck**

```bash
pnpm typecheck
```

Expected: PASS. If there are `@renderer` alias resolution issues, check `tsconfig.web.json` has the path alias configured (it already does from Phase 0).

**Step 6: Commit**

```bash
git add src/renderer/src/lib/utils.ts src/renderer/src/components/ui/
git commit -m "feat: add shadcn-style UI primitives (Button, Input, Select)"
```

---

## Task 4: Create TrackSidebar Component

**Files:**

- Create: `src/renderer/src/components/TrackSidebar.tsx`

**Step 1: Create the component**

Create `src/renderer/src/components/TrackSidebar.tsx`:

```tsx
import { useState, useRef, useEffect } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Track } from '../../../shared/ipc'
import { Button } from './ui/button'
import { cn } from '@renderer/lib/utils'

interface TrackSidebarProps {
  tracks: Track[]
  selectedTrackId: number | null
  onSelect: (id: number) => void
  onCreate: () => void
  onRename: (id: number, name: string) => void
  onDelete: (id: number) => void
}

export function TrackSidebar({
  tracks,
  selectedTrackId,
  onSelect,
  onCreate,
  onRename,
  onDelete
}: TrackSidebarProps): React.JSX.Element {
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingName, setEditingName] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editingId !== null) inputRef.current?.select()
  }, [editingId])

  const startEdit = (track: Track): void => {
    setEditingId(track.id)
    setEditingName(track.name)
  }

  const commitEdit = (): void => {
    if (editingId !== null && editingName.trim()) {
      onRename(editingId, editingName.trim())
    }
    setEditingId(null)
  }

  return (
    <div className="w-56 shrink-0 border-r border-border flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-3 border-b border-border">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Tracks
        </span>
        <Button variant="ghost" size="icon" onClick={onCreate} title="New track">
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto py-1">
        {tracks.map((track) => (
          <div
            key={track.id}
            className={cn(
              'group flex items-center gap-1 px-2 py-1.5 mx-1 rounded-md cursor-pointer',
              'hover:bg-accent',
              selectedTrackId === track.id && 'bg-accent'
            )}
            onClick={() => onSelect(track.id)}
          >
            {editingId === track.id ? (
              <input
                ref={inputRef}
                className="flex-1 bg-transparent text-sm outline-none border-b border-ring"
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                onBlur={commitEdit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitEdit()
                  if (e.key === 'Escape') setEditingId(null)
                }}
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <span
                className="flex-1 text-sm truncate"
                onDoubleClick={(e) => {
                  e.stopPropagation()
                  startEdit(track)
                }}
              >
                {track.name}
              </span>
            )}

            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 opacity-0 group-hover:opacity-100 shrink-0"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(track.id)
              }}
              title="Delete track"
            >
              <Trash2 className="h-3 w-3 text-muted-foreground" />
            </Button>
          </div>
        ))}

        {tracks.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-6 px-3">
            No tracks yet. Click + to create one.
          </p>
        )}
      </div>
    </div>
  )
}
```

Key behaviors:

- Single-click selects track
- Double-click on name starts inline rename
- Rename commits on blur/Enter, cancels on Escape
- Delete button shows on hover via `group-hover:opacity-100`
- `e.stopPropagation()` on delete/rename prevents triggering select

**Step 2: Verify typecheck**

```bash
pnpm typecheck
```

Expected: PASS.

**Step 3: Commit**

```bash
git add src/renderer/src/components/TrackSidebar.tsx
git commit -m "feat: add TrackSidebar component with create/rename/delete"
```

---

## Task 5: Create TaskRow Component

**Files:**

- Create: `src/renderer/src/components/TaskRow.tsx`

**Step 1: Create the component**

Create `src/renderer/src/components/TaskRow.tsx`:

```tsx
import { useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Trash2 } from 'lucide-react'
import type { Task, Soundscape } from '../../../shared/ipc'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { cn } from '@renderer/lib/utils'

const SOUNDSCAPE_OPTIONS: { value: Soundscape; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'brown-noise', label: 'Brown Noise' },
  { value: 'rain', label: 'Rain' },
  { value: 'waves', label: 'Waves' },
  { value: 'fire', label: 'Fire' },
  { value: 'electronic', label: 'Electronic' }
]

interface TaskRowProps {
  task: Task
  onUpdate: (patch: { name?: string; durationSec?: number; soundscape?: Soundscape }) => void
  onDelete: () => void
}

export function TaskRow({ task, onUpdate, onDelete }: TaskRowProps): React.JSX.Element {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  }

  const [localName, setLocalName] = useState(task.name)
  const [localMinutes, setLocalMinutes] = useState(String(Math.round(task.durationSec / 60)))

  const commitName = (): void => {
    const trimmed = localName.trim()
    if (trimmed && trimmed !== task.name) {
      onUpdate({ name: trimmed })
    } else {
      setLocalName(task.name)
    }
  }

  const commitDuration = (): void => {
    const mins = parseInt(localMinutes, 10)
    if (!isNaN(mins) && mins > 0) {
      const newSec = mins * 60
      if (newSec !== task.durationSec) {
        onUpdate({ durationSec: newSec })
      }
    } else {
      setLocalMinutes(String(Math.round(task.durationSec / 60)))
    }
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group flex items-center gap-2 px-3 py-2 rounded-lg border border-border',
        isDragging && 'opacity-50 shadow-lg'
      )}
    >
      <button
        className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground shrink-0 touch-none"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <Input
        className="flex-1 min-w-0 border-transparent bg-transparent focus-visible:border-input"
        value={localName}
        onChange={(e) => setLocalName(e.target.value)}
        onBlur={commitName}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        placeholder="Task name"
      />

      <div className="flex items-center gap-1 shrink-0">
        <Input
          className="w-14 text-right border-transparent bg-transparent focus-visible:border-input"
          type="number"
          min={1}
          max={480}
          value={localMinutes}
          onChange={(e) => setLocalMinutes(e.target.value)}
          onBlur={commitDuration}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
        <span className="text-xs text-muted-foreground">min</span>
      </div>

      <div className="w-32 shrink-0">
        <Select
          value={task.soundscape}
          onValueChange={(v) => onUpdate({ soundscape: v as Soundscape })}
        >
          <SelectTrigger className="border-transparent bg-transparent focus:border-input">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SOUNDSCAPE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Button
        variant="ghost"
        size="icon"
        className="opacity-0 group-hover:opacity-100 shrink-0"
        onClick={onDelete}
        title="Delete task"
      >
        <Trash2 className="h-4 w-4 text-muted-foreground" />
      </Button>
    </div>
  )
}
```

Key behaviors:

- Local state for name and duration decouples typing from IPC. Commits on blur/Enter.
- Duration shows minutes, converts to/from seconds on commit.
- Soundscape select fires `onUpdate` immediately on change (no blur concept).
- Drag handle uses `useSortable` from `@dnd-kit/sortable`.
- Delete button shows on row hover.

**Important note about local state sync:** `useState` initializers run once. When the user switches tracks, React unmounts old `TaskRow` instances and mounts new ones (because `key={task.id}` changes), so local state re-initializes correctly. No `useEffect` sync needed.

**Step 2: Verify typecheck**

```bash
pnpm typecheck
```

Expected: PASS.

**Step 3: Commit**

```bash
git add src/renderer/src/components/TaskRow.tsx
git commit -m "feat: add TaskRow with inline editing and drag-and-drop"
```

---

## Task 6: Create TaskList Component

**Files:**

- Create: `src/renderer/src/components/TaskList.tsx`

**Step 1: Create the component**

Create `src/renderer/src/components/TaskList.tsx`:

```tsx
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove
} from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import type { Task, Soundscape } from '../../../shared/ipc'
import { TaskRow } from './TaskRow'

interface TaskListProps {
  tasks: Task[]
  onAdd: () => void
  onUpdate: (
    id: number,
    patch: { name?: string; durationSec?: number; soundscape?: Soundscape }
  ) => void
  onDelete: (id: number) => void
  onReorder: (orderedIds: number[]) => void
}

export function TaskList({
  tasks,
  onAdd,
  onUpdate,
  onDelete,
  onReorder
}: TaskListProps): React.JSX.Element {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleDragEnd = (event: DragEndEvent): void => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = tasks.findIndex((t) => t.id === active.id)
    const newIndex = tasks.findIndex((t) => t.id === over.id)
    const reordered = arrayMove(tasks, oldIndex, newIndex)
    onReorder(reordered.map((t) => t.id))
  }

  return (
    <div className="flex flex-col gap-2">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              onUpdate={(patch) => onUpdate(task.id, patch)}
              onDelete={() => onDelete(task.id)}
            />
          ))}
        </SortableContext>
      </DndContext>

      <button
        onClick={onAdd}
        className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-colors mt-1"
      >
        <Plus className="h-4 w-4" />
        Add task
      </button>
    </div>
  )
}
```

Key behaviors:

- `PointerSensor` with `distance: 8` activation constraint prevents accidental drags when clicking to edit fields.
- `arrayMove` from `@dnd-kit/sortable` handles index shifting correctly.
- Passes `orderedIds` (not full task objects) to parent — matches the `TaskReorderRequest` shape.

**Step 2: Verify typecheck**

```bash
pnpm typecheck
```

Expected: PASS.

**Step 3: Commit**

```bash
git add src/renderer/src/components/TaskList.tsx
git commit -m "feat: add TaskList with drag-and-drop reordering"
```

---

## Task 7: Replace App.tsx — Wire Everything Together

**Files:**

- Modify: `src/renderer/src/App.tsx` (full replacement)

**Step 1: Replace App.tsx with the full implementation**

Replace the entire contents of `src/renderer/src/App.tsx` with:

```tsx
import { useState, useEffect } from 'react'
import type { Track, Task, Soundscape } from '../../shared/ipc'
import { TrackSidebar } from './components/TrackSidebar'
import { TaskList } from './components/TaskList'
import { Button } from './components/ui/button'

function App(): React.JSX.Element {
  const [tracks, setTracks] = useState<Track[]>([])
  const [selectedTrackId, setSelectedTrackId] = useState<number | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])

  // Load tracks on mount
  useEffect(() => {
    window.api.db.getAllTracks().then((res) => {
      if (res.ok && res.data) {
        setTracks(res.data)
        if (res.data.length > 0) setSelectedTrackId(res.data[0].id)
      }
    })
  }, [])

  // Load tasks when selected track changes
  useEffect(() => {
    if (selectedTrackId === null) {
      setTasks([])
      return
    }
    window.api.db.getTasksByTrack({ trackId: selectedTrackId }).then((res) => {
      if (res.ok && res.data) setTasks(res.data)
    })
  }, [selectedTrackId])

  // ─── Track handlers ────────────────────────────────────────────────────────

  const handleCreateTrack = async (): Promise<void> => {
    const res = await window.api.db.createTrack({ name: 'New Track' })
    if (!res.ok || !res.data) return
    setTracks((prev) => [res.data!, ...prev])
    setSelectedTrackId(res.data.id)
  }

  const handleRenameTrack = async (id: number, name: string): Promise<void> => {
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, name } : t)))
    await window.api.db.updateTrack({ id, name })
  }

  const handleDeleteTrack = async (id: number): Promise<void> => {
    await window.api.db.deleteTrack({ id })
    setTracks((prev) => {
      const next = prev.filter((t) => t.id !== id)
      if (selectedTrackId === id) {
        setSelectedTrackId(next.length > 0 ? next[0].id : null)
      }
      return next
    })
  }

  // ─── Task handlers ─────────────────────────────────────────────────────────

  const handleAddTask = async (): Promise<void> => {
    if (selectedTrackId === null) return
    const res = await window.api.db.createTask({
      trackId: selectedTrackId,
      name: 'New Task',
      durationSec: 1500,
      soundscape: 'none'
    })
    if (!res.ok || !res.data) return
    setTasks((prev) => [...prev, res.data!])
  }

  const handleUpdateTask = async (
    id: number,
    patch: { name?: string; durationSec?: number; soundscape?: Soundscape }
  ): Promise<void> => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)))
    await window.api.db.updateTask({ id, ...patch })
  }

  const handleDeleteTask = async (id: number): Promise<void> => {
    await window.api.db.deleteTask({ id })
    setTasks((prev) => prev.filter((t) => t.id !== id))
  }

  const handleReorder = async (orderedIds: number[]): Promise<void> => {
    if (selectedTrackId === null) return
    setTasks((prev) => {
      const map = new Map(prev.map((t) => [t.id, t]))
      return orderedIds.map((id) => map.get(id)!).filter(Boolean)
    })
    await window.api.db.reorderTasks({ trackId: selectedTrackId, orderedIds })
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  const selectedTrack = tracks.find((t) => t.id === selectedTrackId) ?? null

  return (
    <div className="flex h-full">
      <TrackSidebar
        tracks={tracks}
        selectedTrackId={selectedTrackId}
        onSelect={setSelectedTrackId}
        onCreate={handleCreateTrack}
        onRename={handleRenameTrack}
        onDelete={handleDeleteTrack}
      />

      <div className="flex flex-col flex-1 min-w-0">
        {selectedTrack ? (
          <>
            <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
              <div>
                <h1 className="text-lg font-semibold">{selectedTrack.name}</h1>
                <p className="text-xs text-muted-foreground">
                  {tasks.length} task{tasks.length !== 1 ? 's' : ''}
                </p>
              </div>
              <Button disabled className="opacity-50 cursor-not-allowed">
                Start Track
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              <TaskList
                tasks={tasks}
                onAdd={handleAddTask}
                onUpdate={handleUpdateTask}
                onDelete={handleDeleteTask}
                onReorder={handleReorder}
              />
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-muted-foreground">
            <p className="text-sm">No track selected</p>
            <Button variant="ghost" onClick={handleCreateTrack}>
              Create your first track
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

export default App
```

**Step 2: Verify typecheck**

```bash
pnpm typecheck
```

Expected: PASS.

**Step 3: Commit**

```bash
git add src/renderer/src/App.tsx
git commit -m "feat: wire App.tsx with track sidebar, task list, and persistence"
```

---

## Task 8: Manual Verification — Done Criteria

**Step 1: Start the dev server**

```bash
pnpm dev
```

**Step 2: Verify track management**

1. App opens with dark theme. Sidebar on left shows "No tracks yet."
2. Click `+` in sidebar header — "New Track" appears and is selected
3. Double-click the track name — edit inline, type "Morning Work", press Enter
4. Name persists in sidebar

**Step 3: Verify task management**

1. Main area shows "Morning Work" header, "0 tasks", disabled "Start Track" button
2. Click "Add task" — a row appears with "New Task", "25 min", "None"
3. Click task name, change to "Write report", press Enter
4. Click duration, change to "30", press Enter
5. Click soundscape dropdown, select "Rain"
6. Add two more tasks (3 total)
7. Drag a task by its grip handle — reorder works

**Step 4: Verify persistence**

1. Close the app completely (Cmd+Q)
2. Run `pnpm dev` again
3. "Morning Work" track is selected in sidebar
4. All 3 tasks appear with correct names, durations, soundscapes, and order

**Step 5: Verify edge cases**

1. Create a second track — sidebar shows both, clicking switches between them
2. Delete a task — it disappears
3. Delete a track — it disappears, remaining track auto-selects
4. Delete all tracks — empty state shows "No track selected" with create button

If all checks pass, Phase 2 done criteria is satisfied.

**Step 6: Final commit**

If any tweaks were needed during verification, commit them:

```bash
git add -A
git commit -m "chore: phase 2 verification fixes"
```
