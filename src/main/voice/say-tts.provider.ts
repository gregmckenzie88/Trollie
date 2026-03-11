import { spawn, type ChildProcess } from 'child_process'
import type { ITtsProvider } from './tts-provider.interface'

export class SayTtsProvider implements ITtsProvider {
  private proc: ChildProcess | null = null

  async speak(text: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      this.proc = spawn('/usr/bin/say', [text])
      this.proc.on('close', (code) => {
        this.proc = null
        code === 0 || code === null ? resolve() : reject(new Error(`say exited ${code}`))
      })
      this.proc.on('error', (err) => {
        this.proc = null
        reject(err)
      })
    })
  }

  setVoice(_id: string): void {
    // macOS say command uses system default voice; no-op
  }

  cancel(): void {
    if (this.proc) {
      this.proc.kill('SIGTERM')
      this.proc = null
    }
  }

  destroy(): void {
    this.cancel()
  }
}
