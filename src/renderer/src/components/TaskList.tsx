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
import { Plus } from 'lucide-react'
import type { Task, Soundscape } from '../../../shared/ipc'
import { TaskRow } from './TaskRow'

interface TaskListProps {
  tasks: Task[]
  onAdd: () => void
  onUpdate: (id: number, patch: { name?: string; durationSec?: number; soundscape?: Soundscape }) => void
  onDelete: (id: number) => void
  onReorder: (orderedIds: number[]) => void
}

export function TaskList({
  tasks,
  onAdd,
  onUpdate,
  onDelete,
  onReorder
}: TaskListProps): React.JSX.Element {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleDragEnd = (event: DragEndEvent): void => {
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
          {tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              onUpdate={(patch) => onUpdate(task.id, patch)}
              onDelete={() => onDelete(task.id)}
            />
          ))}
        </SortableContext>
      </DndContext>

      <button
        onClick={onAdd}
        className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-colors mt-1"
      >
        <Plus className="h-4 w-4" />
        Add task
      </button>
    </div>
  )
}
