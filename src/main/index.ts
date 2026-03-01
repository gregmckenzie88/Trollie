import { app, shell, BrowserWindow, ipcMain, nativeTheme, globalShortcut, screen } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { DatabaseService } from './services/database.service'
import { TimerService } from './services/timer.service'
import { registerDbHandlers } from './ipc/db.handlers'
import { registerTimerHandlers } from './ipc/timer.handlers'
import { VoiceService } from './services/voice.service'
import { SayTtsProvider } from './voice/say-tts.provider'
import { WhisperSttProvider } from './voice/whisper-stt.provider'
import { registerVoiceHandlers } from './ipc/voice.handlers'
import { OverlayService } from './services/overlay.service'
import { registerOverlayHandlers } from './ipc/overlay.handlers'

let db: DatabaseService
const timer = new TimerService()
const ttsProvider = new SayTtsProvider()
const sttProvider = new WhisperSttProvider(
  join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'resources', 'whisper', 'whisper-cli'),
  join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'resources', 'whisper', 'ggml-tiny.en.bin')
)
const voice = new VoiceService(ttsProvider, sttProvider)
const overlay = new OverlayService()

function createWindow(): void {
  nativeTheme.themeSource = 'dark'

  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#09090b',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  timer.setWindow(mainWindow)
  voice.setWindow(mainWindow)

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    const { protocol } = new URL(details.url)
    if (protocol === 'https:' || protocol === 'http:') {
      shell.openExternal(details.url)
    }
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.trolley.trollie')

  db = new DatabaseService()

  ipcMain.handle('ping', () => 'pong')
  registerDbHandlers(db)
  registerTimerHandlers(timer)
  registerVoiceHandlers(voice)
  registerOverlayHandlers(overlay)

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  createWindow()
  overlay.create()

  screen.on('display-metrics-changed', () => overlay.repositionToDisplay())

  // Push-to-talk: Control+Space toggles voice listening
  globalShortcut.register('Control+Space', () => {
    voice.startListening()
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('before-quit', () => {
  voice.destroy()
  overlay.destroy()
  globalShortcut.unregisterAll()
  db?.close()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
