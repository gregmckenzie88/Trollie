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
const taskNameSpan = document.getElementById('task-name')!
const taskSeparator = document.getElementById('task-separator')!
const taskTimeSpan = document.getElementById('task-time')!

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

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

window.overlayApi.onTaskLabel(({ taskName, remainingSec }) => {
  if (taskName) {
    taskNameSpan.textContent = taskName
    if (remainingSec != null) {
      taskSeparator.classList.add('visible')
      taskTimeSpan.textContent = formatTime(remainingSec)
      taskTimeSpan.classList.toggle('urgent', remainingSec < 60)
    } else {
      taskSeparator.classList.remove('visible')
      taskTimeSpan.textContent = ''
      taskTimeSpan.classList.remove('urgent')
    }
    taskLabel.classList.add('visible')
  } else {
    taskLabel.classList.remove('visible')
  }
})
