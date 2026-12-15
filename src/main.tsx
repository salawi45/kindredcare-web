import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from '@/App'
import '@/index.css'

// React reports a crash to the console, with details that could come from a record. The
// ErrorBoundary tells the person; nothing is logged.
const silent = { onCaughtError: () => {}, onUncaughtError: () => {} }

createRoot(document.getElementById('root')!, silent).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
