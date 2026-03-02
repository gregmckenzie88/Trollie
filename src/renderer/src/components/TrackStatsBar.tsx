import type { TrackStats, Task } from '../../../shared/ipc'

function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

interface TrackStatsBarProps {
  stats: TrackStats | null
  tasks: Task[]
}

export function TrackStatsBar({ stats, tasks }: TrackStatsBarProps): React.JSX.Element {
  const totalEstimatedSec = tasks.reduce((sum, t) => sum + t.durationSec, 0)

  if (!stats || stats.totalSessions === 0) {
    return (
      <div className="px-6 py-2 border-b border-border text-xs text-muted-foreground">
        No sessions yet
      </div>
    )
  }

  return (
    <div className="flex items-center gap-6 px-6 py-2 border-b border-border text-xs text-muted-foreground">
      <span>
        <span className="text-foreground font-medium">{stats.totalSessions}</span> session
        {stats.totalSessions !== 1 ? 's' : ''}
      </span>
      <span>
        <span className="text-foreground font-medium">{stats.completedCount}</span> completed /{' '}
        <span className="text-foreground font-medium">{stats.abandonedCount}</span> abandoned
      </span>
      <span>
        Avg actual{' '}
        <span className="text-foreground font-medium">
          {stats.avgActualSec !== null ? formatDuration(stats.avgActualSec) : '\u2014'}
        </span>{' '}
        vs estimated{' '}
        <span className="text-foreground font-medium">{formatDuration(totalEstimatedSec)}</span>
      </span>
    </div>
  )
}
