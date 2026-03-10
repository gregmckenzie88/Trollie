import type { SoundscapeFactory } from './types'
import brownUrl from '../../assets/audio/brown.mp3'

// Brown noise: looping mp3 audio file.
export const createBrownNoise: SoundscapeFactory = (ctx, masterGain) => {
  let source: AudioBufferSourceNode | null = null
  let stopped = false

  fetch(brownUrl)
    .then((res) => res.arrayBuffer())
    .then((buf) => ctx.decodeAudioData(buf))
    .then((audioBuffer) => {
      if (stopped) return
      source = ctx.createBufferSource()
      source.buffer = audioBuffer
      source.loop = true
      source.connect(masterGain)
      source.start()
    })

  return {
    start() {
      /* source starts after decode */
    },
    stop() {
      stopped = true
      if (source) {
        try {
          source.stop()
        } catch {
          /* already stopped */
        }
        source.disconnect()
        source = null
      }
    }
  }
}
