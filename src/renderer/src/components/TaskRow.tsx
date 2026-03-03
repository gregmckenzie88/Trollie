import { useState, useEffect, useRef } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Trash2 } from 'lucide-react'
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
  isLocked: boolean
  isActive: boolean
  autoFocus?: boolean
  onUpdate: (patch: { name?: string; durationSec?: number; soundscape?: Soundscape }) => void
  onDelete: () => void
  onAutoFocusConsumed?: () => void
}

export function TaskRow({
  task,
  isLocked,
  isActive,
  autoFocus,
  onUpdate,
  onDelete,
  onAutoFocusConsumed
}: TaskRowProps): React.JSX.Element {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  }

  const nameInputRef = useRef<HTMLInputElement>(null)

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

  const commitName = (): void => {
    const trimmed = localName.trim()
    if (trimmed && trimmed !== task.name) {
      onUpdate({ name: trimmed })
    } else {
      setLocalName(task.name)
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

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group flex items-center gap-2 px-3 py-2 rounded-lg border',
        isActive ? 'border-primary bg-primary/5' : 'border-border',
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

      <Input
        ref={nameInputRef}
        className="flex-1 min-w-0 border-transparent bg-transparent focus-visible:border-input"
        value={localName}
        onChange={(e) => setLocalName(e.target.value)}
        onBlur={commitName}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        placeholder="Task name"
        readOnly={isLocked}
      />

      <div className="flex items-center gap-1 shrink-0">
        <Input
          className="w-20 text-right border-transparent bg-transparent focus-visible:border-input"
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

      <div className="w-32 shrink-0">
        <Select
          value={task.soundscape}
          onValueChange={(v) => onUpdate({ soundscape: v as Soundscape })}
          disabled={isLocked}
        >
          <SelectTrigger className="border-transparent bg-transparent focus:border-input">
            <SelectValue />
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

      {!isLocked && (
        <Button
          variant="ghost"
          size="icon"
          className="opacity-0 group-hover:opacity-100 shrink-0"
          onClick={onDelete}
          title="Delete task"
        >
          <Trash2 className="h-4 w-4 text-muted-foreground" />
        </Button>
      )}
    </div>
  )
}
