import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'
import { existsSync, unlinkSync } from 'fs'
import { is } from '@electron-toolkit/utils'
import type {
  Track,
  TrackWithMeta,
  Task,
  Session,
  TrackCreateRequest,
  TrackUpdateRequest,
  TaskCreateRequest,
  TaskUpdateRequest,
  TaskReorderRequest,
  SessionCreateRequest,
  SessionEndRequest,
  SessionGetRequest,
  TrackStats,
  AppSettings,
  GlowIntensity
} from '../../shared/ipc'
import { DEFAULT_SETTINGS } from '../../shared/ipc'
import type { Soundscape, VoiceId } from '../../shared/ipc'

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

  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`

export class DatabaseService {
  private db: Database.Database

  constructor() {
    const dbName = is.dev ? 'trolley-dev.db' : 'trolley.db'
    const dbPath = join(app.getPath('userData'), dbName)

    // Reset the database when the app version changes so each build
    // starts with a clean slate.
    this.resetIfVersionChanged(dbPath)

    this.db = new Database(dbPath)
    this.db.pragma('journal_mode = WAL')
    this.db.pragma('foreign_keys = ON')
    this.db.exec(SCHEMA)

    // Stamp the current app version into the database
    this.db
      .prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      )
      .run('_dbVersion', app.getVersion())
  }

  /**
   * If the database exists but was created by a different app version,
   * delete it (along with WAL/SHM journals) so a fresh one is created.
   */
  private resetIfVersionChanged(dbPath: string): void {
    if (!existsSync(dbPath)) return

    let oldDb: Database.Database | null = null
    try {
      oldDb = new Database(dbPath, { readonly: true })
      const row = oldDb.prepare("SELECT value FROM settings WHERE key = '_dbVersion'").get() as
        | { value: string }
        | undefined
      const storedVersion = row?.value
      oldDb.close()
      oldDb = null

      if (storedVersion === app.getVersion()) return
    } catch {
      // If the database is corrupt or the settings table doesn't exist,
      // treat it as a version mismatch and recreate.
      oldDb?.close()
    }

    // Remove the database and its journal files
    for (const suffix of ['', '-wal', '-shm']) {
      const file = dbPath + suffix
      if (existsSync(file)) unlinkSync(file)
    }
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

  getAllTracksWithMeta(): TrackWithMeta[] {
    const rows = this.db
      .prepare(
        `SELECT
           t.id,
           t.name,
           t.created_at,
           t.updated_at,
           COUNT(tk.id)                       AS task_count,
           COALESCE(SUM(tk.duration_sec), 0)  AS total_duration_sec
         FROM tracks t
         LEFT JOIN tasks tk ON tk.track_id = t.id
         GROUP BY t.id
         ORDER BY t.created_at DESC`
      )
      .all() as (TrackRow & { task_count: number; total_duration_sec: number })[]

    return rows.map((row) => ({
      ...this.mapTrack(row),
      taskCount: row.task_count,
      totalDurationSec: row.total_duration_sec
    }))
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

  // ─── Stats ──────────────────────────────────────────────────────────────

  getGlobalStats(): TrackStats {
    const row = this.db
      .prepare(
        `SELECT
           COUNT(*)                                                        AS total_sessions,
           COALESCE(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END), 0)   AS completed_count,
           AVG(
             CASE WHEN completed = 1 AND ended_at IS NOT NULL
                  THEN (ended_at - started_at) / 1000.0
                  ELSE NULL
             END
           )                                                              AS avg_actual_sec
         FROM sessions`
      )
      .get() as {
      total_sessions: number
      completed_count: number
      avg_actual_sec: number | null
    }

    return {
      totalSessions: row.total_sessions,
      completedCount: row.completed_count,
      abandonedCount: row.total_sessions - row.completed_count,
      avgActualSec: row.avg_actual_sec
    }
  }

  // ─── Settings ──────────────────────────────────────────────────────────

  getSettings(): AppSettings {
    const rows = this.db.prepare('SELECT key, value FROM settings').all() as {
      key: string
      value: string
    }[]

    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]))

    return {
      reminderIntervalMin:
        map['reminderIntervalMin'] !== undefined
          ? Number(map['reminderIntervalMin'])
          : DEFAULT_SETTINGS.reminderIntervalMin,
      audioVolume:
        map['audioVolume'] !== undefined
          ? Number(map['audioVolume'])
          : DEFAULT_SETTINGS.audioVolume,
      glowIntensity: (map['glowIntensity'] as GlowIntensity) ?? DEFAULT_SETTINGS.glowIntensity,
      showTaskLabel:
        map['showTaskLabel'] !== undefined
          ? map['showTaskLabel'] === 'true'
          : DEFAULT_SETTINGS.showTaskLabel,
      voiceId: (map['voiceId'] as VoiceId) ?? DEFAULT_SETTINGS.voiceId
    }
  }

  saveSettings(settings: AppSettings): void {
    const upsert = this.db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    )
    const save = this.db.transaction(() => {
      upsert.run('reminderIntervalMin', String(settings.reminderIntervalMin))
      upsert.run('audioVolume', String(settings.audioVolume))
      upsert.run('glowIntensity', settings.glowIntensity)
      upsert.run('showTaskLabel', String(settings.showTaskLabel))
      upsert.run('voiceId', settings.voiceId)
    })
    save()
  }

  // ─── Last Viewed Track ─────────────────────────────────────────────────

  getLastViewedTrackId(): number | null {
    const row = this.db
      .prepare("SELECT value FROM settings WHERE key = 'lastViewedTrackId'")
      .get() as { value: string } | undefined
    return row ? Number(row.value) : null
  }

  setLastViewedTrackId(trackId: number): void {
    this.db
      .prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      )
      .run('lastViewedTrackId', String(trackId))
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
