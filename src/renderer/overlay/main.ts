import type { OverlayVisibilityPayload } from '../../shared/ipc'

declare global {
  interface Window {
    overlayApi: {
      onVisibilityChange(cb: (payload: OverlayVisibilityPayload) => void): () => void
    }
  }
}

const glow = document.getElementById('glow')!

window.overlayApi.onVisibilityChange(({ visible }) => {
  if (visible) {
    glow.classList.add('visible')
  } else {
    glow.classList.remove('visible')
  }
})
