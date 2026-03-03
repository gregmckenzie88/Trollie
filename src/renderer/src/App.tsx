import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import type { TrackWithMeta, Task, Soundscape, TrackStats } from '../../shared/ipc'
import { TrackSidebar } from './components/TrackSidebar'
import { TaskList } from './components/TaskList'
import { SessionView } from './components/SessionView'
import { PlaybackControls } from './components/PlaybackControls'
import { TrackStatsBar } from './components/TrackStatsBar'
import { SettingsPanel } from './components/SettingsPanel'
import { Button } from './components/ui/button'
import { Settings } from 'lucide-react'
import { usePlayback } from './hooks/usePlayback'
import { useVoice, type VoiceCallbacks } from './hooks/useVoice'
import { useKeyboardShortcuts, type ShortcutCallbacks } from './hooks/useKeyboardShortcuts'
import { useSettings } from './hooks/useSettings'
import { VoiceStatusBar } from './components/VoiceStatusBar'

function App(): React.JSX.Element {
  const [tracks, setTracks] = useState<TrackWithMeta[]>([])
  const [selectedTrackId, setSelectedTrackId] = useState<number | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [autoEditTrackId, setAutoEditTrackId] = useState<number | null>(null)
  const [autoFocusTaskId, setAutoFocusTaskId] = useState<number | null>(null)

  const { state: playback, controls } = usePlayback(tasks, selectedTrackId)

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

  const { voiceState, startListening, clearAnnouncement } = useVoice(voiceCallbacks)

  // ─── Settings ──────────────────────────────────────────────────────────────

  const { settings, updateSettings } = useSettings()
  const [settingsOpen, setSettingsOpen] = useState(false)

  // ─── Track stats ───────────────────────────────────────────────────────────

  const [trackStats, setTrackStats] = useState<TrackStats | null>(null)

  const refreshStats = useCallback(() => {
    if (selectedTrackId === null) {
      setTrackStats(null)
      return
    }
    window.api.db.getTrackStats({ trackId: selectedTrackId }).then((res) => {
      if (res.ok && res.data) setTrackStats(res.data)
      else setTrackStats(null)
    })
  }, [selectedTrackId])

  // Announce task start and manage reminders
  const prevTaskIndex = useRef<number>(-1)
  useEffect(() => {
    if (playback.status !== 'playing') return
    const task = tasks[playback.currentTaskIndex]
    if (!task) return
    if (playback.currentTaskIndex === prevTaskIndex.current) return
    prevTaskIndex.current = playback.currentTaskIndex
    const minutesLeft = Math.ceil(task.durationSec / 60)
    window.api.voice.speak({ text: `${task.name}, ${minutesLeft} minutes.` })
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

  // Announce buffer transition (skip "Next up" when manually skipping)
  useEffect(() => {
    if (playback.status !== 'buffering') return
    if (!playback.skipped) {
      const nextIndex = playback.currentTaskIndex + 1
      const nextTask = tasks[nextIndex]
      if (nextTask) {
        window.api.voice.speak({ text: `Next up: ${nextTask.name}.` })
      }
    }
    window.api.voice.stopReminders()
  }, [playback.status, playback.currentTaskIndex, playback.skipped, tasks])

  // Manage reminders on playback state changes
  const prevStatus = useRef(playback.status)
  useEffect(() => {
    const wasPlaying = prevStatus.current === 'paused' && playback.status === 'playing'
    prevStatus.current = playback.status

    if (playback.status === 'idle' || playback.status === 'completed') {
      window.api.voice.stopReminders()
      window.api.voice.stopSpeaking()
      clearAnnouncement()
      prevTaskIndex.current = -1
    } else if (playback.status === 'paused') {
      window.api.voice.stopReminders()
    } else if (wasPlaying) {
      // Restart reminders when resuming from paused
      const task = tasks[playback.currentTaskIndex]
      if (task) {
        window.api.voice.startReminders({
          taskName: task.name,
          remainingSec: playback.remainingSec
        })
      }
    }
  }, [playback.status]) // eslint-disable-line react-hooks/exhaustive-deps

  // Load tracks on mount, restoring the last viewed track if available
  const refreshTrackMeta = useCallback(async (): Promise<void> => {
    const res = await window.api.db.getAllTracksWithMeta()
    if (res.ok && res.data) setTracks(res.data)
  }, [])

  useEffect(() => {
    Promise.all([window.api.db.getAllTracksWithMeta(), window.api.settings.getLastTrack()]).then(
      ([tracksRes, lastTrackRes]) => {
        if (tracksRes.ok && tracksRes.data) {
          setTracks(tracksRes.data)
          const lastId = lastTrackRes.ok ? lastTrackRes.data : null
          const match = lastId != null && tracksRes.data.some((t) => t.id === lastId)
          setSelectedTrackId(match ? lastId! : (tracksRes.data[0]?.id ?? null))
        }
      }
    )
  }, [])

  // Load tasks and stats when selected track changes
  useEffect(() => {
    if (selectedTrackId === null) {
      setTasks([])
      setTrackStats(null)
      return
    }
    window.api.db.getTasksByTrack({ trackId: selectedTrackId }).then((res) => {
      if (res.ok && res.data) {
        setTasks(res.data)
      } else {
        setTasks([])
      }
    })
    refreshStats()
  }, [selectedTrackId, refreshStats])

  // Refresh stats when a session ends
  useEffect(() => {
    if (playback.status === 'completed' || playback.status === 'idle') {
      refreshStats()
    }
  }, [playback.status, refreshStats])

  // ─── Track handlers ────────────────────────────────────────────────────────

  const handleCreateTrack = useCallback(async (): Promise<void> => {
    const res = await window.api.db.createTrack({ name: 'New Track' })
    if (!res.ok || !res.data) return
    const newTrackWithMeta: TrackWithMeta = { ...res.data, taskCount: 0, totalDurationSec: 0 }
    setTracks((prev) => [newTrackWithMeta, ...prev])
    setSelectedTrackId(res.data.id)
    setAutoEditTrackId(res.data.id)
    window.api.settings.setLastTrack(res.data.id)
  }, [])

  const handleRenameTrack = async (id: number, name: string): Promise<void> => {
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, name } : t)))
    await window.api.db.updateTrack({ id, name })
    refreshTrackMeta()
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
    window.api.settings.setLastTrack(id)
  }

  // ─── Task handlers ─────────────────────────────────────────────────────────

  const handleAddTask = useCallback(async (): Promise<void> => {
    if (selectedTrackId === null) return
    const res = await window.api.db.createTask({
      trackId: selectedTrackId,
      name: 'New Task',
      durationSec: 300,
      soundscape: 'none'
    })
    if (!res.ok || !res.data) return
    setTasks((prev) => [...prev, res.data!])
    setAutoFocusTaskId(res.data.id)
    refreshTrackMeta()
  }, [selectedTrackId, refreshTrackMeta])

  const handleUpdateTask = async (
    id: number,
    patch: { name?: string; durationSec?: number; soundscape?: Soundscape }
  ): Promise<void> => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)))
    await window.api.db.updateTask({ id, ...patch })
    if (patch.durationSec !== undefined) refreshTrackMeta()
  }

  const handleDeleteTask = async (id: number): Promise<void> => {
    await window.api.db.deleteTask({ id })
    setTasks((prev) => prev.filter((t) => t.id !== id))
    refreshTrackMeta()
  }

  const handleReorder = async (orderedIds: number[]): Promise<void> => {
    if (selectedTrackId === null) return
    setTasks((prev) => {
      const map = new Map(prev.map((t) => [t.id, t]))
      return orderedIds.map((id) => map.get(id)!).filter(Boolean)
    })
    await window.api.db.reorderTasks({ trackId: selectedTrackId, orderedIds })
  }

  // ─── Keyboard shortcuts ────────────────────────────────────────────────────

  const shortcutCallbacks = useMemo<ShortcutCallbacks>(
    () => ({
      onNewTask: handleAddTask,
      onNewTrack: handleCreateTrack
    }),
    [handleAddTask, handleCreateTrack]
  )

  useKeyboardShortcuts(controls, playback.status, shortcutCallbacks)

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
        autoEditId={autoEditTrackId}
        onSelect={handleSelectTrack}
        onCreate={handleCreateTrack}
        onRename={handleRenameTrack}
        onDelete={handleDeleteTrack}
        onAutoEditConsumed={() => setAutoEditTrackId(null)}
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
                totalEstimatedSec={tasks.reduce((sum, t) => sum + t.durationSec, 0)}
              />
            </div>

            {!isActive && <TrackStatsBar stats={trackStats} tasks={tasks} />}

            {isActive ? (
              <SessionView
                tasks={tasks}
                currentTaskIndex={playback.currentTaskIndex}
                remainingSec={playback.remainingSec}
                status={playback.status}
                lastAnnouncement={voiceState.lastAnnouncement}
              />
            ) : (
              <div className="flex-1 overflow-y-auto px-6 py-4">
                <TaskList
                  tasks={tasks}
                  isLocked={false}
                  activeTaskIndex={null}
                  autoFocusId={autoFocusTaskId}
                  onAdd={handleAddTask}
                  onUpdate={handleUpdateTask}
                  onDelete={handleDeleteTask}
                  onReorder={handleReorder}
                  onAutoFocusConsumed={() => setAutoFocusTaskId(null)}
                />
              </div>
            )}

            <VoiceStatusBar
              voiceState={voiceState}
              isPlaybackActive={isActive}
              onStartListening={startListening}
              currentTaskIndex={playback.currentTaskIndex}
              totalTasks={tasks.length}
              remainingSec={playback.remainingSec}
            />
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-8">
            <h2 className="text-lg font-semibold text-foreground">
              Build your first track
            </h2>
            <p className="text-sm text-muted-foreground max-w-sm">
              A track is a sequence of timed tasks with ambient soundscapes.
              Create one, press play, and ride it through your work.
            </p>
            <Button onClick={handleCreateTrack}>
              Create your first track
            </Button>
          </div>
        )}
      </div>

      <Button
        variant="ghost"
        size="icon"
        className="fixed bottom-3 left-3 z-40"
        onClick={() => setSettingsOpen(true)}
        title="Settings"
      >
        <Settings className="h-4 w-4 text-muted-foreground" />
      </Button>

      <SettingsPanel
        key={settingsOpen ? 'open' : 'closed'}
        open={settingsOpen}
        settings={settings}
        onSave={updateSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  )
}

export default App
