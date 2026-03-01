import type { Soundscape } from '../../../shared/ipc'

export class AudioEngine {
  private ctx: AudioContext | null = null
  private gainNode: GainNode | null = null
  private sourceNode: OscillatorNode | null = null

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioContext()
      this.gainNode = this.ctx.createGain()
      this.gainNode.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume()
    }
    return this.ctx
  }

  playTone(freq = 440, durationSec = 2): void {
    const ctx = this.ensureContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.15, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationSec)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + durationSec)
    osc.onended = (): void => {
      gain.disconnect()
      osc.disconnect()
    }
  }

  // Phase 1: plays a test tone regardless of soundscape value.
  // Phase 3 will switch on soundscape type and load audio buffers.
  play(soundscape?: Soundscape): void {
    void soundscape
    const ctx = this.ensureContext()
    this.stopSource()

    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = 440
    osc.connect(this.gainNode!)
    osc.start()
    this.sourceNode = osc
    this.gainNode!.gain.setValueAtTime(0.2, ctx.currentTime)
  }

  pause(): void {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend()
    }
  }

  resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume()
    }
  }

  stop(): void {
    this.stopSource()
  }

  setVolume(level: number): void {
    if (this.gainNode && this.ctx && this.ctx.state !== 'closed') {
      this.gainNode.gain.setTargetAtTime(Math.max(0, Math.min(1, level)), this.ctx.currentTime, 0.1)
    }
  }

  private stopSource(): void {
    if (this.sourceNode) {
      try {
        this.sourceNode.stop()
      } catch {
        // already stopped
      }
      this.sourceNode.disconnect()
      this.sourceNode = null
    }
  }
}

export const audioEngine = new AudioEngine()
