import type { Soundscape } from '../../../../shared/ipc'
import type { SoundscapeFactory } from './types'
import { createBrownNoise } from './brown-noise'
import { createRain } from './rain'
import { createWaves } from './waves'
import { createFire } from './fire'
import { createElectronic } from './electronic'

const REGISTRY: Record<Exclude<Soundscape, 'none'>, SoundscapeFactory> = {
  'brown-noise': createBrownNoise,
  rain: createRain,
  waves: createWaves,
  fire: createFire,
  electronic: createElectronic
}

export function getSoundscapeFactory(soundscape: Soundscape): SoundscapeFactory | null {
  if (soundscape === 'none') return null
  return REGISTRY[soundscape] ?? null
}
