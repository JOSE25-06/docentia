import React from 'react'
import { School, ChevronDown, Sparkles } from 'lucide-react'
import { useClassroom } from '@/context/ClassroomContext'

interface ActiveClassroomBadgeProps {
  variant?: 'dark' | 'light'
  className?: string
}

export default function ActiveClassroomBadge({
  variant = 'dark',
  className = '',
}: ActiveClassroomBadgeProps) {
  const { activeClassroom, openSelector } = useClassroom()

  const isDark = variant === 'dark'

  if (!activeClassroom.id) {
    return (
      <button
        type="button"
        onClick={openSelector}
        title="Registra tu primer salón de clase CNEB"
        className={`group h-8 sm:h-9 px-2.5 sm:px-3 rounded-full flex items-center gap-1.5 sm:gap-2 transition-all text-xs font-semibold flex-shrink-0 cursor-pointer border ${
          isDark
            ? 'bg-blue-600/20 hover:bg-blue-600/30 border-blue-500/40 text-blue-300'
            : 'bg-blue-50 hover:bg-blue-100 border-blue-200 text-[#1D4ED8]'
        } ${className}`}
      >
        <School size={13} className="text-blue-400" />
        <span className="font-semibold">+ Registrar mi Aula</span>
        <ChevronDown size={13} className="text-blue-400" />
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={openSelector}
      title="Cambiar aula activa para tus planificaciones y sesiones CNEB"
      className={`group h-8 sm:h-9 px-2.5 sm:px-3 rounded-full flex items-center gap-1.5 sm:gap-2 transition-all text-xs font-semibold flex-shrink-0 cursor-pointer border ${
        isDark
          ? 'bg-[#1e293b] hover:bg-slate-800 border-slate-700 text-white shadow-2xs hover:border-blue-500/50'
          : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800 shadow-2xs hover:border-blue-400'
      } ${className}`}
    >
      <div
        className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold ${
          activeClassroom.level === 'primaria'
            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
            : 'bg-sky-500/20 text-[#0284c7] border border-sky-500/30'
        }`}
      >
        <School size={12} />
      </div>

      <div className="flex items-center gap-1 min-w-0">
        <span className="font-bold truncate max-w-[120px] sm:max-w-[160px]">
          {activeClassroom.grade} "{activeClassroom.section}"
        </span>
        <span
          className={`text-[10px] hidden md:inline uppercase tracking-wider font-semibold ${
            isDark ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          {activeClassroom.level === 'primaria' ? 'Primaria' : 'Secundaria'}
        </span>
      </div>

      <ChevronDown
        size={13}
        className={`transition-transform group-hover:translate-y-0.5 ${
          isDark ? 'text-slate-400 group-hover:text-blue-400' : 'text-slate-400 group-hover:text-blue-600'
        }`}
      />
    </button>
  )
}

