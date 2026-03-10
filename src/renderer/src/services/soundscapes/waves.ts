import type { SoundscapeFactory } from './types'
import wavesUrl from '../../assets/audio/waves.mp3'

// Ocean waves: looping mp3 audio file.
export const createWaves: SoundscapeFactory = (ctx, masterGain) => {
  let source: AudioBufferSourceNode | null = null
  let stopped = false

  fetch(wavesUrl)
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
