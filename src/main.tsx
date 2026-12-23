import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/instrument-sans'
import '@fontsource-variable/red-hat-display'
import './index.css'
import App from './App'

// Open at the chosen text size, before the first paint
try {
  const size = localStorage.getItem('tr-font-size')
  const root = { M: '87.5%', L: '93.75%' }[size ?? '']
  if (root) document.documentElement.style.fontSize = root
} catch { /* ignore */ }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
