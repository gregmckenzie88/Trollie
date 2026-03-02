import { contextBridge, ipcRenderer } from 'electron'
import { OVERLAY_CHANNELS } from '../shared/ipc'
import type { OverlayVisibilityPayload, OverlayGlowIntensityPayload } from '../shared/ipc'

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
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('overlayApi', overlayApi)
  } catch (error) {
    console.error('[overlay preload]', error)
  }
} else {
  // @ts-ignore
  window.overlayApi = overlayApi
}
