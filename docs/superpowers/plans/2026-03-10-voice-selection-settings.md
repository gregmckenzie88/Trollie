# Voice Selection Settings Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users choose between the four bundled Kokoro TTS voices from the settings panel.

**Architecture:** Add `voiceId` to `AppSettings`, expose a `setVoice()` method on the TTS provider, wire it through the existing settings save flow, and add a dropdown to the settings UI.

**Tech Stack:** TypeScript, Electron IPC, React, shadcn/ui Select

**Spec:** `docs/superpowers/specs/2026-03-10-voice-selection-settings-design.md`

---

## Chunk 1: Voice Selection Settings

### Task 1: Add VoiceId type and setting to shared IPC types

**Files:**
- Modify: `src/shared/ipc.ts:286-302`

- [ ] **Step 1: Add VoiceId type and update AppSettings**

In `src/shared/ipc.ts`, add the `VoiceId` type before `AppSettings` and add `voiceId` to the interface and defaults:

```typescript
export type VoiceId = 'af_heart' | 'am_michael' | 'bf_emma' | 'bm_daniel'

export interface AppSettings {
  reminderIntervalMin: number
  audioVolume: number
  glowIntensity: GlowIntensity
  showTaskLabel: boolean
  voiceId: VoiceId
}

export const DEFAULT_SETTINGS: AppSettings = {
  reminderIntervalMin: 5,
  audioVolume: 0.7,
  glowIntensity: 'normal',
  showTaskLabel: true,
  voiceId: 'af_heart'
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `cd /Users/gregmckenzie/Desktop/repos/trolley && pnpm exec tsc --noEmit`
Expected: Compilation errors in `settings.handlers.ts` and `index.ts` (they don't handle `voiceId` yet). That's expected — we fix them in subsequent tasks.

- [ ] **Step 3: Commit**

```
feat: add VoiceId type and voiceId to AppSettings
```

---

### Task 2: Add setVoice method to KokoroTtsProvider

**Files:**
- Modify: `src/main/voice/kokoro-tts.provider.ts:16-25`

- [ ] **Step 1: Add setVoice method**

In `src/main/voice/kokoro-tts.provider.ts`, add a `setVoice` method after the constructor:

```typescript
setVoice(id: string): void {
  this.voice = id
}
```

- [ ] **Step 2: Verify TypeScript compiles for this file**

Run: `cd /Users/gregmckenzie/Desktop/repos/trolley && pnpm exec tsc --noEmit 2>&1 | grep kokoro`
Expected: No errors for this file.

- [ ] **Step 3: Commit**

```
feat: add setVoice method to KokoroTtsProvider
```

---

### Task 3: Wire voiceId through settings handlers and startup

**Files:**
- Modify: `src/main/ipc/settings.handlers.ts:17-31`
- Modify: `src/main/index.ts:118,125-127`

- [ ] **Step 1: Update registerSettingsHandlers to accept ttsProvider**

In `src/main/ipc/settings.handlers.ts`, add `KokoroTtsProvider` import and parameter:

```typescript
import type { KokoroTtsProvider } from '../voice/kokoro-tts.provider'
```

Update the function signature:

```typescript
export function registerSettingsHandlers(
  db: DatabaseService,
  voice: VoiceService,
  overlay: OverlayService,
  ttsProvider: KokoroTtsProvider
): void {
```

In the `SETTINGS_CHANNELS.SAVE` handler, add after the existing service updates:

```typescript
ttsProvider.setVoice(req.settings.voiceId)
```

- [ ] **Step 2: Update index.ts to pass ttsProvider and apply voiceId on startup**

In `src/main/index.ts`, update the `registerSettingsHandlers` call (line 118):

```typescript
registerSettingsHandlers(db, voice, overlay, ttsProvider)
```

In the startup settings block (after line 127), add:

```typescript
ttsProvider.setVoice(initialSettings.voiceId)
```

- [ ] **Step 3: Verify TypeScript compiles cleanly**

Run: `cd /Users/gregmckenzie/Desktop/repos/trolley && pnpm exec tsc --noEmit`
Expected: No errors.

- [ ] **Step 4: Commit**

```
feat: wire voiceId through settings save and startup
```

---

### Task 4: Add voice selector to SettingsPanel UI

**Files:**
- Modify: `src/renderer/src/components/SettingsPanel.tsx`

- [ ] **Step 1: Add voice options and import VoiceId**

At the top of `SettingsPanel.tsx`, update the import:

```typescript
import type { AppSettings, GlowIntensity, VoiceId } from '../../../shared/ipc'
```

Add the voice options constant after `GLOW_OPTIONS`:

```typescript
const VOICE_OPTIONS: { value: VoiceId; label: string }[] = [
  { value: 'af_heart', label: 'Heart (American Female)' },
  { value: 'am_michael', label: 'Michael (American Male)' },
  { value: 'bf_emma', label: 'Emma (British Female)' },
  { value: 'bm_daniel', label: 'Daniel (British Male)' }
]
```

- [ ] **Step 2: Add voice Select dropdown to the settings panel**

Insert a new section after the "Voice reminder frequency" section (after the closing `</div>` of the reminder block, before the audio volume block):

```tsx
{/* Voice */}
<div className="flex flex-col gap-1.5">
  <label className="text-xs text-muted-foreground">Voice</label>
  <Select
    value={settings.voiceId}
    onValueChange={(v) => update({ voiceId: v as VoiceId })}
  >
    <SelectTrigger>
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {VOICE_OPTIONS.map((opt) => (
        <SelectItem key={opt.value} value={opt.value}>
          {opt.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
</div>
```

- [ ] **Step 3: Verify TypeScript compiles cleanly**

Run: `cd /Users/gregmckenzie/Desktop/repos/trolley && pnpm exec tsc --noEmit`
Expected: No errors.

- [ ] **Step 4: Verify the app launches**

Run: `cd /Users/gregmckenzie/Desktop/repos/trolley && pnpm dev`
Expected: App opens. Settings panel shows new "Voice" dropdown with four options. Changing the voice persists across app restart.

- [ ] **Step 5: Commit**

```
feat: add voice selector to settings panel
```
