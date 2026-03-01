# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Trolley** (product name: Trollie) is a macOS-native Electron desktop app for audio-guided focus sessions. Users create sequential task chains ("tracks"), then "ride the track" through their workday with voice reminders, ambient soundscapes, and screen edge visual effects. All AI processing runs fully offline — no cloud dependencies.

**Status**: Pre-code / concept phase. The codebase does not yet exist. Use PRODUCT_BRIEF.md and DEVELOPMENT_ROADMAP.md as authoritative references.

## Technology Stack (Decided)

- **Framework**: Electron (initial macOS focus, future cross-platform)
- **UI**: React + TypeScript + shadcn/ui, dark mode only for MVP
- **Audio**: Web Audio API
- **Storage**: SQLite via `better-sqlite3`
- **Speech-to-Text**: Whisper.cpp (tiny or base model, bundled locally)
- **Text-to-Speech**: Piper (bundled locally)
- **Build tooling**: Vite or Webpack (TBD)
- **Testing**: Jest + React Testing Library

## Planned Project Structure

```
src/
├── main/              # Electron main process
│   ├── index.js       # Main entry point
│   ├── audio/         # Audio engine management
│   ├── voice/         # Voice recognition service
│   └── db/            # SQLite database layer
├── renderer/          # Electron renderer process (React UI)
│   ├── components/
│   ├── hooks/
│   ├── store/         # State management
│   └── assets/        # Audio files, images
└── shared/            # Shared types and constants
models/                # Bundled Whisper.cpp + Piper models
resources/             # App icons, installers
```

## Core Data Models

```typescript
interface Task {
  id: string;
  title: string;
  estimatedMinutes: number;
  soundscape: SoundscapeType; // brown-noise | rain | ocean | fire | ambient-electronic
  completed: boolean;
  actualMinutes?: number;
}

interface Track {
  id: string;
  name: string;
  tasks: Task[];
  bufferDuration: number; // seconds between tasks
  createdAt: Date;
}

interface Session {
  id: string;
  trackId: string;
  startTime: Date;
  endTime?: Date;
  tasksCompleted: number;
}
```

## Architecture: Key Module Responsibilities

- **Task Manager**: CRUD operations on tasks/tracks, time tracking, SQLite persistence
- **Audio Engine**: Soundscape playback, volume control, crossfade transitions, voice+ambient mixing via Web Audio API
- **Voice Controller**: Wake word detection ("Okay Trollie" / "Hey Trollie"), Whisper.cpp STT, command parsing, Piper TTS for reminders
- **Timer Service**: Countdown logic, pause/resume, task completion detection, next-task transitions
- **Visual Effects**: Transparent always-on-top overlay window for screen edge glow/tint
- **Buffer Manager**: Orchestrates wind-down audio fade + next-task TTS announcement between tasks

## IPC Pattern

Main process owns audio, voice, database, and timer. Renderer owns UI state. All communication goes through Electron IPC channels — define message contracts in `src/shared/` before implementing either side.

## MVP Scope

**In scope**: Single track (3–5 tasks), 5 soundscapes, voice commands (next/pause/resume/add-5-min), 5-minute voice reminders, basic screen edge glow, 3-second crossfade buffer, dark mode only, keyboard shortcuts, task completion stats.

**Out of scope for MVP**: Multiple saved tracks, light mode, task templates, historical analytics, custom soundscapes, session export, third-party integrations.

## macOS Permissions

The app requires microphone access (voice commands) and potentially accessibility permissions (screen overlay). Build a clear permission request flow with keyboard-only fallback mode.

## Performance Targets

- RAM usage: <300MB during active session
- Voice command latency: <500ms
- Voice command accuracy: >80% in quiet room
- App bundle size: target <500MB (use model quantization if needed)
