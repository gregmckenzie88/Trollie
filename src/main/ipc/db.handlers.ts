import { ipcMain } from 'electron'
import { DB_CHANNELS } from '../../shared/ipc'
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
  SessionGetTrackStatsRequest
} from '../../shared/ipc'
import type { DatabaseService } from '../services/database.service'

function wrap<T>(fn: () => T): IpcResult<T> {
  try {
    const data = fn()
    return { ok: true, data }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export function registerDbHandlers(db: DatabaseService): void {
  // Tracks
  ipcMain.handle(DB_CHANNELS.TRACK_CREATE, (_, req: TrackCreateRequest) =>
    wrap(() => db.createTrack(req))
  )
  ipcMain.handle(DB_CHANNELS.TRACK_GET_ALL, () => wrap<Track[]>(() => db.getAllTracks()))
  ipcMain.handle(DB_CHANNELS.TRACK_GET_ALL_WITH_META, () =>
    wrap<TrackWithMeta[]>(() => db.getAllTracksWithMeta())
  )
  ipcMain.handle(DB_CHANNELS.TRACK_GET, (_, req: TrackGetRequest) => wrap(() => db.getTrack(req)))
  ipcMain.handle(DB_CHANNELS.TRACK_UPDATE, (_, req: TrackUpdateRequest) =>
    wrap(() => db.updateTrack(req))
  )
  ipcMain.handle(DB_CHANNELS.TRACK_DELETE, (_, req: TrackDeleteRequest) =>
    wrap(() => db.deleteTrack(req))
  )

  // Tasks
  ipcMain.handle(DB_CHANNELS.TASK_CREATE, (_, req: TaskCreateRequest) =>
    wrap(() => db.createTask(req))
  )
  ipcMain.handle(DB_CHANNELS.TASK_GET_BY_TRACK, (_, req: TaskGetByTrackRequest) =>
    wrap<Task[]>(() => db.getTasksByTrack(req))
  )
  ipcMain.handle(DB_CHANNELS.TASK_UPDATE, (_, req: TaskUpdateRequest) =>
    wrap(() => db.updateTask(req))
  )
  ipcMain.handle(DB_CHANNELS.TASK_DELETE, (_, req: TaskDeleteRequest) =>
    wrap(() => db.deleteTask(req))
  )
  ipcMain.handle(DB_CHANNELS.TASK_REORDER, (_, req: TaskReorderRequest) =>
    wrap(() => db.reorderTasks(req))
  )

  // Sessions
  ipcMain.handle(DB_CHANNELS.SESSION_CREATE, (_, req: SessionCreateRequest) =>
    wrap(() => db.createSession(req))
  )
  ipcMain.handle(DB_CHANNELS.SESSION_END, (_, req: SessionEndRequest) =>
    wrap(() => db.endSession(req))
  )
  ipcMain.handle(DB_CHANNELS.SESSION_GET, (_, req: SessionGetRequest) =>
    wrap<Session | null>(() => db.getSession(req))
  )
  ipcMain.handle(DB_CHANNELS.SESSION_GET_TRACK_STATS, (_, req: SessionGetTrackStatsRequest) =>
    wrap<TrackStats>(() => db.getTrackStats(req))
  )
}
