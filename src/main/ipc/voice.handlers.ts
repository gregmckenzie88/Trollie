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
