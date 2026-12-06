import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { Check, Calendar } from 'lucide-react'
import { useClassroom, type SchoolPeriod } from '@/context/ClassroomContext'

interface PeriodSelectorDropdownProps {
  isOpen: boolean
  onClose: () => void
  align?: 'left' | 'right'
}

export const PERIODS: { id: SchoolPeriod; title: string; subtitle: string; short: string; group: 'bimestral' | 'trimestral' | 'general' }[] = [
  // Bimestres y Diagnóstico
  { id: 'B0', title: 'Bimestre 0 (Evaluación Diagnóstica)', subtitle: 'Marzo · Diagnóstico de Entrada y Acogida', short: 'Bimestre 0', group: 'bimestral' },
  { id: 'B1', title: '1° Bimestre', subtitle: 'Marzo – Mayo · Inicio y Desarrollo', short: '1° Bimestre', group: 'bimestral' },
  { id: 'B2', title: '2° Bimestre', subtitle: 'Mayo – Julio · Avance Curricular', short: '2° Bimestre', group: 'bimestral' },
  { id: 'B3', title: '3° Bimestre', subtitle: 'Agosto – Octubre · Consolidación', short: '3° Bimestre', group: 'bimestral' },
  { id: 'B4', title: '4° Bimestre', subtitle: 'Octubre – Diciembre · Cierre y Logros', short: '4° Bimestre', group: 'bimestral' },
  // Trimestres
  { id: 'T1', title: '1° Trimestre', subtitle: 'Marzo – Junio · Periodo Inicial', short: '1° Trimestre', group: 'trimestral' },
  { id: 'T2', title: '2° Trimestre', subtitle: 'Junio – Setiembre · Avance Central', short: '2° Trimestre', group: 'trimestral' },
  { id: 'T3', title: '3° Trimestre', subtitle: 'Setiembre – Diciembre · Cierre Anual', short: '3° Trimestre', group: 'trimestral' },
  // General
  { id: 'LIBRE', title: 'Modo Libre', subtitle: 'Todo el año lectivo sin filtro de fecha', short: 'Modo Libre', group: 'general' },
]

export function formatPeriodLabel(period: SchoolPeriod): string {
  const match = PERIODS.find((p) => p.id === period)
  return match ? match.title : 'Modo Libre'
}

export function formatPeriodBadge(period: SchoolPeriod): string {
  const match = PERIODS.find((p) => p.id === period)
  return match ? match.short : 'Modo Libre'
}

export default function PeriodSelectorDropdown({
  isOpen,
  onClose,
  align = 'left',
}: PeriodSelectorDropdownProps) {
  const { activePeriod, setActivePeriod, periodRegime, setPeriodRegime } = useClassroom()
  const anchorRef = useRef<HTMLSpanElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 180, left: 16 })

  useLayoutEffect(() => {
    if (!isOpen) return
    const updatePosition = () => {
      const parentEl = anchorRef.current?.parentElement
      if (!parentEl) return
      const rect = parentEl.getBoundingClientRect()
      const menuWidth = 288
      const maxLeft = Math.max(12, window.innerWidth - menuWidth - 12)
      const desiredLeft = align === 'right' ? rect.right - menuWidth : rect.left
      const clampedLeft = Math.min(Math.max(12, desiredLeft), maxLeft)
      const desiredTop = Math.min(rect.bottom + 6, Math.max(12, window.innerHeight - 360))
      setCoords({ top: desiredTop, left: clampedLeft })
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [isOpen, align])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node
      const triggerParent = anchorRef.current?.parentElement
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        (!triggerParent || !triggerParent.contains(target))
      ) {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [isOpen, onClose])

  if (!isOpen) return <span ref={anchorRef} className="hidden" aria-hidden="true" />

  const bimestresList = PERIODS.filter((p) => p.group === 'bimestral')
  const trimestresList = PERIODS.filter((p) => p.group === 'trimestral')
  const generalList = PERIODS.filter((p) => p.group === 'general')

  const portalContent = (
    <>
      {/* Backdrop global en document.body para cerrar al hacer clic o tap en cualquier parte */}
      <div
        className="fixed inset-0 z-[90] bg-slate-950/35 backdrop-blur-[2px]"
        onPointerDown={(e) => {
          e.stopPropagation()
          onClose()
        }}
        onClick={(e) => {
          e.stopPropagation()
          onClose()
        }}
      />

      {/* Menú desplegable posicionado respecto al disparador sin quedar atrapado en el sidebar */}
      <motion.div
        ref={menuRef}
        initial={{ opacity: 0, y: -6, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -6, scale: 0.98 }}
        transition={{ duration: 0.12 }}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{ top: coords.top, left: coords.left }}
        className="fixed w-72 max-w-[calc(100vw-24px)] bg-white rounded-2xl shadow-2xl border border-slate-200 py-2.5 z-[95] overflow-hidden text-[#0F172A]"
      >
        <div className="px-3.5 py-1.5 flex items-center justify-between border-b border-slate-100 mb-2">
          <span className="text-[10px] font-extrabold text-[#1D4ED8] uppercase tracking-wider">
            Periodo Escolar Activo
          </span>
          <Calendar size={13} className="text-[#1D4ED8]" />
        </div>

        {/* Selector de Régimen: Bimestral vs Trimestral */}
        <div className="px-3 pb-2.5">
          <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setPeriodRegime('bimestral')
                if (activePeriod.startsWith('T')) setActivePeriod('B1')
              }}
              className={`py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                periodRegime === 'bimestral'
                  ? 'bg-white text-[#1D4ED8] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              4 Bimestres
            </button>
            <button
              type="button"
              onClick={() => {
                setPeriodRegime('trimestral')
                if (activePeriod.startsWith('B')) setActivePeriod('T1')
              }}
              className={`py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                periodRegime === 'trimestral'
                  ? 'bg-white text-[#1D4ED8] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              3 Trimestres
            </button>
          </div>
        </div>

        {/* Lista de periodos según el régimen activo */}
        <div className="divide-y divide-slate-100 max-h-[320px] overflow-y-auto">
          <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {periodRegime === 'trimestral' ? 'Trimestres Lectivos' : 'Bimestres Lectivos'}
          </div>

          {(periodRegime === 'trimestral' ? trimestresList : bimestresList).map((p) => {
            const isSelected = activePeriod === p.id
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setActivePeriod(p.id)
                  onClose()
                }}
                className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#EFF6FF] text-[#071739] font-semibold'
                    : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div>
                  <div className={`text-xs font-bold leading-tight ${isSelected ? 'text-[#1D4ED8]' : 'text-[#071739]'}`}>
                    {p.title}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {p.subtitle}
                  </div>
                </div>

                {isSelected && (
                  <div className="w-5 h-5 rounded-full bg-[#1D4ED8] flex items-center justify-center flex-shrink-0">
                    <Check size={12} className="text-white" strokeWidth={3} />
                  </div>
                )}
              </button>
            )
          })}

          <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1">
            General
          </div>

          {generalList.map((p) => {
            const isSelected = activePeriod === p.id
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setActivePeriod(p.id)
                  onClose()
                }}
                className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#EFF6FF] text-[#071739] font-semibold'
                    : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div>
                  <div className={`text-xs font-bold leading-tight ${isSelected ? 'text-[#1D4ED8]' : 'text-[#071739]'}`}>
                    {p.title}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {p.subtitle}
                  </div>
                </div>

                {isSelected && (
                  <div className="w-5 h-5 rounded-full bg-[#1D4ED8] flex items-center justify-center flex-shrink-0">
                    <Check size={12} className="text-white" strokeWidth={3} />
                  </div>
                )}
              </button>
            )
          })}
        </div>
      </motion.div>
    </>
  )

  return (
    <>
      <span ref={anchorRef} className="hidden" aria-hidden="true" />
      {typeof document !== 'undefined' ? createPortal(portalContent, document.body) : portalContent}
    </>
  )
}
