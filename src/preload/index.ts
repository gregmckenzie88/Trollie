import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import { DB_CHANNELS, TIMER_CHANNELS } from '../shared/ipc'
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

const api = {
  db: {
    createTrack: (req: TrackCreateRequest): Promise<IpcResult<Track>> =>
      ipcRenderer.invoke(DB_CHANNELS.TRACK_CREATE, req),
    getAllTracks: (): Promise<IpcResult<Track[]>> => ipcRenderer.invoke(DB_CHANNELS.TRACK_GET_ALL),
    getTrack: (req: TrackGetRequest): Promise<IpcResult<Track | null>> =>
      ipcRenderer.invoke(DB_CHANNELS.TRACK_GET, req),
    updateTrack: (req: TrackUpdateRequest): Promise<IpcResult<Track | null>> =>
      ipcRenderer.invoke(DB_CHANNELS.TRACK_UPDATE, req),
    deleteTrack: (req: TrackDeleteRequest): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(DB_CHANNELS.TRACK_DELETE, req),

    createTask: (req: TaskCreateRequest): Promise<IpcResult<Task>> =>
      ipcRenderer.invoke(DB_CHANNELS.TASK_CREATE, req),
    getTasksByTrack: (req: TaskGetByTrackRequest): Promise<IpcResult<Task[]>> =>
      ipcRenderer.invoke(DB_CHANNELS.TASK_GET_BY_TRACK, req),
    updateTask: (req: TaskUpdateRequest): Promise<IpcResult<Task | null>> =>
      ipcRenderer.invoke(DB_CHANNELS.TASK_UPDATE, req),
    deleteTask: (req: TaskDeleteRequest): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(DB_CHANNELS.TASK_DELETE, req),
    reorderTasks: (req: TaskReorderRequest): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(DB_CHANNELS.TASK_REORDER, req),

    createSession: (req: SessionCreateRequest): Promise<IpcResult<Session>> =>
      ipcRenderer.invoke(DB_CHANNELS.SESSION_CREATE, req),
    endSession: (req: SessionEndRequest): Promise<IpcResult<Session | null>> =>
      ipcRenderer.invoke(DB_CHANNELS.SESSION_END, req),
    getSession: (req: SessionGetRequest): Promise<IpcResult<Session | null>> =>
      ipcRenderer.invoke(DB_CHANNELS.SESSION_GET, req)
  },

  timer: {
    start: (req: TimerStartRequest): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(TIMER_CHANNELS.START, req),
    pause: (): Promise<IpcResult<void>> => ipcRenderer.invoke(TIMER_CHANNELS.PAUSE),
    resume: (): Promise<IpcResult<void>> => ipcRenderer.invoke(TIMER_CHANNELS.RESUME),
    stop: (): Promise<IpcResult<void>> => ipcRenderer.invoke(TIMER_CHANNELS.STOP),
    onTick: (cb: (payload: TimerTickPayload) => void): (() => void) => {
      const handler = (_: Electron.IpcRendererEvent, p: TimerTickPayload): void => cb(p)
      ipcRenderer.on(TIMER_CHANNELS.TICK, handler)
      return () => ipcRenderer.removeListener(TIMER_CHANNELS.TICK, handler)
    },
    onComplete: (cb: (payload: TimerCompletePayload) => void): (() => void) => {
      const handler = (_: Electron.IpcRendererEvent, p: TimerCompletePayload): void => cb(p)
      ipcRenderer.on(TIMER_CHANNELS.COMPLETE, handler)
      return () => ipcRenderer.removeListener(TIMER_CHANNELS.COMPLETE, handler)
    }
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
