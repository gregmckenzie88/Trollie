# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Trolley** (product name: Trollie) is a macOS-native Electron desktop app for audio-guided focus sessions. Users create sequential task chains ("tracks") and "ride the track" through their workday with voice reminders, ambient soundscapes, and screen edge visual effects. All AI processing runs fully offline — no cloud dependencies.

**Status**: Pre-code / concept phase. See `PRODUCT_BRIEF.md` for product context and `docs/plans/2026-03-01-phased-roadmap-design.md` for the full development plan.

## Technology Stack

- **Package Manager**: pnpm (always use `pnpm` — never `npm` or `yarn`)
- **Framework**: Electron + React + TypeScript
- **UI**: shadcn/ui, dark mode only for MVP
- **Audio**: Web Audio API
- **Storage**: SQLite via `better-sqlite3`
- **Speech-to-Text**: Whisper.cpp (bundled locally)
- **Text-to-Speech**: Piper (bundled locally)

## Development Phases

Work is organized into 7 capability milestones. Each phase produces a launchable, manually verifiable build. See `docs/plans/2026-03-01-phased-roadmap-design.md` for scope and done criteria per phase.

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
