# Trollie

Trollie is a desktop app for audio-guided focus sessions. You build a **track**: an ordered chain of time-boxed tasks. Then you "ride the track" through your day. A spoken voice tells you what you're on and how long is left, an ambient soundscape plays for each task, and a soft glow around the edge of your screen reminds you that you're in focus mode. Push-to-talk voice commands let you skip, pause, or add time without leaving your work.

All speech synthesis and speech recognition run **locally on your machine**. Trollie never sends audio or task data to the cloud.

> The repository and npm package are named `trolley`; the product name is **Trollie**.

---

## Features

### Tracks and tasks

- **Multiple tracks** in a sidebar. Create, rename, delete, and switch between them. Each track shows its task count and total duration.
- **Ordered tasks**, each with a name, a duration, and its own soundscape.
- **Drag-and-drop reordering** of tasks.
- **Soundscape preview** on each task row, so you can hear it before you start.
- **Persistence.** Tracks, tasks, settings, and session history are stored in a local SQLite database. The last track you viewed is restored on launch.
- New tracks start with a placeholder task (5 minutes) so they can be played right away.

### Playback engine

- **Automatic progression.** When a task's timer ends, Trollie fades out its soundscape, announces the next task, fades the next soundscape in (1.5 s crossfade), and starts the next timer.
- **Controls:** play, pause, resume, stop, previous task, next task, and add time.
- **Session view** with a progress bar across the whole track, the current task, and a countdown.
- **Locked while running.** Tasks can't be edited during an active session, so the track stays consistent.
- **Session statistics** across all tracks: total sessions, completed, abandoned, and average duration of completed sessions.

### Voice guidance (text-to-speech)

- Uses the **Kokoro-82M** neural TTS model, run locally (quantized ONNX through Transformers.js).
- **Announcements** when each task starts ("Deep work, 25 minutes."), before each transition ("Next up: Email."), and to confirm voice commands.
- **Periodic reminders** of the current task and the time left, at an interval you choose. Wording varies across 20 templates so the reminders don't get repetitive. Reminders stop in the last 90 seconds of a task.
- **Audio ducking.** The soundscape drops in volume while the voice speaks, then comes back up.
- **Four voices:** Heart (American female), Michael (American male), Emma (British female), Daniel (British male).
- Speech is queued, so announcements never overlap.

### Voice commands (speech-to-text)

- **Push-to-talk** with the global shortcut **Control+Space**, which works even when Trollie isn't the focused app. Recording lasts up to 8 seconds.
- Transcription is done locally by **whisper.cpp** (`ggml-tiny.en` model).
- Supported phrases:

| Say...                                                       | Action                    |
| ------------------------------------------------------------ | ------------------------- |
| "next", "next task", "skip"                                  | Skip to the next task     |
| "pause"                                                      | Pause the session         |
| "resume", "continue", "unpause"                              | Resume the session        |
| "add five minutes", "five more minutes", "more time"         | Add 5 minutes to the task |

- A status bar shows whether Trollie is listening, transcribing, or speaking, along with the last announcement.

### Ambient soundscapes

Each task can use one of these soundscapes (played through the Web Audio API):

| Soundscape  | Source                                                      |
| ----------- | ----------------------------------------------------------- |
| None        | Silence                                                     |
| Brown Noise | Looping audio file                                          |
| Rain        | Looping audio file                                          |
| Waves       | Looping audio file                                          |
| Fire        | Looping audio file                                          |
| Electronic  | Synthesized: detuned sawtooth oscillators with a slow filter sweep |

Master volume can be changed in Settings.

### Screen edge glow and task label

- A transparent, **click-through overlay** covers the primary display. It stays on top of other windows, appears on every Space, and works over full-screen apps.
- A **glow around the screen edge** is visible while a session is playing. It turns off when you pause or stop.
- An optional **floating task label** sits just under the menu bar. It shows the current task and a live `MM:SS` countdown, which is highlighted in the last minute.
- The overlay moves to fit when display settings change.

### Settings

| Setting                        | Options                               | Default  |
| ------------------------------ | ------------------------------------- | -------- |
| Voice reminder frequency       | Every 1, 2, 3, 5, 10, or 15 minutes   | 5 min    |
| Voice                          | Heart, Michael, Emma, Daniel          | Heart    |
| Soundscape volume              | 0–100%                                | 70%      |
| Screen edge glow               | Off, Subtle, Normal, Vivid            | Normal   |
| Show active task on screen     | On / Off                              | On       |

Changes take effect immediately and are saved.

### Keyboard shortcuts

| Shortcut             | Action                                    |
| -------------------- | ----------------------------------------- |
| `Space`              | Play / pause / resume                     |
| `Esc`                | Stop the track                            |
| `Cmd+→`              | Skip to the next task                     |
| `Cmd+N`              | New task                                  |
| `Cmd+T`              | New track                                 |
| `Control+Space`      | Push-to-talk (global, works from any app) |

`Space`, `Esc`, and `Cmd+→` do nothing while you're typing in a text field.

### Free tier and licensing

- The **free tier** allows up to **3 tasks per track**. The upgrade link in the task list opens the checkout page in your browser.
- After purchase, the app is activated through a `trollie://activate?token=…` deep link. The token is an Ed25519-signed JWT. It is checked offline against the public key bundled at `resources/license/public.pem` and saved to the app's user data folder.
- See `docs/plans/2026-03-08-stripe-licensing-*.md` for the server side of the design.

---

## Tech stack

| Area            | Technology                                                       |
| --------------- | ---------------------------------------------------------------- |
| Shell           | Electron 33, electron-vite                                       |
| UI              | React 18, TypeScript, Tailwind CSS 4, shadcn/ui-style components, Radix Select, lucide icons, dark mode only |
| Drag and drop   | dnd-kit                                                          |
| Audio           | Web Audio API                                                    |
| Storage         | SQLite via `better-sqlite3` (WAL mode)                           |
| Text-to-speech  | Kokoro-82M via `kokoro-js` / `@huggingface/transformers` (CPU, q8) |
| Speech-to-text  | whisper.cpp CLI + `ggml-tiny.en`, with audio recorded by SoX `rec` |
| Packaging       | electron-builder (DMG/ZIP, NSIS/ZIP, AppImage/deb)               |

---

## Getting started

### Prerequisites

- **Node.js 20+**
- **pnpm 9+**. This project uses pnpm only; don't use `npm` or `yarn`.
- **macOS** is the main target platform. Windows and Linux build targets are configured, but the voice features call macOS/Unix tools (`afplay`, `rec`).
- **SoX**, for microphone capture during push-to-talk: `brew install sox`

### Install

```bash
pnpm install
pnpm download:models   # fetches Kokoro TTS model + 4 voices into resources/models/kokoro/
```

### Whisper (voice commands)

No script downloads the whisper.cpp binary and model. Put them here by hand:

```
resources/whisper/whisper-cli        # compiled whisper.cpp CLI binary (executable)
resources/whisper/ggml-tiny.en.bin   # whisper tiny English model
```

Without these files the app still runs, but push-to-talk commands will fail.

### Run

```bash
pnpm dev       # start in development mode with hot reload
pnpm start     # preview a production build
```

On first use, macOS will ask for **microphone** permission (needed for push-to-talk).

---

## Scripts

| Command                   | Description                                                        |
| ------------------------- | ------------------------------------------------------------------ |
| `pnpm dev`                | Run the app in development mode                                    |
| `pnpm start`              | Preview the built app                                              |
| `pnpm build`              | Full build + package for the current platform                      |
| `pnpm build:mac`          | Build + package for macOS (DMG, ZIP)                               |
| `pnpm build:win`          | Build + package for Windows (NSIS installer, ZIP)                  |
| `pnpm build:linux`        | Build + package for Linux (AppImage, deb)                          |
| `pnpm build:unpack`       | Build an unpacked app directory (no installer)                     |
| `pnpm typecheck`          | Type-check main/preload (`node`) and renderer (`web`) projects     |
| `pnpm lint`               | Run ESLint                                                         |
| `pnpm format`             | Format with Prettier                                               |
| `pnpm download:models`    | Download Kokoro TTS model files (skips files already present)      |
| `pnpm generate:licenses`  | Generate `THIRD_PARTY_LICENSES.txt` (npm deps + bundled AI models) |

Every `build*` script runs `prebuild` first. `prebuild` downloads the models, generates the third-party licenses, and type-checks the code.

---

## Building and distribution

- **macOS** builds use the hardened runtime and the entitlements in `build/entitlements.mac.plist`. After signing, they are notarized through `scripts/notarize.js` with `notarytool` and the keychain profile `trollie-notarize-profile`. The signing identity is set in `electron-builder.yml`.
- `THIRD_PARTY_LICENSES.txt` and the whole `resources/` folder are copied into the packaged app.
- **CI:** GitHub Actions workflows in `.github/workflows/` build macOS, Windows, and Linux artifacts. They run on tags matching `v*` and can also be started manually.

---

## Project structure

```
src/
├── main/                       # Electron main process
│   ├── index.ts                # App bootstrap, menu, global shortcut, deep links
│   ├── ipc/                    # IPC handlers: db, timer, voice, overlay, settings, license
│   ├── services/
│   │   ├── database.service.ts # SQLite schema + queries
│   │   ├── timer.service.ts    # 1 s tick timer (drives UI + voice reminders)
│   │   ├── voice.service.ts    # TTS queue, reminders, push-to-talk pipeline
│   │   ├── overlay.service.ts  # Transparent click-through glow window
│   │   └── license.service.ts  # Offline Ed25519 license verification
│   └── voice/                  # TTS/STT providers (Kokoro, Whisper, macOS `say`) + command parser
├── preload/                    # Context-isolated bridges for the main and overlay windows
├── renderer/
│   ├── overlay/                # Overlay page (edge glow + task label)
│   └── src/
│       ├── components/         # Sidebar, task list/rows, playback, session view, settings, stats
│       ├── hooks/              # usePlayback, useVoice, useSettings, useKeyboardShortcuts
│       └── services/           # AudioEngine + soundscape implementations
└── shared/ipc.ts               # IPC channel names + shared types (single source of truth)

resources/                      # Icons, license public key, downloaded models (git-ignored)
scripts/                        # Model download, license generation, notarization, codesign
docs/                           # Roadmap, phase designs, UX audit, licensing plans, style guide
```

---

## Data and privacy

- Data is stored in a SQLite database in the Electron user data folder (`~/Library/Application Support/Trollie/` on macOS). The file is `trolley.db`, or `trolley-dev.db` in development.
- **The database is reset whenever the app version changes**, so each build starts clean. Tracks and history do not carry over between versions.
- Recorded audio and generated speech are written to temporary files, which are deleted right after use.
- No network calls are made at runtime, except opening the checkout page when you choose to upgrade.

---

## Documentation

- [`PRODUCT_BRIEF.md`](PRODUCT_BRIEF.md): product vision, target users, and feature set
- [`docs/plans/2026-03-01-phased-roadmap-design.md`](docs/plans/2026-03-01-phased-roadmap-design.md): the 7-phase development roadmap
- [`docs/STYLE_GUIDE.md`](docs/STYLE_GUIDE.md): UI style guide
- [`docs/plans/`](docs/plans/): design and implementation plans for each phase, the UX audit, and Stripe licensing
