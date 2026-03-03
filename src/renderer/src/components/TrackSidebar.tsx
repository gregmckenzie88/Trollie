import { useState, useRef, useEffect } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { TrackWithMeta } from '../../../shared/ipc'
import { Button } from './ui/button'
import { cn } from '@renderer/lib/utils'

function formatDuration(sec: number): string {
  if (sec === 0) return '0m'
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

interface TrackSidebarProps {
  tracks: TrackWithMeta[]
  selectedTrackId: number | null
  autoEditId?: number | null
  onSelect: (id: number) => void
  onCreate: () => void
  onRename: (id: number, name: string) => void
  onDelete: (id: number) => void
  onAutoEditConsumed?: () => void
}

export function TrackSidebar({
  tracks,
  selectedTrackId,
  autoEditId,
  onSelect,
  onCreate,
  onRename,
  onDelete,
  onAutoEditConsumed
}: TrackSidebarProps): React.JSX.Element {
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingName, setEditingName] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const cancelledRef = useRef(false)

  useEffect(() => {
    if (editingId !== null) inputRef.current?.select()
  }, [editingId])

  useEffect(() => {
    if (autoEditId !== null && autoEditId !== undefined) {
      const track = tracks.find((t) => t.id === autoEditId)
      if (track) {
        setEditingId(track.id)
        setEditingName(track.name)
        onAutoEditConsumed?.()
      }
    }
  }, [autoEditId, tracks, onAutoEditConsumed])

  const startEdit = (track: TrackWithMeta): void => {
    setEditingId(track.id)
    setEditingName(track.name)
  }

  const commitEdit = (): void => {
    if (cancelledRef.current) {
      cancelledRef.current = false
      return
    }
    if (editingId !== null && editingName.trim()) {
      onRename(editingId, editingName.trim())
    }
    setEditingId(null)
  }

  return (
    <div className="w-56 shrink-0 border-r border-border flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-3 border-b border-border">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Tracks
        </span>
        <Button variant="ghost" size="icon" onClick={onCreate} title="New track">
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto py-1">
        {tracks.map((track) => (
          <div
            key={track.id}
            className={cn(
              'group flex items-start gap-1 px-2 py-1.5 mx-1 rounded-md cursor-pointer transition-colors',
              'border-l-2',
              selectedTrackId === track.id
                ? 'bg-accent border-primary'
                : 'border-transparent hover:bg-accent active:bg-accent'
            )}
            onClick={() => onSelect(track.id)}
          >
            <div className="flex-1 min-w-0">
              {editingId === track.id ? (
                <input
                  ref={inputRef}
                  className="w-full bg-transparent text-sm outline-none border-b border-ring"
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  onBlur={commitEdit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitEdit()
                    if (e.key === 'Escape') {
                      cancelledRef.current = true
                      setEditingId(null)
                    }
                  }}
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <span
                  className="block text-sm font-medium truncate leading-snug"
                  onDoubleClick={(e) => {
                    e.stopPropagation()
                    startEdit(track)
                  }}
                >
                  {track.name}
                </span>
              )}

              {editingId !== track.id && (
                <span className="block text-[11px] text-muted-foreground leading-snug mt-0.5 truncate">
                  {track.taskCount === 0
                    ? 'No tasks'
                    : `${track.taskCount} task${track.taskCount !== 1 ? 's' : ''} \u00b7 ${formatDuration(track.totalDurationSec)}`}
                </span>
              )}
            </div>

            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 opacity-0 group-hover:opacity-100 shrink-0 mt-0.5"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(track.id)
              }}
              title="Delete track"
            >
              <Trash2 className="h-3 w-3 text-muted-foreground" />
            </Button>
          </div>
        ))}

        {tracks.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-6 px-3">
            No tracks yet. Click + to create one.
          </p>
        )}
      </div>
    </div>
  )
}
