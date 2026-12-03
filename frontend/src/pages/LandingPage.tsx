import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, BookOpen, ShieldCheck, Sparkles } from 'lucide-react'
import SkullLogo from '@/components/brand/SkullLogo'

export default function LandingPage() {
  const navigate = useNavigate()

  useEffect(() => {
    document.title = 'Docentia | Plataforma Pedagógica con Inteligencia Artificial para Docentes en Perú'
  }, [])

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f4f6f8] px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-8 text-center"
      >
        <div className="flex justify-center mb-5">
          <SkullLogo size="lg" light={true} />
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-[#1d6cdb] border border-blue-100 mb-4">
          <Sparkles size={12} /> CNEB · RVM 094-2020 MINEDU
        </span>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight mb-2">
          Copiloto Pedagógico Inteligente para Perú
        </h1>
        <p className="text-sm text-slate-500 leading-relaxed mb-6">
          Diseña sesiones de aprendizaje, unidades didácticas, fichas de trabajo y rúbricas formativas alineadas al Currículo Nacional de Educación Básica.
        </p>
        <div className="grid grid-cols-2 gap-3 text-left mb-7">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
            <BookOpen size={16} className="text-[#1d6cdb] mb-1.5" />
            <p className="text-xs font-bold text-slate-900">Exportación Oficial</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Word (.docx) y PDF listos para imprimir con membrete escolar.</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
            <ShieldCheck size={16} className="text-emerald-600 mb-1.5" />
            <p className="text-xs font-bold text-slate-900">Verificación CNEB</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Auditoría curricular y contexto rural o urbano adaptado.</p>
          </div>
        </div>
        <button
          onClick={() => navigate('/dashboard')}
          className="w-full py-3 rounded-xl text-xs font-bold uppercase tracking-wider bg-[#1d6cdb] hover:bg-blue-700 text-white shadow-md shadow-blue-500/20 transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>Ingresar a Docentia</span>
          <ArrowRight size={15} />
        </button>
      </motion.div>
    </div>
  )
}
