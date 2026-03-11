import type { Soundscape } from '../../../shared/ipc'
import type { SoundscapeInstance } from './soundscapes/types'
import { getSoundscapeFactory } from './soundscapes/factory'

export class AudioEngine {
  private ctx: AudioContext | null = null
  private gainNode: GainNode | null = null
  private currentInstance: SoundscapeInstance | null = null
  private userVolume = 0.7
  private isDucked = false

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioContext()
      this.gainNode = this.ctx.createGain()
      this.gainNode.gain.value = this.userVolume
      this.gainNode.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume()
    }
    return this.ctx
  }

  play(soundscape: Soundscape = 'none'): void {
    const ctx = this.ensureContext()
    this.stopCurrentInstance()

    const factory = getSoundscapeFactory(soundscape)
    if (!factory) return

    this.gainNode!.gain.cancelScheduledValues(ctx.currentTime)
    this.gainNode!.gain.setValueAtTime(this.userVolume, ctx.currentTime)
    this.isDucked = false
    this.currentInstance = factory(ctx, this.gainNode!)
    this.currentInstance.start()
  }

  fadeOut(durationSec: number): void {
    if (!this.gainNode || !this.ctx) return
    this.gainNode.gain.cancelScheduledValues(this.ctx.currentTime)
    this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, this.ctx.currentTime)
    this.gainNode.gain.linearRampToValueAtTime(0, this.ctx.currentTime + durationSec)
  }

  fadeIn(durationSec: number, targetLevel?: number): void {
    if (!this.gainNode || !this.ctx) return
    const target = targetLevel ?? this.userVolume
    this.gainNode.gain.cancelScheduledValues(this.ctx.currentTime)
    this.gainNode.gain.setValueAtTime(0, this.ctx.currentTime)
    this.gainNode.gain.linearRampToValueAtTime(target, this.ctx.currentTime + durationSec)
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
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.cancelScheduledValues(this.ctx.currentTime)
      this.gainNode.gain.setValueAtTime(0, this.ctx.currentTime)
    }
    this.isDucked = false
    this.stopCurrentInstance()
  }

  setVolume(level: number): void {
    const clamped = Math.max(0, Math.min(1, level))
    this.userVolume = clamped
    if (this.gainNode && this.ctx && this.ctx.state !== 'closed') {
      if (!this.isDucked) {
        this.gainNode.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.1)
      }
    }
  }

  duck(targetLevel: number, rampSec: number): void {
    if (!this.gainNode || !this.ctx) return
    if (this.isDucked) return
    this.isDucked = true
    this.gainNode.gain.cancelScheduledValues(this.ctx.currentTime)
    this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, this.ctx.currentTime)
    this.gainNode.gain.linearRampToValueAtTime(targetLevel, this.ctx.currentTime + rampSec)
  }

  unduck(rampSec: number): void {
    if (!this.gainNode || !this.ctx) return
    if (!this.isDucked) return
    this.isDucked = false
    this.gainNode.gain.cancelScheduledValues(this.ctx.currentTime)
    this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, this.ctx.currentTime)
    this.gainNode.gain.linearRampToValueAtTime(this.userVolume, this.ctx.currentTime + rampSec)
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

  private stopCurrentInstance(): void {
    if (this.currentInstance) {
      this.currentInstance.stop()
      this.currentInstance = null
    }
  }
}

export const audioEngine = new AudioEngine()
