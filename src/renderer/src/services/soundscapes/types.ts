export interface SoundscapeInstance {
  start(): void
  stop(): void
}

export type SoundscapeFactory = (ctx: AudioContext, masterGain: GainNode) => SoundscapeInstance
