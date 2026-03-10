// ─── IPC Channel Constants ────────────────────────────────────────────────────
// Single source of truth for all IPC channel names.
// Import in main handlers, preload, and renderer.

export const DB_CHANNELS = {
  TRACK_CREATE: 'db:track:create',
  TRACK_GET_ALL: 'db:track:getAll',
  TRACK_GET: 'db:track:get',
  TRACK_UPDATE: 'db:track:update',
  TRACK_DELETE: 'db:track:delete',
  TRACK_GET_ALL_WITH_META: 'db:track:getAllWithMeta',

  TASK_CREATE: 'db:task:create',
  TASK_GET_BY_TRACK: 'db:task:getByTrack',
  TASK_UPDATE: 'db:task:update',
  TASK_DELETE: 'db:task:delete',
  TASK_REORDER: 'db:task:reorder',

  SESSION_CREATE: 'db:session:create',
  SESSION_END: 'db:session:end',
  SESSION_GET: 'db:session:get',
  SESSION_GET_GLOBAL_STATS: 'db:session:getGlobalStats'
} as const

export const TIMER_CHANNELS = {
  START: 'timer:start',
  PAUSE: 'timer:pause',
  RESUME: 'timer:resume',
  STOP: 'timer:stop',
  ADD_TIME: 'timer:addTime',
  TICK: 'timer:tick',
  COMPLETE: 'timer:complete'
} as const

// ─── Domain Models ────────────────────────────────────────────────────────────

export type Soundscape = 'none' | 'brown-noise' | 'rain' | 'waves' | 'fire' | 'electronic'

export interface Track {
  id: number
  name: string
  createdAt: number
  updatedAt: number
}

export interface TrackWithMeta extends Track {
  taskCount: number
  totalDurationSec: number
}

export interface Task {
  id: number
  trackId: number
  name: string
  durationSec: number
  soundscape: Soundscape
  sortOrder: number
  createdAt: number
  updatedAt: number
}

export interface Session {
  id: number
  trackId: number
  startedAt: number
  endedAt: number | null
  completed: boolean
  tasksCompleted: number
  tasksTotal: number
}

export interface SessionTaskLog {
  id: number
  sessionId: number
  taskId: number
  taskName: string
  plannedSec: number
  actualSec: number | null
  startedAt: number
  endedAt: number | null
}

// ─── IPC Result Wrapper ───────────────────────────────────────────────────────

export interface IpcResult<T> {
  ok: boolean
  data?: T
  error?: string
}

// ─── IPC Request Types ────────────────────────────────────────────────────────

// Tracks
export interface TrackCreateRequest {
  name: string
}

export interface TrackUpdateRequest {
  id: number
  name: string
}

export interface TrackDeleteRequest {
  id: number
}

export interface TrackGetRequest {
  id: number
}

// Tasks
export interface TaskCreateRequest {
  trackId: number
  name: string
  durationSec: number
  soundscape?: Soundscape
  sortOrder?: number
}

export interface TaskUpdateRequest {
  id: number
  name?: string
  durationSec?: number
  soundscape?: Soundscape
  sortOrder?: number
}

export interface TaskDeleteRequest {
  id: number
}

export interface TaskGetByTrackRequest {
  trackId: number
}

export interface TaskReorderRequest {
  trackId: number
  orderedIds: number[]
}

// Sessions
export interface SessionCreateRequest {
  trackId: number
  tasksTotal: number
}

export interface SessionEndRequest {
  id: number
  completed: boolean
  tasksCompleted: number
}

export interface SessionGetRequest {
  id: number
}

export interface TrackStats {
  totalSessions: number
  completedCount: number
  abandonedCount: number
  avgActualSec: number | null
}

// Timer
export interface TimerStartRequest {
  durationSec: number
}

// ─── Timer Push Event Payloads ────────────────────────────────────────────────

export interface TimerTickPayload {
  elapsedSec: number
  remainingSec: number
  durationSec: number
}

export interface TimerCompletePayload {
  elapsedSec: number
}

// ─── Voice IPC Channels ──────────────────────────────────────────────────────

export const VOICE_CHANNELS = {
  // Renderer → Main (invoke/handle)
  SPEAK: 'voice:speak',
  STOP_SPEAKING: 'voice:stopSpeaking',
  START_LISTENING: 'voice:startListening',
  ABORT_LISTENING: 'voice:abortListening',
  START_REMINDERS: 'voice:startReminders',
  STOP_REMINDERS: 'voice:stopReminders',
  UPDATE_REMINDER_CONTEXT: 'voice:updateReminderContext',

  // Main → Renderer (push via webContents.send)
  STT_STATE: 'voice:sttState',
  TTS_STATE: 'voice:ttsState',
  COMMAND_RECOGNIZED: 'voice:commandRecognized',
  ANNOUNCEMENT_TEXT: 'voice:announcementText'
} as const

// ─── Voice Domain Types ──────────────────────────────────────────────────────

export type SttState = 'idle' | 'listening' | 'transcribing'
export type TtsState = 'idle' | 'speaking'

export type VoiceCommand =
  | { type: 'next-task' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'add-time'; seconds: number }

// ─── Voice Push Event Payloads ───────────────────────────────────────────────

export interface VoiceSttStatePayload {
  state: SttState
}

export interface VoiceTtsStatePayload {
  state: TtsState
}

export interface VoiceAnnouncementPayload {
  text: string
}

// ─── Voice Request Types ─────────────────────────────────────────────────────

export interface VoiceSpeakRequest {
  text: string
}

export interface VoiceStartRemindersRequest {
  taskName: string
  remainingSec: number
}

export interface VoiceUpdateReminderContextRequest {
  taskName: string
  remainingSec: number
}

// ─── Timer Addition ──────────────────────────────────────────────────────────

export interface TimerAddTimeRequest {
  seconds: number
}

// ─── Overlay IPC Channels ────────────────────────────────────────────────────

export const OVERLAY_CHANNELS = {
  // Main → Overlay renderer (push via webContents.send)
  SET_VISIBILITY: 'overlay:setVisibility',
  SET_GLOW_INTENSITY: 'overlay:setGlowIntensity',
  SET_TASK_LABEL: 'overlay:setTaskLabel',
  SET_MENU_BAR_HEIGHT: 'overlay:setMenuBarHeight',
  // Renderer → Main (invoke/handle)
  REPORT_STATUS: 'overlay:reportStatus'
} as const

// ─── Overlay Payload Types ───────────────────────────────────────────────────

export interface OverlayVisibilityPayload {
  visible: boolean
}

export interface OverlayReportStatusRequest {
  status: 'idle' | 'playing' | 'paused' | 'buffering' | 'completed'
  taskName?: string | null
  remainingSec?: number | null
}

export interface OverlayGlowIntensityPayload {
  intensity: GlowIntensity
}

export interface OverlayTaskLabelPayload {
  taskName: string | null
  remainingSec: number | null
}

export interface OverlayMenuBarHeightPayload {
  height: number
}

// ─── Settings IPC Channels ──────────────────────────────────────────────────

export const SETTINGS_CHANNELS = {
  GET: 'settings:get',
  SAVE: 'settings:save',
  GET_LAST_TRACK: 'settings:getLastTrack',
  SET_LAST_TRACK: 'settings:setLastTrack'
} as const

// ─── Settings Domain Types ──────────────────────────────────────────────────

export type GlowIntensity = 'off' | 'subtle' | 'normal' | 'vivid'

export interface AppSettings {
  reminderIntervalMin: number
  audioVolume: number
  glowIntensity: GlowIntensity
  showTaskLabel: boolean
}

export const DEFAULT_SETTINGS: AppSettings = {
  reminderIntervalMin: 5,
  audioVolume: 0.7,
  glowIntensity: 'normal',
  showTaskLabel: true
}

// ─── Settings Request Types ─────────────────────────────────────────────────

export interface SettingsSaveRequest {
  settings: AppSettings
}

// ─── License IPC Channels ──────────────────────────────────────────────────

export const LICENSE_CHANNELS = {
  GET_STATUS: 'license:getStatus',
  ACTIVATE: 'license:activate',
  UPGRADE: 'license:upgrade',
  // Main → Renderer push event
  ACTIVATED: 'license:activated'
} as const
