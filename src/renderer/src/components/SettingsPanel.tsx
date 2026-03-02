import { useState, useEffect } from 'react'
import { X } from 'lucide-react'
import type { AppSettings, GlowIntensity } from '../../../shared/ipc'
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
  const [draft, setDraft] = useState<AppSettings>(settings)

  // Sync draft when the panel opens or settings change from async load
  useEffect(() => {
    if (open) setDraft(settings)
  }, [open, settings])

  if (!open) return null

  const handleSave = async (): Promise<void> => {
    await onSave(draft)
    onClose()
  }

  const volumePct = Math.round(draft.audioVolume * 100)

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
            value={String(draft.reminderIntervalMin)}
            onValueChange={(v) =>
              setDraft((prev) => ({
                ...prev,
                reminderIntervalMin: Number(v)
              }))
            }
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
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, audioVolume: Number(e.target.value) / 100 }))
            }
            className="w-full accent-primary h-1.5 cursor-pointer"
          />
        </div>

        {/* Glow intensity */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-muted-foreground">Screen edge glow</label>
          <Select
            value={draft.glowIntensity}
            onValueChange={(v) =>
              setDraft((prev) => ({ ...prev, glowIntensity: v as GlowIntensity }))
            }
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

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSave}>
            Save
          </Button>
        </div>
      </div>
    </div>
  )
}
