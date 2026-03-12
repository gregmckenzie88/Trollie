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

  // Reminder scheduling (tick-driven, no independent timer)
  private remindersActive = false
  private currentTaskName = ''
  private reminderIntervalSec = 5 * 60
  private readonly REMINDER_CUTOFF_SEC = 90

  // Reminder message templates — {taskName} and {minutesLeft} are replaced at runtime
  private static readonly REMINDER_TEMPLATES = [
    '{taskName} — {minutesLeft} remaining.',
    '{minutesLeft} left on {taskName}.',
    '{taskName} in progress. {minutesLeft} left.',
    '{minutesLeft} remaining — {taskName}.',
    'Current task: {taskName}. {minutesLeft} left.',
    '{taskName} — {minutesLeft} to go.',
    '{minutesLeft} left on {taskName}.',
    '{taskName}: {minutesLeft} remaining.',
    'Still on {taskName}. {minutesLeft} left.',
    '{minutesLeft} remain for {taskName}.',
    '{taskName} — {minutesLeft} to go.',
    'Time check: {taskName}, {minutesLeft} left.',
    '{taskName} has {minutesLeft} remaining.',
    '{minutesLeft} — {taskName}.',
    'Reminder: {taskName}, {minutesLeft} remaining.',
    '{taskName}. {minutesLeft} left.',
    '{minutesLeft} remaining on {taskName}.',
    '{taskName} — {minutesLeft} remaining.',
    'On {taskName}. {minutesLeft} to go.',
    '{taskName}, {minutesLeft} left.',
  ]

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
    this.emitAnnouncementText(text)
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

  // ─── Reminders (tick-driven) ──────────────────────────────────────────────

  startReminders(taskName: string): void {
    this.currentTaskName = taskName
    this.remindersActive = true
  }

  /** Called by TimerService on every tick. Fires reminder when remainingSec
   *  lands exactly on a multiple of the configured interval. */
  handleTimerTick(remainingSec: number): void {
    if (!this.remindersActive) return
    if (remainingSec < this.REMINDER_CUTOFF_SEC) return
    if (remainingSec === 0) return
    if (remainingSec % this.reminderIntervalSec !== 0) return

    const mins = remainingSec / 60
    const minuteWord = mins === 1 ? 'minute' : 'minutes'
    const minutesLeft = `${mins} ${minuteWord}`
    const template =
      VoiceService.REMINDER_TEMPLATES[
        Math.floor(Math.random() * VoiceService.REMINDER_TEMPLATES.length)
      ]
    this.speak(template.replace(/\{taskName\}/g, this.currentTaskName).replace(/\{minutesLeft\}/g, minutesLeft))
  }

  setReminderInterval(minutes: number): void {
    this.reminderIntervalSec = minutes * 60
  }

  stopReminders(): void {
    this.remindersActive = false
  }

  // ─── STT / Push-to-Talk ───────────────────────────────────────────────────

  async startListening(): Promise<void> {
    if (this.sttState !== 'idle') return
    this.setSttState('listening')
    try {
      const transcript = await this.stt.transcribe(this.PTT_MAX_DURATION_MS)
      this.setSttState('transcribing')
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

  private emitAnnouncementText(text: string): void {
    if (this.window && !this.window.isDestroyed()) {
      this.window.webContents.send(VOICE_CHANNELS.ANNOUNCEMENT_TEXT, { text })
    }
  }
}
