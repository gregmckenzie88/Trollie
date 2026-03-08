import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove
} from '@dnd-kit/sortable'
import { useState, useEffect } from 'react'
import { Plus } from 'lucide-react'
import type { Task, Soundscape } from '../../../shared/ipc'
import { TaskRow } from './TaskRow'
import { cn } from '@renderer/lib/utils'

const FREE_TIER_MAX_TASKS = 3

interface TaskListProps {
  tasks: Task[]
  isLocked: boolean
  activeTaskIndex: number | null
  autoFocusId?: number | null
  onAdd: () => void
  onUpdate: (
    id: number,
    patch: { name?: string; durationSec?: number; soundscape?: Soundscape }
  ) => void
  onDelete: (id: number) => void
  onReorder: (orderedIds: number[]) => void
  onAutoFocusConsumed?: () => void
  isLicensed: boolean
  onUpgrade: () => void
}

export function TaskList({
  tasks,
  isLocked,
  activeTaskIndex,
  autoFocusId,
  onAdd,
  onUpdate,
  onDelete,
  onReorder,
  onAutoFocusConsumed,
  isLicensed,
  onUpgrade
}: TaskListProps): React.JSX.Element {
  const [previewingTaskId, setPreviewingTaskId] = useState<number | null>(null)

  // Stop any active preview when playback locks the UI
  useEffect(() => {
    if (isLocked) setPreviewingTaskId(null)
  }, [isLocked])

  const pointerSensor = useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  const keyboardSensor = useSensor(KeyboardSensor, {
    coordinateGetter: sortableKeyboardCoordinates
  })
  const sensors = useSensors(...(isLocked ? [] : [pointerSensor, keyboardSensor]))

  const handleDragEnd = (event: DragEndEvent): void => {
    if (isLocked) return
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = tasks.findIndex((t) => t.id === active.id)
    const newIndex = tasks.findIndex((t) => t.id === over.id)
    const reordered = arrayMove(tasks, oldIndex, newIndex)
    onReorder(reordered.map((t) => t.id))
  }

  return (
    <div className="flex flex-col gap-2">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task, index) => (
            <TaskRow
              key={task.id}
              task={task}
              index={index}
              isLocked={isLocked}
              isActive={index === activeTaskIndex}
              autoFocus={task.id === autoFocusId}
              isPreviewingOther={previewingTaskId !== null && previewingTaskId !== task.id}
              onPreviewStart={() => setPreviewingTaskId(task.id)}
              onPreviewStop={() => setPreviewingTaskId((prev) => (prev === task.id ? null : prev))}
              onUpdate={(patch) => onUpdate(task.id, patch)}
              onDelete={() => onDelete(task.id)}
              onAutoFocusConsumed={onAutoFocusConsumed}
              onNameCommitViaEnter={
                !isLicensed && tasks.length >= FREE_TIER_MAX_TASKS ? undefined : onAdd
              }
              onBlurRemove={() => onDelete(task.id)}
            />
          ))}
        </SortableContext>
      </DndContext>

      {!isLocked &&
        !(!isLicensed && tasks.length >= FREE_TIER_MAX_TASKS) && (
          <button
            onClick={onAdd}
            className={cn(
              'flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground',
              'hover:text-foreground hover:bg-accent rounded-md transition-colors mt-1'
            )}
          >
            <Plus className="h-4 w-4" />
            Add task
          </button>
        )}

      {!isLicensed && !isLocked && tasks.length >= FREE_TIER_MAX_TASKS && (
        <p className="text-xs text-muted-foreground/70 text-center py-3 px-4">
          Free tier allows up to {FREE_TIER_MAX_TASKS} tasks per track.{' '}
          <span className="text-primary/80 cursor-pointer hover:text-primary hover:underline" onClick={onUpgrade}>
            Upgrade to full version
          </span>{' '}
          for unlimited tasks.
        </p>
      )}
    </div>
  )
}
