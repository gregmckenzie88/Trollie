import { X } from 'lucide-react'
import type { AppSettings, GlowIntensity, VoiceId } from '../../../shared/ipc'
import { Button } from './ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { cn } from '@renderer/lib/utils'

interface SettingsPanelProps {
  open: boolean
  settings: AppSettings
  onSave: (next: AppSettings) => Promise<void>
  onClose: () => void
}

const REMINDER_OPTIONS: { value: string; label: string }[] = [
  { value: '1', label: 'Every 1 minute' },
  { value: '2', label: 'Every 2 minutes' },
  { value: '3', label: 'Every 3 minutes' },
  { value: '5', label: 'Every 5 minutes' },
  { value: '10', label: 'Every 10 minutes' },
  { value: '15', label: 'Every 15 minutes' }
]

const VOICE_OPTIONS: { value: VoiceId; label: string }[] = [
  { value: 'af_heart', label: 'Heart (American Female)' },
  { value: 'am_michael', label: 'Michael (American Male)' },
  { value: 'bf_emma', label: 'Emma (British Female)' },
  { value: 'bm_daniel', label: 'Daniel (British Male)' }
]

const GLOW_OPTIONS: { value: GlowIntensity; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'subtle', label: 'Subtle' },
  { value: 'normal', label: 'Normal' },
  { value: 'vivid', label: 'Vivid' }
]

export function SettingsPanel({
  open,
  settings,
  onSave,
  onClose
}: SettingsPanelProps): React.JSX.Element | null {
  if (!open) return null

  const update = (patch: Partial<AppSettings>): void => {
    onSave({ ...settings, ...patch })
  }

  const volumePct = Math.round(settings.audioVolume * 100)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={onClose}
    >
      <div
        className={cn(
          'relative w-80 rounded-lg border border-border bg-card p-5 shadow-xl',
          'flex flex-col gap-5'
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Settings</h2>
          <Button variant="ghost" size="icon" onClick={onClose} className="h-6 w-6">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Reminder frequency */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-muted-foreground">Voice reminder frequency</label>
          <Select
            value={String(settings.reminderIntervalMin)}
            onValueChange={(v) => update({ reminderIntervalMin: Number(v) })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {REMINDER_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Voice */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-muted-foreground">Voice</label>
          <Select
            value={settings.voiceId}
            onValueChange={(v) => update({ voiceId: v as VoiceId })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VOICE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Audio volume */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs text-muted-foreground">Soundscape volume</label>
            <span className="text-xs tabular-nums text-muted-foreground">{volumePct}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={volumePct}
            onChange={(e) => update({ audioVolume: Number(e.target.value) / 100 })}
            className="w-full accent-primary h-1.5 cursor-pointer"
          />
        </div>

        {/* Glow intensity */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-muted-foreground">Screen edge glow</label>
          <Select
            value={settings.glowIntensity}
            onValueChange={(v) => update({ glowIntensity: v as GlowIntensity })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GLOW_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Task label overlay */}
        <div className="flex items-center justify-between">
          <label className="text-xs text-muted-foreground">Show active task on screen</label>
          <button
            type="button"
            role="switch"
            aria-checked={settings.showTaskLabel}
            onClick={() => update({ showTaskLabel: !settings.showTaskLabel })}
            className={cn(
              'relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors',
              settings.showTaskLabel ? 'bg-primary' : 'bg-muted'
            )}
          >
            <span
              className={cn(
                'pointer-events-none block h-4 w-4 rounded-full bg-white shadow-sm transition-transform mt-0.5',
                settings.showTaskLabel ? 'translate-x-4 ml-0.5' : 'translate-x-0.5'
              )}
            />
          </button>
        </div>

      </div>
    </div>
  )
}
