import { useEffect, useRef } from 'react'
import type { PlaybackControls, PlaybackStatus } from './usePlayback'

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ShortcutCallbacks {
  onNewTask: () => void
  onNewTrack: () => void
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function isEditingText(): boolean {
  const el = document.activeElement
  if (!el) return false
  const tag = el.tagName.toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true
  if ((el as HTMLElement).isContentEditable) return true
  return false
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useKeyboardShortcuts(
  controls: PlaybackControls,
  playbackStatus: PlaybackStatus,
  callbacks: ShortcutCallbacks
): void {
  const controlsRef = useRef(controls)
  const statusRef = useRef(playbackStatus)
  const callbacksRef = useRef(callbacks)

  useEffect(() => {
    controlsRef.current = controls
  }, [controls])
  useEffect(() => {
    statusRef.current = playbackStatus
  }, [playbackStatus])
  useEffect(() => {
    callbacksRef.current = callbacks
  }, [callbacks])

  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      const { key, metaKey, ctrlKey, shiftKey, altKey } = e
      const mod = metaKey || ctrlKey
      const noMod = !metaKey && !ctrlKey && !shiftKey && !altKey

      // Space: play/pause toggle (no modifiers, not editing)
      if (key === ' ' && noMod) {
        if (isEditingText()) return
        e.preventDefault()
        const status = statusRef.current
        if (status === 'playing') {
          controlsRef.current.pause()
        } else if (status === 'paused') {
          controlsRef.current.resume()
        } else if (status === 'idle' || status === 'completed') {
          controlsRef.current.start()
        }
        return
      }

      // Escape: stop track (no modifiers, not editing)
      if (key === 'Escape' && noMod) {
        if (isEditingText()) return
        e.preventDefault()
        controlsRef.current.stop()
        return
      }

      // Cmd+Right: skip to next task
      if (key === 'ArrowRight' && mod && !shiftKey && !altKey) {
        if (isEditingText()) return
        e.preventDefault()
        controlsRef.current.skipToNext()
        return
      }

      // Cmd+N: new task
      if (key === 'n' && mod && !shiftKey && !altKey) {
        e.preventDefault()
        callbacksRef.current.onNewTask()
        return
      }

      // Cmd+T: new track
      if (key === 't' && mod && !shiftKey && !altKey) {
        e.preventDefault()
        callbacksRef.current.onNewTrack()
        return
      }
    }

    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])
}
