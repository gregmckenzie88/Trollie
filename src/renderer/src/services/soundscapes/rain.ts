import type { SoundscapeFactory } from './types'

// Rain: layered bandpass-filtered noise at different frequency bands.
export const createRain: SoundscapeFactory = (ctx, masterGain) => {
  const bands = [
    { freq: 1200, q: 0.8, gain: 0.6 },
    { freq: 3500, q: 1.2, gain: 0.4 },
    { freq: 7000, q: 2.0, gain: 0.25 }
  ]

  const nodes: AudioNode[] = []

  for (const { freq, q, gain: bandGain } of bands) {
    const bufferSize = ctx.sampleRate * 2
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1

    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true

    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = q

    const gainNode = ctx.createGain()
    gainNode.gain.value = bandGain

    source.connect(filter)
    filter.connect(gainNode)
    gainNode.connect(masterGain)
    source.start()

    nodes.push(source, filter, gainNode)
  }

  return {
    start() {
      /* sources already started */
    },
    stop() {
      for (const node of nodes) {
        try {
          if (node instanceof AudioBufferSourceNode) node.stop()
        } catch {
          /* already stopped */
        }
        node.disconnect()
      }
    }
  }
}
