import type { SoundscapeFactory } from './types'

// Brown noise via integrated random walk.
// Uses ScriptProcessorNode (deprecated but avoids separate worklet file for Phase 3).
export const createBrownNoise: SoundscapeFactory = (ctx, masterGain) => {
  const bufferSize = 4096
  const processor = ctx.createScriptProcessor(bufferSize, 0, 1)
  let lastOut = 0

  processor.onaudioprocess = (e): void => {
    const output = e.outputBuffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      output[i] = (lastOut + 0.02 * white) / 1.02
      lastOut = output[i]
      output[i] *= 3.5
    }
  }

  processor.connect(masterGain)

  return {
    start() {
      /* already running on connect */
    },
    stop() {
      processor.onaudioprocess = null
      processor.disconnect()
    }
  }
}
