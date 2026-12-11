import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'sonner'
import '@fontsource-variable/inter'
import '@fontsource-variable/oswald'
import '@fontsource/jetbrains-mono/500.css'
import './index.css'
import App from './App'
import { AuthProvider } from './lib/auth'

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: true, retry: 1 } } })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <BrowserRouter basename="/admin">
          <App />
        </BrowserRouter>
      </AuthProvider>
      <Toaster
        theme="dark"
        position="top-right"
        toastOptions={{
          style: { background: '#1e2227', border: '1px solid #2c3137', color: '#eceef1', borderRadius: 14, fontFamily: 'Inter Variable' },
        }}
      />
    </QueryClientProvider>
  </StrictMode>,
)
