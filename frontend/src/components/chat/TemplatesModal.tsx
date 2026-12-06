import React, { useState, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  BookOpen,
  Search,
  Check,
  Copy,
  ArrowRight,
  Sparkles,
  FileText,
  Lightbulb,
  Upload,
  Trash2,
  Eye,
  FolderCheck,
  CheckCircle2,
  AlertCircle,
  Plus,
} from 'lucide-react'
import { toast } from 'sonner'
import { AGENTS, getAgent, normalizeSkillId } from '@/lib/agents'
import { SPECIALIST_TEMPLATES, getTemplatesForSpecialist, DocumentTemplateItem } from '@/lib/templates'
import { copyTextToClipboard } from '@/lib/markdownPlugins'
import { useAuth } from '@/context/AuthContext'
import { localCache } from '@/lib/localCache'
import { api } from '@/lib/api'
import {
  type TeacherCustomTemplate,
  createTeacherCustomTemplate,
  detectTemplateSections,
} from '@/lib/sessionTemplate'
import type { Classroom, ClassroomSessionTemplate } from '@/types'

interface TemplatesModalProps {
  isOpen: boolean
  onClose: () => void
  currentAgentId?: string
  onInsertPrompt: (promptText: string) => void
  activeClassroom?: Classroom | null
  onUpdateClassroomTemplate?: (template: ClassroomSessionTemplate | undefined) => void
}

export default function TemplatesModal({
  isOpen,
  onClose,
  currentAgentId,
  onInsertPrompt,
  activeClassroom,
  onUpdateClassroomTemplate,
}: TemplatesModalProps) {
  const { user } = useAuth()
  const currentUserId = user?.id || 'guest'

  // El usuario solicita explícitamente:
  // "CUANDO ABRES plantillas en cualquier forma debería de aparecer primero Mis plantillas y luego el apartado de plantillas oficiales de la CNEB"
  const [activeTab, setActiveTab] = useState<'custom' | 'cneb'>('custom')
  const [teacherTemplates, setTeacherTemplates] = useState<TeacherCustomTemplate[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas')
  const [selectedLevel, setSelectedLevel] = useState<string>('Todos')
  const [selectedArea, setSelectedArea] = useState<string>('Todas')
  const [visibleCount, setVisibleCount] = useState<number>(24)
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)
  const [isExtracting, setIsExtracting] = useState(false)
  const [extractingFileName, setExtractingFileName] = useState('')
  const [previewTemplate, setPreviewTemplate] = useState<TeacherCustomTemplate | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Cargar y sincronizar plantillas personalizadas del docente
  const refreshTeacherTemplates = () => {
    const list = localCache.getTeacherTemplates(currentUserId)
    // Sincronizar si el salón activo ya tiene una plantilla vinculada
    if (activeClassroom?.sessionTemplate) {
      const exists = list.some(
        (t) =>
          t.id === activeClassroom.sessionTemplate?.id ||
          t.fileName === activeClassroom.sessionTemplate?.fileName
      )
      if (!exists) {
        const imported = createTeacherCustomTemplate(
          activeClassroom.sessionTemplate.fileName,
          activeClassroom.sessionTemplate.rawText,
          {
            id: activeClassroom.sessionTemplate.id,
            classroomId: activeClassroom.id,
            isActive: true,
          }
        )
        localCache.saveTeacherTemplate(currentUserId, imported)
        list.unshift(imported)
      }
    }
    setTeacherTemplates(list)
  }

  // Reset y recarga al abrir el modal
  const selectingRef = useRef(false)

  useEffect(() => {
    if (isOpen) {
      selectingRef.current = false
      setActiveTab('custom') // Primero Mis Plantillas
      setSearchQuery('')
      setSelectedCategory('Todas')
      setSelectedLevel('Todos')
      setSelectedArea('Todas')
      setVisibleCount(24)
      setCopiedIndex(null)
      setPreviewTemplate(null)
      refreshTeacherTemplates()
    }
  }, [isOpen, currentUserId, activeClassroom])

  useEffect(() => {
    setVisibleCount(24)
  }, [searchQuery, selectedCategory, selectedLevel, selectedArea])

  // Cerrar con tecla Escape
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewTemplate) {
          setPreviewTemplate(null)
        } else {
          onClose()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose, previewTemplate])

  const activeAgent = useMemo(() => {
    return getAgent(normalizeSkillId(currentAgentId || 'mateo')) || AGENTS[0]
  }, [currentAgentId])

  const rawTemplates = useMemo(() => {
    const aid = currentAgentId || 'mateo'
    const normalizedId = normalizeSkillId(aid)
    return getTemplatesForSpecialist(SPECIALIST_TEMPLATES[aid] ? aid : normalizedId)
  }, [currentAgentId])

  const templateCategories = useMemo(() => {
    const cats = Array.from(new Set(rawTemplates.map((t) => t.category).filter(Boolean))) as string[]
    return ['Todas', ...cats]
  }, [rawTemplates])

  const templateAreas = useMemo(() => {
    const areas = Array.from(new Set(rawTemplates.map((t) => t.area).filter(Boolean))) as string[]
    return ['Todas', ...areas]
  }, [rawTemplates])

  const filteredCnebTemplates = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    return rawTemplates.filter((t) => {
      if (selectedCategory !== 'Todas' && t.category !== selectedCategory) return false
      if (selectedLevel !== 'Todos' && t.level !== selectedLevel && t.level !== 'General') return false
      if (selectedArea !== 'Todas' && t.area !== selectedArea) return false
      if (!q) return true
      return (
        t.label.toLowerCase().includes(q) ||
        (t.category && t.category.toLowerCase().includes(q)) ||
        (t.area && t.area.toLowerCase().includes(q)) ||
        (t.grade && t.grade.toLowerCase().includes(q)) ||
        t.prompt.toLowerCase().includes(q)
      )
    })
  }, [rawTemplates, searchQuery, selectedCategory, selectedLevel, selectedArea])

  const visibleCnebTemplates = useMemo(() => {
    return filteredCnebTemplates.slice(0, visibleCount)
  }, [filteredCnebTemplates, visibleCount])

  const filteredCustomTemplates = useMemo(() => {
    if (!searchQuery.trim()) return teacherTemplates
    const q = searchQuery.toLowerCase().trim()
    return teacherTemplates.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.fileName.toLowerCase().includes(q) ||
        (t.sectionsDetected && t.sectionsDetected.some((s) => s.toLowerCase().includes(q)))
    )
  }, [teacherTemplates, searchQuery])

  const activeCustomTemplate = useMemo(() => {
    return teacherTemplates.find((t) => t.isActive) || null
  }, [teacherTemplates])

  // Subir nueva plantilla desde archivo Word (.docx), PDF o texto
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''

    setIsExtracting(true)
    setExtractingFileName(file.name)
    try {
      const result = await api.files.extract(file)
      if (!result.text || result.text.trim().length < 40) {
        toast.error('No se pudo extraer texto suficiente del archivo o es una imagen escaneada sin texto legible.')
        return
      }

      const newTpl = createTeacherCustomTemplate(file.name, result.text, {
        fileSize: file.size,
        classroomId: activeClassroom?.id,
        isActive: true, // Seleccionarla activamente de inmediato
      })

      localCache.saveTeacherTemplate(currentUserId, newTpl)
      localCache.setActiveTeacherTemplate(currentUserId, newTpl.id)

      if (activeClassroom && onUpdateClassroomTemplate) {
        onUpdateClassroomTemplate({
          id: newTpl.id,
          fileName: newTpl.fileName,
          uploadedAt: newTpl.uploadedAt,
          rawText: newTpl.rawText,
          sectionsDetected: newTpl.sectionsDetected,
        })
      }

      refreshTeacherTemplates()
      toast.success(`Plantilla "${file.name}" guardada en "Mis Plantillas" y activada para la IA.`)
    } catch (err: any) {
      console.error('Error al subir plantilla:', err)
      toast.error(err?.message || 'Error al procesar el archivo de plantilla.')
    } finally {
      setIsExtracting(false)
      setExtractingFileName('')
    }
  }

  // Activar o desactivar plantilla para la IA
  const handleToggleActiveTemplate = (tpl: TeacherCustomTemplate) => {
    if (tpl.isActive) {
      localCache.setActiveTeacherTemplate(currentUserId, null)
      if (activeClassroom && onUpdateClassroomTemplate) {
        onUpdateClassroomTemplate(undefined)
      }
      toast.info(`Plantilla "${tpl.fileName}" desactivada. La IA usará el formato oficial estándar CNEB.`)
    } else {
      localCache.setActiveTeacherTemplate(currentUserId, tpl.id)
      if (activeClassroom && onUpdateClassroomTemplate) {
        onUpdateClassroomTemplate({
          id: tpl.id,
          fileName: tpl.fileName,
          uploadedAt: tpl.uploadedAt,
          rawText: tpl.rawText,
          sectionsDetected: tpl.sectionsDetected,
        })
      }
      toast.success(`"${tpl.fileName}" fijada como tu plantilla activa. La IA replicará fielmente su estructura de tablas.`)
    }
    refreshTeacherTemplates()
  }

  // Desactivar cualquier plantilla activa y volver a estándar CNEB
  const handleDeactivateAllCustomTemplates = () => {
    localCache.setActiveTeacherTemplate(currentUserId, null)
    if (activeClassroom && onUpdateClassroomTemplate) {
      onUpdateClassroomTemplate(undefined)
    }
    refreshTeacherTemplates()
    toast.info('Plantilla personalizada desactivada. La IA usará los formatos oficiales estándar del CNEB.')
  }

  // Usar plantilla en el chat
  const handleUseCustomInChat = (tpl: TeacherCustomTemplate) => {
    localCache.setActiveTeacherTemplate(currentUserId, tpl.id)
    if (activeClassroom && onUpdateClassroomTemplate) {
      onUpdateClassroomTemplate({
        id: tpl.id,
        fileName: tpl.fileName,
        uploadedAt: tpl.uploadedAt,
        rawText: tpl.rawText,
        sectionsDetected: tpl.sectionsDetected,
      })
    }
    onInsertPrompt(
      `Planifica una sesión de aprendizaje completa aplicando rigurosamente mi plantilla oficial "${tpl.fileName}". Rellena todas sus tablas con el tema: [indica aquí el tema curricular y grado].`
    )
    onClose()
  }

  // Eliminar plantilla
  const handleDeleteTemplate = (tpl: TeacherCustomTemplate, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!window.confirm(`¿Deseas eliminar la plantilla "${tpl.fileName}" de tus plantillas guardadas?`)) return
    localCache.deleteTeacherTemplate(currentUserId, tpl.id)
    if (tpl.isActive && activeClassroom && onUpdateClassroomTemplate) {
      onUpdateClassroomTemplate(undefined)
    }
    refreshTeacherTemplates()
    toast.info(`Plantilla "${tpl.fileName}" eliminada.`)
  }

  const handleCopyPrompt = async (text: string, index: number, e: React.MouseEvent) => {
    e.stopPropagation()
    const ok = await copyTextToClipboard(text)
    if (ok) {
      setCopiedIndex(index)
      toast.success('Plantilla copiada al portapapeles.')
      setTimeout(() => setCopiedIndex(null), 1800)
    } else {
      toast.error('No se pudo copiar al portapapeles en este navegador.')
    }
  }

  const handleSelectCneb = (prompt: string, e?: React.MouseEvent) => {
    e?.stopPropagation()
    if (selectingRef.current) return
    selectingRef.current = true
    onInsertPrompt(prompt)
    onClose()
  }

  if (!isOpen) return null
  if (typeof document === 'undefined') return null

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-md"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="relative w-full max-w-4xl sm:max-w-5xl xl:max-w-6xl max-h-[92vh] flex flex-col rounded-3xl overflow-hidden shadow-[0_24px_80px_rgba(7,23,57,0.22)] bg-white border border-slate-200 text-[#0F172A]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Input de archivo oculto para subir plantilla */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".docx,.pdf,.doc,.txt"
          className="hidden"
          onChange={handleFileUpload}
        />

        {/* Header */}
        <div className="px-6 py-4 sm:py-5 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl overflow-hidden flex-shrink-0 border border-blue-200 shadow-2xs bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
              <BookOpen size={21} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-bold text-[#071739] tracking-tight">
                  PLANTILLAS PEDAGÓGICAS · {activeAgent.name.toUpperCase()}
                </h2>
                <span className="text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200">
                  {activeAgent.badge}
                </span>
                {activeCustomTemplate && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                    <Check size={11} className="stroke-[3]" />
                    Plantilla de Colegio Activa
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Gestiona tus propios formatos de colegio o usa las plantillas oficiales del CNEB.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-[#071739] hover:bg-slate-200/70 transition-colors cursor-pointer"
            title="Cerrar (Esc)"
          >
            <X size={18} />
          </button>
        </div>

        {/* Selector de Pestañas: 1. Mis Plantillas (Primero) | 2. Plantillas Oficiales CNEB */}
        <div className="flex items-center px-6 pt-3.5 border-b border-slate-200 bg-white gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('custom')}
            className={`pb-3 px-4 text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === 'custom'
                ? 'border-[#1D4ED8] text-[#1D4ED8]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FolderCheck size={16} />
            <span>Mis Plantillas</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-bold transition-colors ${
                activeTab === 'custom' ? 'bg-[#1D4ED8] text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {teacherTemplates.length}
            </span>
            {activeCustomTemplate && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-semibold">
                <Check size={10} />
                Activa
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cneb')}
            className={`pb-3 px-4 text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === 'cneb'
                ? 'border-[#1D4ED8] text-[#1D4ED8]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BookOpen size={16} />
            <span>Plantillas Oficiales CNEB</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-slate-100 text-slate-600">
              {rawTemplates.length.toLocaleString('es-PE')}
            </span>
          </button>
        </div>

        {/* Barra de búsqueda contextual */}
        <div className="px-6 py-3 border-b border-slate-200 bg-white flex-shrink-0">
          <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 focus-within:border-[#2563EB] focus-within:bg-white transition-all">
            <Search size={16} className="text-slate-400 flex-shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'custom'
                  ? 'Buscar en tus plantillas subidas (por nombre de archivo o secciones)...'
                  : `Buscar entre las plantillas de ${activeAgent.name} (ej. sesión de aprendizaje, rúbrica, ficha)...`
              }
              className="w-full bg-transparent text-xs sm:text-sm text-[#0F172A] placeholder:text-slate-400 outline-none font-normal"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-slate-400 hover:text-[#071739] text-xs px-1 cursor-pointer"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Contenido de la Pestaña Activa */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 bg-[#F8FAFC]/60">
          {/* ============================================================== */}
          {/* TAB 1: MIS PLANTILLAS DEL DOCENTE                              */}
          {/* ============================================================== */}
          {activeTab === 'custom' && (
            <div className="space-y-4">
              {/* Callout de acción y directiva de rellenado */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[#EFF6FF]/70 border border-blue-200">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center flex-shrink-0 mt-0.5 shadow-2xs">
                    <Sparkles size={17} />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#071739]">
                      Tus Formatos Oficiales de Sesión o Ficha
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Sube tu modelo institucional en Word (.docx) o PDF. Al tener una plantilla seleccionada, la IA clonará exactamente tus tablas, membretes y momentos didácticos sin distorsionar el formato.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
                  {activeCustomTemplate && (
                    <button
                      type="button"
                      onClick={handleDeactivateAllCustomTemplates}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
                      title="Desactivar plantilla y usar el formato estándar CNEB"
                    >
                      Usar CNEB estándar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isExtracting}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-2xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-95 disabled:opacity-50"
                  >
                    <Upload size={14} />
                    <span>{isExtracting ? 'Procesando...' : 'Subir mi Plantilla'}</span>
                  </button>
                </div>
              </div>

              {/* Indicador de procesamiento al subir archivo */}
              {isExtracting && (
                <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 flex items-center gap-3">
                  <div className="w-5 h-5 border-2 border-[#1D4ED8] border-t-transparent rounded-full animate-spin flex-shrink-0" />
                  <div className="text-xs text-[#071739]">
                    <span className="font-bold">Extrayendo estructura de tablas de:</span> {extractingFileName}...
                  </div>
                </div>
              )}

              {/* Estado vacío: Sin plantillas aún */}
              {filteredCustomTemplates.length === 0 && !isExtracting ? (
                <div className="text-center py-12 px-4 rounded-3xl border-2 border-dashed border-slate-200 bg-white">
                  <div className="w-14 h-14 rounded-2xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center mx-auto mb-3 shadow-2xs border border-blue-100">
                    <FolderCheck size={28} />
                  </div>
                  <h4 className="text-sm sm:text-base font-bold text-[#071739]">
                    Aún no tienes plantillas personalizadas subidas
                  </h4>
                  <p className="text-xs text-slate-600 max-w-md mx-auto mt-1 leading-relaxed">
                    ¿Tu colegio o UGEL te exige un modelo específico con tabla de desarrollo (| M | Actividades | T |) o membrete propio? Sube tu archivo (.docx o .pdf) y la IA lo rellenará con exactitud.
                  </p>

                  <div className="mt-5 flex items-center justify-center gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-2xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
                    >
                      <Upload size={15} />
                      <span>Subir Formato de mi Colegio (.docx, .pdf)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('cneb')}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                    >
                      Explorar Plantillas Oficiales CNEB →
                    </button>
                  </div>
                </div>
              ) : (
                /* Grid de Plantillas del Docente */
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {filteredCustomTemplates.map((tpl) => {
                    const isDocx = tpl.fileName.toLowerCase().endsWith('.docx') || tpl.fileName.toLowerCase().endsWith('.doc')
                    return (
                      <div
                        key={tpl.id}
                        className={`group rounded-2xl p-4 transition-all flex flex-col justify-between gap-3 shadow-2xs border ${
                          tpl.isActive
                            ? 'bg-emerald-500/[0.04] border-emerald-500 ring-2 ring-emerald-500/20'
                            : 'bg-white border-slate-200 hover:border-[#2563EB] hover:bg-[#EFF6FF]/20'
                        }`}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-xs font-bold ${
                                  isDocx
                                    ? 'bg-blue-100 text-blue-700 border border-blue-200'
                                    : 'bg-rose-100 text-rose-700 border border-rose-200'
                                }`}
                              >
                                {isDocx ? 'DOC' : 'PDF'}
                              </div>
                              <div className="min-w-0">
                                <h4 className="text-xs sm:text-sm font-bold text-[#071739] truncate" title={tpl.fileName}>
                                  {tpl.name}
                                </h4>
                                <div className="text-[11px] text-slate-500 truncate" title={tpl.fileName}>
                                  {tpl.fileName}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => handleDeleteTemplate(tpl, e)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer flex-shrink-0"
                              title="Eliminar plantilla"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>

                          {/* Secciones detectadas en la plantilla */}
                          {tpl.sectionsDetected && tpl.sectionsDetected.length > 0 && (
                            <div className="space-y-1">
                              <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                                Secciones y tablas identificadas:
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {tpl.sectionsDetected.slice(0, 4).map((sec, sIdx) => (
                                  <span
                                    key={sIdx}
                                    className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-medium truncate max-w-[220px]"
                                    title={sec}
                                  >
                                    {sec}
                                  </span>
                                ))}
                                {tpl.sectionsDetected.length > 4 && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded text-slate-500 font-medium">
                                    +{tpl.sectionsDetected.length - 4} más
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Botones de acción de la tarjeta */}
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => setPreviewTemplate(tpl)}
                            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer flex items-center gap-1.5"
                          >
                            <Eye size={13} />
                            <span>Ver estructura</span>
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleActiveTemplate(tpl)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                                tpl.isActive
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs'
                                  : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                              }`}
                            >
                              <Check size={13} className={tpl.isActive ? 'text-white' : 'text-slate-400'} />
                              <span>{tpl.isActive ? 'Activa para la IA' : 'Seleccionar'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleUseCustomInChat(tpl)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-2xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
                            >
                              <span>Usar en chat</span>
                              <ArrowRight size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: PLANTILLAS OFICIALES CNEB POR ESPECIALISTA              */}
          {/* ============================================================== */}
          {activeTab === 'cneb' && (
            <div className="space-y-3.5">
              {/* Filtros rápidos: Nivel + Área CNEB */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {['Todos', 'Inicial', 'Primaria', 'Secundaria'].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setSelectedLevel(lvl)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer border ${
                        selectedLevel === lvl
                          ? 'bg-[#071739] text-white border-[#071739]'
                          : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {lvl === 'Todos' ? 'Todos los niveles' : lvl}
                    </button>
                  ))}
                </div>

                <select
                  value={selectedArea}
                  onChange={(e) => setSelectedArea(e.target.value)}
                  aria-label="Filtrar por área curricular"
                  className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-white border border-slate-200 text-[#071739] outline-none focus:border-[#1D4ED8] cursor-pointer"
                >
                  {templateAreas.map((ar) => (
                    <option key={ar} value={ar}>
                      {ar === 'Todas' ? 'Todas las áreas CNEB' : ar}
                    </option>
                  ))}
                </select>
              </div>

              {templateCategories.length > 2 && (
                <div className="flex items-center gap-1.5 flex-wrap pb-1">
                  {templateCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer border ${
                        selectedCategory === cat
                          ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs'
                          : 'bg-slate-50 hover:bg-[#EFF6FF] text-slate-600 hover:text-[#1D4ED8] border-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}

              {filteredCnebTemplates.length === 0 ? (
                <div className="text-center py-16 px-4">
                  <FileText size={36} className="mx-auto text-slate-300 mb-2" />
                  <p className="text-sm font-semibold text-[#071739]">No se encontraron plantillas oficiales</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Prueba cambiando los filtros o consulta al especialista directamente en el chat.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                    {visibleCnebTemplates.map((tpl, idx) => {
                      const TplIcon = tpl.icon
                      const isCopied = copiedIndex === idx
                      return (
                        <div
                          key={tpl.label + idx}
                          onClick={() => handleSelectCneb(tpl.prompt)}
                          className="group rounded-2xl p-4 transition-all cursor-pointer flex flex-col justify-between gap-3 bg-white border border-slate-200 hover:border-[#2563EB] hover:bg-[#EFF6FF]/30 shadow-2xs"
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8]">
                              <TplIcon size={17} />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap mb-1">
                                <h3 className="text-xs sm:text-sm font-bold text-[#071739] group-hover:text-[#1D4ED8] transition-colors leading-snug">
                                  {tpl.label}
                                </h3>
                                {tpl.category && (
                                  <span className="text-[9px] px-2 py-0.5 rounded font-semibold bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200">
                                    {tpl.category}
                                  </span>
                                )}
                                {tpl.area && tpl.area !== 'Especialidad Activa' && (
                                  <span className="text-[9px] px-2 py-0.5 rounded font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                    {tpl.area}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                                {tpl.prompt}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 w-full justify-end flex-shrink-0 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={(e) => handleCopyPrompt(tpl.prompt, idx, e)}
                              className="px-3 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 cursor-pointer"
                              title="Copiar prompt al portapapeles"
                            >
                              {isCopied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                              <span>{isCopied ? 'Copiado' : 'Copiar'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => handleSelectCneb(tpl.prompt, e)}
                              className="px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-2xs cursor-pointer"
                            >
                              <span>Usar en chat</span>
                              <ArrowRight size={13} />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {visibleCount < filteredCnebTemplates.length && (
                    <div className="flex justify-center pt-2">
                      <button
                        type="button"
                        onClick={() => setVisibleCount((prev) => prev + 30)}
                        className="px-5 py-2.5 rounded-xl text-xs font-bold bg-white hover:bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200 shadow-2xs transition-all cursor-pointer"
                      >
                        Mostrar 30 más (mostrando {visibleCnebTemplates.length} de {filteredCnebTemplates.length.toLocaleString('es-PE')})
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-[#F8FAFC] flex items-center justify-between text-xs flex-shrink-0">
          <span className="text-slate-600 inline-flex items-center gap-1.5">
            <Lightbulb size={14} className="text-[#1D4ED8] flex-shrink-0" />
            <span>
              {activeTab === 'custom'
                ? 'Las plantillas marcadas como "Activas" serán clonadas fielmente en cada nueva sesión que solicites.'
                : `Haz clic en cualquier plantilla oficial para cargarla en el chat con ${activeAgent.name}.`}
            </span>
          </span>
          <span className="text-slate-500 text-[11px] font-medium">
            {activeTab === 'custom'
              ? `${teacherTemplates.length} plantilla${teacherTemplates.length === 1 ? '' : 's'} de docente`
              : `${filteredCnebTemplates.length.toLocaleString('es-PE')} plantilla${filteredCnebTemplates.length === 1 ? '' : 's'}`}
          </span>
        </div>

        {/* Modal interno de previsualización de estructura de plantilla del docente */}
        {previewTemplate && (
          <div
            className="absolute inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setPreviewTemplate(null)}
          >
            <div
              className="bg-white rounded-2xl max-w-2xl w-full max-h-[85%] flex flex-col overflow-hidden shadow-2xl border border-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-[#071739] truncate">
                    Estructura: {previewTemplate.fileName}
                  </h4>
                  <div className="text-[11px] text-slate-500">
                    Vista previa de tablas y secciones extraídas por el motor
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewTemplate(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-4 flex-1 overflow-y-auto space-y-3 bg-slate-50/50">
                {previewTemplate.sectionsDetected && previewTemplate.sectionsDetected.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                      Encabezados y tablas detectadas:
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {previewTemplate.sectionsDetected.map((s, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 font-semibold"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                    Contenido base de la plantilla:
                  </div>
                  <pre className="text-xs p-3 rounded-xl bg-white border border-slate-200 text-slate-700 whitespace-pre-wrap font-mono leading-relaxed max-h-80 overflow-y-auto">
                    {previewTemplate.rawText}
                  </pre>
                </div>
              </div>

              <div className="px-5 py-3 border-t border-slate-200 bg-[#F8FAFC] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleToggleActiveTemplate(previewTemplate)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    previewTemplate.isActive
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Check size={13} />
                  <span>{previewTemplate.isActive ? '✓ Plantilla Activa' : 'Activar como mi plantilla'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleUseCustomInChat(previewTemplate)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <span>Usar en chat</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </div>,
    document.body
  )
}
