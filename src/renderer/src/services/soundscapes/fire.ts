import type { SoundscapeFactory } from './types'

// Fire: low-rumble noise with occasional crackle impulses.
// Uses ScriptProcessorNode (deprecated but avoids separate worklet file for Phase 3).
export const createFire: SoundscapeFactory = (ctx, masterGain) => {
  const bufferSize = 4096
  const processor = ctx.createScriptProcessor(bufferSize, 0, 1)
  let crackleCountdown = Math.floor(Math.random() * 2000 + 500)

  processor.onaudioprocess = (e): void => {
    const output = e.outputBuffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) {
      const noise = (Math.random() - 0.5) * 0.3
      crackleCountdown--
      if (crackleCountdown <= 0) {
        output[i] = noise + (Math.random() > 0.5 ? (Math.random() - 0.5) * 0.8 : 0)
        crackleCountdown = Math.floor(Math.random() * 2000 + 500)
      } else {
        output[i] = noise
      }
    }
  }

  const lowpass = ctx.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.value = 800

  processor.connect(lowpass)
  lowpass.connect(masterGain)

  return {
    start() {
      /* processor runs on connect */
    },
    stop() {
      processor.onaudioprocess = null
      processor.disconnect()
      lowpass.disconnect()
    }
  }
}
