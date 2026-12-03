import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Zap, CheckCircle2, Sparkles, BookOpen } from 'lucide-react'

interface UpgradeModalProps {
  isOpen: boolean
  onClose: () => void
  usage: {
    plan: string
    questionsUsed: number
    limit: number | null
    isUnlimited?: boolean
    isAdmin?: boolean
  } | null
}

export default function UpgradeModal({ isOpen, onClose, usage }: UpgradeModalProps) {
  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || typeof document === 'undefined') return null

  const isUnlimited = Boolean(usage?.isUnlimited || usage?.isAdmin || usage?.plan === 'pro')
  const isSenior = usage?.plan === 'senior' || isUnlimited
  const used = usage?.questionsUsed || 0
  const limit = usage?.limit || (isSenior ? 500 : 250)
  const remaining = Math.max(0, limit - used)
  const percent = isUnlimited ? 100 : Math.min(100, Math.round((used / limit) * 100))

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-md">
        {/* Backdrop click outside */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0"
        />

        {/* Modal Window Centrado y Portaleado */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-2xl sm:max-w-3xl bg-white rounded-3xl shadow-[0_24px_80px_rgba(7,23,57,0.22)] border border-slate-200/90 overflow-hidden z-10 flex flex-col max-h-[92vh] text-[#0F172A]"
        >
          {/* Header Superior con Icono Institucional de 48px */}
          <div className="px-7 py-5 sm:py-6 bg-[#F8FAFC] border-b border-slate-200/90 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#EFF6FF] to-blue-50/80 border border-blue-200 text-[#1D4ED8] flex items-center justify-center shadow-xs flex-shrink-0">
                <Zap size={22} className="fill-blue-500/20 text-[#1D4ED8]" />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl font-black text-[#071739] tracking-tight leading-tight">
                  Saldo de Créditos Pedagógicos
                </h3>
                <p className="text-xs text-slate-500 mt-1 font-medium">
                  {usage?.isAdmin
                    ? 'Cuenta Administrador · Créditos Ilimitados'
                    : isUnlimited
                    ? 'Plan Docente PRO (Ilimitado)'
                    : isSenior
                    ? 'Plan Docente Senior (500 Créditos)'
                    : 'Plan Docente Junior (250 Créditos)'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-2xl flex items-center justify-center text-slate-400 hover:text-[#071739] hover:bg-slate-200/70 transition-all cursor-pointer flex-shrink-0"
              aria-label="Cerrar saldo de créditos"
              title="Cerrar (Esc)"
            >
              <X size={18} />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 sm:p-7 overflow-y-auto space-y-5 bg-white flex-1">
            {/* Balance Bar */}
            <div className="p-5 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-3">
              <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
                <span className="text-slate-600">Créditos disponibles este mes:</span>
                <span className="text-[#071739] font-bold">
                  {isUnlimited ? (
                    <strong className="text-[#1D4ED8] text-base font-black">∞ Ilimitado</strong>
                  ) : (
                    <>
                      <strong className="text-[#1D4ED8] text-base font-black">{remaining}</strong> / {limit} créditos
                    </>
                  )}
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-slate-200/80 border border-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500 bg-[#1D4ED8]"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                <span>{isUnlimited ? `Consumo registrado: ${used} créditos` : `Consumidos: ${used} créditos (${percent}%)`}</span>
                <span>Renovación mensual automática</span>
              </div>
            </div>

            {/* Tabla de Consumo por Acción */}
            <div className="rounded-2xl border border-slate-200 p-5 space-y-3 bg-[#F8FAFC]">
              <h4 className="text-xs sm:text-sm font-bold text-[#071739] flex items-center gap-2">
                <BookOpen size={15} className="text-[#1D4ED8]" />
                <span>¿Cómo se descuentan tus créditos?</span>
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
                <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
                  <div className="font-extrabold text-[#071739]">1 Crédito</div>
                  <div className="text-slate-500 text-[10px] mt-0.5">Duda / Consulta rápida</div>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
                  <div className="font-extrabold text-[#071739]">2 Créditos</div>
                  <div className="text-slate-500 text-[10px] mt-0.5">Ficha de práctica / rúbrica</div>
                </div>
                <div className="p-3 rounded-xl bg-[#EFF6FF] border border-blue-200 shadow-2xs">
                  <div className="font-extrabold text-[#1D4ED8]">3 Créditos</div>
                  <div className="text-[#071739] text-[10px] mt-0.5 font-semibold">Sesión CNEB (90 min)</div>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
                  <div className="font-extrabold text-[#071739]">5 Créditos</div>
                  <div className="text-slate-500 text-[10px] mt-0.5">Lámina con ilustraciones IA</div>
                </div>
              </div>
            </div>

            {/* Plan Upgrade or Senior Benefits */}
            {isUnlimited ? (
              <div className="p-5 rounded-2xl bg-[#EFF6FF] border border-blue-200 text-[#0F172A] space-y-2">
                <span className="text-[10px] font-bold text-[#1D4ED8] uppercase tracking-wider block">
                  {usage?.isAdmin ? 'CUENTA ADMINISTRADOR ACTIVA' : 'MEMBRESÍA PRO ILIMITADA'}
                </span>
                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  Cuentas con acceso ilimitado en Docentia para planificar sesiones, unidades didácticas, prácticas y rúbricas en todas tus aulas CNEB.
                </p>
              </div>
            ) : !isSenior ? (
              <div className="p-6 rounded-2xl bg-[#071739] border border-[#1E3A8A] text-white space-y-4 shadow-md">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black tracking-widest text-blue-200 uppercase">
                    PASA AL PLAN SENIOR (500 CRÉDITOS)
                  </span>
                  <span className="text-xs font-bold text-white bg-white/10 border border-white/20 px-3 py-1 rounded-full">
                    S/ 69 / mes
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed font-normal">
                  Duplica tu capacidad a <strong className="text-white">500 créditos</strong> al mes. Diseña sesiones sin límite, proyectos anuales de 8 semanas y descarga en Word y PDF con membrete oficial de tu colegio.
                </p>
                <ul className="space-y-2 text-xs text-slate-200">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 size={15} className="text-blue-300 flex-shrink-0" />
                    <span><strong className="text-white">500 créditos mensuales</strong> (hasta 160 sesiones de aprendizaje completas)</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 size={15} className="text-blue-300 flex-shrink-0" />
                    <span>Unidades didácticas y proyectos de aprendizaje plurianuales</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 size={15} className="text-blue-300 flex-shrink-0" />
                    <span>Atención y soporte prioritario por WhatsApp</span>
                  </li>
                </ul>

                <a
                  href="https://pay.hotmart.com/M107246567H?off=ayixxvun&bid=1791731521258"
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3.5 rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2.5 transition-all bg-[#1D4ED8] hover:bg-[#2563EB] text-white shadow-md shadow-blue-600/30 cursor-pointer active:scale-98"
                >
                  <Sparkles size={16} className="text-white fill-white" />
                  <span>Actualizar a Plan Senior (S/ 69 / mes)</span>
                </a>
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-[#EFF6FF] border border-blue-200 text-[#0F172A] space-y-2">
                <span className="text-[10px] font-bold text-[#1D4ED8] uppercase tracking-wider block">
                  MEMBRESÍA ACTIVA VIP
                </span>
                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  Cuentas con la máxima capacidad pedagógica de Docentia: 500 créditos mensuales para planificar todas tus aulas y materias CNEB.
                </p>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  )
}
