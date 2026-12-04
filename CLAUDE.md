# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Trolley** (product name: Trollie) is a macOS-native Electron desktop app for audio-guided focus sessions. Users create sequential task chains ("tracks") and "ride the track" through their workday with voice reminders, ambient soundscapes, and screen edge visual effects. All AI processing runs fully offline — no cloud dependencies.

**Status**: Implemented and packaged (see `version` in `package.json`). Phases 0–5 are built, along with a free tier and paid licensing; current work is integration, polish, and distribution (Phase 6). `README.md` documents every user-facing feature. See `PRODUCT_BRIEF.md` for product context and `docs/plans/` for the design history.

## Technology Stack

- **Package Manager**: pnpm (always use `pnpm` — never `npm` or `yarn`)
- **Framework**: Electron 33 + electron-vite + React 18 + TypeScript
- **UI**: Tailwind CSS 4 with shadcn/ui-style components (`src/renderer/src/components/ui/`), Radix Select, lucide icons, dnd-kit for drag-and-drop. Dark mode only. Follow `docs/STYLE_GUIDE.md`.
- **Audio**: Web Audio API (`src/renderer/src/services/audio-engine.ts` + `soundscapes/`)
- **Storage**: SQLite via `better-sqlite3` (WAL mode), in the Electron `userData` folder
- **Speech-to-Text**: whisper.cpp CLI + `ggml-tiny.en`, expected at `resources/whisper/` (not in git, no download script). Microphone capture uses SoX `rec`.
- **Text-to-Speech**: Kokoro-82M (q8 ONNX) via `kokoro-js` / `@huggingface/transformers`, run on CPU in the main process. Model files go in `resources/models/kokoro/` via `pnpm download:models` (git-ignored). Piper is no longer used. `SayTtsProvider` (macOS `say`) is an alternative provider.

## Commands

- `pnpm dev`: run in development mode
- `pnpm typecheck`: type-check the `node` (main/preload) and `web` (renderer) projects. Run this after changes.
- `pnpm lint` / `pnpm format`: ESLint / Prettier
- `pnpm download:models`: fetch the Kokoro model and voices
- `pnpm build:mac` (also `:win`, `:linux`, `:unpack`): package the app. `prebuild` downloads the models, generates `THIRD_PARTY_LICENSES.txt`, and type-checks.

There is no test suite; check changes manually in `pnpm dev`.

## Architecture

- **`src/shared/ipc.ts`** is the single source of truth for IPC channel names, domain types (`Track`, `Task`, `Session`, `AppSettings`, `VoiceCommand`, …), and request/payload shapes. Add new channels and types here first. IPC handlers return `IpcResult<T>` (`{ ok, data?, error? }`).
- **Main process** (`src/main/`): `index.ts` wires the services together, builds the app menu, registers the global `Control+Space` push-to-talk shortcut, and handles `trollie://activate` deep links. Services:
  - `DatabaseService`: schema plus queries for tracks, tasks, sessions, `session_task_log`, and key/value settings. **It deletes the DB when the app version changes.**
  - `TimerService`: 1 s ticks pushed to the renderer. Tick listeners drive the voice reminders.
  - `VoiceService`: serialized TTS queue, tick-driven reminders (random templates, nothing in the last 90 s), push-to-talk to whisper to `command-parser.ts`.
  - `OverlayService`: transparent, click-through, always-on-top window for the edge glow and task label (`src/renderer/overlay/`).
  - `LicenseService`: offline Ed25519 JWT verification against `resources/license/public.pem`.
- **Preload** (`src/preload/`): context-isolated `window.api` for the main window and `window.overlayApi` for the overlay.
- **Renderer** (`src/renderer/src/`): `App.tsx` owns the track/task state and the voice announcements. `usePlayback` is the playback state machine (`idle → playing ⇄ paused → buffering → completed`) and handles the 1.5 s crossfades between tasks. `useVoice` handles ducking and dispatches voice commands. `useKeyboardShortcuts` and `useSettings` cover shortcuts and settings.
- **Free tier**: 3 tasks per track (`FREE_TIER_MAX_TASKS`, enforced in the renderer in `App.tsx` and `TaskList.tsx`).

## Development Phases

Work was organized into 7 capability milestones. Each phase produces a launchable, manually verifiable build. See `docs/plans/2026-03-01-phased-roadmap-design.md` for scope and done criteria per phase.

| #   | Phase                | Done when...                                                    |
| --- | -------------------- | --------------------------------------------------------------- |
| 0   | Bootstrap            | `pnpm dev` opens a window without errors                        |
| 1   | Foundation           | Audio, timer, DB, and AI models verifiable via DevTools console |
| 2   | Task Management UI   | 3-task track persists across app restarts                       |
| 3   | Playback Engine      | Track runs through tasks automatically with audio               |
| 4   | Voice Layer          | Track fully controllable hands-free via voice commands          |
| 5   | Visual Effects       | Screen edge glow activates/deactivates with track state         |
| 6   | Integration & Polish | Full session works end-to-end, RAM <300MB                       |

## Git & Commit Policy

- **No autonomous commits.** Claude Code, agents, and subagents must NEVER run `git commit`, `git push`, or any other git write commands on their own.
- All commits are performed manually by the developer. When work is ready, summarize the changes and let the user commit.
- This applies to all contexts: main conversation, subagents, background agents, worktree agents, and any other spawned processes.
