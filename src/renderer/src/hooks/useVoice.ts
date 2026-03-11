import { useState, useEffect, useCallback, useRef } from 'react'
import type { SttState, TtsState, VoiceCommand, VoiceAnnouncementPayload } from '../../../shared/ipc'
import { audioEngine } from '../services/audio-engine'

// ─── Types ──────────────────────────────────────────────────────────────────

export interface VoiceState {
  sttState: SttState
  ttsState: TtsState
  lastAnnouncement: string | null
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
  clearAnnouncement: () => void
}

// ─── Constants ──────────────────────────────────────────────────────────────

const DUCK_LEVEL = 0.15
const DUCK_RAMP_SEC = 0.3
const UNDUCK_SAFETY_TIMEOUT_MS = 30_000

// ─── Hook ───────────────────────────────────────────────────────────────────

export function useVoice(callbacks: VoiceCallbacks): UseVoiceReturn {
  const [voiceState, setVoiceState] = useState<VoiceState>({
    sttState: 'idle',
    ttsState: 'idle',
    lastAnnouncement: null
  })

  // Ref to avoid stale closure in command dispatch
  const callbacksRef = useRef(callbacks)
  useEffect(() => {
    callbacksRef.current = callbacks
  }, [callbacks])

  // Safety timeout ref to force-unduck if 'idle' event is lost
  const unduckTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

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
        // Safety: force unduck if idle event never arrives
        if (unduckTimeoutRef.current) clearTimeout(unduckTimeoutRef.current)
        unduckTimeoutRef.current = setTimeout(() => {
          audioEngine.unduck(DUCK_RAMP_SEC)
          unduckTimeoutRef.current = null
        }, UNDUCK_SAFETY_TIMEOUT_MS)
      } else {
        if (unduckTimeoutRef.current) {
          clearTimeout(unduckTimeoutRef.current)
          unduckTimeoutRef.current = null
        }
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

    const unsubAnnouncement = window.api.voice.onAnnouncementText(
      (payload: VoiceAnnouncementPayload) => {
        setVoiceState((prev) => ({ ...prev, lastAnnouncement: payload.text }))
      }
    )

    return () => {
      unsubStt()
      unsubTts()
      unsubCommand()
      unsubAnnouncement()
      if (unduckTimeoutRef.current) clearTimeout(unduckTimeoutRef.current)
    }
  }, [])

  const startListening = useCallback((): void => {
    window.api.voice.startListening()
  }, [])

  const abortListening = useCallback((): void => {
    window.api.voice.abortListening()
  }, [])

  const clearAnnouncement = useCallback((): void => {
    setVoiceState((prev) => ({ ...prev, lastAnnouncement: null }))
  }, [])

  return { voiceState, startListening, abortListening, clearAnnouncement }
}
