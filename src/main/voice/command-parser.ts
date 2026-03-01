import type { VoiceCommand } from '../../shared/ipc'

const NEXT_PATTERNS = ['next task', 'skip', 'next']
const PAUSE_PATTERNS = ['pause']
const RESUME_PATTERNS = ['resume', 'continue', 'unpause']
const ADD_TIME_PATTERNS = ['add five minutes', 'add 5 minutes', 'more time', 'five more minutes']

export function parseCommand(transcript: string): VoiceCommand | null {
  const t = transcript.toLowerCase().trim()
  if (!t) return null

  // Resume checked before pause because "unpause" contains "pause"
  if (RESUME_PATTERNS.some((p) => t.includes(p))) return { type: 'resume' }
  if (PAUSE_PATTERNS.some((p) => t.includes(p))) return { type: 'pause' }
  if (ADD_TIME_PATTERNS.some((p) => t.includes(p))) return { type: 'add-time', seconds: 300 }
  if (NEXT_PATTERNS.some((p) => t.includes(p))) return { type: 'next-task' }

  return null
}
