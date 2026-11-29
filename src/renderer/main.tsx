import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ErrorBoundary } from './ui/ErrorBoundary'
import './styles/tokens.css'
import './styles/components.css'
import './styles/app.css'
import './styles/kanban.css'
import './styles/roadmap.css'
import './styles/scratchpad.css'
import './styles/mint-chrome.css'
import './styles/mint-overrides.css'
import './styles/views-v2.css'
import './styles/depth.css'
import { initAppTheme } from './lib/applyAppTheme'

initAppTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
)