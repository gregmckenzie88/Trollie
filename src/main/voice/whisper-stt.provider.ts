import { spawn, type ChildProcess } from 'child_process'
import { tmpdir } from 'os'
import { join } from 'path'
import { unlink } from 'fs/promises'
import type { ISttProvider } from './stt-provider.interface'

export class WhisperSttProvider implements ISttProvider {
  private recordProc: ChildProcess | null = null
  private whisperProc: ChildProcess | null = null
  private readonly whisperBinPath: string
  private readonly modelPath: string

  constructor(whisperBinPath: string, modelPath: string) {
    this.whisperBinPath = whisperBinPath
    this.modelPath = modelPath
  }

  async transcribe(maxDurationMs: number): Promise<string> {
    const wavPath = join(tmpdir(), `trollie-stt-${Date.now()}.wav`)
    try {
      await this.record(wavPath, maxDurationMs)
      return await this.runWhisper(wavPath)
    } finally {
      unlink(wavPath).catch(() => {})
    }
  }

  abort(): void {
    if (this.recordProc) {
      this.recordProc.kill('SIGTERM')
      this.recordProc = null
    }
    if (this.whisperProc) {
      this.whisperProc.kill('SIGTERM')
      this.whisperProc = null
    }
  }

  destroy(): void {
    this.abort()
  }

  private record(wavPath: string, maxDurationMs: number): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      this.recordProc = spawn('rec', [
        '-r',
        '16000',
        '-c',
        '1',
        '-e',
        'signed',
        '-b',
        '16',
        wavPath,
        'trim',
        '0',
        String(maxDurationMs / 1000)
      ])
      this.recordProc.on('close', (code) => {
        this.recordProc = null
        code === 0 || code === null ? resolve() : reject(new Error(`rec exited ${code}`))
      })
      this.recordProc.on('error', (err) => {
        this.recordProc = null
        reject(err)
      })
    })
  }

  private runWhisper(wavPath: string): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      let stdout = ''
      this.whisperProc = spawn(this.whisperBinPath, [
        '-m',
        this.modelPath,
        '-f',
        wavPath,
        '--no-timestamps',
        '-l',
        'en'
      ])
      this.whisperProc.stdout?.on('data', (d: Buffer) => {
        stdout += d.toString()
      })
      this.whisperProc.on('close', (code) => {
        this.whisperProc = null
        if (code === 0 || code === null) {
          resolve(stdout.trim().toLowerCase())
        } else {
          reject(new Error(`whisper exited ${code}`))
        }
      })
      this.whisperProc.on('error', (err) => {
        this.whisperProc = null
        reject(err)
      })
    })
  }
}
