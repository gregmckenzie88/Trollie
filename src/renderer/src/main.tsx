import './assets/main.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { audioEngine } from './services/audio-engine'

// Expose audio engine on window for DevTools console testing
;(window as unknown as { trollieAudio: typeof audioEngine }).trollieAudio = audioEngine

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
