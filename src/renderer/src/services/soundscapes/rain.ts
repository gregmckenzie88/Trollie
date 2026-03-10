import type { SoundscapeFactory } from './types'
import rainUrl from '../../assets/audio/rain.mp3'

// Rain: looping mp3 audio file.
export const createRain: SoundscapeFactory = (ctx, masterGain) => {
  let source: AudioBufferSourceNode | null = null
  let stopped = false

  fetch(rainUrl)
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
