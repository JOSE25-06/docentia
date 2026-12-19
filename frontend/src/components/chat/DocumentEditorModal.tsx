import React, { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X, FileText, Download, FileDown, Check, Sliders, Eye, School,
  User, Calendar, BookOpen, Layers, Lightbulb
} from 'lucide-react'
import { SafeMarkdown as ReactMarkdown } from '@/components/SafeMarkdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import SvgDiagramViewer from '@/components/chat/SvgDiagramViewer'
import MermaidViewer from '@/components/chat/MermaidViewer'
import ChartRenderer from '@/components/chat/ChartRenderer'
import { resolveAssetUrl } from '@/lib/api'
import { sanitizePedagogicalBlanks } from '@/lib/exportDoc'
import { remarkHtmlBreaks } from '@/lib/markdownPlugins'

export interface DocumentEditorModalProps {
  isOpen: boolean
  onClose: () => void
  initialDoc: {
    title: string
    type: string
    content: string
  }
  onSave: (updatedDoc: { title: string; type: string; content: string }) => void
  onDownloadWord: (title: string, content: string) => void
  onDownloadPdf: (title: string, content: string) => void
}

export function formatPeruvianDate(isoDateStr: string): string {
  if (!isoDateStr) return ''
  const parts = isoDateStr.split('-')
  if (parts.length !== 3) return isoDateStr
  const year = parseInt(parts[0], 10)
  const month = parseInt(parts[1], 10) - 1
  const day = parseInt(parts[2], 10)
  const months = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ]
  if (isNaN(year) || isNaN(month) || isNaN(day) || month < 0 || month > 11) return isoDateStr
  return `${day} de ${months[month]} de ${year}`
}

export function parseSpanishDateToIso(spanishDate: string): string {
  if (!spanishDate) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(spanishDate.trim())) return spanishDate.trim()

  const months: Record<string, string> = {
    enero: '01', febrero: '02', marzo: '03', abril: '04', mayo: '05', junio: '06',
    julio: '07', agosto: '08', setiembre: '09', septiembre: '09', octubre: '10', noviembre: '11', diciembre: '12'
  }

  const match = spanishDate.match(/(\d{1,2})\s+de\s+([a-zA-ZáéíóúÁÉÍÓÚ]+)(?:\s+de)?\s+(\d{4})/i)
  if (match) {
    const day = match[1].padStart(2, '0')
    const monthName = match[2].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    const month = months[monthName] || '01'
    const year = match[3]
    return `${year}-${month}-${day}`
  }

  const slashMatch = spanishDate.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (slashMatch) {
    const day = slashMatch[1].padStart(2, '0')
    const month = slashMatch[2].padStart(2, '0')
    const year = slashMatch[3]
    return `${year}-${month}-${day}`
  }

  return ''
}

export function parseDocumentFields(text: string) {
  const getMatch = (labelPattern: string) => {
    const regex = new RegExp(
      `(?:^|\\n|\\|)\\s*\\*{0,2}(?:${labelPattern})\\*{0,2}(?:\\s*[:：]?\\s*\\*{0,2}\\s*\\|\\s*\\*{0,2}|\\s*[:：]\\s*\\*{0,2})([^\\n\\r|]+)`,
      'i'
    )
    const m = text.match(regex)
    if (!m || !m[1]) return ''
    const val = m[1].replace(/^\*+|\*+$/g, '').trim()
    return (val === '—' || val === '-' || val === '--' || val === '— —') ? '' : val
  }

  const rawTitle = getMatch('T[íi]tulo(?:\\s+de\\s+la\\s+Sesi[óo]n)?')
    .replace(/^["']|["']$/g, '')
    .trim()

  return {
    firmName: getMatch('Instituci[óo]n\\s+Educativa|I\\.?E\\.?|Colegio'),
    attorneyName: getMatch('Docente(?:\\s+Responsable)?|Profesor(?:a|\\(a\\))?'),
    cal: getMatch('DRE(?:\\s*\\/|\\s+Y\\s+)?UGEL|UGEL|DRE'),
    sinoe: getMatch('Grado(?:\\s+y\\s+Secci[óo]n)?|Nivel(?:\\s+y\\s+Grado)?|A[ñn]o\\s+y\\s+aula'),
    area: getMatch('[ÁA]rea(?:\\s+Curricular)?'),
    date: getMatch('Fecha(?:\\s+de\\s+Aplicaci[óo]n)?'),
    title: rawTitle,
  }
}

export function applyDocumentFields(text: string, fields: {
  firmName?: string
  attorneyName?: string
  cal?: string
  sinoe?: string
  area?: string
  date?: string
  title?: string
}) {
  let updated = text
  const replaceField = (labelPattern: string, value?: string) => {
    if (!value) return
    const regex = new RegExp(
      `((?:^|\\n|\\|)\\s*\\*{0,2}(?:${labelPattern})\\*{0,2}(?:\\s*[:：]?\\s*\\*{0,2}\\s*\\|\\s*\\*{0,2}|\\s*[:：]\\s*\\*{0,2}))([^\\n\\r|]+?)(\\*{0,2})(?=\\s*(?:\\||\\r|\\n|$))`,
      'gi'
    )
    updated = updated.replace(regex, `$1${value}$3`)
  }

  replaceField('Instituci[óo]n\\s+Educativa|I\\.?E\\.?|Colegio', fields.firmName)
  replaceField('Docente(?:\\s+Responsable)?|Profesor(?:a|\\(a\\))?', fields.attorneyName)
  replaceField('DRE(?:\\s*\\/|\\s+Y\\s+)?UGEL|UGEL|DRE', fields.cal)
  replaceField('Grado(?:\\s+y\\s+Secci[óo]n)?|Nivel(?:\\s+y\\s+Grado)?|A[ñn]o\\s+y\\s+aula', fields.sinoe)
  replaceField('[ÁA]rea(?:\\s+Curricular)?', fields.area)
  replaceField('Fecha(?:\\s+de\\s+Aplicaci[óo]n)?', fields.date)

  if (fields.title) {
    updated = updated.replace(
      /((?:^|\n|\|)\s*\*{0,2}T[íi]tulo(?:\s+de\s+la\s+Sesi[óo]n)?\*{0,2}(?:\s*[:：]?\s*\*{0,2}\s*\|\s*\*{0,2}|\s*[:：]\s*\*{0,2})["']?)([^"'\n\r|]+)(["']?\*{0,2})/gi,
      `$1${fields.title}$3`
    )
  }
  return updated
}

export default function DocumentEditorModal({
  isOpen,
  onClose,
  initialDoc,
  onSave,
  onDownloadWord,
  onDownloadPdf,
}: DocumentEditorModalProps) {
  const [activeTab, setActiveTab] = useState<'quick' | 'full' | 'preview'>('quick')
  const [content, setContent] = useState(initialDoc.content)
  const [title, setTitle] = useState(initialDoc.title)
  const [savedSuccess, setSavedSuccess] = useState(false)

  // Campos rápidos del membrete
  const [firmName, setFirmName] = useState('')
  const [attorneyName, setAttorneyName] = useState('')
  const [cal, setCal] = useState('')
  const [sinoe, setSinoe] = useState('')
  const [area, setArea] = useState('')
  const [date, setDate] = useState('')
  const hiddenDateRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isOpen) {
      setContent(initialDoc.content)
      setTitle(initialDoc.title)
      setSavedSuccess(false)

      const parsed = parseDocumentFields(initialDoc.content)
      setFirmName(parsed.firmName || '')
      setAttorneyName(parsed.attorneyName || '')
      setCal(parsed.cal || '')
      setSinoe(parsed.sinoe || '')
      setArea(parsed.area || '')
      setDate(parsed.date || '')
    }
  }, [isOpen, initialDoc])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleApplyQuickFields = () => {
    const updated = applyDocumentFields(content, {
      firmName,
      attorneyName,
      cal,
      sinoe,
      area,
      date,
      title,
    })
    setContent(updated)
    return updated
  }

  const handleSave = () => {
    const finalContent = activeTab === 'quick' ? handleApplyQuickFields() : content
    onSave({
      title: title.trim() || initialDoc.title,
      type: initialDoc.type,
      content: finalContent,
    })
    setSavedSuccess(true)
    setTimeout(() => {
      setSavedSuccess(false)
      onClose()
    }, 900)
  }

  const handleDirectWord = () => {
    const finalContent = activeTab === 'quick' ? handleApplyQuickFields() : content
    onSave({
      title: title.trim() || initialDoc.title,
      type: initialDoc.type,
      content: finalContent,
    })
    onDownloadWord(title.trim() || initialDoc.title, finalContent)
    onClose()
  }

  const handleDirectPdf = () => {
    const finalContent = activeTab === 'quick' ? handleApplyQuickFields() : content
    onSave({
      title: title.trim() || initialDoc.title,
      type: initialDoc.type,
      content: finalContent,
    })
    onDownloadPdf(title.trim() || initialDoc.title, finalContent)
    onClose()
  }

  if (!isOpen || typeof document === 'undefined') return null

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-md overflow-hidden">
      {/* Clic en el fondo oscuro difuminado para cerrar */}
      <div
        className="absolute inset-0 cursor-pointer"
        onClick={onClose}
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.2 }}
        className="bg-white rounded-3xl shadow-[0_24px_80px_rgba(7,23,57,0.22)] border border-slate-200 text-[#0F172A] w-full max-w-5xl xl:max-w-6xl max-h-[94vh] flex flex-col overflow-hidden relative z-10"
        onClick={(e) => e.stopPropagation()}
      >
          {/* Header */}
          <div className="px-5 py-4 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                <FileText size={20} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-bold text-[#071739] truncate">
                    Personalizar Documento antes de Descargar
                  </h3>
                  <span className="text-[9px] uppercase font-extrabold px-2 py-0.5 rounded bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8]">
                    {initialDoc.type || 'DOCUMENTO CNEB'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate">
                  Edita datos de tu colegio, aula o contenido. Word y PDF se descargarán con tus cambios aplicados.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-[#071739] hover:bg-slate-200/70 transition-colors cursor-pointer"
              aria-label="Cerrar editor de documento"
              title="Cerrar (Esc)"
            >
              <X size={18} />
            </button>
          </div>

          {/* Selector de Pestañas */}
          <div className="flex items-center px-5 pt-3 border-b border-slate-200 bg-[#F8FAFC] gap-2 overflow-x-auto">
            <button
              onClick={() => {
                if (activeTab === 'quick') handleApplyQuickFields()
                setActiveTab('quick')
              }}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'quick'
                  ? 'border-[#1D4ED8] text-[#1D4ED8]'
                  : 'border-transparent text-slate-500 hover:text-[#071739]'
              }`}
            >
              <Sliders size={14} />
              <span>Datos Rápidos (Membrete)</span>
            </button>

            <button
              onClick={() => {
                if (activeTab === 'quick') handleApplyQuickFields()
                setActiveTab('full')
              }}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'full'
                  ? 'border-[#1D4ED8] text-[#1D4ED8]'
                  : 'border-transparent text-slate-500 hover:text-[#071739]'
              }`}
            >
              <FileText size={14} />
              <span>Editor de Texto Completo</span>
            </button>

            <button
              onClick={() => {
                if (activeTab === 'quick') handleApplyQuickFields()
                setActiveTab('preview')
              }}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'preview'
                  ? 'border-[#1D4ED8] text-[#1D4ED8]'
                  : 'border-transparent text-slate-500 hover:text-[#071739]'
              }`}
            >
              <Eye size={14} />
              <span>Vista Previa A4</span>
            </button>
          </div>

          {/* Cuerpo del Modal */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-7 bg-white">
            {activeTab === 'quick' && (
              <div className="space-y-5 max-w-3xl sm:max-w-4xl mx-auto">
                <div className="p-3 rounded-xl bg-[#EFF6FF] border border-blue-200 text-xs text-[#1E3A8A] leading-relaxed flex items-start gap-2">
                  <Lightbulb size={15} className="text-[#1D4ED8] flex-shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#071739]">Modo Rápido:</strong> Corrige los nombres o la institución de tu plantilla en estos campos. Se actualizarán en el documento oficial automáticamente.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#071739] mb-1 flex items-center gap-1.5">
                      <BookOpen size={13} className="text-[#1D4ED8]" />
                      Título de la Sesión / Documento:
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ej: Teorema de Pitágoras y el Cálculo de Distancias"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#2563EB] font-medium text-[#0F172A] placeholder:text-slate-400 shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#071739] mb-1 flex items-center gap-1.5">
                      <School size={13} className="text-[#1D4ED8]" />
                      Institución Educativa (I.E.):
                    </label>
                    <input
                      type="text"
                      value={firmName}
                      onChange={(e) => setFirmName(e.target.value)}
                      placeholder="Ej: I.E. República del Perú"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#2563EB] text-[#0F172A] placeholder:text-slate-400 shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#071739] mb-1 flex items-center gap-1.5">
                      <User size={13} className="text-[#1D4ED8]" />
                      Nombre del Docente Responsable:
                    </label>
                    <input
                      type="text"
                      value={attorneyName}
                      onChange={(e) => setAttorneyName(e.target.value)}
                      placeholder="Ej: Prof. Valentino"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#2563EB] text-[#0F172A] placeholder:text-slate-400 shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#071739] mb-1 flex items-center gap-1.5">
                      <Layers size={13} className="text-[#1D4ED8]" />
                      DRE / UGEL:
                    </label>
                    <input
                      type="text"
                      value={cal}
                      onChange={(e) => setCal(e.target.value)}
                      placeholder="Ej: UGEL Sullana / DRE Piura"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#2563EB] text-[#0F172A] placeholder:text-slate-400 shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#071739] mb-1 flex items-center gap-1.5">
                      <Layers size={13} className="text-[#1D4ED8]" />
                      Grado y Sección:
                    </label>
                    <input
                      type="text"
                      value={sinoe}
                      onChange={(e) => setSinoe(e.target.value)}
                      placeholder="Ej: 2° 'A' - Secundaria"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#2563EB] text-[#0F172A] placeholder:text-slate-400 shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#071739] mb-1 flex items-center gap-1.5">
                      <BookOpen size={13} className="text-[#1D4ED8]" />
                      Área Curricular:
                    </label>
                    <input
                      type="text"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder="Ej: Comunicación / Matemática"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#2563EB] text-[#0F172A] placeholder:text-slate-400 shadow-2xs"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-[#071739] flex items-center gap-1.5">
                        <Calendar size={13} className="text-[#1D4ED8]" />
                        Fecha de Aplicación:
                      </label>
                      <span className="text-[10px] text-slate-500 inline-flex items-center gap-1">
                        Clic en <Calendar size={11} className="text-[#1D4ED8]" /> para elegir
                      </span>
                    </div>

                    <div className="relative flex items-center">
                      <input
                        type="text"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        placeholder="Ej: 29 de octubre de 2026"
                        className="w-full pl-3 pr-10 py-2 text-xs rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#2563EB] text-[#0F172A] placeholder:text-slate-400 shadow-2xs font-medium"
                      />

                      {/* Botón interactivo que despliega el calendario nativo del navegador */}
                      <button
                        type="button"
                        onClick={() => {
                          try {
                            hiddenDateRef.current?.showPicker?.()
                          } catch {
                            hiddenDateRef.current?.focus()
                          }
                        }}
                        className="absolute right-2 p-1 text-[#1D4ED8] hover:bg-[#EFF6FF] rounded-lg transition-colors cursor-pointer"
                        title="Abrir calendario interactivo"
                      >
                        <Calendar size={16} />
                      </button>

                      {/* Input date oculto para activar el calendario popover del sistema */}
                      <input
                        ref={hiddenDateRef}
                        type="date"
                        value={parseSpanishDateToIso(date)}
                        onChange={(e) => {
                          if (e.target.value) {
                            setDate(formatPeruvianDate(e.target.value))
                          }
                        }}
                        className="absolute right-0 top-0 w-8 h-full opacity-0 pointer-events-none"
                        tabIndex={-1}
                      />
                    </div>

                    {/* Accesos rápidos de fecha pedagógica */}
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const today = new Date().toISOString().split('T')[0]
                          setDate(formatPeruvianDate(today))
                        }}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white hover:bg-[#EFF6FF] hover:text-[#1D4ED8] text-slate-600 transition-colors cursor-pointer border border-slate-200"
                      >
                        Hoy
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const tomorrow = new Date()
                          tomorrow.setDate(tomorrow.getDate() + 1)
                          setDate(formatPeruvianDate(tomorrow.toISOString().split('T')[0]))
                        }}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white hover:bg-[#EFF6FF] hover:text-[#1D4ED8] text-slate-600 transition-colors cursor-pointer border border-slate-200"
                      >
                        Mañana
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          try {
                            hiddenDateRef.current?.showPicker?.()
                          } catch {
                            hiddenDateRef.current?.focus()
                          }
                        }}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE] transition-colors cursor-pointer border border-blue-200 flex items-center gap-1"
                      >
                        <Calendar size={10} />
                        <span>Elegir en Calendario</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'full' && (
              <div className="h-full flex flex-col">
                <label className="block text-xs font-bold text-[#071739] mb-1.5">
                  Texto Completo de la Sesión / Ficha (puedes modificar preguntas, tiempos o actividades):
                </label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full h-96 p-3.5 text-xs font-mono leading-relaxed rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#2563EB] text-[#0F172A] resize-y shadow-2xs"
                  placeholder="Contenido pedagógico de la sesión..."
                />
              </div>
            )}

            {activeTab === 'preview' && (
              <div className="max-w-4xl xl:max-w-5xl mx-auto bg-white p-6 sm:p-10 rounded-2xl shadow-sm border border-slate-200">
                <div className="border-b border-slate-200 pb-3 mb-4 text-center">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 uppercase tracking-wide">
                    {title || initialDoc.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">Formato de Visualización Previa A4</p>
                </div>

                <div className="prose prose-sm max-w-none text-slate-800 leading-relaxed">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm, remarkMath, remarkHtmlBreaks]}
                    rehypePlugins={[rehypeKatex]}
                    components={{
                      table: ({ children }) => (
                        <div className="overflow-x-auto my-3 rounded-lg border border-slate-300">
                          <table className="min-w-full divide-y divide-slate-300 text-xs">{children}</table>
                        </div>
                      ),
                      thead: ({ children }) => <thead className="bg-[#EBF3FA] text-slate-900 font-bold">{children}</thead>,
                      th: ({ children }) => <th className="px-3 py-2 text-left border border-slate-300 font-bold">{children}</th>,
                      td: ({ children }) => <td className="px-3 py-2 text-left border border-slate-200">{children}</td>,
                      img: ({ src, alt }: any) => (
                        <div className="my-3 text-center">
                          <img src={resolveAssetUrl(src || '')} alt={alt} className="max-h-72 mx-auto rounded-lg border border-slate-200 shadow-xs object-contain" />
                          {alt && <p className="text-[11px] text-slate-500 italic mt-1">{alt}</p>}
                        </div>
                      ),
                      code: ({ inline, className, children, ...props }: any) => {
                        const match = /language-(\w+)/.exec(className || '')
                        const lang = match ? match[1].toLowerCase() : ''
                        const codeContent = String(children).replace(/\n$/, '')
                        if (!inline && (lang === 'svg' || codeContent.trim().startsWith('<svg'))) {
                          return <SvgDiagramViewer svgContent={codeContent} />
                        }
                        if (!inline && lang === 'mermaid') {
                          return <MermaidViewer chart={codeContent} />
                        }
                        if (!inline && lang === 'chart') {
                          return <ChartRenderer jsonContent={codeContent} />
                        }
                        return (
                          <code className={className} {...props}>
                            {children}
                          </code>
                        )
                      },
                    }}
                  >
                    {sanitizePedagogicalBlanks(content)}
                  </ReactMarkdown>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 border-t border-slate-200 bg-[#F8FAFC] flex flex-col sm:flex-row items-center justify-between gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors w-full sm:w-auto cursor-pointer"
            >
              Cancelar
            </button>

            <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto justify-end">
              <button
                onClick={handleSave}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-50 border border-slate-200 hover:border-[#2563EB] text-[#071739] shadow-2xs transition-all cursor-pointer"
              >
                {savedSuccess ? <Check size={14} className="text-emerald-600" /> : <Check size={14} className="text-[#1D4ED8]" />}
                <span>{savedSuccess ? '¡Guardado!' : 'Guardar Cambios'}</span>
              </button>

              <button
                onClick={handleDirectWord}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-xs transition-all cursor-pointer"
                title="Descargar Microsoft Word (.docx) con los datos editados"
              >
                <FileDown size={14} />
                <span>Descargar Word (.docx)</span>
              </button>

              <button
                onClick={handleDirectPdf}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs transition-all cursor-pointer"
                title="Descargar PDF (.pdf) con los datos editados"
              >
                <Download size={14} />
                <span>Descargar PDF (.pdf)</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>,
      document.body
    )
  }

