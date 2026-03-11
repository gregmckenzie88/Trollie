import { ipcMain } from 'electron'
import { SETTINGS_CHANNELS } from '../../shared/ipc'
import type { IpcResult, AppSettings, SettingsSaveRequest } from '../../shared/ipc'
import type { DatabaseService } from '../services/database.service'
import type { VoiceService } from '../services/voice.service'
import type { OverlayService } from '../services/overlay.service'
import type { ITtsProvider } from '../voice/tts-provider.interface'

function wrap<T>(fn: () => T): IpcResult<T> {
  try {
    const data = fn()
    return { ok: true, data }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export function registerSettingsHandlers(
  db: DatabaseService,
  voice: VoiceService,
  overlay: OverlayService,
  ttsProvider: ITtsProvider
): void {
  ipcMain.handle(SETTINGS_CHANNELS.GET, () => wrap<AppSettings>(() => db.getSettings()))

  ipcMain.handle(SETTINGS_CHANNELS.SAVE, (_, req: SettingsSaveRequest) =>
    wrap(() => {
      db.saveSettings(req.settings)
      voice.setReminderInterval(req.settings.reminderIntervalMin)
      overlay.setGlowIntensity(req.settings.glowIntensity)
      overlay.setShowTaskLabel(req.settings.showTaskLabel)
      ttsProvider.setVoice(req.settings.voiceId)
    })
  )

  ipcMain.handle(SETTINGS_CHANNELS.GET_LAST_TRACK, () =>
    wrap<number | null>(() => db.getLastViewedTrackId())
  )

  ipcMain.handle(SETTINGS_CHANNELS.SET_LAST_TRACK, (_, trackId: number) =>
    wrap(() => db.setLastViewedTrackId(trackId))
  )
}
