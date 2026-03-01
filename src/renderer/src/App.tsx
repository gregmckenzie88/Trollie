import { useState } from 'react'

function App(): React.JSX.Element {
  const [response, setResponse] = useState<string>('')

  const handlePing = async (): Promise<void> => {
    const result = await window.electron.ipcRenderer.invoke('ping')
    setResponse(result as string)
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        backgroundColor: '#09090b',
        color: '#fafafa',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        gap: '24px'
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
        <h1 style={{ fontSize: '48px', fontWeight: '700', margin: 0, letterSpacing: '-1px' }}>
          Trollie
        </h1>
        <p style={{ fontSize: '16px', color: '#a1a1aa', margin: 0 }}>Audio-guided focus sessions</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
        <button
          onClick={handlePing}
          style={{
            padding: '10px 24px',
            backgroundColor: '#27272a',
            color: '#fafafa',
            border: '1px solid #3f3f46',
            borderRadius: '8px',
            fontSize: '14px',
            cursor: 'pointer'
          }}
        >
          Send IPC ping
        </button>
        {response && (
          <p style={{ fontSize: '14px', color: '#4ade80', margin: 0 }}>
            Main process replied: <strong>{response}</strong>
          </p>
        )}
      </div>

      <p style={{ fontSize: '12px', color: '#52525b', margin: 0 }}>Phase 0 — Bootstrap</p>
    </div>
  )
}

export default App
