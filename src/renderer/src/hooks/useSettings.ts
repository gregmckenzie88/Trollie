import { useState, useEffect, useCallback } from 'react'
import type { AppSettings } from '../../../shared/ipc'
import { DEFAULT_SETTINGS } from '../../../shared/ipc'
import { audioEngine } from '../services/audio-engine'

export interface UseSettingsReturn {
  settings: AppSettings
  updateSettings: (next: AppSettings) => Promise<void>
}

export function useSettings(): UseSettingsReturn {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)

  // Load persisted settings on mount
  useEffect(() => {
    window.api.settings.get().then((res) => {
      if (res.ok && res.data) {
        setSettings(res.data)
        audioEngine.setVolume(res.data.audioVolume)
      }
    })
  }, [])

  const updateSettings = useCallback(async (next: AppSettings): Promise<void> => {
    setSettings(next)
    audioEngine.setVolume(next.audioVolume)
    await window.api.settings.save({ settings: next })
  }, [])

  return { settings, updateSettings }
}
