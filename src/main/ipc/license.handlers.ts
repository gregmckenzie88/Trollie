import { ipcMain, shell } from 'electron'
import { LICENSE_CHANNELS } from '../../shared/ipc'
import type { IpcResult } from '../../shared/ipc'
import type { LicenseService } from '../services/license.service'

const CHECKOUT_URL = 'https://www.trollie.site/api/checkout'

export function registerLicenseHandlers(license: LicenseService): void {
  ipcMain.handle(LICENSE_CHANNELS.GET_STATUS, (): IpcResult<boolean> => {
    return { ok: true, data: license.isLicensed }
  })

  ipcMain.handle(LICENSE_CHANNELS.ACTIVATE, (_, token: string): IpcResult<boolean> => {
    const success = license.activate(token)
    return { ok: success, data: success }
  })

  ipcMain.handle(LICENSE_CHANNELS.UPGRADE, (): IpcResult<void> => {
    shell.openExternal(CHECKOUT_URL)
    return { ok: true }
  })
}
