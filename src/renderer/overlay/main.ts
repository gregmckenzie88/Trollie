import type {
  OverlayVisibilityPayload,
  OverlayGlowIntensityPayload,
  OverlayTaskLabelPayload,
  OverlayMenuBarHeightPayload
} from '../../shared/ipc'

declare global {
  interface Window {
    overlayApi: {
      onVisibilityChange(cb: (payload: OverlayVisibilityPayload) => void): () => void
      onGlowIntensity(cb: (payload: OverlayGlowIntensityPayload) => void): () => void
      onTaskLabel(cb: (payload: OverlayTaskLabelPayload) => void): () => void
      onMenuBarHeight(cb: (payload: OverlayMenuBarHeightPayload) => void): () => void
    }
  }
}

const glow = document.getElementById('glow')!
const taskLabel = document.getElementById('task-label')!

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

window.overlayApi.onMenuBarHeight(({ height }) => {
  taskLabel.style.top = `${height}px`
})

window.overlayApi.onTaskLabel(({ taskName }) => {
  if (taskName) {
    taskLabel.textContent = taskName
    taskLabel.classList.add('visible')
  } else {
    taskLabel.classList.remove('visible')
  }
})
