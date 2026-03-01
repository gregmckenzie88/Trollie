# Phased Development Roadmap Design

**Date**: 2026-03-01
**Project**: Trolley (Trollie)
**Approach**: Option C — Bootstrap + Foundation Layer + Feature Layers
**Development model**: AI-assisted, solo direction and review
**Done criteria**: Each phase produces a launchable app where the new capability can be manually verified.

---

## Phase Overview

Seven capability milestones, each building on the last.

| #   | Phase                | What you can do when it's done                                                                |
| --- | -------------------- | --------------------------------------------------------------------------------------------- |
| 0   | Bootstrap            | Launch the app. See a window. Nothing crashes.                                                |
| 1   | Foundation           | Audio plays, timer counts, data persists, IPC works — all testable via dev tools/console.     |
| 2   | Task Management UI   | Create, edit, reorder, and delete tasks in the UI. Track is saved and reloads on restart.     |
| 3   | Playback Engine      | Start a track. Timer runs. Soundscape plays. Task advances automatically. Pause/resume works. |
| 4   | Voice Layer          | Voice reminders announce task name and time remaining. Voice commands control playback.       |
| 5   | Visual Effects       | Screen edge glow activates when a track is running. Deactivates on pause/stop.                |
| 6   | Integration & Polish | End-to-end flow works. Buffer transitions, keyboard shortcuts, settings panel, stats.         |

---

## Phase Details

### Phase 0 — Bootstrap

**Goal**: Prove the Electron + React + TypeScript scaffold works end-to-end.

**In scope**:

- Initialize Electron app with Vite + React + TypeScript
- Main window renders a React component
- IPC channel example (ping/pong) confirms main ↔ renderer communication works
- ESLint + Prettier configured
- `npm run dev` starts the app, `npm run build` produces a packaged binary

**Done when**: `npm run dev` opens a window and the app shell renders without errors.

---

### Phase 1 — Foundation

**Goal**: All low-level infrastructure exists and is independently verifiable — no UI required.

**In scope**:

- SQLite database layer (`better-sqlite3`) with schema for Task, Track, Session
- Audio engine: loads a soundscape file and plays/stops it via Web Audio API (testable via DevTools console or a debug button)
- Timer service: starts, pauses, resumes, fires completion event
- Whisper.cpp and Piper models downloaded and confirmed loading (console output is sufficient)
- IPC contracts defined in `src/shared/` for all major operations (audio, timer, voice, db)

**Done when**: DevTools console can manually trigger each subsystem — audio plays, timer ticks, database reads/writes, models load without error.

---

### Phase 2 — Task Management UI

**Goal**: The core UI exists and data persists.

**In scope**:

- Task list component: add, edit, reorder, delete tasks
- Task fields: name, estimated duration, soundscape selector
- Track saved to SQLite on change, reloaded on app restart
- Dark mode design system (shadcn/ui tokens)
- Playback controls visible but disabled/placeholder (no playback logic yet)

**Done when**: A 3-task track can be created, the app closed and reopened, and the same track reappears.

---

### Phase 3 — Playback Engine

**Goal**: The core focus experience works end-to-end.

**In scope**:

- Start/pause/stop track controls wired to timer and audio engine
- Timer counts down and displays in UI
- Soundscape plays when track starts, pauses when paused, crossfades between tasks
- Automatic task advancement when timer hits zero
- Buffer transition: 3-second audio fade between tasks
- Completion detection: final task ends, track stops

**Done when**: A 2-task track with short durations runs through both tasks automatically, with audio playing and crossfading, and completes without intervention.

---

### Phase 4 — Voice Layer

**Goal**: Hands-free control and audio reminders work.

**In scope**:

- Piper TTS generates and plays voice reminders every 5 minutes ("You're working on X, Y minutes remaining")
- Buffer transition announcement via TTS ("Next up: X")
- Whisper.cpp STT with wake word detection ("Okay Trollie" / "Hey Trollie")
- Voice commands: next task, pause, resume, add 5 minutes
- Visual mic indicator showing listening state in UI

**Done when**: A track can be started, voice reminders are heard, and the track can be fully controlled hands-free via voice commands.

---

### Phase 5 — Visual Effects

**Goal**: The screen edge overlay works as a peripheral focus anchor.

**In scope**:

- Transparent, always-on-top overlay window
- Edge glow rendered with CSS/Canvas (single color, configurable intensity)
- Overlay activates when track starts, deactivates on pause/stop
- macOS permissions handled gracefully (no crash if denied)

**Done when**: Starting a track causes the screen edge glow to appear; pausing makes it disappear.

---

### Phase 6 — Integration & Polish

**Goal**: Everything works together as a coherent product.

**In scope**:

- Full end-to-end flow verified: create track → start → voice control → complete
- Keyboard shortcuts (Space = play/pause, Cmd+N = new task, etc.)
- Settings panel: reminder frequency, audio volume, effect intensity
- Basic session stats: tasks completed, actual vs. estimated time
- Memory leak and performance audit (target: <300MB RAM during active session)
- macOS notarization prep for distribution

**Done when**: A full 3-task focus session can be run start to finish using only voice commands, with no manual intervention required, and RAM stays under 300MB.

---

## Dependencies

```
Phase 0: Bootstrap
    ↓
Phase 1: Foundation  (depends on: working Electron scaffold)
    ↓
Phase 2: Task UI     (depends on: SQLite layer, IPC contracts)
    ↓
Phase 3: Playback    (depends on: audio engine, timer service, task UI)
    ↓
Phase 4: Voice       (depends on: playback engine, TTS/STT models loaded)
    ↓
Phase 5: Visual FX   (depends on: playback state events from Phase 3)
    ↓
Phase 6: Polish      (depends on: all prior phases complete)
```

Phase 5 (Visual Effects) depends only on playback state events, so it could technically be developed in parallel with Phase 4 if desired.
