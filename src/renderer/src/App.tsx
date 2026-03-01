import { useState, useEffect, useMemo, useRef } from 'react'
import type { Track, Task, Soundscape } from '../../shared/ipc'
import { TrackSidebar } from './components/TrackSidebar'
import { TaskList } from './components/TaskList'
import { PlaybackControls } from './components/PlaybackControls'
import { Button } from './components/ui/button'
import { usePlayback } from './hooks/usePlayback'
import { useVoice, type VoiceCallbacks } from './hooks/useVoice'
import { VoiceStatusBar } from './components/VoiceStatusBar'

function App(): React.JSX.Element {
  const [tracks, setTracks] = useState<Track[]>([])
  const [selectedTrackId, setSelectedTrackId] = useState<number | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])

  const { state: playback, controls, isLocked } = usePlayback(tasks, selectedTrackId)

  // ─── Voice integration ───────────────────────────────────────────────────

  const voiceCallbacks = useMemo<VoiceCallbacks>(
    () => ({
      onNextTask: controls.skipToNext,
      onPause: controls.pause,
      onResume: controls.resume,
      onAddTime: controls.addTime
    }),
    [controls]
  )

  const { voiceState, startListening } = useVoice(voiceCallbacks)

  // Announce task start and manage reminders
  const prevTaskIndex = useRef<number>(-1)
  useEffect(() => {
    if (playback.status !== 'playing') return
    const task = tasks[playback.currentTaskIndex]
    if (!task) return
    if (playback.currentTaskIndex === prevTaskIndex.current) return
    prevTaskIndex.current = playback.currentTaskIndex
    window.api.voice.speak({ text: `Starting ${task.name}.` })
    window.api.voice.startReminders({ taskName: task.name, remainingSec: task.durationSec })
  }, [playback.currentTaskIndex, playback.status, tasks])

  // Keep reminder context current (update every 30 seconds to avoid IPC spam)
  useEffect(() => {
    if (playback.status !== 'playing') return
    if (playback.remainingSec % 30 !== 0) return
    const task = tasks[playback.currentTaskIndex]
    if (!task) return
    window.api.voice.updateReminderContext({
      taskName: task.name,
      remainingSec: playback.remainingSec
    })
  }, [playback.remainingSec, playback.status, playback.currentTaskIndex, tasks])

  // Announce buffer transition
  useEffect(() => {
    if (playback.status !== 'buffering') return
    const nextIndex = playback.currentTaskIndex + 1
    const nextTask = tasks[nextIndex]
    if (nextTask) {
      window.api.voice.speak({ text: `Next up: ${nextTask.name}.` })
    }
    window.api.voice.stopReminders()
  }, [playback.status, playback.currentTaskIndex, tasks])

  // Manage reminders on playback state changes
  const prevStatus = useRef(playback.status)
  useEffect(() => {
    const wasPlaying = prevStatus.current === 'paused' && playback.status === 'playing'
    prevStatus.current = playback.status

    if (playback.status === 'idle' || playback.status === 'completed') {
      window.api.voice.stopReminders()
      window.api.voice.stopSpeaking()
      prevTaskIndex.current = -1
    } else if (playback.status === 'paused') {
      window.api.voice.stopReminders()
    } else if (wasPlaying) {
      // Restart reminders when resuming from paused
      const task = tasks[playback.currentTaskIndex]
      if (task) {
        window.api.voice.startReminders({ taskName: task.name, remainingSec: playback.remainingSec })
      }
    }
  }, [playback.status]) // eslint-disable-line react-hooks/exhaustive-deps

  // Load tracks on mount
  useEffect(() => {
    window.api.db.getAllTracks().then((res) => {
      if (res.ok && res.data) {
        setTracks(res.data)
        if (res.data.length > 0) setSelectedTrackId(res.data[0].id)
      }
    })
  }, [])

  // Load tasks when selected track changes
  useEffect(() => {
    if (selectedTrackId === null) {
      setTasks([])
      return
    }
    window.api.db.getTasksByTrack({ trackId: selectedTrackId }).then((res) => {
      if (res.ok && res.data) {
        setTasks(res.data)
      } else {
        setTasks([])
      }
    })
  }, [selectedTrackId])

  // ─── Track handlers ────────────────────────────────────────────────────────

  const handleCreateTrack = async (): Promise<void> => {
    const res = await window.api.db.createTrack({ name: 'New Track' })
    if (!res.ok || !res.data) return
    setTracks((prev) => [res.data!, ...prev])
    setSelectedTrackId(res.data.id)
  }

  const handleRenameTrack = async (id: number, name: string): Promise<void> => {
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, name } : t)))
    await window.api.db.updateTrack({ id, name })
  }

  const handleDeleteTrack = async (id: number): Promise<void> => {
    await window.api.db.deleteTrack({ id })
    setTracks((prev) => {
      const remaining = prev.filter((t) => t.id !== id)
      setSelectedTrackId((current) => {
        if (current !== id) return current
        return remaining.length > 0 ? remaining[0].id : null
      })
      return remaining
    })
  }

  const handleSelectTrack = (id: number): void => {
    // usePlayback auto-stops when trackId changes
    setSelectedTrackId(id)
  }

  // ─── Task handlers ─────────────────────────────────────────────────────────

  const handleAddTask = async (): Promise<void> => {
    if (selectedTrackId === null) return
    const res = await window.api.db.createTask({
      trackId: selectedTrackId,
      name: 'New Task',
      durationSec: 1500,
      soundscape: 'none'
    })
    if (!res.ok || !res.data) return
    setTasks((prev) => [...prev, res.data!])
  }

  const handleUpdateTask = async (
    id: number,
    patch: { name?: string; durationSec?: number; soundscape?: Soundscape }
  ): Promise<void> => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)))
    await window.api.db.updateTask({ id, ...patch })
  }

  const handleDeleteTask = async (id: number): Promise<void> => {
    await window.api.db.deleteTask({ id })
    setTasks((prev) => prev.filter((t) => t.id !== id))
  }

  const handleReorder = async (orderedIds: number[]): Promise<void> => {
    if (selectedTrackId === null) return
    setTasks((prev) => {
      const map = new Map(prev.map((t) => [t.id, t]))
      return orderedIds.map((id) => map.get(id)!).filter(Boolean)
    })
    await window.api.db.reorderTasks({ trackId: selectedTrackId, orderedIds })
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  const selectedTrack = tracks.find((t) => t.id === selectedTrackId) ?? null
  const currentTask = tasks[playback.currentTaskIndex] ?? null
  const isActive =
    playback.status === 'playing' || playback.status === 'paused' || playback.status === 'buffering'

  return (
    <div className="flex h-full">
      <TrackSidebar
        tracks={tracks}
        selectedTrackId={selectedTrackId}
        onSelect={handleSelectTrack}
        onCreate={handleCreateTrack}
        onRename={handleRenameTrack}
        onDelete={handleDeleteTrack}
      />

      <div className="flex flex-col flex-1 min-w-0">
        {selectedTrack ? (
          <>
            <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
              <div>
                <h1 className="text-lg font-semibold">{selectedTrack.name}</h1>
                <p className="text-xs text-muted-foreground">
                  {tasks.length} task{tasks.length !== 1 ? 's' : ''}
                </p>
              </div>
              <PlaybackControls
                status={playback.status}
                remainingSec={playback.remainingSec}
                currentTaskName={currentTask?.name ?? ''}
                controls={controls}
                disabled={tasks.length === 0}
              />
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              <TaskList
                tasks={tasks}
                isLocked={isLocked}
                activeTaskIndex={isActive ? playback.currentTaskIndex : null}
                onAdd={handleAddTask}
                onUpdate={handleUpdateTask}
                onDelete={handleDeleteTask}
                onReorder={handleReorder}
              />
            </div>

            <VoiceStatusBar
              voiceState={voiceState}
              isPlaybackActive={isActive}
              onStartListening={startListening}
            />
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-muted-foreground">
            <p className="text-sm">No track selected</p>
            <Button variant="ghost" onClick={handleCreateTrack}>
              Create your first track
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

export default App
