import { BrowserWindow } from 'electron'
import { TIMER_CHANNELS } from '../../shared/ipc'
import type { TimerStartRequest, TimerTickPayload, TimerCompletePayload } from '../../shared/ipc'

export type TimerTickListener = (remainingSec: number) => void

export class TimerService {
  private state: 'idle' | 'running' | 'paused' = 'idle'
  private intervalId: ReturnType<typeof setInterval> | null = null
  private durationSec = 0
  private elapsedSec = 0
  private window: BrowserWindow | null = null
  private tickListeners: TimerTickListener[] = []

  onTick(listener: TimerTickListener): void {
    this.tickListeners.push(listener)
  }

  setWindow(win: BrowserWindow): void {
    this.window = win
  }

  start(req: TimerStartRequest): void {
    this.stop()
    this.durationSec = req.durationSec
    this.elapsedSec = 0
    this.state = 'running'
    this.intervalId = setInterval(() => this.tick(), 1000)
  }

  pause(): void {
    if (this.state !== 'running') return
    this.clearInterval()
    this.state = 'paused'
  }

  resume(): void {
    if (this.state !== 'paused') return
    this.state = 'running'
    this.intervalId = setInterval(() => this.tick(), 1000)
  }

  stop(): void {
    this.clearInterval()
    this.state = 'idle'
    this.elapsedSec = 0
    this.durationSec = 0
  }

  addTime(seconds: number): void {
    if (this.state === 'idle') return
    this.durationSec += seconds
    // Push an immediate tick so the UI reflects the new time
    if (this.window && !this.window.isDestroyed()) {
      const payload: TimerTickPayload = {
        elapsedSec: this.elapsedSec,
        remainingSec: this.durationSec - this.elapsedSec,
        durationSec: this.durationSec
      }
      this.window.webContents.send(TIMER_CHANNELS.TICK, payload)
    }
  }

  private tick(): void {
    if (!this.window || this.window.isDestroyed()) {
      this.stop()
      return
    }

    this.elapsedSec++
    const remaining = this.durationSec - this.elapsedSec

    const payload: TimerTickPayload = {
      elapsedSec: this.elapsedSec,
      remainingSec: Math.max(0, remaining),
      durationSec: this.durationSec
    }
    this.window.webContents.send(TIMER_CHANNELS.TICK, payload)

    for (const listener of this.tickListeners) {
      listener(Math.max(0, remaining))
    }

    if (remaining <= 0) {
      this.clearInterval()
      this.state = 'idle'
      const done: TimerCompletePayload = { elapsedSec: this.elapsedSec }
      this.window.webContents.send(TIMER_CHANNELS.COMPLETE, done)
    }
  }

  private clearInterval(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId)
      this.intervalId = null
    }
  }
}
