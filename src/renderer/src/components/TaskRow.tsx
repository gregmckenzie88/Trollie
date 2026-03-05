import { useState, useEffect, useRef, useCallback } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Trash2, Volume2, Play, Square } from 'lucide-react'
import { audioEngine } from '../services/audio-engine'
import type { Task, Soundscape } from '../../../shared/ipc'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { cn } from '@renderer/lib/utils'

const SOUNDSCAPE_OPTIONS: { value: Soundscape; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'brown-noise', label: 'Brown Noise' },
  { value: 'rain', label: 'Rain' },
  { value: 'waves', label: 'Waves' },
  { value: 'fire', label: 'Fire' },
  { value: 'electronic', label: 'Electronic' }
]

interface TaskRowProps {
  task: Task
  index: number
  isLocked: boolean
  isActive: boolean
  autoFocus?: boolean
  isPreviewingOther?: boolean
  onPreviewStart?: () => void
  onPreviewStop?: () => void
  onUpdate: (patch: { name?: string; durationSec?: number; soundscape?: Soundscape }) => void
  onDelete: () => void
  onAutoFocusConsumed?: () => void
  onNameCommitViaEnter?: () => void
  onBlurRemove?: () => void
}

export function TaskRow({
  task,
  index,
  isLocked,
  isActive,
  autoFocus,
  isPreviewingOther,
  onPreviewStart,
  onPreviewStop,
  onUpdate,
  onDelete,
  onAutoFocusConsumed,
  onNameCommitViaEnter,
  onBlurRemove
}: TaskRowProps): React.JSX.Element {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  }

  const nameInputRef = useRef<HTMLInputElement>(null)
  const enterPressedRef = useRef(false)

  const [localName, setLocalName] = useState(task.name)
  const [localMinutes, setLocalMinutes] = useState(String(Math.round(task.durationSec / 60)))

  useEffect(() => {
    if (autoFocus) {
      nameInputRef.current?.focus()
      nameInputRef.current?.select()
      onAutoFocusConsumed?.()
    }
  }, [autoFocus, onAutoFocusConsumed])

  useEffect(() => {
    setLocalName(task.name)
  }, [task.name])
  useEffect(() => {
    setLocalMinutes(String(Math.round(task.durationSec / 60)))
  }, [task.durationSec])

  const commitName = (e: React.FocusEvent<HTMLInputElement>): void => {
    const trimmed = localName.trim()
    const wasEnter = enterPressedRef.current
    enterPressedRef.current = false

    // Check if focus is leaving the task row entirely
    const row = e.currentTarget.closest('[data-task-row]')
    const focusLeavingRow = !row || !row.contains(e.relatedTarget as Node)

    // If name is still default and focus is leaving the row, remove the task
    if (focusLeavingRow && (!trimmed || trimmed === 'New Task') && task.name === 'New Task') {
      onBlurRemove?.()
      return
    }

    if (trimmed && trimmed !== task.name) {
      onUpdate({ name: trimmed })
    } else {
      setLocalName(task.name)
    }

    // If Enter was pressed with a valid (non-default) name, create next task
    if (wasEnter && trimmed && trimmed !== 'New Task') {
      onNameCommitViaEnter?.()
    }
  }

  const commitDuration = (): void => {
    const mins = parseInt(localMinutes, 10)
    if (!isNaN(mins) && mins > 0) {
      const newSec = mins * 60
      if (newSec !== task.durationSec) {
        onUpdate({ durationSec: newSec })
      }
    } else {
      setLocalMinutes(String(Math.round(task.durationSec / 60)))
    }
  }

  const [previewing, setPreviewing] = useState(false)
  const previewTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const stopPreview = useCallback((): void => {
    if (previewTimeoutRef.current) {
      clearTimeout(previewTimeoutRef.current)
      previewTimeoutRef.current = null
    }
    audioEngine.stop()
    setPreviewing(false)
    onPreviewStop?.()
  }, [onPreviewStop])

  const startPreview = useCallback((): void => {
    if (task.soundscape === 'none') return
    audioEngine.play(task.soundscape)
    setPreviewing(true)
    onPreviewStart?.()
    previewTimeoutRef.current = setTimeout(() => {
      stopPreview()
    }, 5000)
  }, [task.soundscape, onPreviewStart, stopPreview])

  // Stop preview if another row starts previewing
  useEffect(() => {
    if (isPreviewingOther && previewing) {
      stopPreview()
    }
  }, [isPreviewingOther, previewing, stopPreview])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (previewTimeoutRef.current) {
        clearTimeout(previewTimeoutRef.current)
        audioEngine.stop()
      }
    }
  }, [])

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-task-row
      className={cn(
        'group flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors',
        isActive
          ? 'border-primary bg-primary/5'
          : 'border-border hover:bg-accent/40 hover:border-accent',
        isDragging && 'opacity-50 shadow-lg'
      )}
    >
      <button
        aria-label="Drag to reorder"
        className={cn(
          'shrink-0 touch-none',
          isLocked
            ? 'pointer-events-none text-muted-foreground/30'
            : 'cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground'
        )}
        {...attributes}
        {...(isLocked ? {} : listeners)}
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <span
        className={cn(
          'shrink-0 inline-flex items-center justify-center',
          'h-5 w-5 rounded-full border text-[10px] font-semibold tabular-nums leading-none',
          isActive
            ? 'border-primary text-primary'
            : 'border-border text-muted-foreground/60'
        )}
        aria-label={`Step ${index + 1}`}
      >
        {index + 1}
      </span>

      <Input
        ref={nameInputRef}
        className="flex-1 min-w-0 text-base border-transparent bg-transparent focus-visible:border-input"
        value={localName}
        onChange={(e) => setLocalName(e.target.value)}
        onBlur={commitName}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            enterPressedRef.current = true
            e.currentTarget.blur()
          }
        }}
        placeholder="Task name"
        readOnly={isLocked}
      />

      <div className="flex items-center gap-1 shrink-0">
        <Input
          className="w-12 text-center border-transparent bg-transparent focus-visible:border-input [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          type="number"
          min={1}
          max={480}
          value={localMinutes}
          onChange={(e) => setLocalMinutes(e.target.value)}
          onBlur={commitDuration}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
          readOnly={isLocked}
        />
        <span className="text-xs text-muted-foreground">min</span>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <div className="w-32">
          <Select
            value={task.soundscape}
            onValueChange={(v) => {
              if (previewing) stopPreview()
              onUpdate({ soundscape: v as Soundscape })
            }}
            disabled={isLocked}
          >
            <SelectTrigger className="border-transparent bg-transparent focus:border-input">
              <SelectValue placeholder="Soundscape" />
            </SelectTrigger>
            <SelectContent>
              {SOUNDSCAPE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Volume2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        {!isLocked && (
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              'h-7 w-7 shrink-0',
              task.soundscape === 'none' && 'invisible'
            )}
            onClick={previewing ? stopPreview : startPreview}
            title={previewing ? 'Stop preview' : 'Preview soundscape'}
            tabIndex={task.soundscape === 'none' ? -1 : undefined}
          >
            {previewing ? (
              <Square className="h-3 w-3" />
            ) : (
              <Play className="h-3 w-3" />
            )}
          </Button>
        )}
      </div>

      {!isLocked && (
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 text-muted-foreground/60 hover:text-destructive"
          onClick={onDelete}
          title="Delete task"
        >
          <Trash2 className="h-4 w-4 text-muted-foreground" />
        </Button>
      )}
    </div>
  )
}
