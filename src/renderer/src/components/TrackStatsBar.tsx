import { CheckCheck, XCircle, Layers, Clock } from 'lucide-react'
import { cn } from '@renderer/lib/utils'
import type { TrackStats, Task } from '../../../shared/ipc'

function formatDuration(sec: number): string {
  if (sec < 60) return `${Math.round(sec)}s`
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

interface TrackStatsBarProps {
  stats: TrackStats | null
  tasks: Task[]
}

interface StatChipProps {
  icon: React.ReactNode
  label: string
  value: string
  variant?: 'default' | 'positive' | 'negative'
}

function StatChip({ icon, label, value, variant = 'default' }: StatChipProps): React.JSX.Element {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full',
        'border text-xs',
        variant === 'default' && 'border-border text-muted-foreground',
        variant === 'positive' && 'border-primary/30 text-primary bg-primary/5',
        variant === 'negative' && 'border-destructive/30 text-destructive bg-destructive/5'
      )}
    >
      {icon}
      <span className="text-muted-foreground/70">{label}:</span>
      <span
        className={cn(
          'font-medium tabular-nums',
          variant === 'positive' && 'text-primary',
          variant === 'negative' && 'text-destructive',
          variant === 'default' && 'text-foreground'
        )}
      >
        {value}
      </span>
    </span>
  )
}

export function TrackStatsBar({ stats, tasks }: TrackStatsBarProps): React.JSX.Element {
  const totalEstimatedSec = tasks.reduce((sum, t) => sum + t.durationSec, 0)

  if (!stats || stats.totalSessions === 0) {
    return (
      <div className="px-6 py-2 border-b border-border flex items-center bg-muted/30">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-border text-xs text-muted-foreground/50">
          <Layers className="h-3 w-3" />
          No sessions yet
        </span>
      </div>
    )
  }

  const avgDisplay =
    stats.avgActualSec !== null ? formatDuration(stats.avgActualSec) : '\u2014'
  const estDisplay = formatDuration(totalEstimatedSec)

  return (
    <div className="flex items-center gap-2 px-6 py-2 border-b border-border flex-wrap bg-muted/30">
      <StatChip
        icon={<Layers className="h-3 w-3" />}
        label="Sessions"
        value={String(stats.totalSessions)}
      />
      <StatChip
        icon={<CheckCheck className="h-3 w-3" />}
        label="Completed"
        value={String(stats.completedCount)}
        variant={stats.completedCount > 0 ? 'positive' : 'default'}
      />
      <StatChip
        icon={<XCircle className="h-3 w-3" />}
        label="Abandoned"
        value={String(stats.abandonedCount)}
        variant={stats.abandonedCount > 0 ? 'negative' : 'default'}
      />
      <StatChip
        icon={<Clock className="h-3 w-3" />}
        label="Avg actual / est"
        value={`${avgDisplay} / ${estDisplay}`}
      />
    </div>
  )
}
