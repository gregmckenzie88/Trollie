# Phase 4 — Voice Layer Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add hands-free voice control and audio reminders to the playback engine — TTS announces tasks and gives periodic reminders, STT via push-to-talk recognizes voice commands.

**Architecture:** Clean architecture with pluggable `ITtsProvider`/`ISttProvider` interfaces (swap macOS `say` for Piper in Phase 6 by creating one file). `VoiceService` in main process coordinates TTS queue, STT lifecycle, and reminder scheduling. Separate `useVoice` hook in renderer subscribes to push events and dispatches commands to `usePlayback` controls. `AudioEngine` ducks soundscape volume during speech.

**Tech Stack:** macOS `say` command (TTS), Whisper.cpp binary (STT), `sox`/`rec` (audio recording), Electron `globalShortcut` (push-to-talk), existing IPC patterns.

**Decisions made:**
- TTS: macOS `say` command (zero dependencies, swap to Piper in Phase 6)
- STT: Whisper.cpp native binary (fully offline)
- Wake word: Push-to-talk via `Control+Space` (not always-on)
- Reminders: Every 5 min, duck soundscape, announce on task start
- Commands: next, pause, resume, add 5 min — with voice confirmation
- UI: Bottom status bar showing mic/TTS state

---

## Task 1: Add Voice IPC Contracts to `src/shared/ipc.ts`

**Files:**
- Modify: `src/shared/ipc.ts:23-30` (extend TIMER_CHANNELS), append new types

**Step 1: Add `ADD_TIME` to `TIMER_CHANNELS`**

In `src/shared/ipc.ts`, add `ADD_TIME: 'timer:addTime'` to the existing `TIMER_CHANNELS` object:

```typescript
export const TIMER_CHANNELS = {
  START: 'timer:start',
  PAUSE: 'timer:pause',
  RESUME: 'timer:resume',
  STOP: 'timer:stop',
  ADD_TIME: 'timer:addTime',
  TICK: 'timer:tick',
  COMPLETE: 'timer:complete'
} as const
```

**Step 2: Append `VOICE_CHANNELS` and all voice types**

Append to end of `src/shared/ipc.ts`:

```typescript
// ─── Voice IPC Channels ──────────────────────────────────────────────────────

export const VOICE_CHANNELS = {
  // Renderer → Main (invoke/handle)
  SPEAK: 'voice:speak',
  STOP_SPEAKING: 'voice:stopSpeaking',
  START_LISTENING: 'voice:startListening',
  ABORT_LISTENING: 'voice:abortListening',
  START_REMINDERS: 'voice:startReminders',
  STOP_REMINDERS: 'voice:stopReminders',
  UPDATE_REMINDER_CONTEXT: 'voice:updateReminderContext',

  // Main → Renderer (push via webContents.send)
  STT_STATE: 'voice:sttState',
  TTS_STATE: 'voice:ttsState',
  COMMAND_RECOGNIZED: 'voice:commandRecognized'
} as const

// ─── Voice Domain Types ──────────────────────────────────────────────────────

export type SttState = 'idle' | 'listening' | 'transcribing'
export type TtsState = 'idle' | 'speaking'

export type VoiceCommand =
  | { type: 'next-task' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'add-time'; seconds: number }

// ─── Voice Push Event Payloads ───────────────────────────────────────────────

export interface VoiceSttStatePayload {
  state: SttState
}

export interface VoiceTtsStatePayload {
  state: TtsState
}

// ─── Voice Request Types ─────────────────────────────────────────────────────

export interface VoiceSpeakRequest {
  text: string
}

export interface VoiceStartRemindersRequest {
  taskName: string
  remainingSec: number
}

export interface VoiceUpdateReminderContextRequest {
  taskName: string
  remainingSec: number
}

// ─── Timer Addition ──────────────────────────────────────────────────────────

export interface TimerAddTimeRequest {
  seconds: number
}
```

**Step 3: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS (new types are only additions, nothing consumes them yet)

**Step 4: Commit**

```bash
git add src/shared/ipc.ts
git commit -m "feat(voice): add voice IPC channels and domain types"
```

---

## Task 2: Create TTS and STT Provider Interfaces

**Files:**
- Create: `src/main/voice/tts-provider.interface.ts`
- Create: `src/main/voice/stt-provider.interface.ts`

**Step 1: Create TTS provider interface**

Create `src/main/voice/tts-provider.interface.ts`:

```typescript
export interface ITtsProvider {
  /** Speak text. Resolves when speech finishes. */
  speak(text: string): Promise<void>
  /** Kill any in-progress speech immediately. */
  cancel(): void
  /** Release all resources. */
  destroy(): void
}
```

**Step 2: Create STT provider interface**

Create `src/main/voice/stt-provider.interface.ts`:

```typescript
export interface ISttProvider {
  /**
   * Record audio for up to maxDurationMs, then transcribe.
   * Resolves with the transcript string (empty string if nothing detected).
   */
  transcribe(maxDurationMs: number): Promise<string>
  /** Abort an in-progress recording/transcription. */
  abort(): void
  /** Release all resources. */
  destroy(): void
}
```

**Step 3: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 4: Commit**

```bash
git add src/main/voice/
git commit -m "feat(voice): add ITtsProvider and ISttProvider interfaces"
```

---

## Task 3: Add `addTime` to TimerService

**Files:**
- Modify: `src/main/services/timer.service.ts:36-41` (add method after `stop()`)
- Modify: `src/main/ipc/timer.handlers.ts:15-20` (register handler)

**Step 1: Add `addTime` method to `TimerService`**

In `src/main/services/timer.service.ts`, add after the `stop()` method (after line 41):

```typescript
  addTime(seconds: number): void {
    if (this.state === 'idle') return
    this.durationSec += seconds
    // Push an immediate tick so the UI reflects the new time
    if (this.window && !this.window.isDestroyed()) {
      const payload: TimerTickPayload = {
        elapsedSec: this.elapsedSec,
        remainingSec: this.durationSec - this.elapsedSec,
        durationSec: this.durationSec
      }
      this.window.webContents.send(TIMER_CHANNELS.TICK, payload)
    }
  }
```

Also add `TimerTickPayload` to the import at the top of the file (it's already importing from `../../shared/ipc`).

**Step 2: Register handler in `timer.handlers.ts`**

In `src/main/ipc/timer.handlers.ts`, add to imports:

```typescript
import type { IpcResult, TimerStartRequest, TimerAddTimeRequest } from '../../shared/ipc'
```

Add inside `registerTimerHandlers` (after line 19):

```typescript
  ipcMain.handle(TIMER_CHANNELS.ADD_TIME, (_, req: TimerAddTimeRequest) =>
    wrap(() => timer.addTime(req.seconds))
  )
```

**Step 3: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 4: Verify manually**

Run: `pnpm dev`
In DevTools console:
```javascript
await window.api.timer.start({ durationSec: 60 })
// Wait 5 seconds, then:
await window.api.timer.addTime({ seconds: 300 })
// Timer should now show ~355 seconds remaining on next tick
```

**Step 5: Commit**

```bash
git add src/main/services/timer.service.ts src/main/ipc/timer.handlers.ts
git commit -m "feat(timer): add addTime method for extending running timers"
```

---

## Task 4: Implement macOS `say` TTS Provider

**Files:**
- Create: `src/main/voice/say-tts.provider.ts`

**Step 1: Create the provider**

Create `src/main/voice/say-tts.provider.ts`:

```typescript
import { spawn, type ChildProcess } from 'child_process'
import type { ITtsProvider } from './tts-provider.interface'

export class SayTtsProvider implements ITtsProvider {
  private proc: ChildProcess | null = null

  async speak(text: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      this.proc = spawn('/usr/bin/say', [text])
      this.proc.on('close', (code) => {
        this.proc = null
        code === 0 || code === null ? resolve() : reject(new Error(`say exited ${code}`))
      })
      this.proc.on('error', (err) => {
        this.proc = null
        reject(err)
      })
    })
  }

  cancel(): void {
    if (this.proc) {
      this.proc.kill('SIGTERM')
      this.proc = null
    }
  }

  destroy(): void {
    this.cancel()
  }
}
```

**Step 2: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 3: Commit**

```bash
git add src/main/voice/say-tts.provider.ts
git commit -m "feat(voice): implement macOS say TTS provider"
```

---

## Task 5: Implement Whisper.cpp STT Provider

**Files:**
- Create: `src/main/voice/whisper-stt.provider.ts`

**Step 1: Create the provider**

Create `src/main/voice/whisper-stt.provider.ts`:

```typescript
import { spawn, type ChildProcess } from 'child_process'
import { tmpdir } from 'os'
import { join } from 'path'
import { unlink } from 'fs/promises'
import type { ISttProvider } from './stt-provider.interface'

export class WhisperSttProvider implements ISttProvider {
  private recordProc: ChildProcess | null = null
  private whisperProc: ChildProcess | null = null
  private readonly whisperBinPath: string
  private readonly modelPath: string

  constructor(whisperBinPath: string, modelPath: string) {
    this.whisperBinPath = whisperBinPath
    this.modelPath = modelPath
  }

  async transcribe(maxDurationMs: number): Promise<string> {
    const wavPath = join(tmpdir(), `trollie-stt-${Date.now()}.wav`)
    try {
      await this.record(wavPath, maxDurationMs)
      return await this.runWhisper(wavPath)
    } finally {
      unlink(wavPath).catch(() => {})
    }
  }

  abort(): void {
    if (this.recordProc) {
      this.recordProc.kill('SIGTERM')
      this.recordProc = null
    }
    if (this.whisperProc) {
      this.whisperProc.kill('SIGTERM')
      this.whisperProc = null
    }
  }

  destroy(): void {
    this.abort()
  }

  private record(wavPath: string, maxDurationMs: number): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      // rec is part of SoX: records 16kHz mono 16-bit WAV (Whisper input format)
      this.recordProc = spawn('rec', [
        '-r', '16000', '-c', '1', '-e', 'signed', '-b', '16',
        wavPath, 'trim', '0', String(maxDurationMs / 1000)
      ])
      this.recordProc.on('close', (code) => {
        this.recordProc = null
        code === 0 || code === null ? resolve() : reject(new Error(`rec exited ${code}`))
      })
      this.recordProc.on('error', (err) => {
        this.recordProc = null
        reject(err)
      })
    })
  }

  private runWhisper(wavPath: string): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      let stdout = ''
      this.whisperProc = spawn(this.whisperBinPath, [
        '-m', this.modelPath,
        '-f', wavPath,
        '--no-timestamps',
        '-l', 'en'
      ])
      this.whisperProc.stdout?.on('data', (d: Buffer) => {
        stdout += d.toString()
      })
      this.whisperProc.on('close', (code) => {
        this.whisperProc = null
        if (code === 0 || code === null) {
          resolve(stdout.trim().toLowerCase())
        } else {
          reject(new Error(`whisper exited ${code}`))
        }
      })
      this.whisperProc.on('error', (err) => {
        this.whisperProc = null
        reject(err)
      })
    })
  }
}
```

**Step 2: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 3: Commit**

```bash
git add src/main/voice/whisper-stt.provider.ts
git commit -m "feat(voice): implement Whisper.cpp STT provider"
```

---

## Task 6: Create Voice Command Parser

**Files:**
- Create: `src/main/voice/command-parser.ts`

**Step 1: Create the parser**

Create `src/main/voice/command-parser.ts`:

```typescript
import type { VoiceCommand } from '../../shared/ipc'

const NEXT_PATTERNS = ['next task', 'skip', 'next']
const PAUSE_PATTERNS = ['pause']
const RESUME_PATTERNS = ['resume', 'continue', 'unpause']
const ADD_TIME_PATTERNS = ['add five minutes', 'add 5 minutes', 'more time', 'five more minutes']

export function parseCommand(transcript: string): VoiceCommand | null {
  const t = transcript.toLowerCase().trim()
  if (!t) return null

  if (PAUSE_PATTERNS.some((p) => t.includes(p))) return { type: 'pause' }
  if (RESUME_PATTERNS.some((p) => t.includes(p))) return { type: 'resume' }
  if (ADD_TIME_PATTERNS.some((p) => t.includes(p))) return { type: 'add-time', seconds: 300 }
  if (NEXT_PATTERNS.some((p) => t.includes(p))) return { type: 'next-task' }

  return null
}
```

Note: `pause` is checked before `next` because "pause" is a more specific intent. "next" is last because it's the most generic match.

**Step 2: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 3: Commit**

```bash
git add src/main/voice/command-parser.ts
git commit -m "feat(voice): add voice command parser"
```

---

## Task 7: Create VoiceService Coordinator

**Files:**
- Create: `src/main/services/voice.service.ts`

**Step 1: Create `VoiceService`**

Create `src/main/services/voice.service.ts`:

```typescript
import { BrowserWindow } from 'electron'
import type { ITtsProvider } from '../voice/tts-provider.interface'
import type { ISttProvider } from '../voice/stt-provider.interface'
import { parseCommand } from '../voice/command-parser'
import { VOICE_CHANNELS } from '../../shared/ipc'
import type { VoiceSttStatePayload, VoiceTtsStatePayload } from '../../shared/ipc'

type SttLifecycle = 'idle' | 'listening' | 'transcribing'

export class VoiceService {
  private window: BrowserWindow | null = null
  private tts: ITtsProvider
  private stt: ISttProvider

  // TTS queue: serializes all speech so calls never overlap
  private ttsQueue: string[] = []
  private ttsRunning = false

  // Reminder scheduling
  private reminderIntervalId: ReturnType<typeof setInterval> | null = null
  private currentTaskName = ''
  private currentRemainingSec = 0

  // STT state
  private sttState: SttLifecycle = 'idle'
  private readonly PTT_MAX_DURATION_MS = 8000

  constructor(tts: ITtsProvider, stt: ISttProvider) {
    this.tts = tts
    this.stt = stt
  }

  setWindow(win: BrowserWindow): void {
    this.window = win
  }

  // ─── TTS ──────────────────────────────────────────────────────────────────

  speak(text: string): void {
    this.ttsQueue.push(text)
    this.drainTtsQueue()
  }

  stopSpeaking(): void {
    this.ttsQueue = []
    this.tts.cancel()
    this.ttsRunning = false
    this.emitTtsState('idle')
  }

  private async drainTtsQueue(): Promise<void> {
    if (this.ttsRunning || this.ttsQueue.length === 0) return
    this.ttsRunning = true
    this.emitTtsState('speaking')
    while (this.ttsQueue.length > 0) {
      const text = this.ttsQueue.shift()!
      try {
        await this.tts.speak(text)
      } catch (err) {
        console.error('[VoiceService] TTS error:', err)
      }
    }
    this.ttsRunning = false
    this.emitTtsState('idle')
  }

  // ─── Reminders ────────────────────────────────────────────────────────────

  startReminders(taskName: string, remainingSec: number): void {
    this.stopReminders()
    this.currentTaskName = taskName
    this.currentRemainingSec = remainingSec
    this.reminderIntervalId = setInterval(() => {
      const mins = Math.ceil(this.currentRemainingSec / 60)
      const plural = mins !== 1 ? 's' : ''
      this.speak(
        `You're working on ${this.currentTaskName}. ${mins} minute${plural} remaining.`
      )
    }, 5 * 60 * 1000)
  }

  updateReminderContext(taskName: string, remainingSec: number): void {
    this.currentTaskName = taskName
    this.currentRemainingSec = remainingSec
  }

  stopReminders(): void {
    if (this.reminderIntervalId !== null) {
      clearInterval(this.reminderIntervalId)
      this.reminderIntervalId = null
    }
  }

  // ─── STT / Push-to-Talk ───────────────────────────────────────────────────

  async startListening(): Promise<void> {
    if (this.sttState !== 'idle') return
    this.setSttState('listening')
    try {
      this.setSttState('transcribing')
      const transcript = await this.stt.transcribe(this.PTT_MAX_DURATION_MS)
      const command = parseCommand(transcript)
      if (command && this.window && !this.window.isDestroyed()) {
        this.window.webContents.send(VOICE_CHANNELS.COMMAND_RECOGNIZED, command)
      }
    } catch (err) {
      console.error('[VoiceService] STT error:', err)
    } finally {
      this.setSttState('idle')
    }
  }

  abortListening(): void {
    this.stt.abort()
    this.setSttState('idle')
  }

  // ─── Lifecycle ────────────────────────────────────────────────────────────

  destroy(): void {
    this.stopReminders()
    this.stopSpeaking()
    this.stt.destroy()
    this.tts.destroy()
  }

  // ─── Private ──────────────────────────────────────────────────────────────

  private setSttState(state: SttLifecycle): void {
    this.sttState = state
    const payload: VoiceSttStatePayload = { state }
    if (this.window && !this.window.isDestroyed()) {
      this.window.webContents.send(VOICE_CHANNELS.STT_STATE, payload)
    }
  }

  private emitTtsState(state: 'speaking' | 'idle'): void {
    const payload: VoiceTtsStatePayload = { state }
    if (this.window && !this.window.isDestroyed()) {
      this.window.webContents.send(VOICE_CHANNELS.TTS_STATE, payload)
    }
  }
}
```

**Step 2: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 3: Commit**

```bash
git add src/main/services/voice.service.ts
git commit -m "feat(voice): add VoiceService coordinator with TTS queue and reminder scheduling"
```

---

## Task 8: Create Voice IPC Handlers

**Files:**
- Create: `src/main/ipc/voice.handlers.ts`

**Step 1: Create the handler registration**

Create `src/main/ipc/voice.handlers.ts`:

```typescript
import { ipcMain } from 'electron'
import { VOICE_CHANNELS } from '../../shared/ipc'
import type {
  IpcResult,
  VoiceSpeakRequest,
  VoiceStartRemindersRequest,
  VoiceUpdateReminderContextRequest
} from '../../shared/ipc'
import type { VoiceService } from '../services/voice.service'

function wrap(fn: () => void): IpcResult<void> {
  try {
    fn()
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export function registerVoiceHandlers(voice: VoiceService): void {
  ipcMain.handle(VOICE_CHANNELS.SPEAK, (_, req: VoiceSpeakRequest) =>
    wrap(() => voice.speak(req.text))
  )
  ipcMain.handle(VOICE_CHANNELS.STOP_SPEAKING, () =>
    wrap(() => voice.stopSpeaking())
  )
  ipcMain.handle(VOICE_CHANNELS.START_LISTENING, () =>
    wrap(() => { voice.startListening() })
  )
  ipcMain.handle(VOICE_CHANNELS.ABORT_LISTENING, () =>
    wrap(() => voice.abortListening())
  )
  ipcMain.handle(VOICE_CHANNELS.START_REMINDERS, (_, req: VoiceStartRemindersRequest) =>
    wrap(() => voice.startReminders(req.taskName, req.remainingSec))
  )
  ipcMain.handle(VOICE_CHANNELS.STOP_REMINDERS, () =>
    wrap(() => voice.stopReminders())
  )
  ipcMain.handle(VOICE_CHANNELS.UPDATE_REMINDER_CONTEXT, (_, req: VoiceUpdateReminderContextRequest) =>
    wrap(() => voice.updateReminderContext(req.taskName, req.remainingSec))
  )
}
```

**Step 2: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 3: Commit**

```bash
git add src/main/ipc/voice.handlers.ts
git commit -m "feat(voice): register voice IPC handlers"
```

---

## Task 9: Wire VoiceService into Main Process

**Files:**
- Modify: `src/main/index.ts`

**Step 1: Add imports**

Add to imports at top of `src/main/index.ts`:

```typescript
import { app, shell, BrowserWindow, ipcMain, nativeTheme, globalShortcut } from 'electron'
```

(Add `globalShortcut` to the existing Electron import.)

Add new imports:

```typescript
import { VoiceService } from './services/voice.service'
import { SayTtsProvider } from './voice/say-tts.provider'
import { WhisperSttProvider } from './voice/whisper-stt.provider'
import { registerVoiceHandlers } from './ipc/voice.handlers'
import { VOICE_CHANNELS } from '../shared/ipc'
```

**Step 2: Instantiate voice service**

After `const timer = new TimerService()` (line 10), add:

```typescript
const ttsProvider = new SayTtsProvider()
const sttProvider = new WhisperSttProvider(
  join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'resources', 'whisper', 'whisper-cli'),
  join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'resources', 'whisper', 'ggml-tiny.en.bin')
)
const voice = new VoiceService(ttsProvider, sttProvider)
```

Note: The whisper paths resolve to `resources/whisper/` relative to the app. For dev, the user must download whisper-cli and model to this path. The app won't crash if they're missing — STT will just fail gracefully when invoked.

**Step 3: Wire inside `createWindow()`**

After `timer.setWindow(mainWindow)` (line 27), add:

```typescript
  voice.setWindow(mainWindow)
```

**Step 4: Register handlers inside `app.whenReady()`**

After `registerTimerHandlers(timer)` (line 55), add:

```typescript
  registerVoiceHandlers(voice)
```

**Step 5: Register global shortcut inside `app.whenReady()`**

After `createWindow()` (line 61), add:

```typescript
  // Push-to-talk: Control+Space toggles voice listening
  globalShortcut.register('Control+Space', () => {
    voice.startListening()
  })
```

**Step 6: Add cleanup**

In the `before-quit` handler (line 68), add before `db?.close()`:

```typescript
  voice.destroy()
  globalShortcut.unregisterAll()
```

**Step 7: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 8: Verify manually**

Run: `pnpm dev`
In DevTools console:
```javascript
await window.api.voice.speak({ text: 'Hello from Trollie' })
// macOS should speak the text aloud
```

**Step 9: Commit**

```bash
git add src/main/index.ts
git commit -m "feat(voice): wire VoiceService, TTS, STT, and PTT shortcut into main process"
```

---

## Task 10: Extend Preload Bridge with Voice Namespace

**Files:**
- Modify: `src/preload/index.ts`
- Modify: `src/preload/index.d.ts`

**Step 1: Update `src/preload/index.ts` imports**

Add to the import from `'../shared/ipc'`:

```typescript
import { DB_CHANNELS, TIMER_CHANNELS, VOICE_CHANNELS } from '../shared/ipc'
import type {
  // ... existing imports ...,
  TimerAddTimeRequest,
  VoiceSpeakRequest,
  VoiceStartRemindersRequest,
  VoiceUpdateReminderContextRequest,
  VoiceSttStatePayload,
  VoiceTtsStatePayload,
  VoiceCommand
} from '../shared/ipc'
```

**Step 2: Add `addTime` to timer namespace**

Inside the `timer` object in the `api` const, after `stop` (line 62), add:

```typescript
    addTime: (req: TimerAddTimeRequest): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(TIMER_CHANNELS.ADD_TIME, req),
```

**Step 3: Add `voice` namespace to the `api` object**

After the `timer` block (after line 73), add a new `voice` namespace:

```typescript
  voice: {
    speak: (req: VoiceSpeakRequest): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(VOICE_CHANNELS.SPEAK, req),
    stopSpeaking: (): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(VOICE_CHANNELS.STOP_SPEAKING),
    startListening: (): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(VOICE_CHANNELS.START_LISTENING),
    abortListening: (): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(VOICE_CHANNELS.ABORT_LISTENING),
    startReminders: (req: VoiceStartRemindersRequest): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(VOICE_CHANNELS.START_REMINDERS, req),
    stopReminders: (): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(VOICE_CHANNELS.STOP_REMINDERS),
    updateReminderContext: (req: VoiceUpdateReminderContextRequest): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(VOICE_CHANNELS.UPDATE_REMINDER_CONTEXT, req),
    onSttState: (cb: (payload: VoiceSttStatePayload) => void): (() => void) => {
      const handler = (_: Electron.IpcRendererEvent, p: VoiceSttStatePayload): void => cb(p)
      ipcRenderer.on(VOICE_CHANNELS.STT_STATE, handler)
      return () => ipcRenderer.removeListener(VOICE_CHANNELS.STT_STATE, handler)
    },
    onTtsState: (cb: (payload: VoiceTtsStatePayload) => void): (() => void) => {
      const handler = (_: Electron.IpcRendererEvent, p: VoiceTtsStatePayload): void => cb(p)
      ipcRenderer.on(VOICE_CHANNELS.TTS_STATE, handler)
      return () => ipcRenderer.removeListener(VOICE_CHANNELS.TTS_STATE, handler)
    },
    onCommandRecognized: (cb: (command: VoiceCommand) => void): (() => void) => {
      const handler = (_: Electron.IpcRendererEvent, cmd: VoiceCommand): void => cb(cmd)
      ipcRenderer.on(VOICE_CHANNELS.COMMAND_RECOGNIZED, handler)
      return () => ipcRenderer.removeListener(VOICE_CHANNELS.COMMAND_RECOGNIZED, handler)
    }
  }
```

**Step 4: Update `src/preload/index.d.ts`**

Add to the imports at the top:

```typescript
import type {
  // ... existing ...,
  TimerAddTimeRequest,
  VoiceSpeakRequest,
  VoiceStartRemindersRequest,
  VoiceUpdateReminderContextRequest,
  VoiceSttStatePayload,
  VoiceTtsStatePayload,
  VoiceCommand
} from '../shared/ipc'
```

Add `addTime` to the `timer` block in `TrollieAPI`:

```typescript
    addTime(req: TimerAddTimeRequest): Promise<IpcResult<void>>
```

Add `voice` block to `TrollieAPI` (after `timer`):

```typescript
  voice: {
    speak(req: VoiceSpeakRequest): Promise<IpcResult<void>>
    stopSpeaking(): Promise<IpcResult<void>>
    startListening(): Promise<IpcResult<void>>
    abortListening(): Promise<IpcResult<void>>
    startReminders(req: VoiceStartRemindersRequest): Promise<IpcResult<void>>
    stopReminders(): Promise<IpcResult<void>>
    updateReminderContext(req: VoiceUpdateReminderContextRequest): Promise<IpcResult<void>>
    onSttState(cb: (payload: VoiceSttStatePayload) => void): () => void
    onTtsState(cb: (payload: VoiceTtsStatePayload) => void): () => void
    onCommandRecognized(cb: (command: VoiceCommand) => void): () => void
  }
```

**Step 5: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 6: Commit**

```bash
git add src/preload/index.ts src/preload/index.d.ts
git commit -m "feat(voice): extend preload bridge with voice namespace and timer.addTime"
```

---

## Task 11: Add `duck()`/`unduck()` to AudioEngine

**Files:**
- Modify: `src/renderer/src/services/audio-engine.ts`

**Step 1: Add `preDuckLevel` field and methods**

Add a private field after `private currentInstance` (line 8):

```typescript
  private preDuckLevel = 0.7
```

Add `duck()` and `unduck()` methods after `setVolume()` (after line 73):

```typescript
  duck(targetLevel: number, rampSec: number): void {
    if (!this.gainNode || !this.ctx) return
    this.preDuckLevel = this.gainNode.gain.value
    this.gainNode.gain.cancelScheduledValues(this.ctx.currentTime)
    this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, this.ctx.currentTime)
    this.gainNode.gain.linearRampToValueAtTime(targetLevel, this.ctx.currentTime + rampSec)
  }

  unduck(rampSec: number): void {
    if (!this.gainNode || !this.ctx) return
    this.gainNode.gain.cancelScheduledValues(this.ctx.currentTime)
    this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, this.ctx.currentTime)
    this.gainNode.gain.linearRampToValueAtTime(this.preDuckLevel, this.ctx.currentTime + rampSec)
  }
```

**Step 2: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 3: Commit**

```bash
git add src/renderer/src/services/audio-engine.ts
git commit -m "feat(audio): add duck/unduck methods for soundscape volume during speech"
```

---

## Task 12: Create `useVoice` Hook

**Files:**
- Create: `src/renderer/src/hooks/useVoice.ts`

**Step 1: Create the hook**

Create `src/renderer/src/hooks/useVoice.ts`:

```typescript
import { useState, useEffect, useCallback, useRef } from 'react'
import type { SttState, TtsState, VoiceCommand } from '../../../shared/ipc'
import { audioEngine } from '../services/audio-engine'

// ─── Types ──────────────────────────────────────────────────────────────────

export interface VoiceState {
  sttState: SttState
  ttsState: TtsState
}

export interface VoiceCallbacks {
  onNextTask: () => void
  onPause: () => void
  onResume: () => void
  onAddTime: (seconds: number) => void
}

export interface UseVoiceReturn {
  voiceState: VoiceState
  startListening: () => void
  abortListening: () => void
}

// ─── Constants ──────────────────────────────────────────────────────────────

const DUCK_LEVEL = 0.15
const DUCK_RAMP_SEC = 0.3

// ─── Hook ───────────────────────────────────────────────────────────────────

export function useVoice(callbacks: VoiceCallbacks): UseVoiceReturn {
  const [voiceState, setVoiceState] = useState<VoiceState>({
    sttState: 'idle',
    ttsState: 'idle'
  })

  // Ref to avoid stale closure in command dispatch
  const callbacksRef = useRef(callbacks)
  useEffect(() => {
    callbacksRef.current = callbacks
  }, [callbacks])

  // Subscribe to push events from VoiceService
  useEffect(() => {
    const unsubStt = window.api.voice.onSttState((payload) => {
      setVoiceState((prev) => ({ ...prev, sttState: payload.state }))
    })

    const unsubTts = window.api.voice.onTtsState((payload) => {
      setVoiceState((prev) => ({ ...prev, ttsState: payload.state }))
      // Duck/unduck soundscape around TTS speech
      if (payload.state === 'speaking') {
        audioEngine.duck(DUCK_LEVEL, DUCK_RAMP_SEC)
      } else {
        audioEngine.unduck(DUCK_RAMP_SEC)
      }
    })

    const unsubCommand = window.api.voice.onCommandRecognized((command: VoiceCommand) => {
      const cb = callbacksRef.current
      switch (command.type) {
        case 'next-task':
          window.api.voice.speak({ text: 'Moving to next task.' })
          cb.onNextTask()
          break
        case 'pause':
          window.api.voice.speak({ text: 'Paused.' })
          cb.onPause()
          break
        case 'resume':
          window.api.voice.speak({ text: 'Resumed.' })
          cb.onResume()
          break
        case 'add-time':
          window.api.voice.speak({ text: '5 minutes added.' })
          cb.onAddTime(command.seconds)
          break
      }
    })

    return () => {
      unsubStt()
      unsubTts()
      unsubCommand()
    }
  }, [])

  const startListening = useCallback((): void => {
    window.api.voice.startListening()
  }, [])

  const abortListening = useCallback((): void => {
    window.api.voice.abortListening()
  }, [])

  return { voiceState, startListening, abortListening }
}
```

**Step 2: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 3: Commit**

```bash
git add src/renderer/src/hooks/useVoice.ts
git commit -m "feat(voice): add useVoice hook with push event subscriptions and command dispatch"
```

---

## Task 13: Create VoiceStatusBar Component

**Files:**
- Create: `src/renderer/src/components/VoiceStatusBar.tsx`

**Step 1: Create the component**

Create `src/renderer/src/components/VoiceStatusBar.tsx`:

```tsx
import { Mic, MicOff, Volume2 } from 'lucide-react'
import type { VoiceState } from '../hooks/useVoice'

interface VoiceStatusBarProps {
  voiceState: VoiceState
  isPlaybackActive: boolean
  onStartListening: () => void
}

export function VoiceStatusBar({
  voiceState,
  isPlaybackActive,
  onStartListening
}: VoiceStatusBarProps): React.JSX.Element {
  const { sttState, ttsState } = voiceState
  const isListening = sttState === 'listening'
  const isTranscribing = sttState === 'transcribing'
  const isSpeaking = ttsState === 'speaking'

  return (
    <div className="shrink-0 h-9 border-t border-border flex items-center px-4 gap-3 text-xs text-muted-foreground">
      {isSpeaking && (
        <div className="flex items-center gap-1.5 text-primary">
          <Volume2 className="h-3.5 w-3.5 animate-pulse" />
          <span>Speaking</span>
        </div>
      )}

      {isListening && (
        <div className="flex items-center gap-1.5 text-destructive">
          <Mic className="h-3.5 w-3.5 animate-pulse" />
          <span>Listening...</span>
        </div>
      )}

      {isTranscribing && (
        <div className="flex items-center gap-1.5">
          <Mic className="h-3.5 w-3.5" />
          <span>Recognizing...</span>
        </div>
      )}

      {!isListening && !isTranscribing && !isSpeaking && (
        <div className="flex items-center gap-1.5">
          <MicOff className="h-3.5 w-3.5" />
          <span>Voice ready</span>
        </div>
      )}

      <div className="flex-1" />

      {isPlaybackActive && !isListening && !isTranscribing && (
        <button
          onClick={onStartListening}
          className="flex items-center gap-1.5 px-2 py-0.5 rounded text-xs hover:bg-accent transition-colors"
          title="Push to talk (Control+Space)"
        >
          <Mic className="h-3 w-3" />
          Talk
        </button>
      )}

      <span className="text-muted-foreground/50">^Space</span>
    </div>
  )
}
```

**Step 2: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 3: Commit**

```bash
git add src/renderer/src/components/VoiceStatusBar.tsx
git commit -m "feat(voice): add VoiceStatusBar component showing mic and TTS state"
```

---

## Task 14: Integrate Voice into App.tsx

**Files:**
- Modify: `src/renderer/src/App.tsx`
- Modify: `src/renderer/src/hooks/usePlayback.ts` (add `addTime` to controls)

**Step 1: Add `addTime` to `usePlayback`**

In `src/renderer/src/hooks/usePlayback.ts`:

Add `addTime` to the `PlaybackControls` interface (after `skipToNext` on line 22):

```typescript
  addTime: (seconds: number) => void
```

Add the `addTime` callback after `skipToNext` (after line 251):

```typescript
  const addTime = useCallback((seconds: number): void => {
    window.api.timer.addTime({ seconds })
  }, [])
```

Update the `controls` object (line 257) to include `addTime`:

```typescript
  const controls: PlaybackControls = { start, pause, resume, stop: stopPlayback, skipToNext, addTime }
```

**Step 2: Update `App.tsx`**

Add imports at the top of `src/renderer/src/App.tsx`:

```typescript
import { useEffect, useMemo, useRef, useState } from 'react'
```

(Replace the existing `import { useState, useEffect } from 'react'` on line 1.)

Add new imports:

```typescript
import { useVoice, type VoiceCallbacks } from './hooks/useVoice'
import { VoiceStatusBar } from './components/VoiceStatusBar'
```

Inside `App()`, after the `usePlayback` call (after line 14), add:

```typescript
  // ─── Voice integration ───────────────────────────────────────────────────

  const voiceCallbacks = useMemo<VoiceCallbacks>(
    () => ({
      onNextTask: controls.skipToNext,
      onPause: controls.pause,
      onResume: controls.resume,
      onAddTime: controls.addTime
    }),
    [controls]
  )

  const { voiceState, startListening, abortListening } = useVoice(voiceCallbacks)

  // Announce task start and manage reminders
  const prevTaskIndex = useRef<number>(-1)
  useEffect(() => {
    if (playback.status !== 'playing') return
    const task = tasks[playback.currentTaskIndex]
    if (!task) return
    if (playback.currentTaskIndex === prevTaskIndex.current) return
    prevTaskIndex.current = playback.currentTaskIndex
    window.api.voice.speak({ text: `Starting ${task.name}.` })
    window.api.voice.startReminders({ taskName: task.name, remainingSec: task.durationSec })
  }, [playback.currentTaskIndex, playback.status, tasks])

  // Keep reminder context current (update every 30 seconds to avoid IPC spam)
  useEffect(() => {
    if (playback.status !== 'playing') return
    if (playback.remainingSec % 30 !== 0) return
    const task = tasks[playback.currentTaskIndex]
    if (!task) return
    window.api.voice.updateReminderContext({
      taskName: task.name,
      remainingSec: playback.remainingSec
    })
  }, [playback.remainingSec, playback.status, playback.currentTaskIndex, tasks])

  // Announce buffer transition
  useEffect(() => {
    if (playback.status !== 'buffering') return
    const nextIndex = playback.currentTaskIndex + 1
    const nextTask = tasks[nextIndex]
    if (nextTask) {
      window.api.voice.speak({ text: `Next up: ${nextTask.name}.` })
    }
    window.api.voice.stopReminders()
  }, [playback.status, playback.currentTaskIndex, tasks])

  // Stop reminders when playback stops or pauses
  useEffect(() => {
    if (playback.status === 'idle' || playback.status === 'completed') {
      window.api.voice.stopReminders()
      window.api.voice.stopSpeaking()
      prevTaskIndex.current = -1
    }
    if (playback.status === 'paused') {
      window.api.voice.stopReminders()
    }
  }, [playback.status])
```

**Step 3: Add VoiceStatusBar to the JSX**

In the main panel column, add `VoiceStatusBar` after the task list `div` (after the `</div>` closing the `overflow-y-auto` div, around line 155), but still inside the `<>` fragment:

```tsx
            <VoiceStatusBar
              voiceState={voiceState}
              isPlaybackActive={isActive}
              onStartListening={startListening}
            />
```

**Step 4: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 5: Verify manually**

Run: `pnpm dev`
- Create a track with a short task (e.g., 10 seconds)
- Start the track
- Verify: macOS says "Starting [task name]"
- Verify: bottom status bar appears showing "Voice ready" with `^Space` hint
- Verify: soundscape ducks during speech and restores after
- Wait for task to complete — should hear "Next up: [task name]" during buffer

**Step 6: Commit**

```bash
git add src/renderer/src/hooks/usePlayback.ts src/renderer/src/App.tsx
git commit -m "feat(voice): integrate voice layer into App with TTS announcements and status bar"
```

---

## Task 15: End-to-End Verification

**Files:** None (verification only)

**Step 1: Verify TTS announcements**

Run: `pnpm dev`
- Create a track with 2 tasks (set duration to 15 seconds each for quick testing)
- Start the track
- Expected: hear "Starting [first task name]"
- Wait 15 seconds for task 1 to complete
- Expected: hear "Next up: [second task name]" during buffer transition
- Wait 15 seconds for task 2 to complete
- Expected: track completes

**Step 2: Verify voice commands (requires whisper + sox)**

If whisper and sox binaries are available:
- Start a track
- Press `Control+Space`
- Status bar should show "Listening..."
- Speak "pause"
- Expected: hear "Paused." confirmation, playback pauses
- Press `Control+Space` again
- Speak "resume"
- Expected: hear "Resumed." confirmation, playback resumes
- Press `Control+Space`
- Speak "add five minutes"
- Expected: hear "5 minutes added." confirmation, timer extends
- Press `Control+Space`
- Speak "next task"
- Expected: hear "Moving to next task." confirmation, task advances

**Step 3: Verify status bar UI**

- When idle: shows "Voice ready" with mic-off icon
- During speech: shows "Speaking" with pulsing volume icon
- During listening: shows "Listening..." with pulsing red mic
- During transcription: shows "Recognizing..." with mic icon
- "Talk" button visible only during active playback
- `^Space` hint always visible

**Step 4: Verify soundscape ducking**

- Start a track with a soundscape (e.g., rain)
- Trigger a TTS announcement
- Expected: rain volume dips smoothly for ~0.3s, stays low during speech, ramps back up after

**Step 5: Verify timer addTime**

- In DevTools: `await window.api.timer.addTime({ seconds: 300 })`
- Timer countdown should jump up by 5 minutes immediately

**Step 6: Final commit**

If any fixes were needed during verification, commit them:

```bash
git add -A
git commit -m "fix(voice): adjustments from end-to-end verification"
```

---

## Summary of Files

### New files (7):
- `src/main/voice/tts-provider.interface.ts` — ITtsProvider contract
- `src/main/voice/stt-provider.interface.ts` — ISttProvider contract
- `src/main/voice/say-tts.provider.ts` — macOS `say` implementation
- `src/main/voice/whisper-stt.provider.ts` — Whisper.cpp implementation
- `src/main/voice/command-parser.ts` — transcript-to-VoiceCommand parser
- `src/main/services/voice.service.ts` — coordinator (TTS queue, reminders, STT lifecycle)
- `src/main/ipc/voice.handlers.ts` — IPC handler registration
- `src/renderer/src/hooks/useVoice.ts` — renderer push event subscriptions
- `src/renderer/src/components/VoiceStatusBar.tsx` — bottom status bar

### Modified files (7):
- `src/shared/ipc.ts` — VOICE_CHANNELS, voice types, TimerAddTimeRequest
- `src/main/services/timer.service.ts` — addTime() method
- `src/main/ipc/timer.handlers.ts` — timer:addTime handler
- `src/main/index.ts` — VoiceService wiring, globalShortcut
- `src/preload/index.ts` — voice namespace, timer.addTime
- `src/preload/index.d.ts` — TrollieAPI voice types
- `src/renderer/src/services/audio-engine.ts` — duck()/unduck()
- `src/renderer/src/hooks/usePlayback.ts` — addTime control
- `src/renderer/src/App.tsx` — voice integration, VoiceStatusBar mount

### No new npm dependencies required.

### Prerequisites for full STT testing:
- `brew install sox` (for `rec` command used by WhisperSttProvider)
- Download `whisper-cli` binary to `resources/whisper/whisper-cli`
- Download `ggml-tiny.en.bin` model to `resources/whisper/ggml-tiny.en.bin`
