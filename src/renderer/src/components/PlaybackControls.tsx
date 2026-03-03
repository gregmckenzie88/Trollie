import { Play, Pause, Square, SkipForward } from 'lucide-react'
import type { PlaybackStatus, PlaybackControls as Controls } from '../hooks/usePlayback'
import { Button } from './ui/button'
import { cn } from '@renderer/lib/utils'

interface PlaybackControlsProps {
  status: PlaybackStatus
  remainingSec: number
  currentTaskName: string
  controls: Controls
  disabled: boolean
  totalEstimatedSec: number
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function formatEstimate(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.ceil((sec % 3600) / 60)
  if (h > 0 && m > 0) return `${h}h ${m}m`
  if (h > 0) return `${h}h`
  return `${m} min`
}

export function PlaybackControls({
  status,
  remainingSec,
  currentTaskName,
  controls,
  disabled,
  totalEstimatedSec
}: PlaybackControlsProps): React.JSX.Element {
  const isIdle = status === 'idle'
  const isCompleted = status === 'completed'
  const isPlaying = status === 'playing'
  const isPaused = status === 'paused'
  const isBuffering = status === 'buffering'
  const isRunning = isPlaying || isPaused || isBuffering

  return (
    <div className="flex items-center gap-3">
      {/* Timer display */}
      {isRunning && (
        <div className="flex items-center gap-2 text-sm">
          {isBuffering ? (
            <span className="text-muted-foreground animate-pulse">transitioning...</span>
          ) : (
            <>
              <span className="text-muted-foreground truncate max-w-[120px]">
                {currentTaskName}
              </span>
              <span
                className={cn('font-mono tabular-nums', remainingSec <= 60 && 'text-destructive')}
              >
                {formatTime(remainingSec)}
              </span>
            </>
          )}
        </div>
      )}

      {isCompleted && <span className="text-sm text-muted-foreground">Track complete</span>}

      {/* Controls */}
      {(isIdle || isCompleted) && (
        <Button onClick={controls.start} disabled={disabled}>
          <Play className="h-4 w-4 mr-1" />
          {isCompleted ? 'Restart Track' : 'Start Track'}
          {isIdle && totalEstimatedSec > 0 && (
            <span className="ml-1 opacity-70">· {formatEstimate(totalEstimatedSec)}</span>
          )}
        </Button>
      )}

      {isPlaying && (
        <Button variant="ghost" size="icon" onClick={controls.pause} title="Pause">
          <Pause className="h-4 w-4" />
        </Button>
      )}

      {isPaused && (
        <Button onClick={controls.resume} title="Resume">
          <Play className="h-4 w-4 mr-1" />
          Resume
        </Button>
      )}

      {(isPlaying || isPaused) && (
        <Button variant="ghost" size="icon" onClick={controls.skipToNext} title="Skip to next task">
          <SkipForward className="h-4 w-4" />
        </Button>
      )}

      {isRunning && (
        <Button
          variant="ghost"
          size="icon"
          onClick={controls.stop}
          title="Stop track"
          className="text-muted-foreground hover:text-destructive"
        >
          <Square className="h-4 w-4" />
        </Button>
      )}
    </div>
  )
}
