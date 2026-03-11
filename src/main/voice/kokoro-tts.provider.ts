import { app } from 'electron'
import { join } from 'path'
import { tmpdir } from 'os'
import { writeFile, unlink } from 'fs/promises'
import { randomBytes } from 'crypto'
import { spawn, type ChildProcess } from 'child_process'
import { KokoroTTS } from 'kokoro-js'
import { env as transformersEnv } from '@huggingface/transformers'
import type { ITtsProvider } from './tts-provider.interface'

/** Resolves the resources/ path whether packaged or in dev. */
function resourcesPath(): string {
  return join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'resources')
}

export class KokoroTtsProvider implements ITtsProvider {
  private tts: import('kokoro-js').KokoroTTS | null = null
  private loadPromise: Promise<void> | null = null
  private playProc: ChildProcess | null = null
  private cancelled = false
  private voice: string

  constructor(voice = 'af_heart') {
    this.voice = voice
  }

  setVoice(id: string): void {
    this.voice = id
  }

  /** Lazily loads the model on first speak() call. */
  private async ensureLoaded(): Promise<void> {
    if (this.tts) return
    if (this.loadPromise) return this.loadPromise

    this.loadPromise = (async () => {
      const modelsDir = join(resourcesPath(), 'models')

      // Point Transformers.js to our bundled model files
      transformersEnv.localModelPath = modelsDir
      transformersEnv.allowRemoteModels = false

      this.tts = await KokoroTTS.from_pretrained('kokoro', {
        dtype: 'q8',
        device: 'cpu'
      })
    })()

    return this.loadPromise
  }

  async speak(text: string): Promise<void> {
    this.cancelled = false
    await this.ensureLoaded()
    if (this.cancelled) return

    const audio = await this.tts!.generate(text, { voice: this.voice as never })
    if (this.cancelled) return

    // Write WAV to a temp file and play it
    const wavPath = join(tmpdir(), `trollie-tts-${randomBytes(4).toString('hex')}.wav`)
    const wavBuffer = audio.toWav()
    await writeFile(wavPath, Buffer.from(wavBuffer))
    if (this.cancelled) {
      unlink(wavPath).catch(() => {})
      return
    }

    await this.playWav(wavPath)
    unlink(wavPath).catch(() => {})
  }

  private playWav(path: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const cmd = process.platform === 'darwin' ? 'afplay' : process.platform === 'win32' ? 'powershell' : 'aplay'

      const args =
        process.platform === 'win32'
          ? ['-c', `(New-Object Media.SoundPlayer '${path}').PlaySync()`]
          : [path]

      this.playProc = spawn(cmd, args)
      this.playProc.on('close', (code) => {
        this.playProc = null
        code === 0 || code === null ? resolve() : reject(new Error(`${cmd} exited ${code}`))
      })
      this.playProc.on('error', (err) => {
        this.playProc = null
        reject(err)
      })
    })
  }

  cancel(): void {
    this.cancelled = true
    if (this.playProc) {
      this.playProc.kill('SIGTERM')
      this.playProc = null
    }
  }

  destroy(): void {
    this.cancel()
    this.tts = null
    this.loadPromise = null
  }
}
