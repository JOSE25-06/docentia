import React, { useState, useMemo, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import {
  FolderOpen,
  FolderPlus,
  Plus,
  FileText,
  Clock,
  ChevronDown,
  ChevronUp,
  Download,
  Trash2,
  MessageSquare,
  Layers,
  School,
  FileCheck,
  ClipboardList,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  X,
  Search,
  Sparkles,
  Calendar,
  Share2,
  Loader2,
  Upload,
  Eye,
  BookmarkCheck,
  Target,
} from 'lucide-react'
import { useClassroom, BIMESTERS, TRIMESTERS, CNEB_AREAS_LIST, sortClassrooms } from '@/context/ClassroomContext'
import { api } from '@/lib/api'
import { createClassroomSessionTemplate } from '@/lib/sessionTemplate'
import { AGENTS, getAgent } from '@/lib/agents'
import { downloadWordDoc, downloadPdfDoc } from '@/lib/exportDoc'
import { getCnebAreaCompetencies, CNEB_ENFOQUES_TRANSVERSALES } from '@/lib/cnebCurriculum'
import ConfirmModal from '@/components/ui/ConfirmModal'
import CustomSelect from '@/components/ui/CustomSelect'
import { useAuth } from '@/context/AuthContext'
import { toast } from 'sonner'
import type { BimesterId, PedagogicalSessionItem, PedagogicalUnit, Classroom } from '@/types'
import type { CachedConversationItem } from '@/lib/localCache'

interface ClassroomPortfolioViewProps {
  onOpenChatWithPrompt?: (agentId: string, promptText: string, autoSend?: boolean) => void
  onOpenConversation?: (conversationId: string) => void
  onDeleteConversation?: (conversationId: string) => void
  conversations?: CachedConversationItem[]
  onBackToAssistant?: () => void
  initialView?: 'grid' | 'detail'
}

export default function ClassroomPortfolioView({
  onOpenChatWithPrompt,
  onOpenConversation,
  onDeleteConversation,
  conversations = [],
  onBackToAssistant,
  initialView = 'grid',
}: ClassroomPortfolioViewProps = {}) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const {
    classrooms,
    activeClassroom,
    setActiveClassroomId,
    updateClassroom,
    activePeriod,
    periodRegime,
    setPeriodRegime,
    deleteClassroom,
    getUnitsForClassroom,
    getSessionsForUnit,
    addUnit,
    addSession,
    deleteUnit,
    deleteSession,
    emptyClassroomFolders,
    units,
    sessions,
    openSelector,
  } = useClassroom()

  const [viewMode, setViewMode] = useState<'grid' | 'detail'>(initialView)
  const [classroomToDelete, setClassroomToDelete] = useState<Classroom | null>(null)
  const [confirmTarget, setConfirmTarget] = useState<{ kind: 'unit' | 'session' | 'folder' | 'conversation'; id: string; title: string } | null>(null)

  const activePeriodsList = useMemo(() => {
    return periodRegime === 'trimestral' ? TRIMESTERS : BIMESTERS
  }, [periodRegime])

  const [selectedBimester, setSelectedBimester] = useState<BimesterId | 'ALL'>('ALL')
  const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (activePeriod === 'LIBRE') {
      setSelectedBimester('ALL')
    }
  }, [activePeriod])

  // Salones ordenados según jerarquía pedagógica: Aula Activa #1 arriba, luego Secundaria, Grado y Sección
  const sortedClassrooms = useMemo(() => {
    return sortClassrooms(classrooms, activeClassroom.id)
  }, [classrooms, activeClassroom.id])

  // Buscador y filtros de recursos en Carpeta Docente
  const [searchQuery, setSearchQuery] = useState('')
  const [filterArea, setFilterArea] = useState('ALL')
  const [filterType, setFilterType] = useState('ALL')

  // Modal create unit (Modo IA CNEB + Manual)
  const [createUnitOpen, setCreateUnitOpen] = useState(false)
  const [unitCreateTab, setUnitCreateTab] = useState<'ai' | 'manual'>('ai')
  const [unitModalBimester, setUnitModalBimester] = useState<BimesterId>(() =>
    periodRegime === 'trimestral' ? 'T1' : 'B1'
  )
  const [isUnidadZero, setIsUnidadZero] = useState(false)

  useEffect(() => {
    if (!createUnitOpen) return
    if (selectedBimester !== 'ALL') {
      setUnitModalBimester(selectedBimester)
    } else if (activePeriod !== 'LIBRE' && activePeriod !== 'TRIMESTRAL') {
      setUnitModalBimester(activePeriod as BimesterId)
    } else {
      setUnitModalBimester(periodRegime === 'trimestral' ? 'T1' : 'B1')
    }
  }, [createUnitOpen, selectedBimester, activePeriod, periodRegime])
  const [unitTitle, setUnitTitle] = useState('')
  const [unitWeeks, setUnitWeeks] = useState(4)
  const [unitStartDate, setUnitStartDate] = useState('')
  const [unitEndDate, setUnitEndDate] = useState('')
  const [unitArea, setUnitArea] = useState('Matemática')
  const [unitCompetence, setUnitCompetence] = useState('')
  const [unitEnfoque, setUnitEnfoque] = useState(CNEB_ENFOQUES_TRANSVERSALES[0]?.name || 'Enfoque de Derechos')
  const [unitProduct, setUnitProduct] = useState('')
  const [unitSituation, setUnitSituation] = useState('')

  // Modal add session
  const [addSessionUnitId, setAddSessionUnitId] = useState<string | null>(null)
  const [sessionTitle, setSessionTitle] = useState('')
  const [sessionArea, setSessionArea] = useState('Comunicación')
  const [sessionAgentId, setSessionAgentId] = useState('carmen')
  const [sessionDuration, setSessionDuration] = useState(90)
  const [sessionType, setSessionType] = useState<'sesion' | 'rubrica' | 'informe' | 'ficha' | 'unidad'>('sesion')

  // Plantilla predeterminada de sesión por aula
  const templateInputRef = useRef<HTMLInputElement>(null)
  const [uploadingTemplate, setUploadingTemplate] = useState(false)
  const [templatePreviewOpen, setTemplatePreviewOpen] = useState(false)

  const handleUploadSessionTemplate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingTemplate(true)
    try {
      const res = await api.files.extract(file)
      if (!res?.text || res.text.trim().length < 40) {
        toast.error('No se detectó texto legible suficiente en la plantilla seleccionada.')
        return
      }
      const nextTemplate = createClassroomSessionTemplate(file.name, res.text)
      updateClassroom(activeClassroom.id, { sessionTemplate: nextTemplate })
      toast.success(`"${file.name}" quedó configurada como sesión predeterminada para ${activeClassroom.name}.`)
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo procesar el archivo de plantilla.')
    } finally {
      setUploadingTemplate(false)
      if (templateInputRef.current) templateInputRef.current.value = ''
    }
  }

  const handlePromoteSessionAsTemplate = (session: PedagogicalSessionItem) => {
    const templateText =
      session.content && session.content.trim().length >= 40
        ? session.content
        : `# ${session.title}\n**Área:** ${session.area}\n**Competencia CNEB:** ${session.competence || 'Competencia CNEB'}\n\n## I. DATOS INFORMATIVOS\n## II. PROPÓSITOS DE APRENDIZAJE\n## III. SECUENCIA DIDÁCTICA (INICIO, DESARROLLO, CIERRE)\n## IV. EVALUACIÓN Y MATERIALES`
    const fileName = `${session.title.slice(0, 48).trim()}.md`
    updateClassroom(activeClassroom.id, {
      sessionTemplate: createClassroomSessionTemplate(fileName, templateText, session.id),
    })
    toast.success(`"${session.title}" fijada como modelo predeterminado para ${activeClassroom.name}.`)
  }

  const areaToSkillId = (areaName: string): string => {
    const low = areaName.toLowerCase()
    if (low.includes('matem')) return 'matematica'
    if (low.includes('comun')) return 'comunicacion'
    if (low.includes('ciencia')) return 'ciencia_tecnologia'
    if (low.includes('dpcc') || low.includes('desarrollo personal') || low.includes('ciudadan') || low.includes('civica')) return 'dpcc'
    if (low.includes('social') || low.includes('historia') || low.includes('geograf') || low.includes('ccss')) return 'ciencias_sociales'
    if (low.includes('trabajo') || low.includes('ept')) return 'ept'
    if (low.includes('primaria')) return 'primaria'
    if (low.includes('evalua')) return 'evaluacion'
    if (low.includes('tutor')) return 'tutoria'
    return 'comunicacion'
  }

  const unitAreaCompetencies = useMemo(() => {
    return getCnebAreaCompetencies(areaToSkillId(unitArea))
  }, [unitArea])

  useEffect(() => {
    if (unitAreaCompetencies.length > 0 && !unitAreaCompetencies.some((c) => c.name === unitCompetence)) {
      setUnitCompetence(unitAreaCompetencies[0].name)
    }
  }, [unitAreaCompetencies, unitCompetence])

  const allClassroomUnits = getUnitsForClassroom(activeClassroom.id)
  const currentUnits =
    selectedBimester === 'ALL'
      ? allClassroomUnits
      : getUnitsForClassroom(activeClassroom.id, selectedBimester)

  const allClassroomSessions = useMemo(
    () => sessions.filter((s) => (s.classroomId || '') === (activeClassroom.id || '')),
    [sessions, activeClassroom.id]
  )

  const orphanClassroomSessions = useMemo(() => {
    const unitIds = new Set(allClassroomUnits.map((u) => u.id))
    return allClassroomSessions.filter((s) => !unitIds.has(s.unitId))
  }, [allClassroomUnits, allClassroomSessions])

  const classroomIdSet = useMemo(() => new Set(classrooms.map((c) => c.id)), [classrooms])
  const generalUnits = useMemo(
    () => units.filter((u) => !u.classroomId || !classroomIdSet.has(u.classroomId)),
    [units, classroomIdSet]
  )
  const generalSessions = useMemo(
    () => sessions.filter((s) => !s.classroomId || !classroomIdSet.has(s.classroomId)),
    [sessions, classroomIdSet]
  )

  const getUnlinkedConversationsForClassroom = useMemo(() => {
    return (targetClassroomId: string): CachedConversationItem[] => {
      const normTarget = targetClassroomId || ''
      const scopedSessions =
        normTarget === ''
          ? generalSessions
          : sessions.filter((s) => (s.classroomId || '') === normTarget)

      const linkedConvIds = new Set(
        scopedSessions.map((s) => s.conversationId).filter((id): id is string => Boolean(id))
      )
      const linkedTitles = scopedSessions
        .map((s) => (s.title || '').trim().toLowerCase().slice(0, 26))
        .filter((t) => t.length >= 6)

      return conversations.filter((conv) => {
        const convClassroom = conv.classroomId || ''
        const belongsToTarget =
          normTarget === ''
            ? !convClassroom || !classroomIdSet.has(convClassroom)
            : convClassroom === normTarget
        if (!belongsToTarget) return false
        if (linkedConvIds.has(conv.id)) return false
        const convTitle = (conv.title || '').trim().toLowerCase()
        if (convTitle.length >= 6 && linkedTitles.some((lt) => convTitle.includes(lt) || lt.includes(convTitle.slice(0, 26)))) {
          return false
        }
        return true
      })
    }
  }, [conversations, sessions, generalSessions, classroomIdSet])

  const activeUnlinkedConversations = useMemo(
    () => getUnlinkedConversationsForClassroom(activeClassroom.id),
    [getUnlinkedConversationsForClassroom, activeClassroom.id]
  )

  const generalUnlinkedConversations = useMemo(
    () => getUnlinkedConversationsForClassroom(''),
    [getUnlinkedConversationsForClassroom]
  )

  const totalPortfolioMessagesCount = useMemo(() => {
    const classroomUnlinked = classrooms.reduce(
      (acc, c) => acc + getUnlinkedConversationsForClassroom(c.id).length,
      0
    )
    return sessions.length + classroomUnlinked + generalUnlinkedConversations.length
  }, [sessions.length, classrooms, getUnlinkedConversationsForClassroom, generalUnlinkedConversations.length])

  const normalizedSearch = searchQuery.trim().toLowerCase()
  const hasActiveFilters = Boolean(normalizedSearch) || filterArea !== 'ALL' || filterType !== 'ALL'

  const filteredUnitsData = useMemo(() => {
    return currentUnits
      .map((unit) => {
        const allSessions = getSessionsForUnit(unit.id)
        const matchingSessions = allSessions.filter((s) => {
          const matchesQuery =
            !normalizedSearch ||
            s.title.toLowerCase().includes(normalizedSearch) ||
            s.area.toLowerCase().includes(normalizedSearch) ||
            (s.competence || '').toLowerCase().includes(normalizedSearch)
          const matchesArea = filterArea === 'ALL' || s.area === filterArea
          const matchesType = filterType === 'ALL' || s.type === filterType
          return matchesQuery && matchesArea && matchesType
        })

        const unitMatchesQuery =
          !normalizedSearch ||
          unit.title.toLowerCase().includes(normalizedSearch) ||
          (unit.situation || '').toLowerCase().includes(normalizedSearch) ||
          (unit.product || '').toLowerCase().includes(normalizedSearch)

        return { unit, matchingSessions, allSessions, unitMatchesQuery }
      })
      .filter(({ matchingSessions, unitMatchesQuery }) => {
        if (!hasActiveFilters) return true
        return matchingSessions.length > 0 || (filterArea === 'ALL' && filterType === 'ALL' && unitMatchesQuery)
      })
  }, [currentUnits, getSessionsForUnit, normalizedSearch, filterArea, filterType, hasActiveFilters])

  useEffect(() => {
    if (!createUnitOpen && !addSessionUnitId) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (addSessionUnitId) setAddSessionUnitId(null)
        else if (createUnitOpen) setCreateUnitOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [createUnitOpen, addSessionUnitId])

  const toggleCollapse = (unitId: string) => {
    setCollapsedUnits((prev) => ({ ...prev, [unitId]: !prev[unitId] }))
  }

  const handleOpenClassroom = (classroom: Classroom) => {
    setActiveClassroomId(classroom.id)
    setViewMode('detail')
  }

  const confirmDeleteClassroom = () => {
    if (!classroomToDelete) return
    const deletedName = classroomToDelete.name
    const idToDelete = classroomToDelete.id
    deleteClassroom(idToDelete)
    if (activeClassroom.id === idToDelete) {
      setViewMode('grid')
    }
    setClassroomToDelete(null)
    toast.success(`Salón "${deletedName}" eliminado del portafolio.`)
  }

  const handleConfirmTargetDelete = () => {
    if (!confirmTarget) return
    if (confirmTarget.kind === 'folder') {
      const removedCount = emptyClassroomFolders(confirmTarget.id || '')
      toast.success(
        `Carpetas y mensajes de "${confirmTarget.title}" eliminados (${removedCount} documento(s) y sus chats; el salón se mantiene).`
      )
    } else if (confirmTarget.kind === 'unit') {
      deleteUnit(confirmTarget.id)
      toast.success(`Carpeta "${confirmTarget.title}" y sus mensajes eliminados (el salón se mantiene intacto).`)
    } else if (confirmTarget.kind === 'conversation') {
      onDeleteConversation?.(confirmTarget.id)
      toast.success(`Mensaje "${confirmTarget.title}" eliminado del salón y de Recientes.`)
    } else {
      deleteSession(confirmTarget.id)
      toast.success(`Documento "${confirmTarget.title}" eliminado.`)
    }
    setConfirmTarget(null)
  }

  const handleCreateUnit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!unitTitle.trim()) return

    const classroomUnits = getUnitsForClassroom(activeClassroom.id)
    const nextUnitNum = isUnidadZero ? 0 : (classroomUnits.filter(u => u.unitNumber > 0).length + 1)
    const cleanTitle = unitTitle.trim()
    const formattedTitle = isUnidadZero
      ? (cleanTitle.toLowerCase().startsWith('unidad 0') ? cleanTitle : `Unidad 0: ${cleanTitle}`)
      : (cleanTitle.startsWith('Unidad') ? cleanTitle : `Unidad ${nextUnitNum}: ${cleanTitle}`)

    const effectiveUnitBimester: BimesterId = unitModalBimester

    addUnit({
      classroomId: activeClassroom.id,
      bimester: effectiveUnitBimester,
      unitNumber: nextUnitNum,
      title: formattedTitle,
      durationWeeks: unitWeeks,
      area: unitArea,
      competence: unitCompetence || undefined,
      transversalApproach: unitEnfoque || undefined,
      product: unitProduct.trim() || undefined,
      startDate: unitStartDate || undefined,
      endDate: unitEndDate || undefined,
      situation: unitSituation.trim() || undefined,
    })

    if (unitCreateTab === 'ai') {
      const targetSkillId = areaToSkillId(unitArea)
      const promptText = isUnidadZero
        ? `Diseña una Unidad 0 oficial de Evaluación Diagnóstica y Acogida Socioemocional de ${unitWeeks} semanas alineada al CNEB para ${unitArea} (${activeClassroom.name}) titulada "${formattedTitle}", estructurada con los siguientes componentes normativos de inicio de año:
1. SITUACIÓN SIGNIFICATIVA DE INICIO: Acogida, integración grupal y recojo de información sobre aprendizajes previos.
2. PROPÓSITOS Y MATRIZ DE EVALUACIÓN DIAGNÓSTICA: Competencias y capacidades previas a evaluar, con criterios de evaluación e instrumentos (rúbricas diagnósticas y listas de cotejo) graduados en Inicio (C), Proceso (B) y Logrado (A).
3. MATRIZ DE SESIONES DE APRENDIZAJE: Secuencia de sesiones diagnósticas y dinámicas de integración socioemocional y acuerdos de convivencia.
4. ESTRUCTURA PARA EL INFORME DE DIAGNÓSTICO (LÍNEA DE BASE): Pautas y formato para el Informe Técnico Pedagógico del aula que se presenta a Dirección y UGEL.${
            unitSituation.trim() ? ` Contexto o reto inicial: "${unitSituation.trim()}".` : ''
          }${
            unitProduct.trim() ? ` Producto integrador: "${unitProduct.trim()}".` : ''
          }\n\n[DURACION_SEMANAS: ${unitWeeks}]${
            unitStartDate ? `\n[FECHA_INICIO: ${unitStartDate}]` : ''
          }${unitEndDate ? `\n[FECHA_FIN: ${unitEndDate}]` : ''}${
            unitCompetence ? `\n[CNEB_COMPETENCIA: ${unitCompetence}]` : ''
          }${unitEnfoque ? `\n[ENFOQUE_TRANSVERSAL: ${unitEnfoque}]` : ''}${
            unitProduct.trim() ? `\n[PRODUCTO_UNIDAD: ${unitProduct.trim()}]` : ''
          }`
        : `Diseña una Unidad Didáctica completa y oficial alineada al CNEB de ${unitWeeks} semanas para ${unitArea} (${activeClassroom.name}) titulada "${formattedTitle}", incluyendo situación significativa, propósitos de aprendizaje, matriz de sesiones semanales, evaluación formativa y producto integrador.${
            unitSituation.trim() ? ` Contexto o reto inicial: "${unitSituation.trim()}".` : ''
          }${
            unitProduct.trim() ? ` Producto integrador: "${unitProduct.trim()}".` : ''
          }\n\n[DURACION_SEMANAS: ${unitWeeks}]${
            unitStartDate ? `\n[FECHA_INICIO: ${unitStartDate}]` : ''
          }${unitEndDate ? `\n[FECHA_FIN: ${unitEndDate}]` : ''}${
            unitCompetence ? `\n[CNEB_COMPETENCIA: ${unitCompetence}]` : ''
          }${unitEnfoque ? `\n[ENFOQUE_TRANSVERSAL: ${unitEnfoque}]` : ''}${
            unitProduct.trim() ? `\n[PRODUCTO_UNIDAD: ${unitProduct.trim()}]` : ''
          }`

      setUnitTitle('')
      setUnitSituation('')
      setUnitProduct('')
      setUnitStartDate('')
      setUnitEndDate('')
      setIsUnidadZero(false)
      setCreateUnitOpen(false)
      toast.success(`"${formattedTitle}" guardada. Generando diseño CNEB en el Asistente...`)

      if (onOpenChatWithPrompt) {
        onOpenChatWithPrompt(targetSkillId, promptText, true)
      } else {
        navigate(`/chat/${targetSkillId}`, { state: { initialPrompt: promptText, autoSend: true } })
      }
      return
    }

    setUnitTitle('')
    setUnitSituation('')
    setUnitProduct('')
    setUnitStartDate('')
    setUnitEndDate('')
    setCreateUnitOpen(false)
    toast.success(`"${formattedTitle}" agregada al portafolio del aula.`)
  }

  const handleAddSessionSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!addSessionUnitId || !sessionTitle.trim()) return

    const effectiveSessionBimester: BimesterId =
      selectedBimester === 'ALL' ? (periodRegime === 'trimestral' ? 'T1' : 'B1') : selectedBimester

    addSession({
      unitId: addSessionUnitId,
      classroomId: activeClassroom.id,
      bimester: effectiveSessionBimester,
      area: sessionArea,
      agentId: sessionAgentId,
      title: sessionTitle.trim(),
      durationMinutes: sessionDuration,
      type: sessionType,
      date: new Date().toISOString().split('T')[0],
      content: `Sesión oficial para ${activeClassroom.name} sobre ${sessionTitle.trim()}.`,
    })

    setSessionTitle('')
    setAddSessionUnitId(null)
    toast.success('Sesión registrada en la unidad didáctica.')
  }

  const handleOpenInChat = (session: PedagogicalSessionItem) => {
    if (session.conversationId && onOpenConversation) {
      onOpenConversation(session.conversationId)
      return
    }
    const promptText = `Por favor elabora o profundiza la sesión de aprendizaje de ${session.area}: "${session.title}" adaptada específicamente para el aula ${activeClassroom.name}, con momentos de inicio, desarrollo didáctico y evaluación formativa CNEB.`
    if (onOpenChatWithPrompt) {
      onOpenChatWithPrompt(session.agentId, promptText)
      return
    }
    navigate(`/chat/${session.agentId}`, {
      state: {
        transferMessage: promptText,
      },
    })
  }

  const handleDownloadWord = async (session: PedagogicalSessionItem) => {
    const safeTitle = session.title.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ ]/g, '_').slice(0, 50)
    const filename = `${safeTitle}_${activeClassroom.grade}_${activeClassroom.section}.docx`
    const effectiveSchool = activeClassroom.schoolName || user?.school_name || 'Institución Educativa'
    const content =
      session.content ||
      `# ${session.title}\n\n**Institución Educativa:** ${effectiveSchool}\n**Grado y Sección:** ${activeClassroom.grade} "${activeClassroom.section}" — ${activeClassroom.level.toUpperCase()}\n**Área Curricular:** ${session.area}\n**Duración:** ${session.durationMinutes || 90} minutos\n**Fecha:** ${session.date || new Date().toLocaleDateString('es-PE')}\n\n## 1. Propósitos de Aprendizaje\n- Competencia: ${session.competence || 'Competencia oficial CNEB'}\n- Criterios de Evaluación: Evidencias observables alineadas a RVM 094-2020 MINEDU.\n\n## 2. Momentos de la Sesión\n### Inicio (15 min)\n- Problematización y motivación contextualizada.\n- Saberes previos y presentación del reto pedagógico.\n\n### Desarrollo (65 min)\n- Gestión y acompañamiento del desarrollo de las competencias.\n- Procesos didácticos del área y trabajo colaborativo.\n\n### Cierre (10 min)\n- Metacognición y evaluación formativa.`
    try {
      await downloadWordDoc(filename, content, session.title)
      toast.success('Archivo Word (.docx) descargado.')
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo generar el documento Word.')
    }
  }

  const handleDownloadPdf = async (session: PedagogicalSessionItem) => {
    const safeTitle = session.title.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ ]/g, '_').slice(0, 50)
    const filename = `${safeTitle}_${activeClassroom.grade}_${activeClassroom.section}.pdf`
    const effectiveSchool = activeClassroom.schoolName || user?.school_name || 'Institución Educativa'
    const content =
      session.content ||
      `# ${session.title}\n\n**Institución Educativa:** ${effectiveSchool}\n**Grado y Sección:** ${activeClassroom.grade} "${activeClassroom.section}" — ${activeClassroom.level.toUpperCase()}\n**Área Curricular:** ${session.area}\n**Duración:** ${session.durationMinutes || 90} minutos\n**Fecha:** ${session.date || new Date().toLocaleDateString('es-PE')}\n\n## 1. Propósitos de Aprendizaje\n- Competencia: ${session.competence || 'Competencia oficial CNEB'}\n- Criterios de Evaluación: Evidencias observables alineadas a RVM 094-2020 MINEDU.\n\n## 2. Momentos de la Sesión\n### Inicio (15 min)\n- Problematización y motivación contextualizada.\n- Saberes previos y presentación del reto pedagógico.\n\n### Desarrollo (65 min)\n- Gestión y acompañamiento del desarrollo de las competencias.\n- Procesos didácticos del área y trabajo colaborativo.\n\n### Cierre (10 min)\n- Metacognición y evaluación formativa.`
    try {
      await downloadPdfDoc(filename, content, session.title)
      toast.success('Archivo PDF (.pdf) descargado.')
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo generar el documento PDF.')
    }
  }

  const [isExportingBimester, setIsExportingBimester] = useState(false)

  const handleShareSessionWhatsApp = (session: PedagogicalSessionItem) => {
    const schoolName = activeClassroom.schoolName || user?.school_name || 'Institución Educativa'
    let teacherName = user?.name || ''
    if (!teacherName) {
      try {
        const uid = user?.id
        const rawUser = (uid ? localStorage.getItem(`skull_teacher_profile_${uid}`) : null) || (uid ? localStorage.getItem(`skull_letterhead_${uid}`) : null)
        if (rawUser) {
          const u = JSON.parse(rawUser)
          if (u.fullName || u.name || u.teacherName) teacherName = u.fullName || u.name || u.teacherName
        }
      } catch {}
    }
    if (!teacherName) teacherName = 'Docente de Aula'

    const cleanBody = (session.content || '')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/\*\*/g, '')
      .replace(/\|[^\n]+\|/g, '')
      .trim()
      .slice(0, 360)

    const text = `*COMUNICADO PEDAGÓGICO - ${activeClassroom.name.toUpperCase()}*\n*${schoolName.toUpperCase()}*\n\nEstimadas familias y estudiantes:\nLes compartimos las actividades trabajadas en nuestra sesión escolar:\n\n📌 *Tema:* ${session.title}\n🎯 *Área Curricular:* ${session.area}\n📅 *Fecha:* ${session.date || new Date().toLocaleDateString('es-PE')}\n\n📝 *Resumen y Actividades:*\n${cleanBody}...\n\n_Saludos cordiales,_\n_Prof. ${teacherName}_\n_Plataforma Docentia CNEB 2026_`

    navigator.clipboard?.writeText?.(text)
    toast.success('¡Comunicado copiado! Abriendo WhatsApp...')
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank')
  }

  const handleDownloadBimesterPortfolio = async (bimesterId: BimesterId | 'ALL') => {
    const bimObj = bimesterId === 'ALL'
      ? { id: 'ALL' as const, label: 'Todos los Periodos', season: 'Año Lectivo 2026' }
      : (activePeriodsList.find((b) => b.id === bimesterId) || activePeriodsList[0])
    const bimesterUnits = bimesterId === 'ALL'
      ? getUnitsForClassroom(activeClassroom.id)
      : getUnitsForClassroom(activeClassroom.id, bimesterId)

    if (bimesterUnits.length === 0) {
      toast.info(`Aún no hay unidades registradas en ${bimObj.label}. Crea una unidad primero para generar la carpeta.`)
      return
    }

    setIsExportingBimester(true)
    try {
      const effectiveSchool = activeClassroom.schoolName || user?.school_name || 'Institución Educativa'
      let content = `# CARPETA PEDAGÓGICA ${periodRegime === 'trimestral' ? 'TRIMESTRAL' : 'BIMESTRAL'} - AÑO LECTIVO 2026\n\n`
      content += `**Institución Educativa:** ${effectiveSchool}\n`
      content += `**Nivel Educativo:** ${activeClassroom.level.toUpperCase()}\n`
      content += `**Grado y Sección:** ${activeClassroom.grade} "${activeClassroom.section}"\n`
      content += `**Periodo Lectivo:** ${bimObj.label} (${bimObj.season})\n`
      content += `**Área Curricular:** ${activeClassroom.subject || 'Todas las Áreas'}\n`
      content += `**Fecha de Emisión:** ${new Date().toLocaleDateString('es-PE')}\n\n`
      content += `---\n\n`
      content += `## 1. PRESENTACIÓN\n\n`
      content += `El presente dossier pedagógico consolida las unidades didácticas, sesiones de aprendizaje, rúbricas e instrumentos de evaluación formativa desarrollados para el aula de **${activeClassroom.name}** durante el **${bimObj.label}**, en estricto cumplimiento del Currículo Nacional de la Educación Básica (CNEB) y los lineamientos de la RVM N° 094-2020-MINEDU.\n\n`
      content += `## 2. MATRIZ DE PLANIFICACIÓN Y UNIDADES DIDÁCTICAS\n\n`

      bimesterUnits.forEach((u) => {
        const uSessions = getSessionsForUnit(u.id)
        content += `### Unidad Didáctica N° ${u.unitNumber}: ${u.title}\n`
        content += `- **Duración Estimada:** ${u.durationWeeks || 4} semanas\n`
        if (u.situation) content += `- **Situación Significativa:** ${u.situation}\n`
        if (u.competence) content += `- **Competencia Principal:** ${u.competence}\n`
        if (u.transversalApproach) content += `- **Enfoque Transversal:** ${u.transversalApproach}\n`
        content += `- **Total de Sesiones Desarrolladas:** ${uSessions.length} sesiones\n\n`

        if (uSessions.length > 0) {
          content += `#### Sesiones y Actividades de la Unidad N° ${u.unitNumber}:\n\n`
          uSessions.forEach((s, sIdx) => {
            content += `##### Sesión ${sIdx + 1}: ${s.title}\n`
            content += `- **Área:** ${s.area} | **Tipo:** ${s.type.toUpperCase()} | **Duración:** ${s.durationMinutes || 90} min | **Fecha:** ${s.date || '2026'}\n`
            if (s.competence) content += `- **Competencia CNEB:** ${s.competence}\n`
            content += `\n${s.content || '*Contenido registrado en la plataforma.*'}\n\n`
            content += `---\n\n`
          })
        }
      })

      content += `## 3. CONSTANCIA DE CUMPLIMIENTO Y ENTREGA PEDAGÓGICA\n\n`
      content += `Se expide el presente legajo debidamente organizado para los fines de supervisión, acompañamiento pedagógico y archivo ante la Dirección de la I.E. y la UGEL correspondiente.\n\n`
      content += `_________________________________________\n`
      content += `Profesor(a) de Aula / Responsable de Área\n`
      content += `${activeClassroom.name} — ${effectiveSchool}\n`

      const filename = `Carpeta_Pedagogica_${activeClassroom.grade}_${activeClassroom.section}_${bimObj.id}_2026.docx`
      await downloadWordDoc(filename, content, `Carpeta Pedagógica ${bimObj.label} - ${activeClassroom.name}`)
      toast.success(`Carpeta ${bimObj.label} exportada con éxito en Word (.docx).`)
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo exportar la carpeta bimestral.')
    } finally {
      setIsExportingBimester(false)
    }
  }

  // Si el docente no tiene salones NI materiales/mensajes guardados, mostrar bienvenida limpia
  if (classrooms.length === 0 && sessions.length === 0 && units.length === 0 && generalUnlinkedConversations.length === 0) {
    return (
      <div className="max-w-2xl w-full mx-auto py-10 px-4 text-center space-y-4">
        {onBackToAssistant && (
          <div className="flex justify-start">
            <button
              type="button"
              onClick={onBackToAssistant}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#071739] bg-white hover:bg-[#F8FAFC] border border-slate-200 hover:border-[#2563EB] px-3.5 py-2 rounded-full transition-all cursor-pointer shadow-2xs"
            >
              <ArrowLeft size={14} className="text-[#1D4ED8]" />
              <span>Volver al Asistente</span>
            </button>
          </div>
        )}
        <div className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-8 sm:p-12 shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-200 text-[#1D4ED8] flex items-center justify-center mx-auto mb-4">
            <School size={32} />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#071739] mb-2">
            ¡Bienvenido a tu Carpeta Pedagógica CNEB!
          </h2>
          <p className="text-sm text-slate-500 mb-6 max-w-md mx-auto leading-relaxed">
            Aún no tienes salones de clase registrados. Registra tu grado y sección para organizar automáticamente tus unidades didácticas y sesiones de aprendizaje según la RVM 094-2020 MINEDU.
          </p>
          <button
            type="button"
            onClick={openSelector}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm shadow-md transition-all cursor-pointer"
          >
            <Plus size={18} />
            <span>Registrar mi Primer Salón</span>
          </button>
        </div>
      </div>
    )
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA 1: GRILLA DE TODAS MIS AULAS (Minimalist Blue & White)
  // ══════════════════════════════════════════════════════════════════════════
  if (viewMode === 'grid') {
    return (
      <div className="max-w-6xl w-full mx-auto space-y-6 pb-8">
        {/* Encabezado Principal */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-[0_4px_18px_rgba(7,23,57,0.04)]">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8] flex items-center justify-center flex-shrink-0">
              <School size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-bold text-[#071739] tracking-tight">
                  Mis Salones
                </h1>
                {(() => {
                  const hasGen = generalSessions.length > 0 || generalUnits.length > 0 || generalUnlinkedConversations.length > 0
                  const salonCount = classrooms.length + (hasGen ? 1 : 0)
                  return (
                    <>
                      <span className="text-[10px] bg-[#EFF6FF] text-[#1D4ED8] font-bold px-2.5 py-0.5 rounded-full border border-blue-200">
                        {salonCount} {salonCount === 1 ? 'salón' : 'salones'}
                      </span>
                      <span className="text-[10px] bg-slate-100 text-slate-600 font-bold px-2.5 py-0.5 rounded-full border border-slate-200">
                        {units.length} {units.length === 1 ? 'carpeta' : 'carpetas'} · {totalPortfolioMessagesCount} {totalPortfolioMessagesCount === 1 ? 'mensaje' : 'mensajes'}
                      </span>
                    </>
                  )
                })()}
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Primero entra a un salón para ver sus carpetas (unidades) y dentro los mensajes/documentos guardados.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onBackToAssistant && (
              <button
                type="button"
                onClick={onBackToAssistant}
                className="px-3.5 py-2.5 rounded-full text-xs font-semibold border border-slate-200 bg-white hover:bg-[#F8FAFC] hover:border-[#2563EB] text-[#071739] transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft size={14} className="text-[#1D4ED8]" />
                <span>Volver al Asistente</span>
              </button>
            )}
            <button
              type="button"
              onClick={openSelector}
              className="px-4 py-2.5 rounded-full text-xs font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} />
              <span>Nuevo Salón</span>
            </button>
          </div>
        </div>

        {/* Grilla de Tarjetas de Aulas o Estado Vacío */}
        {sortedClassrooms.length === 0 && generalSessions.length === 0 && generalUnits.length === 0 && generalUnlinkedConversations.length === 0 ? (
          <div className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-8 sm:p-12 text-center max-w-xl mx-auto shadow-sm my-4">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-200 text-[#1D4ED8] flex items-center justify-center mx-auto mb-4">
              <School size={32} />
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-[#071739] mb-2">
              ¡Bienvenido a tu Carpeta Pedagógica CNEB!
            </h3>
            <p className="text-sm text-slate-500 mb-6 leading-relaxed">
              Aún no tienes salones de clase registrados. Registra tu grado y sección para organizar automáticamente tus unidades didácticas y sesiones de aprendizaje según la RVM 094-2020 MINEDU.
            </p>
            <button
              type="button"
              onClick={openSelector}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm shadow-md transition-all cursor-pointer"
            >
              <Plus size={18} />
              <span>Registrar mi Primer Salón</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {sortedClassrooms.map((c) => {
              const isActive = c.id === activeClassroom.id
              const classroomUnits = getUnitsForClassroom(c.id)
              const classroomSessionsCount = sessions.filter((s) => (s.classroomId || '') === c.id).length
              const classroomUnlinkedCount = getUnlinkedConversationsForClassroom(c.id).length
              const totalSessions = classroomSessionsCount + classroomUnlinkedCount

              return (
                <div
                  key={c.id}
                  onClick={() => handleOpenClassroom(c)}
                  className={`group relative p-5 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[210px] ${
                    isActive
                      ? 'bg-white border-[#1D4ED8] shadow-elevated ring-2 ring-blue-600/15'
                      : 'bg-white hover:bg-[#F8FAFC]/60 border-slate-200 hover:border-[#2563EB] shadow-card-premium hover:shadow-elevated hover:-translate-y-1'
                  }`}
                >
                  {/* Card Top */}
                  <div>
                    {/* Fila superior de estado y acciones */}
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full border ${
                            c.level === 'primaria'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-[#EFF6FF] text-[#1D4ED8] border-blue-200'
                          }`}
                        >
                          {c.level} · {c.shift === 'tarde' ? 'Tarde' : 'Mañana'}
                        </span>
                        {isActive && (
                          <span className="text-[10px] bg-[#1D4ED8] text-white font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                            <CheckCircle2 size={10} />
                            ACTIVA
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setClassroomToDelete(c)
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer flex-shrink-0"
                        title={`Eliminar aula ${c.name} y sus unidades`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <div className="flex items-center gap-3 mb-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center font-black text-sm flex-shrink-0 border ${
                          c.level === 'primaria'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-[#EFF6FF] text-[#1D4ED8] border-blue-200'
                        }`}
                      >
                        {c.grade}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-base font-bold text-[#071739] leading-snug group-hover:text-[#1D4ED8] transition-colors break-words">
                          {c.name}
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Sección &quot;{c.section}&quot;
                        </p>
                      </div>
                    </div>

                    {/* School Name */}
                    <div className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5 mb-4 truncate">
                      <School size={12} className="text-[#1D4ED8] flex-shrink-0" />
                      <span className="truncate">{c.schoolName || user?.school_name || 'Institución Educativa'}</span>
                    </div>

                    {/* Stats Row */}
                    <div className="grid grid-cols-2 gap-2 py-2.5 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-center">
                      <div>
                        <p className="text-xs font-bold text-[#071739]">{classroomUnits.length}</p>
                        <p className="text-[10px] text-slate-500">{classroomUnits.length === 1 ? 'Carpeta (Unidad)' : 'Carpetas (Unidades)'}</p>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#1D4ED8]">{totalSessions}</p>
                        <p className="text-[10px] text-slate-500">{totalSessions === 1 ? 'Mensaje / Doc' : 'Mensajes / Docs'}</p>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between mt-3 text-[11px] text-slate-400 font-medium">
                    <span>Clic para ver carpetas</span>
                    <span className="text-[#1D4ED8] font-semibold bg-[#EFF6FF] px-2 py-0.5 rounded-full text-[10px]">
                      Abrir salón →
                    </span>
                  </div>
                </div>
              )
            })}

            {/* Salón General (mensajes o documentos guardados sin salón asignado) */}
            {(generalSessions.length > 0 || generalUnits.length > 0 || generalUnlinkedConversations.length > 0) && (
              <div
                onClick={() => {
                  setActiveClassroomId('')
                  setViewMode('detail')
                }}
                className={`group relative p-5 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[210px] ${
                  !activeClassroom.id
                    ? 'bg-white border-[#1D4ED8] shadow-elevated ring-2 ring-blue-600/15'
                    : 'bg-white hover:bg-[#F8FAFC]/60 border-slate-200 hover:border-[#2563EB] shadow-card-premium hover:shadow-elevated hover:-translate-y-1'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full border bg-[#EFF6FF] text-[#1D4ED8] border-blue-200">
                        Sin Asignar · General
                      </span>
                      {!activeClassroom.id && (
                        <span className="text-[10px] bg-[#1D4ED8] text-white font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                          <CheckCircle2 size={10} />
                          ACTIVA
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setConfirmTarget({
                          kind: 'folder',
                          id: '',
                          title: 'Carpeta Sin Asignar (General)',
                        })
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer flex-shrink-0"
                      title="Vaciar y eliminar todos los documentos de la Carpeta Sin Asignar"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="flex items-center gap-3 mb-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 border bg-[#EFF6FF] text-[#1D4ED8] border-blue-200">
                      <FolderOpen size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-bold text-[#071739] leading-snug group-hover:text-[#1D4ED8] transition-colors">
                        Salón General (Sin Asignar)
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Carpetas y mensajes creados antes de registrar un salón
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 py-2.5 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-center">
                    <div>
                      <p className="text-xs font-bold text-[#071739]">{generalUnits.length}</p>
                      <p className="text-[10px] text-slate-500">{generalUnits.length === 1 ? 'Carpeta (Unidad)' : 'Carpetas (Unidades)'}</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#1D4ED8]">{generalSessions.length + generalUnlinkedConversations.length}</p>
                      <p className="text-[10px] text-slate-500">{(generalSessions.length + generalUnlinkedConversations.length) === 1 ? 'Mensaje / Doc' : 'Mensajes / Docs'}</p>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between mt-3 text-[11px] text-slate-400 font-medium">
                  <span>Clic para ver carpetas</span>
                  <span className="text-[#1D4ED8] font-semibold bg-[#EFF6FF] px-2 py-0.5 rounded-full text-[10px]">
                    Abrir salón →
                  </span>
                </div>
              </div>
            )}

            {/* Tarjeta rápida para registrar otra aula */}
            <div
              onClick={openSelector}
              className="p-6 rounded-2xl border-2 border-dashed border-blue-300 hover:border-[#1D4ED8] bg-[#EFF6FF]/40 hover:bg-[#EFF6FF] transition-all cursor-pointer flex flex-col items-center justify-center text-center min-h-[210px] group"
            >
              <div className="w-12 h-12 rounded-2xl bg-white border border-blue-200 text-[#1D4ED8] flex items-center justify-center mb-2.5 transition-all shadow-2xs group-hover:bg-[#1D4ED8] group-hover:text-white">
                <Plus size={22} />
              </div>
              <h4 className="text-xs font-bold text-[#071739] group-hover:text-[#1D4ED8] transition-colors">
                Registrar Otro Salón
              </h4>
              <p className="text-[11px] text-slate-500 max-w-[210px] mt-1">
                Agrega otro grado o sección de secundaria o primaria.
              </p>
            </div>
          </div>
        )}

        <ConfirmModal
          variant="light"
          isOpen={Boolean(classroomToDelete)}
          title="¿Eliminar este Salón?"
          description={`Estás a punto de eliminar el salón "${classroomToDelete?.name || ''}". Se borrarán sus carpetas, documentos y chats vinculados de Recientes.`}
          confirmLabel="Sí, Eliminar"
          cancelLabel="Cancelar"
          tone="danger"
          onConfirm={confirmDeleteClassroom}
          onCancel={() => setClassroomToDelete(null)}
        />

        <ConfirmModal
          variant="light"
          isOpen={Boolean(confirmTarget)}
          title={
            confirmTarget?.kind === 'folder'
              ? '¿Vaciar todas las carpetas de este salón?'
              : confirmTarget?.kind === 'unit'
              ? '¿Eliminar esta carpeta completa?'
              : confirmTarget?.kind === 'conversation'
              ? '¿Eliminar este mensaje?'
              : '¿Eliminar este documento?'
          }
          description={
            confirmTarget?.kind === 'folder'
              ? `Se eliminarán todas las carpetas (unidades), sus documentos y los chats asociados en Recientes para "${confirmTarget.title}". El salón seguirá intacto.`
              : confirmTarget?.kind === 'unit'
              ? `Se eliminará la carpeta "${confirmTarget.title}", todos sus mensajes/documentos y sus chats asociados en Recientes. El salón permanecerá intacto.`
              : confirmTarget?.kind === 'conversation'
              ? `Se eliminará el mensaje "${confirmTarget.title}" de este salón y de Recientes.`
              : `Se eliminará "${confirmTarget?.title || ''}" de esta carpeta.`
          }
          confirmLabel="Sí, eliminar"
          cancelLabel="Cancelar"
          tone="danger"
          onConfirm={handleConfirmTargetDelete}
          onCancel={() => setConfirmTarget(null)}
        />
      </div>
    )
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISTA 2: DETALLE DE LA CARPETA PEDAGÓGICA DEL SALÓN SELECCIONADO
  // ══════════════════════════════════════════════════════════════════════════
  return (
    <div className="max-w-6xl w-full mx-auto space-y-5 pb-8">
      {/* Navegación superior clara */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {onBackToAssistant && (
            <button
              type="button"
              onClick={onBackToAssistant}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#071739] bg-white hover:bg-[#F8FAFC] border border-slate-200 hover:border-[#2563EB] px-3.5 py-2 rounded-full transition-all cursor-pointer shadow-2xs"
            >
              <ArrowLeft size={14} className="text-[#1D4ED8]" />
              <span>Volver al Asistente</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-blue-200 px-3.5 py-2 rounded-full transition-all cursor-pointer"
            title="Volver a la vista de todos tus salones"
          >
            <School size={14} className="text-[#1D4ED8]" />
            <span>
              Todos los Salones ({classrooms.length + (generalSessions.length > 0 || generalUnits.length > 0 || generalUnlinkedConversations.length > 0 ? 1 : 0)})
            </span>
          </button>
          {classrooms.length === 0 && (
            <button
              type="button"
              onClick={openSelector}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] px-3.5 py-2 rounded-full transition-all cursor-pointer shadow-xs"
            >
              <Plus size={14} />
              <span>Registrar Salón</span>
            </button>
          )}
        </div>

        {(allClassroomUnits.length > 0 || allClassroomSessions.length > 0 || activeUnlinkedConversations.length > 0) && (
          <button
            type="button"
            onClick={() =>
              setConfirmTarget({
                kind: 'folder',
                id: activeClassroom.id,
                title: activeClassroom.id ? activeClassroom.name : 'Salón General (Sin Asignar)',
              })
            }
            className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3.5 py-2 rounded-full transition-all cursor-pointer"
            title="Eliminar todas las carpetas y mensajes de este salón (sin borrar el salón)"
          >
            <Trash2 size={13} />
            <span>
              Vaciar salón ({allClassroomSessions.length + activeUnlinkedConversations.length})
            </span>
          </button>
        )}
      </div>

      {/* 1. Header Banner of the Active Classroom (Editorial White + Royal Left Accent) */}
      <div className="bg-white text-[#0F172A] p-5 sm:p-6 rounded-2xl shadow-[0_4px_20px_rgba(7,23,57,0.05)] border border-slate-200 border-l-4 border-l-[#1D4ED8] relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold tracking-wider uppercase bg-[#EFF6FF] text-[#1D4ED8] px-2.5 py-0.5 rounded-full border border-blue-200 inline-flex items-center gap-1.5">
                <FolderOpen size={12} />
                Carpeta Docente CNEB · 2026
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                {activeClassroom.schoolName || user?.school_name || 'Institución Educativa'}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#071739] flex items-center gap-2.5 flex-wrap">
              <span>{activeClassroom.id ? activeClassroom.name : 'Carpeta Sin Asignar (General)'}</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8] capitalize">
                {activeClassroom.id ? activeClassroom.level : 'Sin salón'}
              </span>
            </h1>

            <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
              Organiza tus unidades didácticas y sesiones por bimestre. Descarga sesiones individuales o toda la carpeta bimestral lista para Dirección / UGEL.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
            <button
              type="button"
              disabled={isExportingBimester}
              onClick={() => handleDownloadBimesterPortfolio(selectedBimester)}
              className="px-3.5 py-2 rounded-full text-xs font-bold bg-emerald-600 hover:bg-emerald-700 active:scale-95 disabled:opacity-75 disabled:cursor-not-allowed text-white transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              title="Descargar dossier consolidado del bimestre en Word para Dirección / UGEL"
            >
              {isExportingBimester ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              <span>{isExportingBimester ? 'Generando Carpeta...' : selectedBimester === 'ALL' ? 'Exportar Todo Word' : `Exportar ${selectedBimester} Word`}</span>
            </button>
            {(!currentUnits.some((u) => u.unitNumber === 0) && (selectedBimester === 'B1' || selectedBimester === 'T1')) && (
              <button
                type="button"
                onClick={() => {
                  setIsUnidadZero(true)
                  setUnitTitle('Evaluación Diagnóstica y Acogida Socioemocional')
                  setUnitWeeks(2)
                  setUnitSituation('Evaluación del nivel de desarrollo de las competencias previas y dinámicas de integración y convivencia escolar al inicio del año lectivo.')
                  setUnitProduct('Informe Técnico Pedagógico de Evaluación Diagnóstica y Fichas de Entrada')
                  setCreateUnitOpen(true)
                }}
                className="px-3.5 py-2 rounded-full text-xs font-bold bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
                title="Crear la Unidad 0 Diagnóstica oficial de inicio de año"
              >
                <Target size={14} className="text-purple-600" />
                <span>+ Unidad 0 Diagnóstica</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setIsUnidadZero(false)
                setCreateUnitOpen(true)
              }}
              className="px-4 py-2 rounded-full text-xs font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} />
              <span>Nueva Carpeta (Unidad)</span>
            </button>
          </div>
        </div>
      </div>

      {/* 1.5 Plantilla Predeterminada de Sesión del Aula */}
      <input
        ref={templateInputRef}
        type="file"
        accept=".docx,.pdf,.txt,.md"
        onChange={handleUploadSessionTemplate}
        className="hidden"
      />
      <div
        className={`rounded-2xl border p-4 sm:p-5 transition-all ${
          activeClassroom.sessionTemplate
            ? 'bg-emerald-50/60 border-emerald-200'
            : 'bg-white border-slate-200 shadow-2xs'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border ${
                activeClassroom.sessionTemplate
                  ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                  : 'bg-[#EFF6FF] text-[#1D4ED8] border-blue-200'
              }`}
            >
              <BookmarkCheck size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-[#071739]">
                  Plantilla Predeterminada de Sesión ({activeClassroom.name})
                </h3>
                {activeClassroom.sessionTemplate && (
                  <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                    Activa en el Asistente IA
                  </span>
                )}
              </div>
              {activeClassroom.sessionTemplate ? (
                <div className="mt-1 space-y-1">
                  <p className="text-xs text-slate-700">
                    Modelo actual: <span className="font-semibold text-[#071739]">{activeClassroom.sessionTemplate.fileName}</span>. Cada nueva sesión solicitada en esta aula replicará sus secciones y tablas.
                  </p>
                  {activeClassroom.sessionTemplate.sectionsDetected && activeClassroom.sessionTemplate.sectionsDetected.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      {activeClassroom.sessionTemplate.sectionsDetected.map((sec, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-emerald-900 truncate max-w-[200px]"
                          title={sec}
                        >
                          {sec}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500 mt-1">
                  Sube tu propio formato de sesión (.docx, .pdf o .txt) o fija cualquier sesión guardada para que Docentia respete exactamente tu estructura institucional.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
            {activeClassroom.sessionTemplate && (
              <>
                <button
                  type="button"
                  onClick={() => setTemplatePreviewOpen(true)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 text-[#071739] border border-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye size={13} />
                  <span>Ver estructura</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateClassroom(activeClassroom.id, { sessionTemplate: undefined })
                    toast.success(`Plantilla removida de ${activeClassroom.name}.`)
                  }}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 transition-colors flex items-center gap-1 cursor-pointer"
                  title="Volver al formato oficial CNEB estándar"
                >
                  <Trash2 size={13} />
                  <span>Quitar</span>
                </button>
              </>
            )}
            <button
              type="button"
              disabled={uploadingTemplate}
              onClick={() => templateInputRef.current?.click()}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#071739] hover:bg-[#0D2354] text-white transition-colors flex items-center gap-1.5 shadow-2xs disabled:opacity-60 cursor-pointer"
            >
              {uploadingTemplate ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
              <span>{activeClassroom.sessionTemplate ? 'Cambiar modelo' : 'Subir mi sesión modelo'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Bimesters/Trimesters Tabs Navigator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setSelectedBimester('ALL')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer border whitespace-nowrap ${
              selectedBimester === 'ALL'
                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs'
                : 'bg-white hover:bg-[#F8FAFC] text-slate-600 border-slate-200 hover:border-[#2563EB] hover:text-[#071739]'
            }`}
          >
            <span>Todos los periodos</span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                selectedBimester === 'ALL'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#EFF6FF] text-[#1D4ED8]'
              }`}
            >
              {allClassroomSessions.length}
            </span>
          </button>

          {activePeriodsList.map((bim) => {
            const isSelected = selectedBimester === bim.id
            const count = getUnitsForClassroom(activeClassroom.id, bim.id).length
            return (
              <button
                key={bim.id}
                type="button"
                onClick={() => setSelectedBimester(bim.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer border whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs'
                    : 'bg-white hover:bg-[#F8FAFC] text-slate-600 border-slate-200 hover:border-[#2563EB] hover:text-[#071739]'
                }`}
              >
                <span>{bim.label}</span>
                <span className={`text-[10px] font-normal hidden sm:inline ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                  ({bim.season})
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                    isSelected
                      ? 'bg-white/20 text-white'
                      : 'bg-[#EFF6FF] text-[#1D4ED8]'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Selector de Régimen: 4 Bimestres vs 3 Trimestres */}
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-xl self-start sm:self-auto flex-shrink-0">
          <button
            type="button"
            onClick={() => {
              setPeriodRegime('bimestral')
              setSelectedBimester('B1')
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
              periodRegime === 'bimestral'
                ? 'bg-white text-[#1D4ED8] shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            4 Bimestres
          </button>
          <button
            type="button"
            onClick={() => {
              setPeriodRegime('trimestral')
              setSelectedBimester('T1')
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
              periodRegime === 'trimestral'
                ? 'bg-white text-[#1D4ED8] shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            3 Trimestres
          </button>
        </div>
      </div>

      {/* Buscador y Filtros Compactos (solo cuando hay unidades en el bimestre) */}
      {currentUnits.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5 bg-white p-2.5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar unidad, sesión, competencia o tema..."
              className="w-full h-9 pl-9 pr-8 rounded-xl text-xs bg-[#F8FAFC] border border-slate-200 text-[#0F172A] placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#2563EB] transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#071739] cursor-pointer"
                title="Borrar búsqueda"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="w-48">
            <CustomSelect
              value={filterArea}
              onChange={setFilterArea}
              size="sm"
              options={[
                { value: 'ALL', label: 'Todas las áreas' },
                ...CNEB_AREAS_LIST.map((areaName) => ({ value: areaName, label: areaName })),
              ]}
              ariaLabel="Filtrar por área curricular"
            />
          </div>

          <div className="w-44">
            <CustomSelect
              value={filterType}
              onChange={setFilterType}
              size="sm"
              options={[
                { value: 'ALL', label: 'Todos los tipos' },
                { value: 'sesion', label: 'Sesiones de Clase' },
                { value: 'rubrica', label: 'Rúbricas y Evaluación' },
                { value: 'ficha', label: 'Fichas Prácticas' },
                { value: 'informe', label: 'Informes y Textos' },
              ]}
              ariaLabel="Filtrar por tipo de material"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('')
                setFilterArea('ALL')
                setFilterType('ALL')
              }}
              className="h-9 px-3 rounded-xl text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-blue-200 transition-all cursor-pointer inline-flex items-center gap-1.5"
            >
              <X size={13} />
              <span>Limpiar filtros</span>
            </button>
          )}
        </div>
      )}

      {/* 3. Units & Sessions List for the Active Classroom */}
      {currentUnits.length === 0 && orphanClassroomSessions.length === 0 && activeUnlinkedConversations.length === 0 ? (
        <div className="text-center py-14 px-6 bg-white rounded-2xl border border-dashed border-slate-300 max-w-lg mx-auto shadow-2xs">
          <div className="w-14 h-14 rounded-2xl bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8] flex items-center justify-center mx-auto mb-3">
            <FolderOpen size={26} />
          </div>
          <h3 className="text-sm font-bold text-[#071739] mb-1">
            {selectedBimester === 'ALL'
              ? `Aún no hay materiales en ${activeClassroom.name}`
              : `Aún no hay unidades en ${activePeriodsList.find((b) => b.id === selectedBimester)?.label || selectedBimester}`}
          </h3>
          <p className="text-xs text-slate-600 mb-5">
            Crea una Unidad Didáctica para guardar ordenadamente las sesiones, fichas y rúbricas de {activeClassroom.name}.
          </p>
          <button
            type="button"
            onClick={() => setCreateUnitOpen(true)}
            className="px-4 py-2.5 rounded-full text-xs font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white transition-all shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={15} />
            <span>Crear Unidad 1 en este Periodo</span>
          </button>
        </div>
      ) : filteredUnitsData.length === 0 && orphanClassroomSessions.length === 0 && activeUnlinkedConversations.length === 0 ? (
        <div className="text-center py-12 px-6 bg-white rounded-2xl border border-dashed border-slate-300 max-w-lg mx-auto shadow-2xs">
          <p className="text-sm font-semibold text-[#071739] mb-1">
            No encontramos materiales con esos filtros
          </p>
          <p className="text-xs text-slate-500 mb-4">
            Prueba otra palabra clave o vuelve a mostrar toda la carpeta del bimestre.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('')
              setFilterArea('ALL')
              setFilterType('ALL')
            }}
            className="px-4 py-2 rounded-xl text-xs font-bold text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-blue-200 transition-all cursor-pointer"
          >
            Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredUnitsData.map(({ unit, matchingSessions, allSessions }) => {
            const unitSessions = hasActiveFilters
              ? matchingSessions.length > 0
                ? matchingSessions
                : allSessions
              : allSessions
            const isCollapsed = collapsedUnits[unit.id]

            return (
              <div
                key={unit.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-card-premium hover:shadow-elevated overflow-hidden transition-all duration-200"
              >
                {/* Unit Header Bar */}
                <div
                  onClick={() => toggleCollapse(unit.id)}
                  className="p-4 sm:p-5 flex items-start sm:items-center justify-between gap-3 cursor-pointer hover:bg-[#F8FAFC] border-b border-slate-200 transition-colors"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border ${
                      unit.unitNumber === 0
                        ? 'bg-purple-50 border-purple-200 text-purple-700'
                        : 'bg-[#EFF6FF] border-blue-200 text-[#1D4ED8]'
                    }`}>
                      {unit.unitNumber === 0 ? <Target size={19} /> : <Layers size={19} />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-black uppercase tracking-wider ${
                          unit.unitNumber === 0 ? 'text-purple-700' : 'text-[#1D4ED8]'
                        }`}>
                          {unit.unitNumber === 0 ? 'Carpeta 0 · Evaluación Diagnóstica' : `Carpeta / Unidad ${unit.unitNumber}`}
                        </span>
                        <span className="text-[10px] bg-slate-100 text-slate-600 font-semibold px-2 py-0.5 rounded-md border border-slate-200">
                          {unit.durationWeeks || (unit.unitNumber === 0 ? 2 : 4)} semanas
                        </span>
                        {unit.unitNumber === 0 && (
                          <span className="text-[10px] bg-purple-100/70 text-purple-800 font-bold px-2 py-0.5 rounded-md border border-purple-200">
                            Diagnóstico y Acogida CNEB
                          </span>
                        )}
                        <span className="text-[10px] bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded-md border border-emerald-200">
                          {unitSessions.length} {unitSessions.length === 1 ? 'mensaje / doc' : 'mensajes / docs'}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-[#071739] mt-1 leading-snug">
                        {unit.title}
                      </h3>
                      {unit.situation && (
                        <p className="text-[11px] text-slate-600 mt-1 line-clamp-1">
                          <strong className="text-[#071739]">Situación:</strong> {unit.situation}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setAddSessionUnitId(unit.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] border border-blue-200 transition-all flex items-center gap-1.5 cursor-pointer"
                      title="Agregar mensaje o sesión dentro de esta carpeta"
                    >
                      <Plus size={13} />
                      <span className="hidden sm:inline">Agregar Sesión</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmTarget({ kind: 'unit', id: unit.id, title: unit.title })}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Eliminar carpeta completa y sus mensajes (mantiene el salón)"
                    >
                      <Trash2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCollapse(unit.id)}
                      className="p-1.5 text-slate-400 hover:text-[#071739] rounded-lg transition-colors cursor-pointer"
                      aria-label={isCollapsed ? 'Expandir unidad' : 'Contraer unidad'}
                    >
                      {isCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                    </button>
                  </div>
                </div>

                {/* Unit Sessions Body */}
                {!isCollapsed && (
                  <div className="p-4 sm:p-5 bg-[#F8FAFC] space-y-2.5">
                    {unitSessions.length === 0 ? (
                      <div className="text-center py-6 text-xs text-slate-500">
                        Aún no hay clases guardadas en esta unidad. Genera una en el Asistente y presiona <strong className="text-[#071739]">"Guardar en Aula"</strong>, o usa <strong className="text-[#071739]">"+ Agregar Sesión"</strong>.
                      </div>
                    ) : (
                      unitSessions.map((session) => {
                        const agent = getAgent(session.agentId)
                        return (
                          <div
                            key={session.id}
                            className="p-3 sm:p-3.5 rounded-xl bg-white border border-slate-200 hover:border-[#2563EB] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <div className="w-8 h-8 rounded-full overflow-hidden border border-blue-200 flex-shrink-0 bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center font-bold text-xs">
                                {agent?.name?.[0] || session.area[0]}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-[10px] font-bold text-[#1D4ED8] bg-[#EFF6FF] px-2 py-0.5 rounded border border-blue-200">
                                    {session.area}
                                  </span>
                                  {session.type === 'rubrica' && (
                                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                                      <FileCheck size={11} />
                                      Rúbrica
                                    </span>
                                  )}
                                  {session.type === 'informe' && (
                                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 flex items-center gap-1">
                                      <ClipboardList size={11} />
                                      Informe / Ficha
                                    </span>
                                  )}
                                  {session.durationMinutes && (
                                    <span className="text-[10px] text-slate-500 font-medium flex items-center gap-1">
                                      <Clock size={11} />
                                      {session.durationMinutes} min
                                    </span>
                                  )}
                                </div>

                                <p className="text-xs font-bold text-[#071739] mt-1 truncate">
                                  {session.title}
                                </p>

                                {session.competence && (
                                  <p className="text-[10px] text-slate-500 truncate mt-0.5">
                                    <strong className="text-[#071739]">Comp:</strong> {session.competence}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Actions Buttons */}
                            <div className="flex items-center gap-1.5 self-end sm:self-center flex-shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200 w-full sm:w-auto justify-end flex-wrap">
                              {(!session.type || session.type === 'sesion') && (
                                <button
                                  type="button"
                                  onClick={() => handlePromoteSessionAsTemplate(session)}
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1 cursor-pointer ${
                                    activeClassroom.sessionTemplate?.id === session.id
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-white hover:bg-emerald-50 text-emerald-700 border-emerald-200'
                                  }`}
                                  title="Fijar esta sesión como plantilla predeterminada para nuevas sesiones del aula"
                                >
                                  <BookmarkCheck size={13} />
                                  <span>{activeClassroom.sessionTemplate?.id === session.id ? 'Predeterminada' : 'Usar modelo'}</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleOpenInChat(session)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] border border-blue-200 transition-all flex items-center gap-1.5 cursor-pointer"
                                title="Abrir o adaptar este tema con el asistente IA"
                              >
                                <MessageSquare size={13} className="text-[#1D4ED8]" />
                                <span>Ir al Chat</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDownloadWord(session)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-[#071739] border border-slate-200 hover:border-[#2563EB] transition-all flex items-center gap-1 cursor-pointer"
                                title="Descargar sesión en Word (.docx) con membrete oficial"
                              >
                                <Download size={13} className="text-[#1D4ED8]" />
                                <span>Word</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDownloadPdf(session)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-rose-50 text-[#071739] border border-slate-200 hover:border-rose-300 transition-all flex items-center gap-1 cursor-pointer"
                                title="Descargar PDF oficial"
                              >
                                <FileText size={13} className="text-rose-600" />
                                <span>PDF</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleShareSessionWhatsApp(session)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-all flex items-center gap-1 cursor-pointer"
                                title="Compartir comunicado o resumen de la sesión por WhatsApp a padres de familia y alumnos"
                              >
                                <Share2 size={13} className="text-emerald-700" />
                                <span>WhatsApp</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setConfirmTarget({ kind: 'session', id: session.id, title: session.title })}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                title="Eliminar"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                )}
              </div>
            )
          })}

          {orphanClassroomSessions.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card-premium overflow-hidden">
              <div className="p-4 sm:p-5 flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border bg-[#EFF6FF] border-blue-200 text-[#1D4ED8]">
                    <FolderOpen size={19} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-[#071739]">
                      Documentos Guardados ({orphanClassroomSessions.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Sesiones, fichas y rúbricas guardadas directamente desde el Asistente IA
                    </p>
                  </div>
                </div>
              </div>
              <div className="p-4 sm:p-5 bg-[#F8FAFC] space-y-2.5">
                {orphanClassroomSessions.map((session) => {
                  const agent = getAgent(session.agentId)
                  return (
                    <div
                      key={session.id}
                      className="p-3 sm:p-3.5 rounded-xl bg-white border border-slate-200 hover:border-[#2563EB] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-full overflow-hidden border border-blue-200 flex-shrink-0 bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center font-bold text-xs">
                          {agent?.name?.[0] || session.area[0]}
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-[10px] font-bold text-[#1D4ED8] bg-[#EFF6FF] px-2 py-0.5 rounded border border-blue-200">
                            {session.area}
                          </span>
                          <p className="text-xs font-bold text-[#071739] mt-1 truncate">{session.title}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleOpenInChat(session)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] border border-blue-200 transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare size={13} />
                          <span>Ir al Chat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadWord(session)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-[#071739] border border-slate-200 transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <Download size={13} className="text-[#1D4ED8]" />
                          <span>Word</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(session)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-rose-50 text-[#071739] border border-slate-200 transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <FileText size={13} className="text-rose-600" />
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget({ kind: 'session', id: session.id, title: session.title })}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Eliminar documento"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {activeUnlinkedConversations.length > 0 && (
            <div className="bg-white rounded-2xl border border-blue-200/80 shadow-card-premium overflow-hidden">
              <div className="p-4 sm:p-5 flex items-center justify-between gap-3 border-b border-slate-200 bg-[#EFF6FF]/60 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border bg-white border-blue-200 text-[#1D4ED8]">
                    <MessageSquare size={18} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-[#071739]">
                      Mensajes del Salón sin Carpeta ({activeUnlinkedConversations.length})
                    </h3>
                    <p className="text-xs text-slate-600">
                      Consultas realizadas en este salón que aún no están dentro de una carpeta (unidad).
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsUnidadZero(false)
                    setCreateUnitOpen(true)
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus size={13} />
                  <span>Nueva Carpeta (Unidad)</span>
                </button>
              </div>
              <div className="p-4 sm:p-5 bg-[#F8FAFC] space-y-2.5">
                {activeUnlinkedConversations.map((conv) => (
                  <div
                    key={conv.id}
                    className="p-3 sm:p-3.5 rounded-xl bg-white border border-slate-200 hover:border-[#2563EB] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-8 h-8 rounded-full border border-blue-200 flex-shrink-0 bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
                        <MessageSquare size={14} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-bold text-[#1D4ED8] bg-[#EFF6FF] px-2 py-0.5 rounded border border-blue-200">
                          Chat del salón
                        </span>
                        <p className="text-xs font-bold text-[#071739] mt-1 truncate">{conv.title}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenConversation) {
                            onOpenConversation(conv.id)
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] border border-blue-200 transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare size={13} />
                        <span>Ir al Chat</span>
                      </button>
                      {onDeleteConversation && (
                        <button
                          type="button"
                          onClick={() => setConfirmTarget({ kind: 'conversation', id: conv.id, title: conv.title })}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Eliminar mensaje del salón y de Recientes"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL: CREATE UNIT / CARPETA (PORTAL SOBRE SIDEBAR) */}
      {typeof document !== 'undefined' &&
        createUnitOpen &&
        createPortal(
          <div
            onClick={() => setCreateUnitOpen(false)}
            className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-md"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl shadow-[0_24px_80px_rgba(7,23,57,0.24)] border border-slate-200/90 text-[#0F172A] max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden"
            >
              <div className="px-6 py-4 sm:px-7 sm:py-5 bg-[#F8FAFC] border-b border-slate-200/90 flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#EFF6FF] to-blue-50/80 border border-blue-200 text-[#1D4ED8] flex items-center justify-center shadow-xs flex-shrink-0">
                    <FolderPlus size={20} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-xl font-black text-[#071739] tracking-tight leading-tight">
                      Nueva Carpeta (Unidad Didáctica)
                    </h3>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200/80">
                        <School size={12} />
                        {activeClassroom.id ? activeClassroom.name : 'Salón General (Sin Asignar)'}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="text-xs font-semibold text-slate-600">
                        {activePeriodsList.find((b) => b.id === unitModalBimester)?.label || unitModalBimester}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateUnitOpen(false)}
                  className="w-9 h-9 rounded-2xl text-slate-400 hover:text-[#071739] hover:bg-slate-200/70 flex items-center justify-center transition-all cursor-pointer flex-shrink-0"
                  aria-label="Cerrar modal de carpeta"
                  title="Cerrar (Esc)"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateUnit} className="p-5 sm:p-7 space-y-4 overflow-y-auto flex-1">
                {/* Selector limpio de modo: IA CNEB vs Manual */}
                <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#F8FAFC] border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setUnitCreateTab('ai')}
                    className={`h-10 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      unitCreateTab === 'ai'
                        ? 'bg-[#1D4ED8] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-[#071739]'
                    }`}
                  >
                    <Sparkles size={15} />
                    <span>Generar con IA (CNEB)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnitCreateTab('manual')}
                    className={`h-10 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      unitCreateTab === 'manual'
                        ? 'bg-[#1D4ED8] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-[#071739]'
                    }`}
                  >
                    <FolderPlus size={15} />
                    <span>Solo Registrar</span>
                  </button>
                </div>

                {/* Selector Tipo de Unidad: Regular vs Unidad 0 Diagnóstica */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-100 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      setIsUnidadZero(false)
                      if (unitTitle.includes('Evaluación Diagnóstica')) {
                        setUnitTitle('')
                        setUnitSituation('')
                        setUnitProduct('')
                        setUnitWeeks(4)
                      }
                    }}
                    className={`h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      !isUnidadZero
                        ? 'bg-white text-[#1D4ED8] shadow-xs'
                        : 'text-slate-600 hover:text-[#071739]'
                    }`}
                  >
                    <Layers size={14} />
                    <span>Unidad Regular de Aprendizaje</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsUnidadZero(true)
                      setUnitTitle('Evaluación Diagnóstica y Acogida Socioemocional')
                      setUnitWeeks(2)
                      setUnitSituation('Evaluación del nivel de desarrollo de las competencias previas y dinámicas de integración y convivencia escolar al inicio del año lectivo.')
                      setUnitProduct('Informe Técnico Pedagógico de Evaluación Diagnóstica y Fichas de Entrada')
                    }}
                    className={`h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      isUnidadZero
                        ? 'bg-purple-700 text-white shadow-xs'
                        : 'text-purple-700 hover:bg-purple-100/60'
                    }`}
                  >
                    <Target size={14} />
                    <span>Unidad 0: Evaluación Diagnóstica</span>
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                    Título o Eje de la Unidad
                  </label>
                  <input
                    type="text"
                    value={unitTitle}
                    onChange={(e) => setUnitTitle(e.target.value)}
                    placeholder="Ej. Promovemos el consumo de alimentos saludables para fortalecer el sistema inmunológico..."
                    required
                    autoFocus
                    className="w-full h-12 px-4 rounded-xl text-xs sm:text-sm bg-[#F8FAFC] border border-slate-200 text-[#0F172A] placeholder-slate-400 outline-none focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-blue-600/15 font-medium"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                      Periodo Lectivo
                    </label>
                    <CustomSelect
                      value={unitModalBimester}
                      onChange={(val) => setUnitModalBimester(val as BimesterId)}
                      options={activePeriodsList.map((p) => ({ value: p.id, label: p.label }))}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                      Área Curricular
                    </label>
                    <CustomSelect
                      value={unitArea}
                      onChange={setUnitArea}
                      options={CNEB_AREAS_LIST}
                      searchable={true}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                      Duración Estimada
                    </label>
                    <CustomSelect
                      value={String(unitWeeks)}
                      onChange={(val) => setUnitWeeks(Number(val))}
                      options={[
                        { value: '2', label: '2 Semanas (Planificación corta)' },
                        { value: '3', label: '3 Semanas (Unidad estándar)' },
                        { value: '4', label: '4 Semanas (1 mes aprox.)' },
                        { value: '5', label: '5 Semanas' },
                        { value: '6', label: '6 Semanas (Bimestral intensiva)' },
                      ]}
                    />
                  </div>
                </div>

                {unitCreateTab === 'ai' && (
                  <div className="space-y-4 p-5 rounded-2xl bg-[#F8FAFC] border border-slate-200">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {unitAreaCompetencies.length > 0 && (
                        <div>
                          <label className="block text-[10px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                            Competencia CNEB Principal
                          </label>
                          <CustomSelect
                            value={unitCompetence}
                            onChange={setUnitCompetence}
                            options={unitAreaCompetencies.map((comp) => ({
                              value: comp.name,
                              label: comp.name,
                            }))}
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-[10px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                          Enfoque Transversal Priorizado
                        </label>
                        <CustomSelect
                          value={unitEnfoque}
                          onChange={setUnitEnfoque}
                          options={CNEB_ENFOQUES_TRANSVERSALES.map((enf) => ({
                            value: enf.name,
                            label: enf.name,
                          }))}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div>
                        <label className="block text-[10px] font-bold text-[#071739] mb-1.5 flex items-center gap-1.5">
                          <Calendar size={12} className="text-[#1D4ED8]" />
                          <span>Inicio (opcional)</span>
                        </label>
                        <input
                          type="date"
                          value={unitStartDate}
                          onChange={(e) => setUnitStartDate(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-[#0F172A] outline-none focus:border-[#2563EB]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-[#071739] mb-1.5 flex items-center gap-1.5">
                          <Calendar size={12} className="text-[#1D4ED8]" />
                          <span>Término (opcional)</span>
                        </label>
                        <input
                          type="date"
                          value={unitEndDate}
                          onChange={(e) => setUnitEndDate(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-[#0F172A] outline-none focus:border-[#2563EB]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-[#071739] mb-1.5">
                          Producto Final / Evidencia
                        </label>
                        <input
                          type="text"
                          value={unitProduct}
                          onChange={(e) => setUnitProduct(e.target.value)}
                          placeholder="Ej. Cartilla, mural o infografía"
                          className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-[#0F172A] placeholder-slate-400 outline-none focus:border-[#2563EB]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                    Situación Significativa (Contexto y Reto Comunitario)
                  </label>
                  <textarea
                    value={unitSituation}
                    onChange={(e) => setUnitSituation(e.target.value)}
                    rows={4}
                    placeholder="Describe el contexto de tu comunidad escolar, el reto para los estudiantes y la pregunta orientadora..."
                    className="w-full p-3.5 rounded-xl text-xs sm:text-sm bg-[#F8FAFC] border border-slate-200 text-[#0F172A] placeholder-slate-400 outline-none focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-blue-600/15 font-medium leading-relaxed"
                  />
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setCreateUnitOpen(false)}
                    className="flex-1 h-11 rounded-2xl text-xs sm:text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 h-11 rounded-full text-xs sm:text-sm font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-xs transition-all cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    {unitCreateTab === 'ai' ? (
                      <>
                        <Sparkles size={15} />
                        <span>Crear y Generar con IA</span>
                      </>
                    ) : (
                      <span>Guardar Carpeta</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL: ADD SESSION TO UNIT (PORTAL SOBRE SIDEBAR) */}
      {typeof document !== 'undefined' &&
        addSessionUnitId &&
        createPortal(
          <div
            onClick={() => setAddSessionUnitId(null)}
            className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-md"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl shadow-[0_24px_80px_rgba(7,23,57,0.24)] border border-slate-200/90 text-[#0F172A] max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden"
            >
              <div className="px-6 py-4 sm:px-7 sm:py-5 bg-[#F8FAFC] border-b border-slate-200/90 flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#EFF6FF] to-blue-50/80 border border-blue-200 text-[#1D4ED8] flex items-center justify-center shadow-xs flex-shrink-0">
                    <FileText size={20} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-xl font-black text-[#071739] tracking-tight leading-tight">
                      Agregar Mensaje o Sesión a la Carpeta
                    </h3>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200/80">
                        <School size={12} />
                        {activeClassroom.id ? activeClassroom.name : 'Salón General (Sin Asignar)'}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="text-xs font-semibold text-slate-500">
                        Carpeta / Unidad Activa
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAddSessionUnitId(null)}
                  className="w-9 h-9 rounded-2xl text-slate-400 hover:text-[#071739] hover:bg-slate-200/70 flex items-center justify-center transition-all cursor-pointer flex-shrink-0"
                  aria-label="Cerrar modal de sesión"
                  title="Cerrar (Esc)"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleAddSessionSubmit} className="p-6 sm:p-7 space-y-5 overflow-y-auto flex-1">
                <div>
                  <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                    Título de la Sesión o Instrumento
                  </label>
                  <input
                    type="text"
                    value={sessionTitle}
                    onChange={(e) => setSessionTitle(e.target.value)}
                    placeholder="Ej. Sesión: Fracciones equivalentes aplicadas al presupuesto familiar..."
                    required
                    autoFocus
                    className="w-full h-12 px-4 rounded-xl text-xs sm:text-sm bg-[#F8FAFC] border border-slate-200 text-[#0F172A] placeholder-slate-400 outline-none focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-blue-600/15 font-medium"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                      Área Curricular
                    </label>
                    <CustomSelect
                      value={sessionArea}
                      onChange={setSessionArea}
                      options={[
                        { value: 'Comunicación', label: 'Comunicación' },
                        { value: 'Matemática', label: 'Matemática' },
                        { value: 'Ciencia y Tecnología', label: 'Ciencia y Tecnología' },
                        { value: 'Ciencias Sociales', label: 'Ciencias Sociales' },
                        { value: 'DPCC', label: 'DPCC (Desarrollo Personal)' },
                        { value: 'EPT', label: 'EPT (Educación para el Trabajo)' },
                        { value: 'Tutoría', label: 'Tutoría y Orientación' },
                        { value: 'Primaria Integral', label: 'Primaria Integral' },
                        { value: 'Evaluación Formativa', label: 'Evaluación Formativa' },
                      ]}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                      Especialista CNEB
                    </label>
                    <CustomSelect
                      value={sessionAgentId}
                      onChange={setSessionAgentId}
                      options={AGENTS.map((ag) => ({
                        value: ag.id,
                        label: `${ag.name} (${ag.badge})`,
                      }))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                      Tipo de Documento
                    </label>
                    <CustomSelect
                      value={sessionType}
                      onChange={(val) => setSessionType(val as any)}
                      options={[
                        { value: 'sesion', label: 'Sesión de Aprendizaje CNEB' },
                        { value: 'rubrica', label: 'Rúbrica / Lista de Cotejo' },
                        { value: 'informe', label: 'Ficha Práctica / Material Didáctico' },
                      ]}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#071739] uppercase tracking-wider mb-1.5">
                      Duración de la Sesión
                    </label>
                    <CustomSelect
                      value={String(sessionDuration)}
                      onChange={(val) => setSessionDuration(Number(val))}
                      options={[
                        { value: '45', label: '45 minutos (1 bloque pedagógico)' },
                        { value: '90', label: '90 minutos (2 bloques pedagógicos)' },
                        { value: '135', label: '135 minutos (3 bloques pedagógicos)' },
                      ]}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setAddSessionUnitId(null)}
                    className="flex-1 h-11 rounded-2xl text-xs sm:text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 h-11 rounded-full text-xs sm:text-sm font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-xs transition-all cursor-pointer"
                  >
                    Guardar Sesión
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL DE CONFIRMACIÓN PARA CARPETA / SESIÓN */}
      <ConfirmModal
        variant="light"
        isOpen={Boolean(confirmTarget)}
        title={
          confirmTarget?.kind === 'folder'
            ? '¿Vaciar todas las carpetas de este salón?'
            : confirmTarget?.kind === 'unit'
            ? '¿Eliminar esta carpeta completa?'
            : confirmTarget?.kind === 'conversation'
            ? '¿Eliminar este mensaje?'
            : '¿Eliminar este documento?'
        }
        description={
          confirmTarget?.kind === 'folder'
            ? `Se eliminarán todas las carpetas (unidades), sus documentos y los chats asociados en Recientes para "${confirmTarget.title}". El salón seguirá intacto.`
            : confirmTarget?.kind === 'unit'
            ? `Se eliminará la carpeta "${confirmTarget.title}", todos sus mensajes/documentos y sus chats asociados en Recientes. El salón permanecerá intacto.`
            : confirmTarget?.kind === 'conversation'
            ? `Se eliminará el mensaje "${confirmTarget.title}" de este salón y de Recientes.`
            : `Se eliminará "${confirmTarget?.title || ''}" de esta carpeta.`
        }
        confirmLabel="Sí, eliminar"
        cancelLabel="Cancelar"
        tone="danger"
        onConfirm={handleConfirmTargetDelete}
        onCancel={() => setConfirmTarget(null)}
      />

      {/* MODAL DE CONFIRMACIÓN PARA ELIMINAR SALÓN (VISTA DETALLE) */}
      <ConfirmModal
        variant="light"
        isOpen={Boolean(classroomToDelete)}
        title="¿Eliminar este Salón?"
        description={`Estás a punto de eliminar el salón "${classroomToDelete?.name || ''}". Se borrarán sus carpetas, documentos y chats vinculados de Recientes.`}
        confirmLabel="Sí, Eliminar"
        cancelLabel="Cancelar"
        tone="danger"
        onConfirm={confirmDeleteClassroom}
        onCancel={() => setClassroomToDelete(null)}
      />

      {typeof document !== 'undefined' &&
        templatePreviewOpen &&
        activeClassroom.sessionTemplate &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setTemplatePreviewOpen(false)}
          >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[82vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#071739] truncate">
                  Estructura de Plantilla: {activeClassroom.sessionTemplate.fileName}
                </h3>
                <p className="text-[11px] text-slate-500">
                  El Asistente IA replicará estas secciones y columnas de tabla al generar sesiones en {activeClassroom.name}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTemplatePreviewOpen(false)}
                className="p-1.5 text-slate-400 hover:text-[#071739] rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1 bg-white">
              <pre className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700 font-sans">
                {activeClassroom.sessionTemplate.rawText}
              </pre>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}
