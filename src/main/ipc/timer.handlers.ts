import { ipcMain } from 'electron'
import { TIMER_CHANNELS } from '../../shared/ipc'
import type { IpcResult, TimerStartRequest, TimerAddTimeRequest } from '../../shared/ipc'
import type { TimerService } from '../services/timer.service'

function wrap(fn: () => void): IpcResult<void> {
  try {
    fn()
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export function registerTimerHandlers(timer: TimerService): void {
  ipcMain.handle(TIMER_CHANNELS.START, (_, req: TimerStartRequest) => wrap(() => timer.start(req)))
  ipcMain.handle(TIMER_CHANNELS.PAUSE, () => wrap(() => timer.pause()))
  ipcMain.handle(TIMER_CHANNELS.RESUME, () => wrap(() => timer.resume()))
  ipcMain.handle(TIMER_CHANNELS.STOP, () => wrap(() => timer.stop()))
  ipcMain.handle(TIMER_CHANNELS.ADD_TIME, (_, req: TimerAddTimeRequest) =>
    wrap(() => timer.addTime(req.seconds))
  )
}
