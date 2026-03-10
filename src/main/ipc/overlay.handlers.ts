import { ipcMain } from 'electron'
import { OVERLAY_CHANNELS } from '../../shared/ipc'
import type { IpcResult, OverlayReportStatusRequest } from '../../shared/ipc'
import type { OverlayService } from '../services/overlay.service'

function wrap(fn: () => void): IpcResult<void> {
  try {
    fn()
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export function registerOverlayHandlers(overlay: OverlayService): void {
  ipcMain.handle(OVERLAY_CHANNELS.REPORT_STATUS, (_, req: OverlayReportStatusRequest) =>
    wrap(() => {
      const active = req.status === 'playing' || req.status === 'buffering'
      overlay.setVisible(active)
      overlay.setTaskLabel(
        active ? (req.taskName ?? null) : null,
        active ? (req.remainingSec ?? null) : null
      )
    })
  )
}
