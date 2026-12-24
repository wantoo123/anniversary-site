import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/noto-serif-sc'
import '@fontsource/eb-garamond/latin-400.css'
import '@fontsource/eb-garamond/latin-400-italic.css'
import '@fontsource/eb-garamond/latin-500.css'
import 'lxgw-wenkai-webfont/lxgwwenkai-regular.css'
import 'lxgw-wenkai-webfont/lxgwwenkai-bold.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/cover.css'
import './styles/box.css'
import './styles/letter.css'
import './styles/public-states.css'
import './styles/admin.css'
import './styles/admin-diffuse.css'
import './styles/theme-lacquer.css'
import App from './App.tsx'
import { applyTheme, initialTheme } from './lib/theme'

applyTheme(initialTheme())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
