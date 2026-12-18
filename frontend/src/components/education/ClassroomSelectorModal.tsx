import React, { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  School,
  Plus,
  Trash2,
  Sparkles,
  BookOpen,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Check,
} from 'lucide-react'
import { useClassroom, CNEB_AREAS_LIST, sortClassrooms } from '@/context/ClassroomContext'
import CustomSelect from '@/components/ui/CustomSelect'
import ConfirmModal from '@/components/ui/ConfirmModal'
import type { Classroom } from '@/types'

export default function ClassroomSelectorModal() {
  const {
    classrooms,
    activeClassroomId,
    setActiveClassroomId,
    addClassroom,
    deleteClassroom,
    refreshClassrooms,
    units,
    sessions,
    isSelectorOpen,
    closeSelector,
  } = useClassroom()

  const hasGeneralFolder = useMemo(
    () => !activeClassroomId || units.some((u) => !u.classroomId) || sessions.some((s) => !s.classroomId),
    [activeClassroomId, units, sessions]
  )

  const [isCreating, setIsCreating] = useState(false)
  const [level, setLevel] = useState<'secundaria' | 'primaria'>('secundaria')
  const [grade, setGrade] = useState('2°')
  const [section, setSection] = useState('A')
  const [subject, setSubject] = useState(CNEB_AREAS_LIST[0])
  const [customSubject, setCustomSubject] = useState('')
  const [schoolName, setSchoolName] = useState('')
  const [shift, setShift] = useState<'mañana' | 'tarde'>('mañana')
  const [communityContext, setCommunityContext] = useState<'urbano' | 'rural_sierra' | 'rural_selva' | 'costa'>('urbano')

  // Estado para la confirmación amable de eliminación en modal propio de SKULL
  const [classroomToDelete, setClassroomToDelete] = useState<Classroom | null>(null)

  // Estado para el botón de recargar salones
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [refreshFeedback, setRefreshFeedback] = useState<string | null>(null)

  // Salones ordenados según jerarquía pedagógica: Aula Activa #1 arriba, luego Secundaria, Grado y Sección
  // DEBE ESTAR ANTES DEL EARLY RETURN PARA CUMPLIR LAS REGLAS DE HOOKS DE REACT
  const sortedClassrooms = useMemo(() => {
    return sortClassrooms(classrooms, activeClassroomId)
  }, [classrooms, activeClassroomId])

  useEffect(() => {
    if (!isSelectorOpen) {
      setIsCreating(false)
      return
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (classroomToDelete) setClassroomToDelete(null)
        else if (isCreating) setIsCreating(false)
        else closeSelector()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isSelectorOpen, classroomToDelete, isCreating, closeSelector])

  if (!isSelectorOpen || typeof document === 'undefined') return null

  const handleRefresh = () => {
    setIsRefreshing(true)
    setRefreshFeedback(null)
    refreshClassrooms()
    setTimeout(() => {
      setIsRefreshing(false)
      setRefreshFeedback('¡Salones sincronizados!')
      setTimeout(() => setRefreshFeedback(null), 2500)
    }, 450)
  }

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    const finalSubject = subject === 'Otra Asignatura...' ? (customSubject.trim() || 'General') : subject
    const autoName = `${grade} "${section}" — ${level === 'secundaria' ? 'Secundaria' : 'Primaria'}`
    const created = addClassroom({
      name: autoName,
      level,
      grade,
      section,
      subject: finalSubject,
      schoolName: schoolName.trim() || undefined,
      shift,
      communityContext,
    })
    if (created?.id) {
      setActiveClassroomId(created.id)
    }
    setIsCreating(false)
  }

  const gradesList =
    level === 'secundaria'
      ? ['1°', '2°', '3°', '4°', '5°']
      : ['1°', '2°', '3°', '4°', '5°', '6°']

  const sectionsList = ['A', 'B', 'C', 'D', 'E', 'Única']

  return (
    <>
      <ConfirmModal
        isOpen={Boolean(classroomToDelete)}
        title="¿Eliminar aula de clase?"
        description={`Esto eliminará permanentemente "${classroomToDelete?.name}" y todo su portafolio de sesiones asociadas. Esta acción no se puede deshacer.`}
        confirmLabel="Sí, eliminar aula"
        cancelLabel="Cancelar"
        tone="danger"
        onConfirm={() => {
          if (classroomToDelete) {
            deleteClassroom(classroomToDelete.id)
            setClassroomToDelete(null)
          }
        }}
        onCancel={() => setClassroomToDelete(null)}
      />

      {createPortal(
        <AnimatePresence>
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-md">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeSelector}
            className="absolute inset-0"
          />

          {/* Modal Window: Mis Aulas de Clase */}
          <motion.div
            key="classrooms-list-modal"
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-3xl sm:max-w-4xl lg:max-w-5xl bg-white border border-slate-200/90 rounded-3xl shadow-[0_24px_80px_rgba(7,23,57,0.22)] overflow-hidden z-10 flex flex-col max-h-[92vh] text-[#0F172A]"
          >
            {/* Header */}
            <div className="px-4 sm:px-7 py-4 sm:py-6 border-b border-slate-200/90 flex items-center justify-between bg-[#F8FAFC]">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#EFF6FF] to-blue-50/80 border border-blue-200 text-[#1D4ED8] flex items-center justify-center shadow-xs flex-shrink-0">
                  <School size={22} />
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-[#071739] tracking-tight leading-tight">
                    Mis Aulas y Salones de Clase
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 font-medium">
                    Selecciona tu aula activa o registra un nuevo grado para organizar tus carpetas CNEB
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeSelector}
                className="w-9 h-9 rounded-2xl flex items-center justify-center text-slate-400 hover:text-[#071739] hover:bg-slate-200/70 transition-all cursor-pointer"
                aria-label="Cerrar selector de aulas"
                title="Cerrar (Esc)"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-5 bg-white">
              {!isCreating ? (
                <>
                  {/* List Header */}
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500 tracking-wider uppercase">
                      Tus salones y carpetas ({classrooms.length + (hasGeneralFolder && classrooms.length > 0 ? 1 : 0)})
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsCreating(true)}
                      className="flex items-center gap-1.5 text-xs font-bold px-3.5 py-1.5 rounded-full border border-blue-200 bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-all cursor-pointer shadow-2xs"
                    >
                      <Plus size={14} />
                      <span>Nueva Aula</span>
                    </button>
                  </div>

                  {classrooms.length === 0 ? (
                    <div className="text-center py-10 px-4 bg-[#F8FAFC] rounded-2xl border border-dashed border-slate-300">
                      <School size={36} className="mx-auto text-slate-300 mb-2" />
                      <p className="text-sm font-bold text-[#071739] mb-1">No tienes salones registrados</p>
                      <p className="text-xs text-slate-500 mb-4 max-w-sm mx-auto">
                        Registra tu grado y sección para vincular y organizar tus sesiones CNEB.
                      </p>
                      <button
                        type="button"
                        onClick={() => setIsCreating(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl shadow-xs transition-colors cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>Registrar Primer Salón</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {sortedClassrooms.map((c) => {
                        const isActive = c.id === activeClassroomId
                        return (
                          <div
                            key={c.id}
                            onClick={() => {
                              setActiveClassroomId(c.id)
                              closeSelector()
                            }}
                            className={`group relative p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-4 ${isActive
                                ? 'bg-[#EFF6FF] border-[#1D4ED8] shadow-sm ring-1 ring-blue-500/20'
                                : 'bg-white hover:bg-[#F8FAFC] border-slate-200 hover:border-[#1D4ED8]/60 hover:shadow-md hover:-translate-y-0.5'
                              }`}
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div
                                className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black text-sm flex-shrink-0 transition-all ${isActive
                                    ? 'bg-[#1D4ED8] text-white shadow-xs'
                                    : 'bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8]'
                                  }`}
                              >
                                {c.grade}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-extrabold text-[#071739] truncate">
                                    {c.name}
                                  </span>
                                  {isActive && (
                                    <span className="text-[10px] bg-[#1D4ED8] text-white font-bold px-2.5 py-0.5 rounded-full flex-shrink-0">
                                      Aula Activa
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 truncate">
                                  <span>{c.subject || 'Todas las Áreas'}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveClassroomId(c.id)
                                  closeSelector()
                                }}
                                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${isActive
                                    ? 'bg-[#1D4ED8] text-white shadow-2xs'
                                    : 'bg-white border border-slate-200 hover:border-[#1D4ED8] hover:bg-[#EFF6FF] text-[#071739]'
                                  }`}
                              >
                                {isActive ? (
                                  <>
                                    <Check size={13} strokeWidth={3} />
                                    <span>En uso</span>
                                  </>
                                ) : (
                                  <span>Seleccionar</span>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setClassroomToDelete(c)
                                }}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all cursor-pointer"
                                title="Eliminar este salón"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        )
                      })}
                      {hasGeneralFolder && (
                        <div
                          onClick={() => {
                            setActiveClassroomId('')
                            closeSelector()
                          }}
                          className={`group relative p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-4 ${
                            !activeClassroomId
                              ? 'bg-[#EFF6FF] border-[#1D4ED8] shadow-sm ring-1 ring-blue-500/20'
                              : 'bg-white hover:bg-[#F8FAFC] border-slate-200 hover:border-[#1D4ED8]/60 hover:shadow-md hover:-translate-y-0.5'
                          }`}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div
                              className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black text-xs flex-shrink-0 transition-all ${
                                !activeClassroomId
                                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                                  : 'bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8]'
                              }`}
                            >
                              GRL
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-extrabold text-[#071739] truncate">
                                  Sin Aula Asignada (General)
                                </span>
                                {!activeClassroomId && (
                                  <span className="text-[10px] bg-[#1D4ED8] text-white font-bold px-2.5 py-0.5 rounded-full flex-shrink-0">
                                    En uso
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 truncate">
                                <span>Chats y sesiones sin salón específico</span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setActiveClassroomId('')
                              closeSelector()
                            }}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 flex-shrink-0 ${
                              !activeClassroomId
                                ? 'bg-[#1D4ED8] text-white shadow-2xs'
                                : 'bg-white border border-slate-200 hover:border-[#1D4ED8] hover:bg-[#EFF6FF] text-[#071739]'
                            }`}
                          >
                            {!activeClassroomId ? (
                              <>
                                <Check size={13} strokeWidth={3} />
                                <span>En uso</span>
                              </>
                            ) : (
                              <span>Seleccionar</span>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Botón para agregar otro salón */}
                  <button
                    type="button"
                    onClick={() => setIsCreating(true)}
                    className="w-full h-11 rounded-xl border border-dashed border-blue-300 hover:border-[#1D4ED8] bg-[#EFF6FF]/40 hover:bg-[#EFF6FF] text-[#1D4ED8] transition-all flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer"
                  >
                    <Plus size={15} />
                    <span>Agregar Otro Salón / Grado</span>
                  </button>

                  {/* Recargar / Actualizar salones */}
                  <div className="pt-2.5 flex items-center justify-between border-t border-slate-200 text-xs">
                    <span className="text-[11px] text-slate-500">¿Añadiste un salón y no lo visualizas?</span>
                    <button
                      type="button"
                      onClick={handleRefresh}
                      disabled={isRefreshing}
                      className="text-[#1D4ED8] hover:text-[#1E40AF] font-semibold flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-[#EFF6FF] transition-colors cursor-pointer text-xs"
                      title="Actualiza y sincroniza inmediatamente la lista de salones"
                    >
                      <RefreshCw size={12} className={isRefreshing ? 'animate-spin text-[#1D4ED8]' : ''} />
                      <span>
                        {isRefreshing
                          ? 'Recargando salones...'
                          : refreshFeedback
                            ? refreshFeedback
                            : 'Recargar salones'}
                      </span>
                    </button>
                  </div>
                </>
              ) : (
                /* Create Form en 2 columnas espaciosas */
                <form onSubmit={handleCreate} className="space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="text-xs sm:text-sm font-bold text-[#071739] flex items-center gap-2">
                      <Plus size={15} className="text-[#1D4ED8]" />
                      Registrar Nuevo Salón de Clase
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsCreating(false)}
                      className="text-xs text-slate-500 hover:text-[#071739] cursor-pointer font-bold px-2 py-1 rounded-lg hover:bg-slate-100"
                    >
                      Volver al listado
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Nivel */}
                    <div>
                      <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                        Nivel Educativo
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setLevel('secundaria')
                            if (grade === '6°') setGrade('5°')
                          }}
                          className={`h-11 rounded-xl text-xs font-bold transition-all border cursor-pointer ${level === 'secundaria'
                              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-2xs'
                              : 'bg-[#F8FAFC] text-slate-600 border-slate-200 hover:border-[#2563EB]'
                            }`}
                        >
                          Secundaria (1° a 5°)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLevel('primaria')
                          }}
                          className={`h-11 rounded-xl text-xs font-bold transition-all border cursor-pointer ${level === 'primaria'
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                              : 'bg-[#F8FAFC] text-slate-600 border-slate-200 hover:border-emerald-400'
                            }`}
                        >
                          Primaria (1° a 6°)
                        </button>
                      </div>
                    </div>

                    {/* Turno */}
                    <div>
                      <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                        Turno
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setShift('mañana')}
                          className={`h-11 rounded-xl text-xs font-bold transition-all border cursor-pointer ${shift === 'mañana'
                              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-2xs'
                              : 'bg-[#F8FAFC] text-slate-600 border-slate-200 hover:border-[#2563EB]'
                            }`}
                        >
                          Turno Mañana
                        </button>
                        <button
                          type="button"
                          onClick={() => setShift('tarde')}
                          className={`h-11 rounded-xl text-xs font-bold transition-all border cursor-pointer ${shift === 'tarde'
                              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-2xs'
                              : 'bg-[#F8FAFC] text-slate-600 border-slate-200 hover:border-[#2563EB]'
                            }`}
                        >
                          Turno Tarde
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Grado & Sección */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                        Grado
                      </label>
                      <CustomSelect
                        value={grade}
                        onChange={setGrade}
                        options={gradesList.map((g) => ({
                          value: g,
                          label: `${g} Grado`,
                        }))}
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                        Sección
                      </label>
                      <CustomSelect
                        value={section}
                        onChange={setSection}
                        options={sectionsList.map((s) => ({
                          value: s,
                          label: `Sección "${s}"`,
                        }))}
                      />
                    </div>
                  </div>

                  {/* Área / Curso */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                        Área Curricular CNEB
                      </label>
                      <CustomSelect
                        value={subject}
                        onChange={setSubject}
                        searchable={true}
                        options={[
                          ...CNEB_AREAS_LIST.map((a) => ({ value: a, label: a })),
                          { value: 'Otra Asignatura...', label: 'Otra Asignatura (Escribir)...' },
                        ]}
                      />

                      {subject === 'Otra Asignatura...' && (
                        <input
                          type="text"
                          value={customSubject}
                          onChange={(e) => setCustomSubject(e.target.value)}
                          placeholder="Escribe el nombre de la asignatura..."
                          autoFocus
                          className="w-full h-11 px-3.5 mt-2 rounded-xl text-xs bg-[#F8FAFC] border border-slate-200 text-[#0F172A] placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#2563EB] font-medium"
                        />
                      )}
                    </div>

                    {/* Institución Educativa */}
                    <div>
                      <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                        Institución Educativa (I.E.)
                      </label>
                      <input
                        type="text"
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        placeholder="Ej: I.E. República del Perú"
                        className="w-full h-11 px-3.5 rounded-xl text-xs bg-[#F8FAFC] border border-slate-200 text-[#0F172A] placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#2563EB] font-medium"
                      />
                    </div>

                    {/* Contexto Geográfico y Comunitario */}
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                        Contexto Comunitario y Geográfico
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[
                          { id: 'urbano', label: 'Urbano', desc: 'Ciudad y conectividad' },
                          { id: 'rural_sierra', label: 'Rural Sierra', desc: 'Saberes andinos y entorno' },
                          { id: 'rural_selva', label: 'Rural Selva', desc: 'Biodiversidad amazónica' },
                          { id: 'costa', label: 'Costa', desc: 'Litoral y actividades locales' },
                        ].map((ctx) => {
                          const active = communityContext === ctx.id
                          return (
                            <button
                              key={ctx.id}
                              type="button"
                              onClick={() => setCommunityContext(ctx.id as any)}
                              className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8] ring-1 ring-blue-600/20'
                                  : 'bg-[#F8FAFC] border-slate-200 text-slate-600 hover:bg-white hover:border-slate-300'
                              }`}
                            >
                              <div className="text-xs font-bold leading-tight">{ctx.label}</div>
                              <div className="text-[10px] text-slate-500 font-medium mt-0.5">{ctx.desc}</div>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Submit buttons */}
                  <div className="flex items-center gap-3 pt-3">
                    <button
                      type="button"
                      onClick={() => setIsCreating(false)}
                      className="flex-1 h-11 rounded-2xl text-xs sm:text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="flex-1 h-11 rounded-full text-xs sm:text-sm font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Plus size={15} />
                      <span>Guardar Salón</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Footer note */}
            <div className="px-5 py-3 bg-[#F8FAFC] border-t border-slate-200 text-[11px] text-slate-500 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <BookOpen size={12} className="text-[#1D4ED8]" />
                Currículo Nacional CNEB (RVM 094-2020)
              </span>
              <span className="font-semibold text-[#071739]">Año Lectivo 2026</span>
            </div>
          </motion.div>
        </div>
      </AnimatePresence>,
      document.body
      )}
    </>
  )
}
