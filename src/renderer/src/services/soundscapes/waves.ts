import type { SoundscapeFactory } from './types'

// Ocean waves: low-pass filtered noise with slow LFO amplitude modulation.
export const createWaves: SoundscapeFactory = (ctx, masterGain) => {
  const bufferSize = ctx.sampleRate * 3
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1

  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true

  const lowpass = ctx.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.value = 400

  // LFO for wave swell — ~12s period
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 0.08

  const lfoGain = ctx.createGain()
  lfoGain.gain.value = 0.4

  const carrierGain = ctx.createGain()
  carrierGain.gain.value = 0.6

  lfo.connect(lfoGain)
  lfoGain.connect(carrierGain.gain)
  source.connect(lowpass)
  lowpass.connect(carrierGain)
  carrierGain.connect(masterGain)

  // Steady base level beneath the modulation
  const baseGain = ctx.createGain()
  baseGain.gain.value = 0.3
  lowpass.connect(baseGain)
  baseGain.connect(masterGain)

  return {
    start() {
      source.start()
      lfo.start()
    },
    stop() {
      try {
        source.stop()
        lfo.stop()
      } catch {
        /* already stopped */
      }
      source.disconnect()
      lowpass.disconnect()
      lfo.disconnect()
      lfoGain.disconnect()
      carrierGain.disconnect()
      baseGain.disconnect()
    }
  }
}
