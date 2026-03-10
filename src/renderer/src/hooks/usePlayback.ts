import { useState, useEffect, useRef, useCallback } from 'react'
import type { Task } from '../../../shared/ipc'
import { audioEngine } from '../services/audio-engine'

// ─── Types ──────────────────────────────────────────────────────────────────

export type PlaybackStatus = 'idle' | 'playing' | 'paused' | 'buffering' | 'completed'

export interface PlaybackState {
  status: PlaybackStatus
  currentTaskIndex: number
  remainingSec: number
  sessionId: number | null
  tasksCompletedCount: number
  skipped: boolean
}

export interface PlaybackControls {
  start: () => Promise<void>
  pause: () => void
  resume: () => void
  stop: () => void
  skipToNext: () => void
  skipToPrevious: () => void
  addTime: (seconds: number) => void
}

export interface UsePlaybackReturn {
  state: PlaybackState
  controls: PlaybackControls
  isLocked: boolean
}

// ─── Constants ──────────────────────────────────────────────────────────────

const FADE_DURATION_MS = 1500

const INITIAL_STATE: PlaybackState = {
  status: 'idle',
  currentTaskIndex: 0,
  remainingSec: 0,
  sessionId: null,
  tasksCompletedCount: 0,
  skipped: false
}

// ─── Hook ───────────────────────────────────────────────────────────────────

export function usePlayback(tasks: Task[], trackId: number | null): UsePlaybackReturn {
  const [state, setState] = useState<PlaybackState>(INITIAL_STATE)

  // Refs for reading current values inside event callbacks
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])

  const tasksRef = useRef(tasks)
  useEffect(() => {
    tasksRef.current = tasks
  }, [tasks])

  const bufferTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ─── Buffer transition ──────────────────────────────────────────────────

  const executeBufferTransition = useCallback((): void => {
    // Clear any pending timeout to prevent double-transitions
    if (bufferTimeoutRef.current) {
      clearTimeout(bufferTimeoutRef.current)
      bufferTimeoutRef.current = null
    }

    const current = stateRef.current
    const nextIndex = current.currentTaskIndex + 1
    const isLastTask = nextIndex >= tasksRef.current.length

    // Phase 1 of buffer: fade out current soundscape
    audioEngine.fadeOut(FADE_DURATION_MS / 1000)

    if (isLastTask) {
      // Final task — fade out then complete
      bufferTimeoutRef.current = setTimeout(() => {
        const s = stateRef.current
        audioEngine.stop()
        window.api.timer.stop()
        if (s.sessionId !== null) {
          window.api.db.endSession({
            id: s.sessionId,
            completed: true,
            tasksCompleted: s.tasksCompletedCount + 1
          })
        }
        setState((prev) => ({
          ...prev,
          status: 'completed',
          tasksCompletedCount: prev.tasksCompletedCount + 1
        }))
        bufferTimeoutRef.current = null
      }, FADE_DURATION_MS)
      return
    }

    // After fade-out, stop old nodes, start next soundscape with fade-in
    bufferTimeoutRef.current = setTimeout(async () => {
      // Read fresh tasks inside timeout to avoid stale data
      const nextTask = tasksRef.current[nextIndex]

      // Stop old soundscape nodes, play new one, fade in
      audioEngine.stop()
      audioEngine.play(nextTask.soundscape)
      audioEngine.fadeIn(FADE_DURATION_MS / 1000)

      // Start timer for next task
      const timerRes = await window.api.timer.start({ durationSec: nextTask.durationSec })
      if (!timerRes.ok) {
        audioEngine.stop()
        setState(INITIAL_STATE)
        return
      }

      setState((prev) => ({
        ...prev,
        status: 'playing',
        currentTaskIndex: nextIndex,
        remainingSec: nextTask.durationSec,
        tasksCompletedCount: prev.tasksCompletedCount + 1,
        skipped: false
      }))

      bufferTimeoutRef.current = null
    }, FADE_DURATION_MS)
  }, [])

  // ─── Timer event subscriptions ──────────────────────────────────────────

  useEffect(() => {
    const unsubTick = window.api.timer.onTick((payload) => {
      if (stateRef.current.status === 'playing') {
        setState((prev) => ({ ...prev, remainingSec: payload.remainingSec }))
      }
    })

    const unsubComplete = window.api.timer.onComplete(() => {
      if (stateRef.current.status !== 'playing') return
      setState((prev) => ({ ...prev, status: 'buffering' }))
      executeBufferTransition()
    })

    return () => {
      unsubTick()
      unsubComplete()
    }
  }, [executeBufferTransition])

  // ─── Auto-stop when track changes ────────────────────────────────────────

  const prevTrackId = useRef(trackId)
  useEffect(() => {
    if (prevTrackId.current !== trackId && stateRef.current.status !== 'idle') {
      stopPlayback()
    }
    prevTrackId.current = trackId
  }, [trackId]) // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Cleanup on unmount ─────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      if (bufferTimeoutRef.current) clearTimeout(bufferTimeoutRef.current)
      audioEngine.stop()
      window.api.timer.stop()
    }
  }, [])

  // ─── Control functions ──────────────────────────────────────────────────

  const start = useCallback(async (): Promise<void> => {
    if (!trackId || tasksRef.current.length === 0) return
    const s = stateRef.current
    if (s.status !== 'idle' && s.status !== 'completed') return

    const currentTasks = tasksRef.current
    const firstTask = currentTasks[0]

    const sessionRes = await window.api.db.createSession({
      trackId,
      tasksTotal: currentTasks.length
    })
    if (!sessionRes.ok || !sessionRes.data) return

    audioEngine.play(firstTask.soundscape)
    const timerRes = await window.api.timer.start({ durationSec: firstTask.durationSec })
    if (!timerRes.ok) {
      audioEngine.stop()
      await window.api.db.endSession({
        id: sessionRes.data.id,
        completed: false,
        tasksCompleted: 0
      })
      return
    }

    setState({
      status: 'playing',
      currentTaskIndex: 0,
      remainingSec: firstTask.durationSec,
      sessionId: sessionRes.data.id,
      tasksCompletedCount: 0,
      skipped: false
    })
  }, [trackId])

  const pause = useCallback((): void => {
    if (stateRef.current.status !== 'playing') return
    audioEngine.pause()
    window.api.timer.pause()
    setState((prev) => ({ ...prev, status: 'paused' }))
  }, [])

  const resume = useCallback((): void => {
    if (stateRef.current.status !== 'paused') return
    audioEngine.resume()
    window.api.timer.resume()
    setState((prev) => ({ ...prev, status: 'playing' }))
  }, [])

  const stopPlayback = useCallback((): void => {
    const s = stateRef.current
    if (s.status === 'idle') return

    if (bufferTimeoutRef.current) {
      clearTimeout(bufferTimeoutRef.current)
      bufferTimeoutRef.current = null
    }

    audioEngine.stop()
    window.api.timer.stop()

    if (s.sessionId !== null) {
      window.api.db.endSession({
        id: s.sessionId,
        completed: false,
        tasksCompleted: s.tasksCompletedCount
      })
    }

    setState(INITIAL_STATE)
  }, [])

  const skipToNext = useCallback((): void => {
    const s = stateRef.current.status
    if (s !== 'playing' && s !== 'paused') return
    window.api.timer.stop()
    setState((prev) => ({ ...prev, status: 'buffering', skipped: true }))
    executeBufferTransition()
  }, [executeBufferTransition])

  const skipToPrevious = useCallback(async (): Promise<void> => {
    const s = stateRef.current
    if (s.status !== 'playing' && s.status !== 'paused') return
    if (s.currentTaskIndex === 0) return

    if (bufferTimeoutRef.current) {
      clearTimeout(bufferTimeoutRef.current)
      bufferTimeoutRef.current = null
    }

    window.api.timer.stop()
    audioEngine.fadeOut(FADE_DURATION_MS / 1000)

    const prevIndex = s.currentTaskIndex - 1
    const prevTask = tasksRef.current[prevIndex]

    setTimeout(async () => {
      audioEngine.stop()
      audioEngine.play(prevTask.soundscape)
      audioEngine.fadeIn(FADE_DURATION_MS / 1000)

      const timerRes = await window.api.timer.start({ durationSec: prevTask.durationSec })
      if (!timerRes.ok) {
        audioEngine.stop()
        setState(INITIAL_STATE)
        return
      }

      setState((prev) => ({
        ...prev,
        status: 'playing',
        currentTaskIndex: prevIndex,
        remainingSec: prevTask.durationSec,
        skipped: false
      }))
    }, FADE_DURATION_MS)
  }, [])

  const addTime = useCallback((seconds: number): void => {
    window.api.timer.addTime({ seconds })
  }, [])

  // ─── Notify main process of status changes (for overlay glow + task label)

  useEffect(() => {
    const currentTask = tasks[state.currentTaskIndex]
    window.api.overlay.reportStatus({
      status: state.status,
      taskName: currentTask?.name ?? null,
      remainingSec: state.remainingSec
    })
  }, [state.status, state.currentTaskIndex, state.remainingSec, tasks])

  // ─── Return ─────────────────────────────────────────────────────────────

  const isLocked = state.status !== 'idle' && state.status !== 'completed'

  const controls: PlaybackControls = {
    start,
    pause,
    resume,
    stop: stopPlayback,
    skipToNext,
    skipToPrevious,
    addTime
  }

  return { state, controls, isLocked }
}
