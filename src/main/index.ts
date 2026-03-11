import {
  app,
  shell,
  BrowserWindow,
  ipcMain,
  nativeTheme,
  globalShortcut,
  screen,
  Menu,
  nativeImage
} from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { DatabaseService } from './services/database.service'
import { TimerService } from './services/timer.service'
import { registerDbHandlers } from './ipc/db.handlers'
import { registerTimerHandlers } from './ipc/timer.handlers'
import { VoiceService } from './services/voice.service'
import { KokoroTtsProvider } from './voice/kokoro-tts.provider'
import { WhisperSttProvider } from './voice/whisper-stt.provider'
import { registerVoiceHandlers } from './ipc/voice.handlers'
import { OverlayService } from './services/overlay.service'
import { registerOverlayHandlers } from './ipc/overlay.handlers'
import { registerSettingsHandlers } from './ipc/settings.handlers'
import { LicenseService } from './services/license.service'
import { registerLicenseHandlers } from './ipc/license.handlers'
import { LICENSE_CHANNELS } from '../shared/ipc'

let db: DatabaseService
let mainWindow: BrowserWindow | null = null
const timer = new TimerService()
const ttsProvider = new KokoroTtsProvider()
const sttProvider = new WhisperSttProvider(
  join(
    app.isPackaged ? process.resourcesPath : app.getAppPath(),
    'resources',
    'whisper',
    'whisper-cli'
  ),
  join(
    app.isPackaged ? process.resourcesPath : app.getAppPath(),
    'resources',
    'whisper',
    'ggml-tiny.en.bin'
  )
)
const voice = new VoiceService(ttsProvider, sttProvider)
const overlay = new OverlayService()
let license: LicenseService

const appIcon = nativeImage.createFromPath(
  join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'resources', 'icon.png')
)

function createWindow(): void {
  nativeTheme.themeSource = 'dark'

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    show: false,
    autoHideMenuBar: true,
    icon: appIcon,
    backgroundColor: '#09090b',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  timer.setWindow(mainWindow)
  voice.setWindow(mainWindow)

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
    // Create overlay only after main window is shown so macOS registers
    // this process as a regular app (Dock icon + Cmd+Tab) before any
    // non-activating overlay windows appear.
    overlay.create()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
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
  app.name = 'Trollie'
  electronApp.setAppUserModelId('com.trolley.trollie')

  app.setAboutPanelOptions({
    applicationName: 'Trollie',
    applicationVersion: app.getVersion(),
    copyright: '© 2026 Trollie'
  })

  db = new DatabaseService()

  ipcMain.handle('ping', () => 'pong')
  registerDbHandlers(db)
  registerTimerHandlers(timer)
  registerVoiceHandlers(voice)
  registerOverlayHandlers(overlay)
  registerSettingsHandlers(db, voice, overlay, ttsProvider)

  // Wire timer ticks to voice service so reminders fire at exact minute boundaries
  timer.onTick((remainingSec) => voice.handleTimerTick(remainingSec))

  // Apply persisted settings to services on startup
  const initialSettings = db.getSettings()
  voice.setReminderInterval(initialSettings.reminderIntervalMin)
  overlay.setGlowIntensity(initialSettings.glowIntensity)
  overlay.setShowTaskLabel(initialSettings.showTaskLabel)
  ttsProvider.setVoice(initialSettings.voiceId)

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Application menu — claims Cmd+N and Cmd+T accelerators so
  // the browser/Electron defaults don't intercept them
  const menu = Menu.buildFromTemplate([
    {
      label: 'Trollie',
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'File',
      submenu: [
        {
          label: 'New Track',
          accelerator: 'CmdOrCtrl+T',
          click: (): void => {
            // Handled by renderer keydown — menu entry claims the accelerator
          }
        },
        {
          label: 'New Task',
          accelerator: 'CmdOrCtrl+N',
          click: (): void => {
            // Handled by renderer keydown — menu entry claims the accelerator
          }
        }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Window',
      submenu: [{ role: 'minimize' }, { role: 'zoom' }, { type: 'separator' }, { role: 'front' }]
    }
  ])
  Menu.setApplicationMenu(menu)

  // Register trollie:// deep link protocol
  app.setAsDefaultProtocolClient('trollie')

  license = new LicenseService()
  registerLicenseHandlers(license)

  createWindow()

  screen.on('display-metrics-changed', () => overlay.repositionToDisplay())

  // Push-to-talk: Control+Space toggles voice listening
  globalShortcut.register('Control+Space', () => {
    voice.startListening()
  })

  app.on('activate', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show()
      mainWindow.focus()
    } else {
      createWindow()
    }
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

// macOS deep link handler
app.on('open-url', (event, url) => {
  event.preventDefault()
  try {
    const parsed = new URL(url)
    if (parsed.hostname === 'activate' || parsed.pathname === '//activate') {
      const token = parsed.searchParams.get('token')
      if (token && license.activate(token)) {
        // Push activation event to renderer
        mainWindow?.webContents.send(LICENSE_CHANNELS.ACTIVATED, true)
      }
    }
  } catch {
    // Ignore malformed URLs
  }
})
