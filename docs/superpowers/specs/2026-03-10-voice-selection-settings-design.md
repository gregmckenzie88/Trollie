# Voice Selection in Settings

**Date**: 2026-03-10
**Status**: Approved

## Problem

The TTS voice is hardcoded to `af_heart`. Four voices are already bundled but users have no way to choose between them.

## Design

Add a `voiceId` setting that lets users pick from the four bundled Kokoro voices. The selection takes effect on the next speech utterance (no model reload required — only the voice `.bin` file changes).

### Bundled Voices

| ID | Label |
|----|-------|
| `af_heart` | Heart (American Female) |
| `am_michael` | Michael (American Male) |
| `bf_emma` | Emma (British Female) |
| `bm_daniel` | Daniel (British Male) |

### Changes

**`src/shared/ipc.ts`**
- Add `VoiceId` type: `'af_heart' | 'am_michael' | 'bf_emma' | 'bm_daniel'`
- Add `voiceId: VoiceId` to `AppSettings` (default: `'af_heart'`)

**`src/main/voice/kokoro-tts.provider.ts`**
- Add `setVoice(id: string): void` method that updates `this.voice`

**`src/main/ipc/settings.handlers.ts`**
- Accept `KokoroTtsProvider` as parameter
- Call `ttsProvider.setVoice(settings.voiceId)` on save

**`src/main/index.ts`**
- Pass `ttsProvider` to `registerSettingsHandlers`
- Apply `voiceId` from persisted settings on startup

**`src/renderer/src/components/SettingsPanel.tsx`**
- Add voice Select dropdown matching existing UI patterns

### What's NOT changing

- No new IPC channels (uses existing `settings:save` flow)
- No model reload on voice change
- No bundle size impact (voices already bundled)
