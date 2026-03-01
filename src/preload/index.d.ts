import { ElectronAPI } from '@electron-toolkit/preload'
import type {
  IpcResult,
  Track,
  Task,
  Session,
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
  TimerCompletePayload
} from '../shared/ipc'

export interface TrollieAPI {
  db: {
    createTrack(req: TrackCreateRequest): Promise<IpcResult<Track>>
    getAllTracks(): Promise<IpcResult<Track[]>>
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
  }
  timer: {
    start(req: TimerStartRequest): Promise<IpcResult<void>>
    pause(): Promise<IpcResult<void>>
    resume(): Promise<IpcResult<void>>
    stop(): Promise<IpcResult<void>>
    onTick(cb: (payload: TimerTickPayload) => void): () => void
    onComplete(cb: (payload: TimerCompletePayload) => void): () => void
  }
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: TrollieAPI
  }
}
