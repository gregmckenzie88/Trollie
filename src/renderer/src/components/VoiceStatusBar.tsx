import { Mic, MicOff, Volume2 } from 'lucide-react'
import type { VoiceState } from '../hooks/useVoice'

function formatRemaining(sec: number): string {
  if (sec <= 0) return '0s'
  const m = Math.floor(sec / 60)
  const s = sec % 60
  if (m === 0) return `${s}s`
  if (s === 0) return `${m}m`
  return `${m}m ${s}s`
}

interface VoiceStatusBarProps {
  voiceState: VoiceState
  isPlaybackActive: boolean
  onStartListening: () => void
  currentTaskIndex?: number
  totalTasks?: number
  remainingSec?: number
}

export function VoiceStatusBar({
  voiceState,
  isPlaybackActive,
  onStartListening,
  currentTaskIndex = 0,
  totalTasks = 0,
  remainingSec = 0
}: VoiceStatusBarProps): React.JSX.Element {
  const { sttState, ttsState } = voiceState
  const isListening = sttState === 'listening'
  const isTranscribing = sttState === 'transcribing'
  const isSpeaking = ttsState === 'speaking'

  const showProgress = isPlaybackActive && totalTasks > 0

  return (
    <div className="relative shrink-0 h-9 border-t border-border flex items-center px-4 gap-3 text-xs text-muted-foreground">
      {isSpeaking && (
        <div className="flex items-center gap-1.5 text-primary">
          <Volume2 className="h-3.5 w-3.5 animate-pulse" />
          <span>Speaking</span>
        </div>
      )}

      {isListening && (
        <div className="flex items-center gap-1.5 text-destructive">
          <Mic className="h-3.5 w-3.5 animate-pulse" />
          <span>Listening...</span>
        </div>
      )}

      {isTranscribing && (
        <div className="flex items-center gap-1.5">
          <Mic className="h-3.5 w-3.5" />
          <span>Recognizing...</span>
        </div>
      )}

      {!isListening && !isTranscribing && !isSpeaking && (
        <div className="flex items-center gap-1.5">
          <MicOff className="h-3.5 w-3.5" />
          <span>Voice ready</span>
        </div>
      )}

      {showProgress && (
        <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1 text-xs text-muted-foreground pointer-events-none select-none">
          <span>
            Task {currentTaskIndex + 1}/{totalTasks}
          </span>
          <span className="text-muted-foreground/40">&middot;</span>
          <span>{formatRemaining(remainingSec)} left</span>
        </div>
      )}

      <div className="flex-1" />

      {isPlaybackActive && !isListening && !isTranscribing && (
        <button
          onClick={onStartListening}
          className="flex items-center gap-1.5 px-2 py-0.5 rounded text-xs hover:bg-accent transition-colors"
          title="Push to talk (Control+Space)"
        >
          <Mic className="h-3 w-3" />
          Talk
        </button>
      )}

      <span className="text-muted-foreground/50">^Space</span>
    </div>
  )
}
