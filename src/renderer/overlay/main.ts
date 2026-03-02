import type { OverlayVisibilityPayload, OverlayGlowIntensityPayload } from '../../shared/ipc'

declare global {
  interface Window {
    overlayApi: {
      onVisibilityChange(cb: (payload: OverlayVisibilityPayload) => void): () => void
      onGlowIntensity(cb: (payload: OverlayGlowIntensityPayload) => void): () => void
    }
  }
}

const glow = document.getElementById('glow')!

const INTENSITY_CLASSES = ['glow-off', 'glow-subtle', 'glow-vivid']

window.overlayApi.onVisibilityChange(({ visible }) => {
  glow.classList.toggle('visible', visible)
})

window.overlayApi.onGlowIntensity(({ intensity }) => {
  INTENSITY_CLASSES.forEach((c) => glow.classList.remove(c))
  if (intensity !== 'normal') {
    glow.classList.add(`glow-${intensity}`)
  }
})
