import type { SoundscapeFactory } from './types'

// Electronic ambient: two detuned sawtooth oscillators with slow filter sweep.
export const createElectronic: SoundscapeFactory = (ctx, masterGain) => {
  const osc1 = ctx.createOscillator()
  const osc2 = ctx.createOscillator()
  osc1.type = 'sawtooth'
  osc2.type = 'sawtooth'
  osc1.frequency.value = 55
  osc2.frequency.value = 55.5 // slight detune for beating

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 300
  filter.Q.value = 4

  // Slow filter sweep LFO
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 0.05

  const lfoGain = ctx.createGain()
  lfoGain.gain.value = 200

  lfo.connect(lfoGain)
  lfoGain.connect(filter.frequency)

  const mixGain = ctx.createGain()
  mixGain.gain.value = 0.15

  osc1.connect(filter)
  osc2.connect(filter)
  filter.connect(mixGain)
  mixGain.connect(masterGain)

  return {
    start() {
      osc1.start()
      osc2.start()
      lfo.start()
    },
    stop() {
      try {
        osc1.stop()
        osc2.stop()
        lfo.stop()
      } catch {
        /* already stopped */
      }
      osc1.disconnect()
      osc2.disconnect()
      filter.disconnect()
      mixGain.disconnect()
      lfo.disconnect()
      lfoGain.disconnect()
    }
  }
}
