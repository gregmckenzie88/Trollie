import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'
import type {
  Track,
  Task,
  Session,
  TrackCreateRequest,
  TrackUpdateRequest,
  TaskCreateRequest,
  TaskUpdateRequest,
  TaskReorderRequest,
  SessionCreateRequest,
  SessionEndRequest,
  SessionGetRequest
} from '../../shared/ipc'
import type { Soundscape } from '../../shared/ipc'

interface TrackRow {
  id: number
  name: string
  created_at: number
  updated_at: number
}

interface TaskRow {
  id: number
  track_id: number
  name: string
  duration_sec: number
  soundscape: Soundscape
  sort_order: number
  created_at: number
  updated_at: number
}

interface SessionRow {
  id: number
  track_id: number
  started_at: number
  ended_at: number | null
  completed: number
  tasks_completed: number
  tasks_total: number
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS tracks (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL DEFAULT 'My Track',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    track_id     INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
    name         TEXT    NOT NULL,
    duration_sec INTEGER NOT NULL,
    soundscape   TEXT    NOT NULL DEFAULT 'none',
    sort_order   INTEGER NOT NULL DEFAULT 0,
    created_at   INTEGER NOT NULL,
    updated_at   INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_tasks_track_order ON tasks(track_id, sort_order);

  CREATE TABLE IF NOT EXISTS sessions (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    track_id        INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
    started_at      INTEGER NOT NULL,
    ended_at        INTEGER,
    completed       INTEGER NOT NULL DEFAULT 0,
    tasks_completed INTEGER NOT NULL DEFAULT 0,
    tasks_total     INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_track ON sessions(track_id);

  CREATE TABLE IF NOT EXISTS session_task_log (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id  INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    task_id     INTEGER NOT NULL,
    task_name   TEXT    NOT NULL,
    planned_sec INTEGER NOT NULL,
    actual_sec  INTEGER,
    started_at  INTEGER NOT NULL,
    ended_at    INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_stl_session ON session_task_log(session_id);
`

export class DatabaseService {
  private db: Database.Database

  constructor() {
    const dbPath = join(app.getPath('userData'), 'trolley.db')
    this.db = new Database(dbPath)
    this.db.pragma('journal_mode = WAL')
    this.db.pragma('foreign_keys = ON')
    this.db.exec(SCHEMA)
  }

  // ─── Tracks ──────────────────────────────────────────────────────────────

  createTrack(req: TrackCreateRequest): Track {
    const now = Date.now()
    const stmt = this.db.prepare(
      'INSERT INTO tracks (name, created_at, updated_at) VALUES (?, ?, ?)'
    )
    const result = stmt.run(req.name, now, now)
    return this.getTrack({ id: result.lastInsertRowid as number })!
  }

  getAllTracks(): Track[] {
    const rows = this.db
      .prepare('SELECT * FROM tracks ORDER BY created_at DESC')
      .all() as TrackRow[]
    return rows.map(this.mapTrack)
  }

  getTrack(req: { id: number }): Track | null {
    const row = this.db.prepare('SELECT * FROM tracks WHERE id = ?').get(req.id) as
      | TrackRow
      | undefined
    return row ? this.mapTrack(row) : null
  }

  updateTrack(req: TrackUpdateRequest): Track | null {
    const now = Date.now()
    this.db
      .prepare('UPDATE tracks SET name = ?, updated_at = ? WHERE id = ?')
      .run(req.name, now, req.id)
    return this.getTrack({ id: req.id })
  }

  deleteTrack(req: { id: number }): void {
    this.db.prepare('DELETE FROM tracks WHERE id = ?').run(req.id)
  }

  // ─── Tasks ───────────────────────────────────────────────────────────────

  createTask(req: TaskCreateRequest): Task {
    const now = Date.now()
    const sortOrder =
      req.sortOrder ??
      (
        this.db
          .prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM tasks WHERE track_id = ?')
          .get(req.trackId) as { next: number }
      ).next

    const stmt = this.db.prepare(
      'INSERT INTO tasks (track_id, name, duration_sec, soundscape, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    const result = stmt.run(
      req.trackId,
      req.name,
      req.durationSec,
      req.soundscape ?? 'none',
      sortOrder,
      now,
      now
    )
    return this.getTask(result.lastInsertRowid as number)!
  }

  getTasksByTrack(req: { trackId: number }): Task[] {
    const rows = this.db
      .prepare('SELECT * FROM tasks WHERE track_id = ? ORDER BY sort_order ASC')
      .all(req.trackId) as TaskRow[]
    return rows.map(this.mapTask)
  }

  updateTask(req: TaskUpdateRequest): Task | null {
    const existing = this.getTask(req.id)
    if (!existing) return null

    const now = Date.now()
    this.db
      .prepare(
        'UPDATE tasks SET name = ?, duration_sec = ?, soundscape = ?, sort_order = ?, updated_at = ? WHERE id = ?'
      )
      .run(
        req.name ?? existing.name,
        req.durationSec ?? existing.durationSec,
        req.soundscape ?? existing.soundscape,
        req.sortOrder ?? existing.sortOrder,
        now,
        req.id
      )
    return this.getTask(req.id)
  }

  deleteTask(req: { id: number }): void {
    this.db.prepare('DELETE FROM tasks WHERE id = ?').run(req.id)
  }

  reorderTasks(req: TaskReorderRequest): void {
    const update = this.db.prepare('UPDATE tasks SET sort_order = ? WHERE id = ? AND track_id = ?')
    const reorder = this.db.transaction(() => {
      for (let i = 0; i < req.orderedIds.length; i++) {
        update.run(i, req.orderedIds[i], req.trackId)
      }
    })
    reorder()
  }

  // ─── Sessions ────────────────────────────────────────────────────────────

  createSession(req: SessionCreateRequest): Session {
    const now = Date.now()
    const stmt = this.db.prepare(
      'INSERT INTO sessions (track_id, started_at, tasks_total) VALUES (?, ?, ?)'
    )
    const result = stmt.run(req.trackId, now, req.tasksTotal)
    return this.getSession({ id: result.lastInsertRowid as number })!
  }

  getSession(req: SessionGetRequest): Session | null {
    const row = this.db.prepare('SELECT * FROM sessions WHERE id = ?').get(req.id) as
      | SessionRow
      | undefined
    return row ? this.mapSession(row) : null
  }

  endSession(req: SessionEndRequest): Session | null {
    const now = Date.now()
    this.db
      .prepare('UPDATE sessions SET ended_at = ?, completed = ?, tasks_completed = ? WHERE id = ?')
      .run(now, req.completed ? 1 : 0, req.tasksCompleted, req.id)
    return this.getSession({ id: req.id })
  }

  // ─── Private ─────────────────────────────────────────────────────────────

  private getTask(id: number): Task | null {
    const row = this.db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as TaskRow | undefined
    return row ? this.mapTask(row) : null
  }

  private mapTrack(row: TrackRow): Track {
    return {
      id: row.id,
      name: row.name,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }

  private mapTask(row: TaskRow): Task {
    return {
      id: row.id,
      trackId: row.track_id,
      name: row.name,
      durationSec: row.duration_sec,
      soundscape: row.soundscape,
      sortOrder: row.sort_order,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }

  private mapSession(row: SessionRow): Session {
    return {
      id: row.id,
      trackId: row.track_id,
      startedAt: row.started_at,
      endedAt: row.ended_at,
      completed: row.completed === 1,
      tasksCompleted: row.tasks_completed,
      tasksTotal: row.tasks_total
    }
  }

  close(): void {
    this.db.close()
  }
}
