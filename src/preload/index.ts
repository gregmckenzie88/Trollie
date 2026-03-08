import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import {
  DB_CHANNELS,
  TIMER_CHANNELS,
  VOICE_CHANNELS,
  OVERLAY_CHANNELS,
  SETTINGS_CHANNELS,
  LICENSE_CHANNELS
} from '../shared/ipc'
import type {
  IpcResult,
  Track,
  TrackWithMeta,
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
  TrackStats,
  AppSettings,
  SettingsSaveRequest
} from '../shared/ipc'

const api = {
  db: {
    createTrack: (req: TrackCreateRequest): Promise<IpcResult<Track>> =>
      ipcRenderer.invoke(DB_CHANNELS.TRACK_CREATE, req),
    getAllTracks: (): Promise<IpcResult<Track[]>> => ipcRenderer.invoke(DB_CHANNELS.TRACK_GET_ALL),
    getAllTracksWithMeta: (): Promise<IpcResult<TrackWithMeta[]>> =>
      ipcRenderer.invoke(DB_CHANNELS.TRACK_GET_ALL_WITH_META),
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
      ipcRenderer.invoke(DB_CHANNELS.SESSION_GET, req),
    getGlobalStats: (): Promise<IpcResult<TrackStats>> =>
      ipcRenderer.invoke(DB_CHANNELS.SESSION_GET_GLOBAL_STATS)
  },

  timer: {
    start: (req: TimerStartRequest): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(TIMER_CHANNELS.START, req),
    pause: (): Promise<IpcResult<void>> => ipcRenderer.invoke(TIMER_CHANNELS.PAUSE),
    resume: (): Promise<IpcResult<void>> => ipcRenderer.invoke(TIMER_CHANNELS.RESUME),
    stop: (): Promise<IpcResult<void>> => ipcRenderer.invoke(TIMER_CHANNELS.STOP),
    addTime: (req: TimerAddTimeRequest): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(TIMER_CHANNELS.ADD_TIME, req),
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
  },

  voice: {
    speak: (req: VoiceSpeakRequest): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(VOICE_CHANNELS.SPEAK, req),
    stopSpeaking: (): Promise<IpcResult<void>> => ipcRenderer.invoke(VOICE_CHANNELS.STOP_SPEAKING),
    startListening: (): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(VOICE_CHANNELS.START_LISTENING),
    abortListening: (): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(VOICE_CHANNELS.ABORT_LISTENING),
    startReminders: (req: VoiceStartRemindersRequest): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(VOICE_CHANNELS.START_REMINDERS, req),
    stopReminders: (): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(VOICE_CHANNELS.STOP_REMINDERS),
    updateReminderContext: (req: VoiceUpdateReminderContextRequest): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(VOICE_CHANNELS.UPDATE_REMINDER_CONTEXT, req),
    onSttState: (cb: (payload: VoiceSttStatePayload) => void): (() => void) => {
      const handler = (_: Electron.IpcRendererEvent, p: VoiceSttStatePayload): void => cb(p)
      ipcRenderer.on(VOICE_CHANNELS.STT_STATE, handler)
      return () => ipcRenderer.removeListener(VOICE_CHANNELS.STT_STATE, handler)
    },
    onTtsState: (cb: (payload: VoiceTtsStatePayload) => void): (() => void) => {
      const handler = (_: Electron.IpcRendererEvent, p: VoiceTtsStatePayload): void => cb(p)
      ipcRenderer.on(VOICE_CHANNELS.TTS_STATE, handler)
      return () => ipcRenderer.removeListener(VOICE_CHANNELS.TTS_STATE, handler)
    },
    onCommandRecognized: (cb: (command: VoiceCommand) => void): (() => void) => {
      const handler = (_: Electron.IpcRendererEvent, cmd: VoiceCommand): void => cb(cmd)
      ipcRenderer.on(VOICE_CHANNELS.COMMAND_RECOGNIZED, handler)
      return () => ipcRenderer.removeListener(VOICE_CHANNELS.COMMAND_RECOGNIZED, handler)
    },
    onAnnouncementText: (cb: (payload: VoiceAnnouncementPayload) => void): (() => void) => {
      const handler = (_: Electron.IpcRendererEvent, p: VoiceAnnouncementPayload): void => cb(p)
      ipcRenderer.on(VOICE_CHANNELS.ANNOUNCEMENT_TEXT, handler)
      return () => ipcRenderer.removeListener(VOICE_CHANNELS.ANNOUNCEMENT_TEXT, handler)
    }
  },

  overlay: {
    reportStatus: (req: OverlayReportStatusRequest): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(OVERLAY_CHANNELS.REPORT_STATUS, req)
  },

  settings: {
    get: (): Promise<IpcResult<AppSettings>> => ipcRenderer.invoke(SETTINGS_CHANNELS.GET),
    save: (req: SettingsSaveRequest): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(SETTINGS_CHANNELS.SAVE, req),
    getLastTrack: (): Promise<IpcResult<number | null>> =>
      ipcRenderer.invoke(SETTINGS_CHANNELS.GET_LAST_TRACK),
    setLastTrack: (trackId: number): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(SETTINGS_CHANNELS.SET_LAST_TRACK, trackId)
  },

  license: {
    getStatus: (): Promise<IpcResult<boolean>> =>
      ipcRenderer.invoke(LICENSE_CHANNELS.GET_STATUS),
    activate: (token: string): Promise<IpcResult<boolean>> =>
      ipcRenderer.invoke(LICENSE_CHANNELS.ACTIVATE, token),
    upgrade: (): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(LICENSE_CHANNELS.UPGRADE),
    onActivated: (cb: (licensed: boolean) => void): (() => void) => {
      const handler = (_: Electron.IpcRendererEvent, licensed: boolean): void => cb(licensed)
      ipcRenderer.on(LICENSE_CHANNELS.ACTIVATED, handler)
      return () => ipcRenderer.removeListener(LICENSE_CHANNELS.ACTIVATED, handler)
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
