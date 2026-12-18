import React, { useState, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  School,
  FolderOpen,
  FileText,
  CheckCircle2,
  Calendar,
  Layers,
  Plus,
} from 'lucide-react'
import { useClassroom, BIMESTERS, TRIMESTERS, CNEB_AREAS_LIST, sortClassrooms } from '@/context/ClassroomContext'
import CustomSelect from '@/components/ui/CustomSelect'
import type { BimesterId } from '@/types'

interface SaveToPortfolioModalProps {
  isOpen: boolean
  onClose: () => void
  onOpenPortfolio?: () => void
  defaultTitle?: string
  content: string
  agentId?: string
  agentName?: string
  defaultArea?: string
  conversationId?: string
}

export default function SaveToPortfolioModal({
  isOpen,
  onClose,
  onOpenPortfolio,
  defaultTitle = '',
  content,
  agentId = 'carmen',
  agentName = 'Especialista CNEB',
  defaultArea = 'Comunicación',
  conversationId,
}: SaveToPortfolioModalProps) {
  const {
    classrooms,
    activeClassroom,
    activePeriod,
    periodRegime,
    getUnitsForClassroom,
    addUnit,
    addSession,
  } = useClassroom()

  const activePeriodsList = useMemo(
    () => (periodRegime === 'trimestral' ? TRIMESTERS : BIMESTERS),
    [periodRegime]
  )

  const [selectedClassroomId, setSelectedClassroomId] = useState(activeClassroom.id)
  const [selectedBimester, setSelectedBimester] = useState<BimesterId>(() =>
    periodRegime === 'trimestral' ? 'T1' : 'B1'
  )
  const [selectedUnitId, setSelectedUnitId] = useState('')
  const [title, setTitle] = useState(defaultTitle)
  const [area, setArea] = useState(defaultArea)
  const [type, setType] = useState<'sesion' | 'rubrica' | 'informe' | 'ficha' | 'unidad'>('sesion')
  const [durationMinutes, setDurationMinutes] = useState(90)
  const [isSuccess, setIsSuccess] = useState(false)
  const autoCloseRef = useRef<number | null>(null)

  const clearAutoClose = () => {
    if (autoCloseRef.current !== null) {
      window.clearTimeout(autoCloseRef.current)
      autoCloseRef.current = null
    }
  }

  // Creation of inline unit if none exists
  const [showCreateUnit, setShowCreateUnit] = useState(false)
  const [newUnitTitle, setNewUnitTitle] = useState('')

  const sortedClassrooms = useMemo(() => {
    return sortClassrooms(classrooms, selectedClassroomId)
  }, [classrooms, selectedClassroomId])

  useEffect(() => {
    if (isOpen) {
      clearAutoClose()
      setSelectedClassroomId(activeClassroom.id)
      const fallbackPeriod: BimesterId = periodRegime === 'trimestral' ? 'T1' : 'B1'
      setSelectedBimester(
        activePeriod !== 'LIBRE' && activePeriod !== 'TRIMESTRAL'
          ? (activePeriod as BimesterId)
          : fallbackPeriod
      )
      const resolvedTitle = defaultTitle || 'Sesión de Aprendizaje CNEB (Currículo Nacional de la Educación Básica)'
      setTitle(resolvedTitle)
      setArea(defaultArea || 'Comunicación')
      const lowerCheck = `${resolvedTitle} ${content.slice(0, 350)}`.toLowerCase()
      if (/unidad\s+did[aá]ctica|experiencia\s+de\s+aprendizaje/.test(lowerCheck)) {
        setType('unidad')
      } else if (/r[uú]brica|lista\s+de\s+cotejo|gu[ií]a\s+de\s+observaci[oó]n|escala\s+de\s+valoraci[oó]n/.test(lowerCheck)) {
        setType('rubrica')
      } else if (/ficha|pr[aá]ctica|pupiletras|simulacro|examen|evaluaci[oó]n\s+(?:diagn[oó]stica|bimestral|trimestral|escrita|de\s+unidad)|prueba\s+escrita/.test(lowerCheck)) {
        setType('ficha')
      } else if (/informe/.test(lowerCheck)) {
        setType('informe')
      } else {
        setType('sesion')
      }
      setIsSuccess(false)
      setShowCreateUnit(false)
    } else {
      clearAutoClose()
    }
    return () => clearAutoClose()
  }, [isOpen, activeClassroom.id, activePeriod, periodRegime, defaultTitle, defaultArea, content])

  const currentUnits = getUnitsForClassroom(selectedClassroomId, selectedBimester)

  useEffect(() => {
    if (currentUnits.length > 0) {
      if (!selectedUnitId || !currentUnits.find((u) => u.id === selectedUnitId)) {
        setSelectedUnitId(currentUnits[0].id)
      }
    } else {
      setSelectedUnitId('')
    }
  }, [selectedClassroomId, selectedBimester, currentUnits, selectedUnitId])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearAutoClose()
        setIsSuccess(false)
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || typeof document === 'undefined') return null

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return

    let targetUnitId = selectedUnitId

    // If teacher had to create a unit inline
    if ((!targetUnitId || showCreateUnit) && newUnitTitle.trim()) {
      const created = addUnit({
        classroomId: selectedClassroomId,
        bimester: selectedBimester,
        unitNumber: currentUnits.length + 1,
        title: newUnitTitle.trim().startsWith('Unidad') ? newUnitTitle.trim() : `Unidad ${currentUnits.length + 1}: ${newUnitTitle.trim()}`,
        durationWeeks: 4,
      })
      targetUnitId = created.id
    }

    if (!targetUnitId) {
      // Create a default unit 1
      const created = addUnit({
        classroomId: selectedClassroomId,
        bimester: selectedBimester,
        unitNumber: 1,
        title: `Unidad 1: Planificación Curricular del ${selectedBimester}`,
        durationWeeks: 4,
      })
      targetUnitId = created.id
    }

    addSession({
      unitId: targetUnitId,
      classroomId: selectedClassroomId,
      bimester: selectedBimester,
      area: area || 'General',
      agentId,
      title: title.trim(),
      durationMinutes,
      type,
      date: new Date().toISOString().split('T')[0],
      content,
      ...(conversationId ? { conversationId } : {}),
    })

    setIsSuccess(true)
    clearAutoClose()
    autoCloseRef.current = window.setTimeout(() => {
      autoCloseRef.current = null
      setIsSuccess(false)
      onClose()
    }, 2400)
  }

  const handleCloseModal = () => {
    clearAutoClose()
    setIsSuccess(false)
    onClose()
  }

  const selectedClassroomObj = classrooms.find((c) => c.id === selectedClassroomId) || activeClassroom

  return createPortal(
    <div
      onClick={handleCloseModal}
      className="fixed inset-0 z-[90] flex items-center justify-center p-3 bg-slate-950/60 backdrop-blur-md"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        className="bg-white rounded-3xl shadow-[0_24px_80px_rgba(7,23,57,0.22)] border border-slate-200/90 text-[#0F172A] w-full max-w-2xl sm:max-w-3xl lg:max-w-4xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="px-4 sm:px-7 py-4 sm:py-6 bg-[#F8FAFC] border-b border-slate-200/90 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#EFF6FF] to-blue-50/80 border border-blue-200 text-[#1D4ED8] flex items-center justify-center shadow-xs flex-shrink-0">
              <FolderOpen size={22} />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black text-[#071739] tracking-tight leading-tight">
                Guardar en Carpeta Pedagógica
              </h3>
              <p className="text-xs text-slate-500 mt-1 font-medium">
                Organiza este recurso en el aula y unidad didáctica correspondiente
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseModal}
            className="w-9 h-9 rounded-2xl text-slate-400 hover:text-[#071739] hover:bg-slate-200/70 flex items-center justify-center transition-all cursor-pointer"
            aria-label="Cerrar guardar en carpeta"
            title="Cerrar (Esc)"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content / Form */}
        <form onSubmit={handleSave} className="p-6 sm:p-7 overflow-y-auto space-y-5 text-xs sm:text-sm bg-white">
          {isSuccess ? (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="py-10 text-center space-y-3"
            >
              <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 size={32} />
              </div>
              <h4 className="text-base font-bold text-[#071739]">
                ¡Guardado en tu Carpeta Docente!
              </h4>
              <p className="text-xs text-slate-600 max-w-sm mx-auto">
                El material se guardó correctamente en <strong className="text-[#071739]">{selectedClassroomObj.name}</strong> para cuando necesites descargarlo o imprimirlo.
              </p>
              {onOpenPortfolio && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleCloseModal()
                      onOpenPortfolio()
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-xs cursor-pointer transition-all"
                  >
                    <FolderOpen size={14} />
                    <span>Ir a Mis Salones</span>
                  </button>
                </div>
              )}
            </motion.div>
          ) : (
            <>
              {/* Classroom selector */}
              <div>
                <label className="block text-[11px] font-bold text-[#071739] mb-1.5 flex items-center gap-1.5">
                  <School size={13} className="text-[#1D4ED8]" />
                  Salón / Aula de Destino
                </label>
                <CustomSelect
                  value={selectedClassroomId}
                  onChange={setSelectedClassroomId}
                  options={[
                    ...sortedClassrooms.map((cls) => ({
                      value: cls.id,
                      label: `${cls.name} (${cls.level} · Sec. "${cls.section}")`,
                    })),
                    { value: '', label: 'Salón General (Sin Asignar)' },
                  ]}
                />
              </div>

              {/* Period selector (Bimestres o Trimestres según régimen activo) */}
              <div className={`grid gap-1.5 ${activePeriodsList.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-5'}`}>
                {activePeriodsList.map((bim) => (
                  <button
                    type="button"
                    key={bim.id}
                    onClick={() => setSelectedBimester(bim.id)}
                    className={`py-1.5 px-2 rounded-xl text-[11px] font-bold border transition-all text-center cursor-pointer ${
                      selectedBimester === bim.id
                        ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8] ring-1 ring-blue-600/15'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-[#2563EB]'
                    }`}
                  >
                    {bim.label}
                  </button>
                ))}
              </div>

              {/* Unit selector */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-bold text-[#071739] flex items-center gap-1.5">
                    <Layers size={13} className="text-[#1D4ED8]" />
                    Unidad Didáctica
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowCreateUnit(!showCreateUnit)}
                    className="text-[10px] font-bold text-[#1D4ED8] hover:text-[#1E40AF] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={11} />
                    {showCreateUnit ? 'Elegir existente' : '+ Crear nueva unidad'}
                  </button>
                </div>

                {showCreateUnit || currentUnits.length === 0 ? (
                  <input
                    type="text"
                    value={newUnitTitle}
                    onChange={(e) => setNewUnitTitle(e.target.value)}
                    placeholder="Ej: Unidad 3: Indagamos sobre el cuidado del agua..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-[#0F172A] placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#2563EB]"
                  />
                ) : (
                  <CustomSelect
                    value={selectedUnitId}
                    onChange={setSelectedUnitId}
                    options={currentUnits.map((u) => ({
                      value: u.id,
                      label: `${u.title} (${u.durationWeeks} sem.)`,
                    }))}
                  />
                )}
              </div>

              {/* Title & Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#071739] mb-1.5">
                    Tipo de Documento
                  </label>
                  <CustomSelect
                    value={type}
                    onChange={(val) => setType(val as any)}
                    options={[
                      { value: 'sesion', label: 'Sesión de Aprendizaje CNEB' },
                      { value: 'unidad', label: 'Unidad Didáctica / Experiencia CNEB' },
                      { value: 'rubrica', label: 'Instrumento de Evaluación (RVM 094)' },
                      { value: 'ficha', label: 'Ficha de Trabajo / Informativa / Pupiletras' },
                      { value: 'informe', label: 'Informe Pedagógico' },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#071739] mb-1.5">
                    Área Curricular
                  </label>
                  <CustomSelect
                    value={area}
                    onChange={setArea}
                    options={CNEB_AREAS_LIST}
                    searchable={true}
                  />
                </div>
              </div>

              {/* Resource Title */}
              <div>
                <label className="block text-[11px] font-bold text-[#071739] mb-1.5">
                  Título de la Sesión o Instrumento
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej: Sesión: Elaboramos mapas conceptuales de textos expositivos"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-[#0F172A] placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#2563EB]"
                  required
                />
              </div>

              {/* Actions Footer */}
              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 rounded-xl text-slate-600 bg-slate-100 font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 size={14} />
                  <span>Guardar en Carpeta</span>
                </button>
              </div>
            </>
          )}
        </form>
      </motion.div>
    </div>,
    document.body
  )
}

