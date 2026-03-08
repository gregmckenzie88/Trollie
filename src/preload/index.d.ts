import { ElectronAPI } from '@electron-toolkit/preload'
import type {
  IpcResult,
  Track,
  TrackWithMeta,
  Task,
  Session,
  TrackStats,
  TrackCreateRequest,
  TrackUpdateRequest,
  TrackDeleteRequest,
  TrackGetRequest,
  TaskCreateRequest,
  TaskUpdateRequest,
  TaskDeleteRequest,
  TaskGetByTrackRequest,
  TaskReorderRequest,
  SessionCreateRequest,
  SessionEndRequest,
  SessionGetRequest,
  TimerStartRequest,
  TimerTickPayload,
  TimerCompletePayload,
  TimerAddTimeRequest,
  VoiceSpeakRequest,
  VoiceStartRemindersRequest,
  VoiceUpdateReminderContextRequest,
  VoiceSttStatePayload,
  VoiceTtsStatePayload,
  VoiceAnnouncementPayload,
  VoiceCommand,
  OverlayReportStatusRequest,
  OverlayVisibilityPayload,
  OverlayGlowIntensityPayload,
  OverlayTaskLabelPayload,
  OverlayMenuBarHeightPayload,
  AppSettings,
  SettingsSaveRequest
} from '../shared/ipc'

export interface TrollieAPI {
  db: {
    createTrack(req: TrackCreateRequest): Promise<IpcResult<Track>>
    getAllTracks(): Promise<IpcResult<Track[]>>
    getAllTracksWithMeta(): Promise<IpcResult<TrackWithMeta[]>>
    getTrack(req: TrackGetRequest): Promise<IpcResult<Track | null>>
    updateTrack(req: TrackUpdateRequest): Promise<IpcResult<Track | null>>
    deleteTrack(req: TrackDeleteRequest): Promise<IpcResult<void>>
    createTask(req: TaskCreateRequest): Promise<IpcResult<Task>>
    getTasksByTrack(req: TaskGetByTrackRequest): Promise<IpcResult<Task[]>>
    updateTask(req: TaskUpdateRequest): Promise<IpcResult<Task | null>>
    deleteTask(req: TaskDeleteRequest): Promise<IpcResult<void>>
    reorderTasks(req: TaskReorderRequest): Promise<IpcResult<void>>
    createSession(req: SessionCreateRequest): Promise<IpcResult<Session>>
    endSession(req: SessionEndRequest): Promise<IpcResult<Session | null>>
    getSession(req: SessionGetRequest): Promise<IpcResult<Session | null>>
    getGlobalStats(): Promise<IpcResult<TrackStats>>
  }
  timer: {
    start(req: TimerStartRequest): Promise<IpcResult<void>>
    pause(): Promise<IpcResult<void>>
    resume(): Promise<IpcResult<void>>
    stop(): Promise<IpcResult<void>>
    addTime(req: TimerAddTimeRequest): Promise<IpcResult<void>>
    onTick(cb: (payload: TimerTickPayload) => void): () => void
    onComplete(cb: (payload: TimerCompletePayload) => void): () => void
  }
  voice: {
    speak(req: VoiceSpeakRequest): Promise<IpcResult<void>>
    stopSpeaking(): Promise<IpcResult<void>>
    startListening(): Promise<IpcResult<void>>
    abortListening(): Promise<IpcResult<void>>
    startReminders(req: VoiceStartRemindersRequest): Promise<IpcResult<void>>
    stopReminders(): Promise<IpcResult<void>>
    updateReminderContext(req: VoiceUpdateReminderContextRequest): Promise<IpcResult<void>>
    onSttState(cb: (payload: VoiceSttStatePayload) => void): () => void
    onTtsState(cb: (payload: VoiceTtsStatePayload) => void): () => void
    onCommandRecognized(cb: (command: VoiceCommand) => void): () => void
    onAnnouncementText(cb: (payload: VoiceAnnouncementPayload) => void): () => void
  }
  overlay: {
    reportStatus(req: OverlayReportStatusRequest): Promise<IpcResult<void>>
  }
  settings: {
    get(): Promise<IpcResult<AppSettings>>
    save(req: SettingsSaveRequest): Promise<IpcResult<void>>
    getLastTrack(): Promise<IpcResult<number | null>>
    setLastTrack(trackId: number): Promise<IpcResult<void>>
  }
  license: {
    getStatus(): Promise<IpcResult<boolean>>
    activate(token: string): Promise<IpcResult<boolean>>
    upgrade(): Promise<IpcResult<void>>
    onActivated(cb: (licensed: boolean) => void): () => void
  }
}

export interface OverlayAPI {
  onVisibilityChange(cb: (payload: OverlayVisibilityPayload) => void): () => void
  onGlowIntensity(cb: (payload: OverlayGlowIntensityPayload) => void): () => void
  onTaskLabel(cb: (payload: OverlayTaskLabelPayload) => void): () => void
  onMenuBarHeight(cb: (payload: OverlayMenuBarHeightPayload) => void): () => void
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: TrollieAPI
    overlayApi: OverlayAPI
  }
}
