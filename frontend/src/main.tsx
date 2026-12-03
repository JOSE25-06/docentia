import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AuthProvider } from '@/context/AuthContext'
import { ClassroomProvider } from '@/context/ClassroomContext'
import ClassroomSelectorModal from '@/components/education/ClassroomSelectorModal'
import App from './App'
import './index.css'
import { initClientSecurityShield } from '@/lib/codeProtection'

initClientSecurityShield()

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; errorMsg: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, errorMsg: '' }
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMsg: error?.message || 'Error desconocido' }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('App Error Boundary caught:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md w-full rounded-3xl bg-white border border-slate-200 shadow-[0_20px_50px_rgba(7,23,57,0.08)] p-7 flex flex-col items-center">
            <img
              src="/docentia-icon.jpg"
              alt="Docentia"
              className="w-14 h-14 rounded-2xl shadow-xs mb-3 object-contain border border-slate-200"
            />
            <p className="text-lg font-extrabold tracking-[0.04em] text-[#071739] mb-1">
              Docentia
            </p>
            <p className="text-sm font-bold text-[#1D4ED8] mb-2">
              Actualización de Docentia
            </p>
            <p className="text-xs text-slate-600 mb-6 max-w-sm leading-relaxed">
              Se ha actualizado un componente en segundo plano. Haz clic abajo para recargar la plataforma y continuar con tus sesiones pedagógicas.
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false, errorMsg: '' })
                window.location.href = '/dashboard'
              }}
              className="px-6 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-xs shadow-sm transition-all cursor-pointer flex items-center gap-2"
            >
              <span>Recargar Docentia</span>
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// Purgar y desinstalar Service Workers para garantizar conectividad directa y sin intermediarios con el backend
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const registration of registrations) {
      registration.unregister().catch(() => {});
    }
  }).catch(() => {});
  if (typeof window !== 'undefined' && 'caches' in window) {
    caches.keys().then((keys) => {
      keys.forEach((key) => caches.delete(key));
    }).catch(() => {});
  }
}


ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ClassroomProvider>
          <ErrorBoundary>
            <App />
            <ClassroomSelectorModal />
            <Toaster
              theme="light"
              position="bottom-right"
              offset={{ bottom: 18, right: 18 }}
              mobileOffset={{ bottom: 16, left: 16, right: 16 }}
              closeButton
              duration={2600}
              toastOptions={{
                style: {
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  color: '#0f172a',
                  boxShadow: '0 10px 30px rgba(7, 23, 57, 0.12)',
                },
                classNames: {
                  closeButton: '!bg-slate-100 !border-slate-200 !text-slate-500 hover:!bg-slate-200 hover:!text-slate-900',
                },
              }}
            />
          </ErrorBoundary>
        </ClassroomProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
)
