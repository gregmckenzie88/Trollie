import { contextBridge, ipcRenderer } from 'electron'
import { OVERLAY_CHANNELS } from '../shared/ipc'
import type {
  OverlayVisibilityPayload,
  OverlayGlowIntensityPayload,
  OverlayTaskLabelPayload,
  OverlayMenuBarHeightPayload
} from '../shared/ipc'

const overlayApi = {
  onVisibilityChange: (cb: (payload: OverlayVisibilityPayload) => void): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, p: OverlayVisibilityPayload): void => cb(p)
    ipcRenderer.on(OVERLAY_CHANNELS.SET_VISIBILITY, handler)
    return () => ipcRenderer.removeListener(OVERLAY_CHANNELS.SET_VISIBILITY, handler)
  },
  onGlowIntensity: (cb: (payload: OverlayGlowIntensityPayload) => void): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, p: OverlayGlowIntensityPayload): void => cb(p)
    ipcRenderer.on(OVERLAY_CHANNELS.SET_GLOW_INTENSITY, handler)
    return () => ipcRenderer.removeListener(OVERLAY_CHANNELS.SET_GLOW_INTENSITY, handler)
  },
  onTaskLabel: (cb: (payload: OverlayTaskLabelPayload) => void): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, p: OverlayTaskLabelPayload): void => cb(p)
    ipcRenderer.on(OVERLAY_CHANNELS.SET_TASK_LABEL, handler)
    return () => ipcRenderer.removeListener(OVERLAY_CHANNELS.SET_TASK_LABEL, handler)
  },
  onMenuBarHeight: (cb: (payload: OverlayMenuBarHeightPayload) => void): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, p: OverlayMenuBarHeightPayload): void => cb(p)
    ipcRenderer.on(OVERLAY_CHANNELS.SET_MENU_BAR_HEIGHT, handler)
    return () => ipcRenderer.removeListener(OVERLAY_CHANNELS.SET_MENU_BAR_HEIGHT, handler)
  }
}

if (!process.contextIsolated) {
  throw new Error('Context isolation must be enabled for the overlay preload script')
}

try {
  contextBridge.exposeInMainWorld('overlayApi', overlayApi)
} catch (error) {
  console.error('[overlay preload]', error)
}
