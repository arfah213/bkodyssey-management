import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App, { ErrorBoundary } from './App'
import { ToastProvider } from './components/ui'
import { UpdatePrompt } from './components/update-prompt'
import './index.css'
import { AuthProvider } from './lib/auth'
import { watchInstall } from './lib/install'
import { watchKeyboard } from './lib/keyboard'
import { QueryProvider } from './lib/queries/base'
import { ThemeProvider } from './theme/theme'


watchKeyboard()
watchInstall()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ToastProvider>
        <UpdatePrompt />
        <QueryProvider>
          <ThemeProvider>
            <AuthProvider>
              <App />
            </AuthProvider>
          </ThemeProvider>
        </QueryProvider>
      </ToastProvider>
    </ErrorBoundary>
  </StrictMode>,
)
