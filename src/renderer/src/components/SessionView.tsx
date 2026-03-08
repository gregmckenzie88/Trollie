import type { Task, Soundscape } from '../../../shared/ipc'
import type { PlaybackStatus, PlaybackControls } from '../hooks/usePlayback'
import { Volume2, SkipBack, SkipForward } from 'lucide-react'
import { cn } from '@renderer/lib/utils'
import { Button } from './ui/button'

interface SessionViewProps {
  tasks: Task[]
  currentTaskIndex: number
  remainingSec: number
  status: PlaybackStatus
  lastAnnouncement: string | null
  controls: PlaybackControls
}

const SOUNDSCAPE_LABELS: Record<Exclude<Soundscape, 'none'>, string> = {
  'brown-noise': 'Brown Noise',
  rain: 'Rain',
  waves: 'Waves',
  fire: 'Fire',
  electronic: 'Electronic'
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function SessionView({
  tasks,
  currentTaskIndex,
  remainingSec,
  status,
  lastAnnouncement,
  controls
}: SessionViewProps): React.JSX.Element {
  const currentTask = tasks[currentTaskIndex]
  const isBuffering = status === 'buffering'
  const nextTask = tasks[currentTaskIndex + 1]
  const totalDuration = tasks.reduce((sum, t) => sum + t.durationSec, 0)

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-6 px-8">
      {/* Active task display */}
      <div className="text-center">
        {isBuffering ? (
          <>
            <p className="text-sm text-muted-foreground animate-pulse mb-2">
              {nextTask ? 'Transitioning...' : 'Finishing up...'}
            </p>
            {nextTask && (
              <h2 className="text-2xl font-semibold">
                Next up: {nextTask.name}
              </h2>
            )}
          </>
        ) : (
          <>
            <h2 className="text-2xl font-semibold">{currentTask?.name}</h2>
            {currentTask?.soundscape !== 'none' && currentTask?.soundscape && (
              <div className="flex items-center justify-center gap-1.5 mt-2 text-sm text-muted-foreground">
                <Volume2 className="h-3.5 w-3.5" />
                <span>{SOUNDSCAPE_LABELS[currentTask.soundscape]}</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Countdown timer */}
      {!isBuffering && (
        <div
          className={cn(
            'text-5xl font-mono tabular-nums font-light',
            remainingSec <= 60 && 'text-destructive'
          )}
        >
          {formatTimer(remainingSec)}
        </div>
      )}

      {/* Announcement strip */}
      {lastAnnouncement && (
        <p className="text-xs text-muted-foreground text-center max-w-md truncate">
          {lastAnnouncement}
        </p>
      )}

      {/* Track progress bar */}
      <div className="w-full max-w-lg mt-4">
        <div className="flex w-full h-2 rounded-full overflow-hidden gap-0.5">
          {tasks.map((task, index) => {
            const segmentWidth = totalDuration > 0 ? (task.durationSec / totalDuration) * 100 : 0

            let fillPercent = 0
            if (index < currentTaskIndex) {
              fillPercent = 100
            } else if (index === currentTaskIndex && !isBuffering) {
              const elapsed = task.durationSec - remainingSec
              fillPercent = task.durationSec > 0 ? (elapsed / task.durationSec) * 100 : 0
            }

            return (
              <div
                key={task.id}
                className="relative h-full rounded-full bg-muted overflow-hidden"
                style={{ width: `${segmentWidth}%` }}
              >
                <div
                  className={cn(
                    'absolute inset-y-0 left-0 rounded-full transition-all duration-1000',
                    index < currentTaskIndex ? 'bg-primary' : 'bg-primary/60'
                  )}
                  style={{ width: `${fillPercent}%` }}
                />
              </div>
            )
          })}
        </div>

        {/* Task labels below progress bar */}
        <div className="flex w-full mt-1.5 gap-0.5">
          {tasks.map((task, index) => {
            const segmentWidth = totalDuration > 0 ? (task.durationSec / totalDuration) * 100 : 0
            return (
              <span
                key={task.id}
                className={cn(
                  'text-[10px] truncate text-center',
                  index === currentTaskIndex
                    ? 'text-foreground font-medium'
                    : 'text-muted-foreground'
                )}
                style={{ width: `${segmentWidth}%` }}
              >
                {task.name}
              </span>
            )
          })}
        </div>

        {/* Skip controls */}
        {!isBuffering && (
          <div className="flex items-center justify-center gap-3 mt-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={controls.skipToPrevious}
              disabled={currentTaskIndex === 0}
              title="Previous task"
              className="text-muted-foreground"
            >
              <SkipBack className="h-3.5 w-3.5 mr-1" />
              Prev
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={controls.skipToNext}
              disabled={currentTaskIndex >= tasks.length - 1}
              title="Next task"
              className="text-muted-foreground"
            >
              Next
              <SkipForward className="h-3.5 w-3.5 ml-1" />
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
