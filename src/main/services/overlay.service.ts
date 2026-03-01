import { app, BrowserWindow, screen } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { OVERLAY_CHANNELS } from '../../shared/ipc'
import type { OverlayVisibilityPayload } from '../../shared/ipc'

export class OverlayService {
  private window: BrowserWindow | null = null
  private currentlyVisible = false
  private ready = false
  private pendingVisible: boolean | null = null

  create(): void {
    if (this.window && !this.window.isDestroyed()) return

    this.ready = false
    this.pendingVisible = null

    const { bounds } = screen.getPrimaryDisplay()

    try {
      this.window = new BrowserWindow({
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
        transparent: true,
        frame: false,
        hasShadow: false,
        roundedCorners: false,
        resizable: false,
        movable: false,
        minimizable: false,
        maximizable: false,
        fullscreenable: false,
        skipTaskbar: true,
        focusable: false,
        alwaysOnTop: true,
        show: false,
        webPreferences: {
          preload: join(__dirname, '../preload/overlay.js'),
          sandbox: false,
          nodeIntegration: false,
          contextIsolation: true
        }
      })
    } catch (err) {
      console.warn('[OverlayService] Failed to create overlay window:', err)
      this.window = null
      return
    }

    this.window.setAlwaysOnTop(true, 'floating')
    this.window.setVisibleOnAllWorkspaces(true, {
      visibleOnFullScreen: true,
      skipTransformProcessType: true
    })

    // setVisibleOnAllWorkspaces can transform the process type to
    // UIElementApplication (hiding the Dock icon). Restore it explicitly.
    if (process.platform === 'darwin') {
      app.dock.show()
    }

    // Click-through — all mouse events pass to windows beneath
    this.window.setIgnoreMouseEvents(true, { forward: true })

    this.window.webContents.once('did-finish-load', () => {
      this.ready = true
      // Only show after content has loaded — prevents flash of opaque background
      this.window?.showInactive()
      if (this.pendingVisible !== null) {
        this.sendVisibility(this.pendingVisible)
        this.pendingVisible = null
      }
    })

    this.window.webContents.once('did-fail-load', (_event, code, desc) => {
      console.warn(`[OverlayService] Failed to load overlay page: ${code} ${desc}`)
      this.destroy()
    })

    this.window.on('closed', () => {
      this.window = null
      this.currentlyVisible = false
      this.ready = false
    })

    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      this.window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/overlay/index.html`)
    } else {
      this.window.loadFile(join(__dirname, '../renderer/overlay/index.html'))
    }
  }

  setVisible(visible: boolean): void {
    if (!this.window || this.window.isDestroyed()) return
    if (visible === this.currentlyVisible) return

    this.currentlyVisible = visible

    if (!this.ready) {
      this.pendingVisible = visible
      return
    }

    this.sendVisibility(visible)
  }

  repositionToDisplay(): void {
    if (!this.window || this.window.isDestroyed()) return
    const { bounds } = screen.getPrimaryDisplay()
    this.window.setBounds({
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height
    })
  }

  destroy(): void {
    if (this.window && !this.window.isDestroyed()) {
      this.window.destroy()
    }
    this.window = null
    this.currentlyVisible = false
    this.ready = false
    this.pendingVisible = null
  }

  private sendVisibility(visible: boolean): void {
    if (!this.window || this.window.isDestroyed()) return
    const payload: OverlayVisibilityPayload = { visible }
    this.window.webContents.send(OVERLAY_CHANNELS.SET_VISIBILITY, payload)
  }
}
