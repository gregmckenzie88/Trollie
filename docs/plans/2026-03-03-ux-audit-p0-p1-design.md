# UX Audit Response: P0 + P1 Design

**Date**: 2026-03-03
**Scope**: Address the 6 highest-priority items from the UX audit (P0 and P1)
**Source**: `UX_Audit.md` (2026-03-03)

---

## Items Covered

| ID | Priority | Item | Section |
|----|----------|------|---------|
| P0-A | P0 | Dedicated in-session view | [1. Session View](#1-session-view) |
| P0-B | P0 | Soundscape labels and preview | [2. Soundscape Discovery](#2-soundscape-discovery) |
| P1-A | P1 | Warm accent color | [3. Accent Color](#3-accent-color) |
| P1-B | P1 | Onboarding empty state | [4. Empty States](#4-empty-states) |
| P1-C | P1 | Session time on Start button | [5. Start Button Context](#5-start-button-context) |
| P1-D | P1 | Visual equivalents for voice announcements | [6. Announcement Strip](#6-announcement-strip) |

Items NOT covered (deferred to a future P2/P3 pass): stats bar readability, task delete/edit affordances, track metaphor reinforcement, icon legibility, typographic variation, sidebar metadata, voice status bar enrichment.

---

## 1. Session View

**Audit finding**: The active focus session has no dedicated design. The task editor with a highlighted row does not create an immersive experience. (Sections 7.1, 7.2, Priority table P0)

**Decision**: Overlay/transition style — the task list recedes and the session view takes focus, rather than navigating to a completely separate page.

### Design

Create a new `SessionView` component that renders in place of the `TaskList` scroll area when playback is active (`status` is `playing`, `paused`, or `buffering`).

**Layout (top to bottom within the main content area):**

```
┌─────────────────────────────────────────────────┐
│  Header bar (unchanged): track name + controls  │
├─────────────────────────────────────────────────┤
│                                                 │
│        Active task name (large typography)       │
│        Soundscape label (muted, with icon)       │
│                                                 │
│            ┌──────────────┐                     │
│            │   MM : SS    │  countdown timer    │
│            └──────────────┘                     │
│                                                 │
│   Announcement strip (last voice text, muted)   │
│                                                 │
│  ┌─┬─┬─┬─┬─┬─┐  Track progress bar            │
│  │1│2│3│4│5│6│  (segments = tasks, filled =     │
│  └─┴─┴─┴─┴─┴─┘   completed, active highlighted)│
│                                                 │
│  Voice status bar (unchanged, bottom)           │
└─────────────────────────────────────────────────┘
```

**Active task display:**
- Task name rendered at `text-2xl font-semibold`, centered
- Below it: soundscape name in `text-sm text-muted-foreground` with a `Volume2` icon (if not "none")
- Countdown timer in large `text-4xl font-mono tabular-nums`, centered
- Timer turns `text-destructive` when <= 60 seconds remaining (existing behavior, carried forward)

**Track progress bar:**
- Horizontal segmented bar at the bottom of the session area
- Each task is a segment proportional to its duration relative to total track time
- Completed tasks: filled with `bg-primary` (amber)
- Active task: filled proportionally based on elapsed time, lighter shade `bg-primary/50`
- Future tasks: `bg-muted`
- Task names appear as labels below each segment in `text-xs text-muted-foreground`
- This addresses audit item 7.2 (track metaphor under-expressed) as a bonus

**Transitions:**
- When playback starts: the TaskList area fades out (opacity 0 over 200ms), then SessionView fades in (opacity 0 -> 1 over 200ms)
- When playback stops/completes: reverse
- Use CSS transitions on a wrapper div, not a library dependency
- During `buffering` state: the active task display shows "Next up: {task name}" with `animate-pulse`, consistent with existing buffering indicator

**Component interface:**
```typescript
interface SessionViewProps {
  tasks: Task[]
  currentTaskIndex: number
  remainingSec: number
  status: PlaybackStatus
  lastAnnouncement: string | null
}
```

**What stays the same:**
- Header bar with PlaybackControls — no changes
- VoiceStatusBar at the bottom — no changes
- TrackStatsBar — hidden during active session (it shows historical data, not relevant mid-session)

### Files touched
- New: `src/renderer/src/components/SessionView.tsx`
- Modified: `src/renderer/src/App.tsx` (conditional render: TaskList vs SessionView)
- Modified: `src/renderer/src/components/TrackStatsBar.tsx` (hide during session, or handled by parent)

---

## 2. Soundscape Discovery

**Audit finding**: The soundscape dropdown has no label, icon, or preview capability. Users can't tell what it controls or hear options before committing. (Sections 2.1, 7.3, Priority table P0)

### Design

Modify `TaskRow.tsx` to add a label icon and inline preview capability.

**Visual changes to each task row:**
```
[grip] [task name input] [min input] [Volume2 icon] [Soundscape ▾] [▶ preview] [trash]
```

- Add a `Volume2` icon (14px, `text-muted-foreground`) immediately before the soundscape `<Select>` as a visual label
- Change the Select placeholder from "None" to "Soundscape" in muted text, so first-time users see the word
- When a soundscape other than "none" is selected, render a small play/stop toggle button (ghost variant, icon size) to the right of the Select

**Preview behavior:**
- Clicking the play button calls `audioEngine.play(soundscape)` with the selected soundscape
- A 5-second `setTimeout` auto-stops the preview via `audioEngine.stop()`
- Clicking stop (or clicking play on a different row) stops the current preview immediately
- Starting the track stops any active preview
- The preview button shows `Play` icon when idle, `Square` icon when previewing
- Preview is disabled when `isLocked` (during playback)

**State management:**
- Preview state is local to `TaskRow` (a `previewing: boolean` state)
- A callback prop `onPreviewStart` notifies the parent `TaskList` so it can stop previews on other rows (only one preview at a time)
- `TaskList` tracks `previewingTaskId: number | null` and passes `isPreviewingOther` as a prop to stop conflicting previews

### Files touched
- Modified: `src/renderer/src/components/TaskRow.tsx` (icon, placeholder, preview button)
- Modified: `src/renderer/src/components/TaskList.tsx` (preview coordination)
- Uses: `src/renderer/src/services/audio-engine.ts` (existing `play()` / `stop()`)

---

## 3. Accent Color

**Audit finding**: The UI is entirely dark gray and white with no accent color. Interactive elements lack visual anchors. The product's "warm, calm, encouraging" personality is not reflected. (Sections 4.1, Priority table P1)

### Design

Update the OKLCH color tokens in `main.css` to introduce a warm amber/gold accent as the primary color.

**Token changes:**

| Token | Current | New |
|-------|---------|-----|
| `--color-primary` | `oklch(0.985 0 0)` (off-white) | `oklch(0.75 0.15 75)` (warm amber) |
| `--color-primary-foreground` | `oklch(0.205 0.015 286.07)` (dark) | `oklch(0.15 0.02 75)` (dark on amber) |
| `--color-ring` | `oklch(0.871 0.006 286.03)` (gray) | `oklch(0.75 0.12 75)` (amber ring) |

**What picks up the accent automatically** (via existing Tailwind classes):
- "Start Track" button (`bg-primary text-primary-foreground`)
- Active task row border (`border-primary bg-primary/5`)
- Focus rings on inputs and selects (`ring-ring`)
- Active sidebar item (currently uses `bg-accent` which is gray — this stays gray, the sidebar highlight is intentionally subtle)

**What needs manual audit:**
- `PlaybackControls.tsx`: The "Start Track" and "Resume" buttons use the default `Button` variant, which maps to `bg-primary`. With amber, this becomes the warm CTA. Correct.
- `TaskRow.tsx`: Active row uses `border-primary bg-primary/5`. Amber border + 5% amber tint. Correct.
- `VoiceStatusBar.tsx`: "Speaking" state uses `text-primary`. Will become amber. Correct — speech is a primary action.

**No changes needed to any component files.** The accent propagates entirely through the token swap.

### Files touched
- Modified: `src/renderer/src/assets/main.css` (3 token values)

---

## 4. Empty States

**Audit finding**: No onboarding or empty-state guidance. New users see a barren interface with no explanation of the track metaphor. (Section 2.3, Priority table P1)

### Design

Two empty states, each in a different location:

**Empty state 1: No tracks exist** (shown in the main content area when `tracks.length === 0`)

Currently renders: "No track selected" + ghost "Create your first track" button.

Replace with:
```
                Build your first track

  A track is a sequence of timed tasks with ambient
  soundscapes. Create one, press play, and ride it
  through your work.

            [ Create your first track ]   (primary button, amber)
```

- Centered vertically and horizontally in the main content area
- Headline: `text-lg font-semibold text-foreground`
- Body: `text-sm text-muted-foreground max-w-sm text-center`
- Button: primary variant (amber), not ghost

**Empty state 2: Track exists but has no tasks** (shown inside the task list area when `tasks.length === 0`)

Currently renders: just the "+ Add task" ghost button.

Replace with:
```
  Add your first task to start building this track.

                  [ + Add task ]
```

- `text-sm text-muted-foreground` centered in the scroll area
- The existing "+ Add task" button, slightly more prominent (default variant instead of ghost, or just larger text)

### Files touched
- Modified: `src/renderer/src/App.tsx` (enhanced no-tracks empty state)
- Modified: `src/renderer/src/components/TaskList.tsx` (enhanced no-tasks empty state)

---

## 5. Start Button Context

**Audit finding**: The "Start Track" button doesn't communicate what's about to happen. Showing total session time would set expectations. (Section 3.4, Priority table P1)

### Design

When the track is idle and has tasks, the Start button shows the total estimated time:

```
[ ▶ Start Track · 22 min ]
```

**Implementation:**
- Add `totalEstimatedSec: number` prop to `PlaybackControls`
- In the idle branch, append formatted time after a middle dot separator
- Format: `Xm` for < 60 min, `Xh Ym` for >= 60 min (e.g., "5 min", "1h 30m")
- Only shown when `totalEstimatedSec > 0`
- Computed in `App.tsx`: `tasks.reduce((sum, t) => sum + t.durationSec, 0)` (already computed in `TrackStatsBar`, extract to a shared derivation)

### Files touched
- Modified: `src/renderer/src/components/PlaybackControls.tsx` (new prop, button label)
- Modified: `src/renderer/src/App.tsx` (pass prop)

---

## 6. Announcement Strip

**Audit finding**: Voice reminders have no visual equivalent. Deaf/HoH users miss all audio announcements. (Section 5.4, Priority table P1)

### Design

Add a persistent text strip in the session view that mirrors voice announcements.

**Visual:**
- Positioned between the countdown timer and the track progress bar in the `SessionView` layout
- Shows the text of the most recent voice announcement
- Styled: `text-xs text-muted-foreground text-center` with a subtle top/bottom border or padding
- When no announcement has been made yet: hidden (zero height, no layout impact)
- Truncated to a single line with ellipsis if the announcement text is unusually long

**Data flow:**
1. Main process `VoiceService.speak()` already receives the text string
2. Add a new push event: `VOICE_CHANNELS.ANNOUNCEMENT_TEXT` — sent from main alongside every TTS speak call, carrying `{ text: string }`
3. `useVoice` hook subscribes to this event and exposes `lastAnnouncement: string | null`
4. `App.tsx` passes `lastAnnouncement` to `SessionView`
5. `SessionView` renders it in the announcement strip

**Why a new IPC event instead of deriving from existing state:**
- The renderer doesn't currently know what text TTS is speaking — it only knows the TTS state (`speaking` / `idle`)
- The text is constructed in different places (`App.tsx` for task announcements, `VoiceService` for reminders), so the authoritative source is the main process speak queue

### Files touched
- Modified: `src/shared/ipc.ts` (new channel constant, new payload type)
- Modified: `src/main/services/voice.service.ts` (emit announcement text on speak)
- Modified: `src/preload/index.ts` (expose new event listener)
- Modified: `src/renderer/src/hooks/useVoice.ts` (subscribe, expose `lastAnnouncement`)
- New: Announcement strip is part of `SessionView.tsx` (no separate component needed)

---

## Implementation Order

Dependencies flow downward:

```
1. P1-A  Accent color           (no deps, standalone CSS change)
2. P0-B  Soundscape discovery   (no deps, self-contained in TaskRow/TaskList)
3. P1-B  Empty states           (no deps, small App.tsx + TaskList changes)
4. P1-C  Start button context   (no deps, small PlaybackControls change)
5. P1-D  Announcement strip     (IPC + hook changes needed before SessionView)
6. P0-A  Session view           (depends on P1-D for announcement strip integration)
```

Items 1-4 are independent and can be implemented in parallel. Item 5 must precede item 6.
