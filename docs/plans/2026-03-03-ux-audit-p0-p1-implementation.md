# UX Audit P0+P1 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement the 6 highest-priority UX audit items — dedicated session view, soundscape discovery, warm accent color, onboarding empty states, start button context, and voice announcement strip.

**Architecture:** Six independent changes to the existing Electron + React + TypeScript app. Tasks 1-4 have no interdependencies. Task 5 (announcement IPC) must complete before Task 6 (session view) since the session view consumes the announcement data.

**Tech Stack:** React, TypeScript, Tailwind v4 (OKLCH tokens), shadcn/ui components, lucide-react icons, Web Audio API, Electron IPC.

**Design doc:** `docs/plans/2026-03-03-ux-audit-p0-p1-design.md`

---

## Task 1: Warm Amber Accent Color

**Files:**
- Modify: `src/renderer/src/assets/main.css:3-24` (theme tokens)

**Step 1: Update primary color tokens**

In `src/renderer/src/assets/main.css`, replace these three token values inside the `@theme` block:

```css
@theme {
  /* ... other tokens unchanged ... */
  --color-primary: oklch(0.75 0.15 75);
  --color-primary-foreground: oklch(0.15 0.02 75);
  --color-ring: oklch(0.75 0.12 75);
  /* ... other tokens unchanged ... */
}
```

The old values being replaced:
- `--color-primary: oklch(0.985 0 0)` → `oklch(0.75 0.15 75)`
- `--color-primary-foreground: oklch(0.205 0.015 286.07)` → `oklch(0.15 0.02 75)`
- `--color-ring: oklch(0.871 0.006 286.03)` → `oklch(0.75 0.12 75)`

**Step 2: Verify visually**

Run: `npm run dev`

Check these elements now show warm amber:
- "Start Track" button background
- Active task row border (start a track to see it)
- Focus ring when clicking into a task name input
- "Speaking" text in VoiceStatusBar

**Step 3: Commit**

Stage and summarize for the user to commit: "style: introduce warm amber accent color (P1-A)"

---

## Task 2: Soundscape Labels & Preview

**Files:**
- Modify: `src/renderer/src/components/TaskRow.tsx` (icon, placeholder, preview button)
- Modify: `src/renderer/src/components/TaskList.tsx` (preview coordination)

**Step 1: Add preview coordination to TaskList**

In `src/renderer/src/components/TaskList.tsx`, add state tracking for which task is currently previewing.

Add import for `useState`:
```typescript
import { useState } from 'react'
```

Inside the `TaskList` function body (before `const pointerSensor`), add:
```typescript
const [previewingTaskId, setPreviewingTaskId] = useState<number | null>(null)
```

Add a `stopAllPreviews` callback and pass new props to each `TaskRow`:
```typescript
<TaskRow
  key={task.id}
  task={task}
  isLocked={isLocked}
  isActive={index === activeTaskIndex}
  autoFocus={task.id === autoFocusId}
  isPreviewingOther={previewingTaskId !== null && previewingTaskId !== task.id}
  onPreviewStart={() => setPreviewingTaskId(task.id)}
  onPreviewStop={() => setPreviewingTaskId((prev) => (prev === task.id ? null : prev))}
  onUpdate={(patch) => onUpdate(task.id, patch)}
  onDelete={() => onDelete(task.id)}
  onAutoFocusConsumed={onAutoFocusConsumed}
/>
```

**Step 2: Add icon, placeholder, and preview button to TaskRow**

In `src/renderer/src/components/TaskRow.tsx`:

Add imports:
```typescript
import { GripVertical, Trash2, Volume2, Play, Square } from 'lucide-react'
import { useState, useEffect, useRef, useCallback } from 'react'
import { audioEngine } from '../services/audio-engine'
```

Update the `TaskRowProps` interface to include new props:
```typescript
interface TaskRowProps {
  task: Task
  isLocked: boolean
  isActive: boolean
  autoFocus?: boolean
  isPreviewingOther?: boolean
  onPreviewStart?: () => void
  onPreviewStop?: () => void
  onUpdate: (patch: { name?: string; durationSec?: number; soundscape?: Soundscape }) => void
  onDelete: () => void
  onAutoFocusConsumed?: () => void
}
```

Destructure the new props in the component function signature.

Add preview state and logic inside the component (after the existing `commitDuration` function):
```typescript
const [previewing, setPreviewing] = useState(false)
const previewTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

const stopPreview = useCallback((): void => {
  if (previewTimeoutRef.current) {
    clearTimeout(previewTimeoutRef.current)
    previewTimeoutRef.current = null
  }
  audioEngine.stop()
  setPreviewing(false)
  onPreviewStop?.()
}, [onPreviewStop])

const startPreview = useCallback((): void => {
  if (task.soundscape === 'none') return
  audioEngine.play(task.soundscape)
  setPreviewing(true)
  onPreviewStart?.()
  previewTimeoutRef.current = setTimeout(() => {
    stopPreview()
  }, 5000)
}, [task.soundscape, onPreviewStart, stopPreview])

// Stop preview if another row starts previewing
useEffect(() => {
  if (isPreviewingOther && previewing) {
    stopPreview()
  }
}, [isPreviewingOther, previewing, stopPreview])

// Cleanup on unmount
useEffect(() => {
  return () => {
    if (previewTimeoutRef.current) clearTimeout(previewTimeoutRef.current)
  }
}, [])
```

Replace the soundscape selector section (the `<div className="w-32 shrink-0">` block) with:
```tsx
<div className="flex items-center gap-1 shrink-0">
  <Volume2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
  <div className="w-32">
    <Select
      value={task.soundscape}
      onValueChange={(v) => {
        if (previewing) stopPreview()
        onUpdate({ soundscape: v as Soundscape })
      }}
      disabled={isLocked}
    >
      <SelectTrigger className="border-transparent bg-transparent focus:border-input">
        <SelectValue placeholder="Soundscape" />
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
  {task.soundscape !== 'none' && !isLocked && (
    <Button
      variant="ghost"
      size="icon"
      className="h-7 w-7 shrink-0"
      onClick={previewing ? stopPreview : startPreview}
      title={previewing ? 'Stop preview' : 'Preview soundscape'}
    >
      {previewing ? (
        <Square className="h-3 w-3" />
      ) : (
        <Play className="h-3 w-3" />
      )}
    </Button>
  )}
</div>
```

**Step 3: Verify**

Run: `npm run dev`

Check:
- Each task row now shows a Volume2 icon before the soundscape dropdown
- When no soundscape is selected, the dropdown shows "Soundscape" as placeholder
- When a soundscape is selected, a small play button appears to the right
- Clicking play starts audio for 5 seconds, button changes to stop icon
- Clicking stop (or waiting 5s) stops the preview
- Only one preview plays at a time across all rows

**Step 4: Commit**

Stage and summarize: "feat: add soundscape icon, label, and preview button (P0-B)"

---

## Task 3: Onboarding Empty States

**Files:**
- Modify: `src/renderer/src/App.tsx:301-308` (no-tracks empty state)
- Modify: `src/renderer/src/components/TaskList.tsx:83-94` (no-tasks empty state)

**Step 1: Enhance the no-tracks empty state**

In `src/renderer/src/App.tsx`, replace the existing empty state block (the `else` branch around line 301-308):

```tsx
) : (
  <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-8">
    <h2 className="text-lg font-semibold text-foreground">
      Build your first track
    </h2>
    <p className="text-sm text-muted-foreground max-w-sm">
      A track is a sequence of timed tasks with ambient soundscapes.
      Create one, press play, and ride it through your work.
    </p>
    <Button onClick={handleCreateTrack}>
      Create your first track
    </Button>
  </div>
)}
```

Note: The `Button` here uses the default (primary) variant, which will be amber after Task 1.

**Step 2: Enhance the no-tasks empty state**

In `src/renderer/src/components/TaskList.tsx`, add an empty state above the existing "Add task" button. Replace the return statement:

```tsx
return (
  <div className="flex flex-col gap-2">
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        {tasks.map((task, index) => (
          <TaskRow
            key={task.id}
            task={task}
            isLocked={isLocked}
            isActive={index === activeTaskIndex}
            autoFocus={task.id === autoFocusId}
            onUpdate={(patch) => onUpdate(task.id, patch)}
            onDelete={() => onDelete(task.id)}
            onAutoFocusConsumed={onAutoFocusConsumed}
          />
        ))}
      </SortableContext>
    </DndContext>

    {!isLocked && tasks.length === 0 && (
      <p className="text-sm text-muted-foreground text-center py-6">
        Add your first task to start building this track.
      </p>
    )}

    {!isLocked && (
      <button
        onClick={onAdd}
        className={cn(
          'flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground',
          'hover:text-foreground hover:bg-accent rounded-md transition-colors mt-1'
        )}
      >
        <Plus className="h-4 w-4" />
        Add task
      </button>
    )}
  </div>
)
```

Note: If Task 2 (soundscape preview) was already applied, the `TaskRow` will have additional props. Merge accordingly.

**Step 3: Verify**

Run: `npm run dev`

Check:
- Delete all tracks → see "Build your first track" with description and amber button
- Create a new track → see "Add your first task to start building this track." above the "+ Add task" button
- Add a task → the empty state message disappears

**Step 4: Commit**

Stage and summarize: "feat: add onboarding empty states for tracks and tasks (P1-B)"

---

## Task 4: Session Time on Start Button

**Files:**
- Modify: `src/renderer/src/components/PlaybackControls.tsx:6-12,59-64` (new prop + button label)
- Modify: `src/renderer/src/App.tsx:270-276` (pass prop)

**Step 1: Add totalEstimatedSec prop to PlaybackControls**

In `src/renderer/src/components/PlaybackControls.tsx`, add the prop:

```typescript
interface PlaybackControlsProps {
  status: PlaybackStatus
  remainingSec: number
  currentTaskName: string
  controls: Controls
  disabled: boolean
  totalEstimatedSec: number
}
```

Destructure it in the function parameters.

Add a formatting helper (above the component function, after the existing `formatTime`):
```typescript
function formatEstimate(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.ceil((sec % 3600) / 60)
  if (h > 0) return `${h}h ${m}m`
  return `${m} min`
}
```

Update the idle/completed button (the `(isIdle || isCompleted)` block) to show the time:
```tsx
{(isIdle || isCompleted) && (
  <Button onClick={controls.start} disabled={disabled}>
    <Play className="h-4 w-4 mr-1" />
    {isCompleted ? 'Restart Track' : 'Start Track'}
    {isIdle && totalEstimatedSec > 0 && (
      <span className="ml-1 opacity-70">· {formatEstimate(totalEstimatedSec)}</span>
    )}
  </Button>
)}
```

**Step 2: Pass the prop from App.tsx**

In `src/renderer/src/App.tsx`, compute and pass the total. Replace the `<PlaybackControls` usage (around line 270):

```tsx
<PlaybackControls
  status={playback.status}
  remainingSec={playback.remainingSec}
  currentTaskName={currentTask?.name ?? ''}
  controls={controls}
  disabled={tasks.length === 0}
  totalEstimatedSec={tasks.reduce((sum, t) => sum + t.durationSec, 0)}
/>
```

**Step 3: Verify**

Run: `npm run dev`

Check:
- With a track that has tasks totaling 22 minutes: button says "Start Track · 22 min"
- With tasks totaling 90 minutes: button says "Start Track · 1h 30m"
- With no tasks: button says "Start Track" (no time shown, button is disabled)
- After track completes: button says "Restart Track" (no time appended)

**Step 4: Commit**

Stage and summarize: "feat: show total session time on Start Track button (P1-C)"

---

## Task 5: Voice Announcement IPC Channel

**Files:**
- Modify: `src/shared/ipc.ts:181-195,208-216` (new channel + payload type)
- Modify: `src/main/services/voice.service.ts:42-45` (emit announcement text)
- Modify: `src/preload/index.ts:41-42,97-126` (expose new event + type import)
- Modify: `src/preload/index.d.ts:27,65-75` (type declaration)
- Modify: `src/renderer/src/hooks/useVoice.ts:7-10,33-36,45-87` (subscribe + expose)

**Step 1: Add IPC channel constant and payload type**

In `src/shared/ipc.ts`, add a new channel to `VOICE_CHANNELS` (after `COMMAND_RECOGNIZED`):
```typescript
export const VOICE_CHANNELS = {
  // ... existing channels ...
  COMMAND_RECOGNIZED: 'voice:commandRecognized',
  ANNOUNCEMENT_TEXT: 'voice:announcementText'
} as const
```

Add a new payload type (after `VoiceTtsStatePayload`):
```typescript
export interface VoiceAnnouncementPayload {
  text: string
}
```

**Step 2: Emit announcement text from VoiceService**

In `src/main/services/voice.service.ts`, modify the `speak` method (line 42-45) to also emit the text:
```typescript
speak(text: string): void {
  this.ttsQueue.push(text)
  this.emitAnnouncementText(text)
  this.drainTtsQueue()
}
```

Add a new private method (after `emitTtsState` at the bottom):
```typescript
private emitAnnouncementText(text: string): void {
  if (this.window && !this.window.isDestroyed()) {
    this.window.webContents.send(VOICE_CHANNELS.ANNOUNCEMENT_TEXT, { text })
  }
}
```

Update the import at the top of the file to include the new type:
```typescript
import { VOICE_CHANNELS } from '../../shared/ipc'
import type { VoiceSttStatePayload, VoiceTtsStatePayload } from '../../shared/ipc'
```

(No new type import needed in voice.service.ts since we're constructing the payload inline.)

**Step 3: Expose in preload bridge**

In `src/preload/index.ts`, add the import for the new payload type:
```typescript
import type {
  // ... existing imports ...
  VoiceCommand,
  VoiceAnnouncementPayload,
  // ... rest ...
} from '../shared/ipc'
```

Add the subscription method inside the `voice` object (after `onCommandRecognized`):
```typescript
onAnnouncementText: (cb: (payload: VoiceAnnouncementPayload) => void): (() => void) => {
  const handler = (_: Electron.IpcRendererEvent, p: VoiceAnnouncementPayload): void => cb(p)
  ipcRenderer.on(VOICE_CHANNELS.ANNOUNCEMENT_TEXT, handler)
  return () => ipcRenderer.removeListener(VOICE_CHANNELS.ANNOUNCEMENT_TEXT, handler)
}
```

**Step 4: Update type declaration**

In `src/preload/index.d.ts`, add the import:
```typescript
import type {
  // ... existing imports ...
  VoiceAnnouncementPayload,
  // ... rest ...
} from '../shared/ipc'
```

Add the method to the `voice` section of `TrollieAPI`:
```typescript
voice: {
  // ... existing methods ...
  onCommandRecognized(cb: (command: VoiceCommand) => void): () => void
  onAnnouncementText(cb: (payload: VoiceAnnouncementPayload) => void): () => void
}
```

**Step 5: Subscribe in useVoice hook**

In `src/renderer/src/hooks/useVoice.ts`:

Add `VoiceAnnouncementPayload` to the import from `ipc`:
```typescript
import type { SttState, TtsState, VoiceCommand, VoiceAnnouncementPayload } from '../../../shared/ipc'
```

Add `lastAnnouncement` to the `VoiceState` interface:
```typescript
export interface VoiceState {
  sttState: SttState
  ttsState: TtsState
  lastAnnouncement: string | null
}
```

Update the initial state:
```typescript
const [voiceState, setVoiceState] = useState<VoiceState>({
  sttState: 'idle',
  ttsState: 'idle',
  lastAnnouncement: null
})
```

Subscribe to the new event inside the existing `useEffect` (after `unsubCommand`):
```typescript
const unsubAnnouncement = window.api.voice.onAnnouncementText(
  (payload: VoiceAnnouncementPayload) => {
    setVoiceState((prev) => ({ ...prev, lastAnnouncement: payload.text }))
  }
)
```

Add cleanup in the return:
```typescript
return () => {
  unsubStt()
  unsubTts()
  unsubCommand()
  unsubAnnouncement()
}
```

**Step 6: Verify**

Run: `npm run dev`

Start a track with tasks. Open DevTools console. After the first voice reminder fires (default 5 min, or temporarily lower `reminderIntervalMin` in settings), confirm that `voiceState.lastAnnouncement` in React DevTools shows the announcement text.

Alternatively: verify the IPC event fires by temporarily adding `console.log` in the `onAnnouncementText` subscriber.

**Step 7: Commit**

Stage and summarize: "feat: add voice announcement text IPC channel (P1-D)"

---

## Task 6: Dedicated Session View

**Files:**
- Create: `src/renderer/src/components/SessionView.tsx`
- Modify: `src/renderer/src/App.tsx` (conditional render: TaskList vs SessionView)

**Step 1: Create SessionView component**

Create `src/renderer/src/components/SessionView.tsx`:

```tsx
import type { Task, Soundscape } from '../../../shared/ipc'
import type { PlaybackStatus } from '../hooks/usePlayback'
import { Volume2 } from 'lucide-react'
import { cn } from '@renderer/lib/utils'

interface SessionViewProps {
  tasks: Task[]
  currentTaskIndex: number
  remainingSec: number
  status: PlaybackStatus
  lastAnnouncement: string | null
}

const SOUNDSCAPE_LABELS: Record<Exclude<Soundscape, 'none'>, string> = {
  'brown-noise': 'Brown Noise',
  rain: 'Rain',
  waves: 'Waves',
  fire: 'Fire',
  electronic: 'Electronic'
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function SessionView({
  tasks,
  currentTaskIndex,
  remainingSec,
  status,
  lastAnnouncement
}: SessionViewProps): React.JSX.Element {
  const currentTask = tasks[currentTaskIndex]
  const isBuffering = status === 'buffering'
  const nextTask = tasks[currentTaskIndex + 1]
  const totalDuration = tasks.reduce((sum, t) => sum + t.durationSec, 0)

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-6 px-8">
      {/* Active task display */}
      <div className="text-center">
        {isBuffering ? (
          <>
            <p className="text-sm text-muted-foreground animate-pulse mb-2">
              Transitioning...
            </p>
            {nextTask && (
              <h2 className="text-2xl font-semibold">
                Next up: {nextTask.name}
              </h2>
            )}
          </>
        ) : (
          <>
            <h2 className="text-2xl font-semibold">{currentTask?.name}</h2>
            {currentTask?.soundscape !== 'none' && currentTask?.soundscape && (
              <div className="flex items-center justify-center gap-1.5 mt-2 text-sm text-muted-foreground">
                <Volume2 className="h-3.5 w-3.5" />
                <span>{SOUNDSCAPE_LABELS[currentTask.soundscape]}</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Countdown timer */}
      {!isBuffering && (
        <div
          className={cn(
            'text-5xl font-mono tabular-nums font-light',
            remainingSec <= 60 && 'text-destructive'
          )}
        >
          {formatTimer(remainingSec)}
        </div>
      )}

      {/* Announcement strip */}
      {lastAnnouncement && (
        <p className="text-xs text-muted-foreground text-center max-w-md truncate">
          {lastAnnouncement}
        </p>
      )}

      {/* Track progress bar */}
      <div className="w-full max-w-lg mt-4">
        <div className="flex w-full h-2 rounded-full overflow-hidden gap-0.5">
          {tasks.map((task, index) => {
            const segmentWidth = totalDuration > 0 ? (task.durationSec / totalDuration) * 100 : 0

            let fillPercent = 0
            if (index < currentTaskIndex) {
              fillPercent = 100
            } else if (index === currentTaskIndex && !isBuffering) {
              const elapsed = task.durationSec - remainingSec
              fillPercent = task.durationSec > 0 ? (elapsed / task.durationSec) * 100 : 0
            }

            return (
              <div
                key={task.id}
                className="relative h-full rounded-full bg-muted overflow-hidden"
                style={{ width: `${segmentWidth}%` }}
              >
                <div
                  className={cn(
                    'absolute inset-y-0 left-0 rounded-full transition-all duration-1000',
                    index < currentTaskIndex ? 'bg-primary' : 'bg-primary/60'
                  )}
                  style={{ width: `${fillPercent}%` }}
                />
              </div>
            )
          })}
        </div>

        {/* Task labels below progress bar */}
        <div className="flex w-full mt-1.5 gap-0.5">
          {tasks.map((task, index) => {
            const segmentWidth = totalDuration > 0 ? (task.durationSec / totalDuration) * 100 : 0
            return (
              <span
                key={task.id}
                className={cn(
                  'text-[10px] truncate text-center',
                  index === currentTaskIndex
                    ? 'text-foreground font-medium'
                    : 'text-muted-foreground'
                )}
                style={{ width: `${segmentWidth}%` }}
              >
                {task.name}
              </span>
            )
          })}
        </div>
      </div>
    </div>
  )
}
```

**Step 2: Wire SessionView into App.tsx**

In `src/renderer/src/App.tsx`, add the import:
```typescript
import { SessionView } from './components/SessionView'
```

Replace the main content area (the section between `TrackStatsBar` and `VoiceStatusBar`, around lines 279-293) with conditional rendering:

```tsx
<TrackStatsBar stats={trackStats} tasks={tasks} />
```

becomes (hide stats bar during session):

```tsx
{!isActive && <TrackStatsBar stats={trackStats} tasks={tasks} />}
```

Replace the task list scroll area:
```tsx
<div className="flex-1 overflow-y-auto px-6 py-4">
  <TaskList
    tasks={tasks}
    isLocked={isLocked}
    activeTaskIndex={isActive ? playback.currentTaskIndex : null}
    autoFocusId={autoFocusTaskId}
    onAdd={handleAddTask}
    onUpdate={handleUpdateTask}
    onDelete={handleDeleteTask}
    onReorder={handleReorder}
    onAutoFocusConsumed={() => setAutoFocusTaskId(null)}
  />
</div>
```

with:

```tsx
{isActive ? (
  <SessionView
    tasks={tasks}
    currentTaskIndex={playback.currentTaskIndex}
    remainingSec={playback.remainingSec}
    status={playback.status}
    lastAnnouncement={voiceState.lastAnnouncement}
  />
) : (
  <div className="flex-1 overflow-y-auto px-6 py-4">
    <TaskList
      tasks={tasks}
      isLocked={isLocked}
      activeTaskIndex={null}
      autoFocusId={autoFocusTaskId}
      onAdd={handleAddTask}
      onUpdate={handleUpdateTask}
      onDelete={handleDeleteTask}
      onReorder={handleReorder}
      onAutoFocusConsumed={() => setAutoFocusTaskId(null)}
    />
  </div>
)}
```

Note: `activeTaskIndex` is now always `null` for the TaskList since it only renders when idle. The SessionView handles active state display.

**Step 3: Verify**

Run: `npm run dev`

Check:
- **Idle state**: Task editor appears as before (with all earlier improvements)
- **Start track**: Task list disappears, session view appears with:
  - Large task name centered
  - Soundscape label below (if not "none")
  - Large countdown timer
  - Segmented progress bar at bottom showing all tasks
  - Active segment filling in real-time
- **Buffer transition**: Shows "Transitioning..." + "Next up: {name}"
- **Pause/Resume**: Timer freezes/resumes, session view stays visible
- **Stop**: Session view disappears, task editor returns
- **Track complete**: Session view disappears (status becomes 'completed', `isActive` becomes false)
- **Voice reminder fires**: Announcement text appears below the timer

**Step 4: Commit**

Stage and summarize: "feat: add dedicated in-session view with progress bar (P0-A)"

---

## Verification Checklist

After all 6 tasks are complete, verify the full flow:

1. Fresh app start with no tracks → warm amber "Create your first track" button with explanation text
2. Create a track → "Add your first task..." prompt appears
3. Add 3 tasks with different soundscapes → volume icon and "Soundscape" placeholder visible
4. Preview a soundscape → 5-second audio preview plays, button toggles to stop
5. Start button shows total time → "Start Track · 15 min"
6. Click Start → session view slides in with large task name, timer, progress bar
7. Wait for voice reminder → announcement text appears below timer in session view
8. Track completes → returns to task editor
