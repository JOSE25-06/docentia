import React, { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search,
  Check,
  Calculator,
  BookOpen,
  FlaskConical,
  Compass,
  Lightbulb,
  GraduationCap,
  CheckSquare,
  HeartHandshake,
  Users,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { PEDAGOGICAL_SKILLS } from '@/lib/agents'
import type { PedagogicalSkill } from '@/types'

interface SkillSelectorDropdownProps {
  isOpen: boolean
  onClose: () => void
  activeSkillId: string
  onSelectSkill: (skill: PedagogicalSkill) => void
}

const ICON_MAP: Record<string, React.ElementType> = {
  Calculator,
  BookOpen,
  FlaskConical,
  Compass,
  Lightbulb,
  GraduationCap,
  CheckSquare,
  HeartHandshake,
  Users,
  ShieldCheck,
}

export default function SkillSelectorDropdown({
  isOpen,
  onClose,
  activeSkillId,
  onSelectSkill,
}: SkillSelectorDropdownProps) {
  const [searchQuery, setSearchQuery] = useState('')

  const filteredSkills = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    if (!q) return PEDAGOGICAL_SKILLS
    return PEDAGOGICAL_SKILLS.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.shortDescription.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.area.toLowerCase().includes(q)
    )
  }, [searchQuery])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-md">
        {/* Backdrop click outside */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0"
        />

        {/* Modal Card Ampliado, Respirable y Sólido */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-3xl sm:max-w-4xl lg:max-w-5xl bg-white rounded-3xl shadow-[0_24px_80px_rgba(7,23,57,0.22)] border border-slate-200/90 overflow-hidden z-10 flex flex-col max-h-[92vh] text-[#0F172A]"
        >
          {/* Header Superior con Título y Contexto */}
          <div className="px-7 py-5 sm:py-6 bg-[#F8FAFC] border-b border-slate-200/90 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#EFF6FF] to-blue-50/80 border border-blue-200 text-[#1D4ED8] flex items-center justify-center shadow-xs flex-shrink-0">
                <BookOpen size={22} />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl font-black text-[#071739] tracking-tight leading-tight">
                  Áreas Curriculares Oficiales CNEB
                </h3>
                <p className="text-xs text-slate-500 mt-1 font-medium">
                  Elige tu especialidad para adaptar el marco curricular, procesos didácticos y rúbricas
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200/80">
                <Sparkles size={12} />
                {PEDAGOGICAL_SKILLS.length} Especialidades CNEB
              </span>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-2xl flex items-center justify-center text-slate-400 hover:text-[#071739] hover:bg-slate-200/70 transition-all cursor-pointer"
                aria-label="Cerrar selector de áreas"
                title="Cerrar (Esc)"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Barra de Búsqueda Espaciosa */}
          <div className="px-7 py-3.5 bg-[#F8FAFC] border-b border-slate-200/80 flex-shrink-0">
            <div className="relative flex items-center">
              <Search
                size={18}
                className="absolute left-4 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Buscar curso, área curricular o tema CNEB (ej: Matemática, Pólya, Comprensión lectora)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
                className="w-full h-12 pl-11 pr-10 rounded-2xl border border-slate-200 bg-white focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-600/15 text-xs sm:text-sm text-[#0F172A] placeholder-slate-400 transition-all focus:outline-none font-medium shadow-2xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3.5 text-slate-400 hover:text-[#071739] p-1 cursor-pointer transition-colors"
                  aria-label="Limpiar búsqueda"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          {/* Grid de 2 Columnas perfectamente equilibrado (4x2) */}
          <div className="p-6 sm:p-7 overflow-y-auto flex-1 bg-white">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {filteredSkills.map((skill) => {
                const IconComp = ICON_MAP[skill.iconName] || BookOpen
                const isSelected = skill.id === activeSkillId || skill.legacyAgentId === activeSkillId

                return (
                  <div
                    key={skill.id}
                    onClick={() => {
                      onSelectSkill(skill)
                      onClose()
                    }}
                    className={`group p-5 sm:p-6 rounded-2xl transition-all cursor-pointer border flex items-start gap-4 sm:gap-5 ${
                      isSelected
                        ? 'bg-[#EFF6FF] border-[#1D4ED8] shadow-sm ring-2 ring-blue-500/20'
                        : 'bg-white hover:bg-[#F8FAFC] border-slate-200 hover:border-[#1D4ED8]/60 hover:shadow-md hover:-translate-y-0.5'
                    }`}
                  >
                    {/* Icono de la especialidad */}
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 transition-all shadow-2xs ${
                        isSelected
                          ? 'bg-[#1D4ED8] text-white shadow-blue-500/20'
                          : 'bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200 group-hover:border-blue-300'
                      }`}
                    >
                      <IconComp size={22} />
                    </div>

                    {/* Contenido textual amplio y legible */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <h4 className="text-sm sm:text-base font-extrabold text-[#071739] leading-snug truncate">
                            {skill.name}
                          </h4>
                          <span className="text-[10px] font-bold text-[#1D4ED8] bg-blue-50 border border-blue-200/60 px-2 py-0.5 rounded-full flex-shrink-0">
                            Oficial CNEB
                          </span>
                        </div>

                        {isSelected && (
                          <div className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center flex-shrink-0 shadow-2xs">
                            <Check size={14} strokeWidth={3} />
                          </div>
                        )}
                      </div>

                      <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                        {skill.shortDescription}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>

            {filteredSkills.length === 0 && (
              <div className="py-14 text-center">
                <Search size={32} className="mx-auto text-slate-300 mb-2" />
                <p className="text-sm font-bold text-[#071739]">No se encontraron cursos o áreas</p>
                <p className="text-xs text-slate-500 mt-1">
                  Intenta buscar con otro término como "Matemática", "Pólya" o "Comunicación"
                </p>
              </div>
            )}
          </div>

          {/* Footer Informativo y Amigable */}
          <div className="px-7 py-3.5 bg-[#F8FAFC] border-t border-slate-200/90 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 font-medium flex-shrink-0">
            <span>Haz clic en un área para adaptar al instante las herramientas y sugerencias pedagógicas.</span>
            <kbd className="px-2.5 py-1 rounded-lg bg-slate-200/80 text-slate-600 font-mono text-[11px] font-semibold">
              ESC para cerrar
            </kbd>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  )
}

export { SkillSelectorDropdown }
