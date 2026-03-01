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
