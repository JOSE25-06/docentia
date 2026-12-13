import React from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Se produjo un error inesperado en la interfaz.',
    }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-white border border-slate-200 shadow-[0_12px_36px_rgba(7,23,57,0.08)] p-7 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle size={24} />
            </div>
            <h1 className="text-lg font-bold text-[#071739]">
              Algo salió mal en Docentia
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              Ocurrió un error inesperado al renderizar esta vista. Puedes recargar la aplicación para continuar con tu trabajo.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold transition-all cursor-pointer"
            >
              <RotateCcw size={14} />
              <span>Recargar plataforma</span>
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
