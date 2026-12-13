import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import SkullLogo from '@/components/brand/SkullLogo'

export default function NotFound() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-[#0F172A]">
      <div className="max-w-md w-full rounded-3xl bg-white border border-slate-200 shadow-[0_12px_36px_rgba(7,23,57,0.08)] p-8 text-center space-y-5">
        <div className="flex justify-center">
          <SkullLogo size="sm" light={true} />
        </div>
        <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8] flex items-center justify-center mx-auto">
          <Compass size={24} />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-widest text-[#1D4ED8]">Error 404</p>
          <h1 className="text-xl font-extrabold text-[#071739]">Página no encontrada</h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            La ruta que intentas abrir no existe o fue movida. Regresa a tu espacio de trabajo para continuar.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login', { replace: true })}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold transition-all cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>{isAuthenticated ? 'Volver al Workspace' : 'Ir al Ingreso Docente'}</span>
        </button>
      </div>
    </div>
  )
}
