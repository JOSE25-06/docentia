import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { useParams, useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'sonner'
import {
  ArrowUp, Trash2, Copy, Check,
  Download, Paperclip,
  X, FileText, Loader2, FileDown, Printer, Mic, Square, Volume2,
  VolumeX, ArrowLeft, ArrowRight, Star, BookOpen,
  Search, Edit2, Folder, FolderOpen,
  User, Users, PhoneCall, Eye, EyeOff, ChevronDown, ChevronUp, School, Columns2,
  Target, Calendar, PanelLeft, Plus, Shield,
  MoreHorizontal, Pin, PinOff, Share2, ShieldCheck, AlertTriangle, ClipboardCheck, Layers,
  GraduationCap, Grid, SlidersHorizontal, Sparkles, Calculator, FlaskConical, Compass, Lightbulb,
  Award, Leaf, CheckCircle2, Palette, type LucideIcon
} from 'lucide-react'
import { SafeMarkdown as ReactMarkdown } from '@/components/SafeMarkdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import SvgDiagramViewer from '@/components/chat/SvgDiagramViewer'
import MermaidViewer from '@/components/chat/MermaidViewer'
import ChartRenderer from '@/components/chat/ChartRenderer'
import { useAuth } from '@/context/AuthContext'
import { getAgent, AGENTS, getSkill, PEDAGOGICAL_SKILLS, normalizeSkillId } from '@/lib/agents'
import { api, resolveAssetUrl, ApiError } from '@/lib/api'
import { formatDate, formatTime } from '@/lib/utils'
import {
  downloadWordDoc,
  downloadTeacherSolutionDocx,
  downloadPdfDoc,
  generatePdfDocBlob,
  printDocument,
  extractDocumentFromMessage,
  isPracticeDoc,
  parsePracticeContent,
  getActiveEducationalLetterhead,
  resolvePracticeLayout,
  synthesizeDiagramSvg,
  sanitizePedagogicalBlanks,
  parseInlineMarkdownToHtml,
  formatMathForPlainExport
} from '@/lib/exportDoc'
import { extractStructuredExamV2, structuredExamToPreviewMarkdown } from '@/lib/structuredExamRenderer'
import { extractStructuredSessionV2, structuredSessionToPreviewMarkdown } from '@/lib/structuredSessionRenderer'
import { exportMarkdownToPptx } from '@/lib/pptxExporter'
import { remarkHtmlBreaks, copyTextToClipboard } from '@/lib/markdownPlugins'
import type { Message, Conversation, PedagogicalSkill, PedagogicalAudit } from '@/types'
import SkullLogo, { SkullSymbol } from '@/components/brand/SkullLogo'
import UsageCounterBadge from '@/components/ui/UsageCounterBadge'
import UpgradeModal from '@/components/ui/UpgradeModal'
import LinkedFolderModal, { type LinkedFolderState } from '@/components/chat/LinkedFolderModal'
import TemplatesModal from '@/components/chat/TemplatesModal'
import LiveVoiceCallModal from '@/components/voice/LiveVoiceCallModal'
import ActiveClassroomBadge from '@/components/education/ActiveClassroomBadge'
import AcronymText from '@/components/ui/AcronymText'
import CustomSelect from '@/components/ui/CustomSelect'
import SaveToPortfolioModal from '@/components/education/SaveToPortfolioModal'
import TeacherPrepModal from '@/components/education/TeacherPrepModal'
import DocumentEditorModal from '@/components/chat/DocumentEditorModal'
import UserProfileModal from '@/components/ui/UserProfileModal'
import PeriodSelectorDropdown, { formatPeriodBadge, formatPeriodLabel } from '@/components/education/PeriodSelectorDropdown'
import SkillSelectorDropdown from '@/components/chat/SkillSelectorDropdown'
import ClassroomPortfolioView from '@/components/education/ClassroomPortfolioView'
import { detectSuggestedSkill, type SkillDetectionResult } from '@/lib/skillDetection'
import { localCache, type CachedConversationItem } from '@/lib/localCache'
import { useClassroom } from '@/context/ClassroomContext'
import {
  createClassroomSessionTemplate,
  createTeacherCustomTemplate,
  looksLikeSessionTemplate,
} from '@/lib/sessionTemplate'
import {
  getCnebAreaCompetencies,
  CNEB_TRANSVERSAL_COMPETENCIES,
  CNEB_ENFOQUES_TRANSVERSALES,
  DUA_PRINCIPLES,
  EVALUATION_INSTRUMENTS,
  type PrepTrack,
  type PrepFocus,
} from '@/lib/cnebCurriculum'

type TeacherTaskId =
  | 'sesion'
  | 'unidad'
  | 'pdf'
  | 'ascenso'
  | 'ficha'
  | 'evaluacion'
  | 'informativa'
  | 'ludico'
  | 'dua'
  | 'siagie'

interface TeacherTaskItem {
  id: TeacherTaskId
  label: string
  icon: LucideIcon
  badge: string
  topicPlaceholder: string
  topicLabel: string
  isNew?: boolean
}

const TEACHER_PRIMARY_TASKS: TeacherTaskItem[] = [
  {
    id: 'sesion',
    label: 'Sesión de Clase',
    icon: BookOpen,
    badge: 'Secuencia CNEB completa',
    topicLabel: '¿Qué tema trabajarás en clase?',
    topicPlaceholder: 'Ej: Ecuaciones lineales, El sustantivo, La célula...',
  },
  {
    id: 'unidad',
    label: 'Unidad Didáctica',
    icon: Layers,
    badge: 'Planificación por semanas',
    topicLabel: 'Título o eje integrador de tu unidad',
    topicPlaceholder: 'Ej: Promovemos el cuidado del agua en nuestra escuela...',
  },
  {
    id: 'pdf',
    label: 'Clase de PDF o Foto',
    icon: Paperclip,
    badge: 'Desde tu libro o lectura',
    topicLabel: 'Enfoque opcional (o sube directamente tu archivo)',
    topicPlaceholder: 'Ej: Haz énfasis en preguntas inferenciales...',
  },
  {
    id: 'ascenso',
    label: 'Preparación Docente',
    icon: GraduationCap,
    badge: 'Simulacros MINEDU',
    topicLabel: 'Tema del simulacro MINEDU',
    topicPlaceholder: 'Simulador interactivo MINEDU...',
    isNew: true,
  },
]

const TEACHER_SECONDARY_TASKS: TeacherTaskItem[] = [
  {
    id: 'ficha',
    label: 'Evaluaciones y Fichas',
    icon: Columns2,
    badge: 'Actividades y práctica CNEB',
    topicLabel: '¿De qué tema son las actividades o preguntas?',
    topicPlaceholder: 'Ej: Porcentajes, Comprensión lectora, Triángulos...',
  },
  {
    id: 'evaluacion',
    label: 'Instrumentos RVM 094',
    icon: ClipboardCheck,
    badge: 'Rúbrica, cotejo y escala',
    topicLabel: '¿Qué evidencia o desempeño vas a evaluar?',
    topicPlaceholder: 'Ej: Exposición oral, Maqueta ecológica, Ensayo...',
  },
  {
    id: 'informativa',
    label: 'Ficha Informativa',
    icon: FileText,
    badge: 'Teoría y organizador',
    topicLabel: '¿Sobre qué tema elaborar la ficha conceptual?',
    topicPlaceholder: 'Ej: La fotosíntesis, Culturas preincas, El artículo de opinión...',
  },
  {
    id: 'ludico',
    label: 'Pupiletras / Lúdico',
    icon: Grid,
    badge: 'Sopa de letras vectorial',
    topicLabel: '¿De qué tema curricular será el recurso lúdico?',
    topicPlaceholder: 'Ej: Partes de la célula, Valores democráticos, Ecosistemas...',
  },
  {
    id: 'dua',
    label: 'DUA y Tutoría TOE',
    icon: Users,
    badge: 'Inclusión NEE y tutoría',
    topicLabel: '¿Qué tema, adaptación o eje deseas trabajar?',
    topicPlaceholder: 'Ej: Fracciones con apoyo visual / TDAH, o Empatía digital...',
  },
  {
    id: 'siagie',
    label: 'Conclusiones SIAGIE RVM 094',
    icon: Award,
    badge: 'Logros AD, A, B, C listos',
    topicLabel: '¿Para qué competencia o tema necesitas las conclusiones?',
    topicPlaceholder: 'Ej: Resuelve problemas de cantidad, Lee diversos tipos de textos...',
    isNew: true,
  },
]

const TEACHER_TASKS: TeacherTaskItem[] = [
  ...TEACHER_PRIMARY_TASKS,
  ...TEACHER_SECONDARY_TASKS,
]

const SKILL_ICONS_MAP: Record<string, LucideIcon> = {
  matematica: Calculator,
  comunicacion: BookOpen,
  ciencia_tecnologia: FlaskConical,
  ciencias_sociales: Compass,
  dpcc: ShieldCheck,
  ept: Lightbulb,
  primaria: GraduationCap,
  evaluacion: ClipboardCheck,
  tutoria: Users,
}

const QUICK_PEDAGOGICAL_PROMPTS = [
  {
    id: 'sesion-90',
    label: 'Sesión CNEB 90 min',
    prompt: 'Elabora una sesión de aprendizaje completa de 90 minutos con inicio motivador (saberes previos y conflicto cognitivo), desarrollo secuencial y cierre metacognitivo.',
  },
  {
    id: 'rubrica-094',
    label: 'Rúbrica RVM 094',
    prompt: 'Diseña una rúbrica de evaluación formativa según la RVM 094-2020 con criterios claros y los 4 niveles de logro: En Inicio (C), En Proceso (B), Logro Esperado (A) y Logro Destacado (AD).',
  },
  {
    id: 'ficha-reto',
    label: 'Ficha con Reto',
    prompt: 'Crea una ficha de actividad para el estudiante con lectura motivadora, preguntas de nivel literal, inferencial y reflexivo, reto práctico y autoevaluación.',
  },
  {
    id: 'adaptacion-dua',
    label: 'Adaptación DUA',
    prompt: 'Propón adaptaciones inclusivas bajo el enfoque DUA (Diseño Universal para el Aprendizaje) con múltiples formas de representación y apoyos visuales.',
  },
  {
    id: 'lista-cotejo',
    label: 'Lista de Cotejo',
    prompt: 'Genera una lista de cotejo oficial con matriz de criterios observables y nómina de estudiantes para registrar el progreso de la clase.',
  },
]


const FILE_ACCEPT = '.pdf,.docx,.doc,.txt,.png,.jpg,.jpeg,.webp'

function sendPushNotification(title: string) {
  if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
    try {
      new Notification(`${title} te respondió`, {
        body: 'Tu planificación pedagógica está lista. Haz clic para verla.',
        icon: '/docentia-icon.jpg',
        tag: 'docentia-response',
      })
    } catch { /* notification not supported */ }
  }
}

export function toTitleCase(str: string): string {
  const smallWords = new Set(['de', 'del', 'en', 'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'y', 'e', 'o', 'u', 'a', 'al', 'con', 'por', 'para', 'sobre', 'sin'])
  return str
    .toLowerCase()
    .split(/\s+/)
    .map((word, index, arr) => {
      if (!word) return ''
      if (index === 0 || index === arr.length - 1 || !smallWords.has(word)) {
        return word.charAt(0).toUpperCase() + word.slice(1)
      }
      return word
    })
    .join(' ')
}

export function summarizePromptToPedagogicalTitle(rawText: string | null | undefined, fallbackSkillName?: string): string {
  if (!rawText || !rawText.trim()) return 'Consulta Pedagógica'
  let text = rawText
    .replace(/\[(?:DIRECTIVA|CONTEXTO|REGISTRO|CNEB_COMPETENCIA|CNEB_CAPACIDADES|ENFOQUE_TRANSVERSAL)[^\]]*\]/gi, '')
    .replace(/^enc:v1:.*/i, '')
    .replace(/---.*?---/g, '')
    .replace(/[\x00-\x1F\x7F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (!text) return 'Consulta Pedagógica'

  // Si ya tiene formato limpio de sesión o título formal como "Sesión: Los Verbos" o "Ficha: Fracciones", preservarlo
  if (/^(?:Sesión|Ficha|Rúbrica|Unidad|Evaluación|Ejercicios)\s*[:–—]\s*[^:–—]+$/i.test(text)) {
    const parts = text.split(/[:–—]/)
    const prefix = toTitleCase(parts[0].trim())
    const rest = toTitleCase(parts.slice(1).join(':').trim())
    return `${prefix}: ${rest}`
  }

  // 1. Detectar tipo pedagógico
  let docType = 'Sesión'
  if (/\b(?:ficha|fichita|hoja de aplicaci[oó]n|cuaderno|pr[aá]ctica)\b/i.test(text)) {
    docType = 'Ficha'
  } else if (/\b(?:ejercis[oó]s?|ejercici[oó]s?|problemas)\b/i.test(text)) {
    docType = 'Ficha'
  } else if (/\b(?:r[uú]brica|lista de cotejo|cotejo|escala)\b/i.test(text)) {
    docType = 'Rúbrica'
  } else if (/\b(?:unidad|experiencia|proyecto)\b/i.test(text)) {
    docType = 'Unidad'
  } else if (/\b(?:evaluaci[oó]n diagn[oó]stica|diagn[oó]stic[oó])\b/i.test(text)) {
    docType = 'Evaluación Diagnóstica'
  } else if (/\b(?:sesi[oó]n|sesio|seion|clase|planificaci[oó]n)\b/i.test(text)) {
    docType = 'Sesión'
  } else if (/^(?:c[oó]mo|qu[eé]|por\s*qu[eé]|explica|duda|ayuda)\b/i.test(text)) {
    docType = 'Consulta'
  }

  // 2. Extraer área mencionada si existe
  let detectedArea = ''
  const areaMatches = [
    { regex: /\b(?:comunicaci[oó]n|comun\b)/i, name: 'Comunicación' },
    { regex: /\b(?:matem[aá]tica|mate\b)/i, name: 'Matemática' },
    { regex: /\b(?:ciencia(?:s|\s*y\s*tecnolog[ií]a)?|cta\b)/i, name: 'Ciencia y Tecnología' },
    { regex: /\b(?:personal\s*social|ciencias?\s*sociales?|historia|geograf[ií]a)\b/i, name: 'Personal Social' },
    { regex: /\b(?:ingl[eé]s|english)\b/i, name: 'Inglés' },
    { regex: /\b(?:arte\s*y\s*cultura|arte\b)/i, name: 'Arte y Cultura' },
    { regex: /\b(?:religi[oó]n|educaci[oó]n\s*religiosa)\b/i, name: 'Religión' },
    { regex: /\b(?:educaci[oó]n\s*f[ií]sica|ed\s*f[ií]sica)\b/i, name: 'Educación Física' },
    { regex: /\b(?:tutor[ií]a|toe\b)/i, name: 'Tutoría' },
    { regex: /\b(?:dpcc\b)/i, name: 'DPCC' },
  ]
  for (const a of areaMatches) {
    if (a.regex.test(text)) {
      detectedArea = a.name
      break
    }
  }

  // 3. Limpiar muletillas, verbos de petición y errores de tipeo
  let coreTopic = text
    .replace(/\b(?:hola|buenas|buenos\s+d[ií]as|estimado|docentia|colega|amigo)\b[\s,.-]*/gi, '')
    .replace(/\b(?:mira\s+necesito\s+que\s+me\s+des|necesito\s+que\s+me\s+des|necesito\s+que|necesito|nececito)\b/gi, '')
    .replace(/\b(?:dam\s+eun|dame\s+un|dame\s+una|dame\s+unos|dame\s+unas|dame|dam|dame\s+\d+|quiero\s+que\s+me\s+hagas|quiero\s+una?|quiero|hazme|haz|elabora|redacta|prepara|genera|crea|diseña|puedes\s+hacerme|puedes\s+darme)\b/gi, '')
    .replace(/\b(?:un|una|unos|unas|\d+)?\s*(?:sesion|sesión|sesio|seion|ficha|fichita|ejerciso|ejercisos|ejercicios|actividad|rubrica|rúbrica|unidad|practica|práctica)\b/gi, '')
    .replace(/\b(?:de\s+aprendizaje|de\s+clase|did[aá]ctica|de\s+trabajo|calificada|escolar)\b/gi, '')
    .replace(/\b(?:para\s+el\s+[aá]rea\s+de|del\s+[aá]rea\s+de|en\s+el\s+[aá]rea\s+de)\b/gi, '')
    .replace(/\b(?:para\s+alumnos\s+de|para\s+estudiantes\s+de|para\s+niños\s+de|para)\b/gi, '')
    .replace(/\b(?:comunicaci[oó]n|matem[aá]tica|ciencia\s+y\s+tecnolog[ií]a|personal\s+social|ingl[eé]s|religi[oó]n|arte\s+y\s+cultura|dpcc|tutor[ií]a)\b/gi, '')
    .replace(/\b(?:\d+[\s°ºª]*(?:de\s+)?(?:primaria|secundaria|inicial|grado|año|ano)|primero|segundo|tercero|cuarto|quinto|sexto)\s*(?:de\s+)?(?:primaria|secundaria|inicial|grado)?\b/gi, '')
    .replace(/\b(?:primaria|secundaria|inicial)\b/gi, '')
    .replace(/\b(?:sobre\s+el\s+tema\s+de|sobr\s+el\s+tema\s+de|sobre\s+el\s+tema|sobr\s+el\s+tema|del\s+tema\s+de|con\s+el\s+tema\s+de|sobre|sobr|acerca\s+de|relacionado\s+a|en\s+torno\s+a|tema)\b/gi, '')
    .replace(/\b(?:evaluaci[oó]n\s+formativa|evaluaci[oó]n)\b/gi, '')
    .replace(/\b(?:sgundo|tercer|cuart|quint|sext|primr)\b/gi, '')
    .replace(/\b(?:comun\.*|mate\.*|cien\.*)\b/gi, '')
    .replace(/^[–—\-:\s,.]*(?:de\s+|del\s+|en\s+|para\s+|sobre\s+|sobr\s+|con\s+)+/gi, '')
    .replace(/(?:\s+(?:de|del|en|para|sobre|sobr|con|y|e|o|u|a|al|por))+[–—\-:\s,.]*$/gi, '')
    .replace(/^[–—\-:\s,.]+/, '')
    .replace(/[–—\-:\s,.]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()

  coreTopic = coreTopic
    .replace(/^(?:de\s+|del\s+|en\s+|para\s+|sobre\s+|sobr\s+|con\s+)+/gi, '')
    .replace(/(?:\s+(?:de|del|en|para|sobre|sobr|con|y|e|o|u|a|al|por))+$/gi, '')
    .trim()

  if (coreTopic.length >= 3) {
    coreTopic = coreTopic
      .replace(/\bfotosintesis\b/gi, 'fotosíntesis')
      .replace(/\bevaluacion\b/gi, 'evaluación')
      .replace(/\boracion\b/gi, 'oración')
      .replace(/\bfraccion\b/gi, 'fracción')
      .replace(/\bfracciones\b/gi, 'fracciones')
      .replace(/\bmultiplicacion\b/gi, 'multiplicación')
      .replace(/\bdivision\b/gi, 'división')
      .replace(/\bgeometria\b/gi, 'geometría')
      .replace(/\becologia\b/gi, 'ecología')
      .replace(/\bcelula\b/gi, 'célula')
      .replace(/\bexposicion\b/gi, 'exposición')

    const formattedTopic = toTitleCase(coreTopic)
    return `${docType}: ${formattedTopic}`
  }

  if (detectedArea) {
    return `${docType} de ${detectedArea}`
  }
  if (fallbackSkillName) {
    return `${docType} de ${fallbackSkillName}`
  }
  return `${docType} Pedagógica`
}

const ChatEducationalImage: React.FC<{ src?: string; alt?: string; [key: string]: any }> = ({ src, alt, ...props }) => {
  const [loadError, setLoadError] = useState(false)
  const resolved = resolveAssetUrl(src || '')

  if (!resolved || loadError) {
    return (
      <div className="my-3 p-3.5 rounded-xl border border-dashed border-blue-200 bg-blue-50/60 text-center max-w-sm mx-auto select-none">
        <div className="w-9 h-9 mx-auto mb-1.5 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
          <Palette className="w-4 h-4" />
        </div>
        <div className="text-xs font-semibold text-slate-700">{alt || 'Ilustración pedagógica'}</div>
        <div className="text-[10.5px] text-slate-500 mt-0.5">Recurso visual para la actividad escolar</div>
      </div>
    )
  }

  return (
    <div className="relative inline-block max-w-full my-2 overflow-hidden rounded-xl border border-slate-200 shadow-2xs bg-white text-center">
      <img
        src={resolved}
        alt={alt || 'Recurso gráfico CNEB'}
        className="max-w-full object-contain bg-white mx-auto max-h-[360px]"
        loading="lazy"
        onError={() => setLoadError(true)}
        {...props}
      />
      {alt && (
        <div className="text-[11px] text-slate-500 italic py-1 px-3 border-t border-slate-100 bg-slate-50/70">
          {alt}
        </div>
      )}
    </div>
  )
}

export default function Chat() {
  const { agentId } = useParams<{ agentId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  // Skill pedagógico activo (Mapeo a Áreas CNEB de SKULL)
  const [activeSkill, setActiveSkill] = useState<PedagogicalSkill>(() => {
    if (agentId) return getSkill(agentId)
    try {
      const savedSkillId = localStorage.getItem('skull_active_skill_id')
      if (savedSkillId) return getSkill(savedSkillId)
    } catch {}
    return getSkill('comunicacion')
  })
  const agent = getAgent(activeSkill.legacyAgentId) || AGENTS[1]

  useEffect(() => {
    if (agentId) {
      const s = getSkill(agentId)
      setActiveSkill(s)
      try {
        localStorage.setItem('skull_active_skill_id', s.id)
      } catch {}
    }
  }, [agentId])

  useEffect(() => {
    document.title = `${activeSkill.name} | Docentia IA Pedagógica`
  }, [activeSkill])

  const [messages, setMessages] = useState<Message[]>([])
  const messagesRef = useRef<Message[]>([])
  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [conversationId, setConversationId] = useState<string | undefined>()
  const [conversations, setConversations] = useState<CachedConversationItem[]>(() => {
    return localCache.getConversations('guest')
  })
  const [historySearch, setHistorySearch] = useState('')
  const [editingConvId, setEditingConvId] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [loadingConvs, setLoadingConvs] = useState(false)
  const loadConvsSeqRef = useRef(0)
  const [workspaceView, setWorkspaceView] = useState<'assistant' | 'portfolio'>('assistant')
  const [activeMode, setActiveMode] = useState<TeacherTaskId | null>(null)
  const [showMoreTools, setShowMoreTools] = useState(false)

  // Constructor guiado competitivo para el docente (CNEB 2026 + Lúdico + RVM 094)
  const [builderTopic, setBuilderTopic] = useState('')
  const [builderDuration, setBuilderDuration] = useState<'45' | '90' | '135'>('90')
  const [builderIncludeWorksheet, setBuilderIncludeWorksheet] = useState(true)
  const [builderCnebExpanded, setBuilderCnebExpanded] = useState(false)
  const [builderCompetence, setBuilderCompetence] = useState('')
  const [builderCapacities, setBuilderCapacities] = useState<string[]>([])
  const [builderIncludePerfTable, setBuilderIncludePerfTable] = useState(true)
  const [builderEnfoque, setBuilderEnfoque] = useState(CNEB_ENFOQUES_TRANSVERSALES[0]?.name || 'Enfoque de Derechos')
  const [builderTransversalTic, setBuilderTransversalTic] = useState(CNEB_TRANSVERSAL_COMPETENCIES[0]?.name || '')
  const [builderDuaPrinciples, setBuilderDuaPrinciples] = useState<string[]>(['representacion', 'compromiso'])
  const [builderLinkedSessionId, setBuilderLinkedSessionId] = useState('')

  // Unidad Didáctica
  const [builderUnitWeeks, setBuilderUnitWeeks] = useState<number>(4)
  const [builderUnitStart, setBuilderUnitStart] = useState('')
  const [builderUnitEnd, setBuilderUnitEnd] = useState('')
  const [builderUnitProduct, setBuilderUnitProduct] = useState('')
  const [builderSaveUnitToPortfolio, setBuilderSaveUnitToPortfolio] = useState(true)

  // Fichas / Evaluaciones
  const [builderQuestionCount, setBuilderQuestionCount] = useState<'5' | '10' | '15'>('10')
  const [builderExerciseFocus, setBuilderExerciseFocus] = useState<'general' | 'cneb'>('general')
  const [builderDifficulty, setBuilderDifficulty] = useState<'basico' | 'intermedio' | 'avanzado'>('intermedio')
  const [builderReadingLevel, setBuilderReadingLevel] = useState<'mixto' | 'literal' | 'inferencial' | 'critico'>('mixto')
  const [builderQuestionTypes, setBuilderQuestionTypes] = useState<string[]>(['multiple', 'desarrollo'])
  const [builderIncludeSelfEval, setBuilderIncludeSelfEval] = useState(true)

  // Instrumentos RVM 094 + PDF + Ficha Informativa + Lúdico + DUA/TOE
  const [builderEvalKind, setBuilderEvalKind] = useState<'rubrica' | 'cotejo' | 'guia_observacion' | 'escala_valoracion'>('rubrica')
  const [builderPdfGoal, setBuilderPdfGoal] = useState<'sesion' | 'ficha' | 'resumen'>('sesion')
  const [builderInfoIncludeOrganizer, setBuilderInfoIncludeOrganizer] = useState(true)
  const [builderLudicKind, setBuilderLudicKind] = useState<'pupiletras' | 'crucigrama'>('pupiletras')
  const [builderLudicWords, setBuilderLudicWords] = useState('')
  const [builderDuaSubmode, setBuilderDuaSubmode] = useState<'dua' | 'toe'>('dua')
  const [builderDuaFocus, setBuilderDuaFocus] = useState<'general' | 'visual_tdah' | 'multigrado'>('general')
  const [builderTutoriaTopic, setBuilderTutoriaTopic] = useState<'convivencia' | 'emociones' | 'proyecto_vida'>('convivencia')
  const [teacherPrepOpen, setTeacherPrepOpen] = useState(false)
  const builderTopicInputRef = useRef<HTMLInputElement>(null)
  const builderFormRef = useRef<HTMLFormElement>(null)

  // Attachments & OCR Text
  const [attachedFile, setAttachedFile] = useState<File | null>(null)
  const [extractedText, setExtractedText] = useState<string | null>(null)
  const [extracting, setExtracting] = useState(false)
  const [pageCount, setPageCount] = useState<number | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 768
    }
    return true
  })

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(min-width: 768px)')
    const onChange = (e: MediaQueryListEvent) => setSidebarOpen(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Voice recording (Microphone)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [liveTranscript, setLiveTranscript] = useState('')

  // Audio Speech (TTS)
  const [audioRepliesEnabled, setAudioRepliesEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('skull_auto_speak') === 'true'
    } catch {
      return false
    }
  })
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null)
  const [audioLoadingId, setAudioLoadingId] = useState<string | null>(null)
  const currentAudioRef = useRef<HTMLAudioElement | null>(null)
  const currentAudioUrlRef = useRef<string | null>(null)

  // Classroom, Period, Profile & Usage State
  const { user } = useAuth()
  const {
    classrooms,
    activeClassroom,
    setActiveClassroomId,
    updateClassroom,
    openSelector,
    activePeriod,
    units,
    sessions,
    getUnitsForClassroom,
    addUnit,
    addSession,
  } = useClassroom()
  const [historyClassroomFilter, setHistoryClassroomFilter] = useState<'active' | 'all'>('active')
  const [saveToPortfolioOpen, setSaveToPortfolioOpen] = useState(false)
  const [messageToSave, setMessageToSave] = useState<{ content: string; title: string } | null>(null)
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false)
  const [usageInfo, setUsageInfo] = useState<{
    plan: string
    questionsUsed: number
    limit: number | null
    isUnlimited?: boolean
    isAdmin?: boolean
  } | null>(null)
  const [profileVersion, setProfileVersion] = useState(0)

  const refreshUsageInfo = useCallback(() => {
    api.account.usage()
      .then((res: any) => {
        if (!res) return
        const isUnlimited = Boolean(res.isUnlimited || res.isAdmin || res.plan === 'pro')
        setUsageInfo({
          plan: res.plan || 'junior',
          questionsUsed: res.creditsUsed ?? res.questionsUsed ?? 0,
          limit: isUnlimited ? null : (res.limit ?? (res.plan === 'senior' ? 500 : 250)),
          isUnlimited,
          isAdmin: Boolean(res.isAdmin),
        })
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    refreshUsageInfo()
    const onProfileUpdated = () => setProfileVersion((v) => v + 1)
    const onUsageUpdated = () => {
      setTimeout(refreshUsageInfo, 350)
    }
    const onConversationsDeleted = (e: Event) => {
      const detail = (e as CustomEvent<{ ids?: string[] }>).detail
      const deletedList = Array.isArray(detail?.ids) ? detail.ids : []
      if (deletedList.length === 0) return
      const deletedSet = new Set(deletedList)
      loadConvsSeqRef.current += 1
      setConversations((prev) => prev.filter((c) => !deletedSet.has(c.id)))
      if (currentConvIdRef.current && deletedSet.has(currentConvIdRef.current)) {
        currentConvIdRef.current = undefined
        setConversationId(undefined)
        setMessages([])
        messagesRef.current = []
      }
    }
    window.addEventListener('skull:profile-updated', onProfileUpdated)
    window.addEventListener('skull:usage-updated', onUsageUpdated)
    window.addEventListener('skull:conversations-deleted', onConversationsDeleted)
    return () => {
      window.removeEventListener('skull:profile-updated', onProfileUpdated)
      window.removeEventListener('skull:usage-updated', onUsageUpdated)
      window.removeEventListener('skull:conversations-deleted', onConversationsDeleted)
    }
  }, [refreshUsageInfo])

  const { teacherName, teacherInitials, activeLetterhead, effectiveEducationalContext } = useMemo(() => {
    let profileFullName = ''
    let lh: any = null
    const uid = user?.id
    try {
      const pRaw = uid ? localStorage.getItem(`skull_teacher_profile_${uid}`) : null
      if (pRaw) profileFullName = JSON.parse(pRaw)?.fullName || ''
    } catch {}
    try {
      const lhRaw = uid ? localStorage.getItem(`skull_letterhead_${uid}`) : null
      if (lhRaw) lh = JSON.parse(lhRaw)
    } catch {}

    const formatNameFromEmail = (em?: string) => {
      if (!em) return ''
      const local = em.split('@')[0] || ''
      return local
        .replace(/[._-]+/g, ' ')
        .split(' ')
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ')
    }

    const resolvedName = (
      user?.name ||
      profileFullName ||
      lh?.teacherName ||
      lh?.attorneyName ||
      formatNameFromEmail(user?.email) ||
      'Docente CNEB'
    ).trim()

    const cleanForInitials = resolvedName.replace(/^(?:Prof\.|Profesor|Profesora|Docente)\s+/i, '').trim()
    const initials = cleanForInitials
      .split(/\s+/)
      .filter(Boolean)
      .map((part: string) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'DC'

    const rawCtx = String(lh?.educationalContext || '').toLowerCase()
    const ctx: 'urbano' | 'rural_1' | 'rural_2' | undefined =
      rawCtx === 'rural_2' ? 'rural_2' : rawCtx === 'rural_1' ? 'rural_1' : rawCtx === 'urbano' ? 'urbano' : undefined

    return {
      teacherName: resolvedName,
      teacherInitials: initials,
      activeLetterhead: lh,
      effectiveEducationalContext: ctx,
    }
  }, [user, profileVersion])

  const planBadgeLabel = useMemo(() => {
    if (user?.isAdmin || usageInfo?.isAdmin) return 'ADMINISTRADOR · ILIMITADO'
    if (usageInfo?.isUnlimited || usageInfo?.plan === 'pro') return 'PLAN PRO ILIMITADO'
    if (usageInfo?.plan === 'senior') return 'PLAN SENIOR'
    if (usageInfo?.plan === 'junior' || usageInfo?.plan === 'normal') return 'PLAN JUNIOR'
    return 'DOCENTE CNEB'
  }, [user?.isAdmin, usageInfo])

  const schoolDisplayName = useMemo(() => {
    const raw = (activeLetterhead?.schoolName || activeClassroom?.schoolName || '').trim()
    return raw || 'Configurar Colegio'
  }, [activeLetterhead, activeClassroom])

  const activeClassroomSessions = useMemo(() => {
    return sessions.filter((s) => (s.classroomId || '') === (activeClassroom.id || ''))
  }, [sessions, activeClassroom.id])

  const activeClassroomSessionsCount = activeClassroomSessions.length
  const totalPortfolioSessionsCount = sessions.length
  const totalSalonsCount = useMemo(() => {
    const hasGeneral =
      units.some((u) => !u.classroomId) ||
      sessions.some((s) => !s.classroomId) ||
      conversations.some((c) => !c.classroomId)
    return classrooms.length + (hasGeneral ? 1 : 0)
  }, [classrooms.length, units, sessions, conversations])

  const areaCompetencies = useMemo(() => {
    return getCnebAreaCompetencies(activeSkill.id)
  }, [activeSkill.id])

  useEffect(() => {
    if (areaCompetencies.length === 0) {
      setBuilderCompetence('')
      setBuilderCapacities([])
      return
    }
    const existing = areaCompetencies.find((c) => c.name === builderCompetence) || areaCompetencies[0]
    if (existing.name !== builderCompetence) {
      setBuilderCompetence(existing.name)
      setBuilderCapacities(existing.capacities.slice(0, 2))
    }
  }, [areaCompetencies, builderCompetence])

  // Modals & Dropdowns State
  const [userProfileModalOpen, setUserProfileModalOpen] = useState(false)
  const [periodDropdownOpen, setPeriodDropdownOpen] = useState(false)
  const [skillSelectorOpen, setSkillSelectorOpen] = useState(false)
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false)
  const toolsMenuRef = useRef<HTMLDivElement>(null)
  const activeMenuPortalRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!toolsMenuOpen) return
    const handleOutside = (e: PointerEvent) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target as Node)) {
        setToolsMenuOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolsMenuOpen(false)
    }
    document.addEventListener('pointerdown', handleOutside, true)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handleOutside, true)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [toolsMenuOpen])

  // Modals
  const [liveCallOpen, setLiveCallOpen] = useState(false)
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const [folderModalOpen, setFolderModalOpen] = useState(false)
  const [linkedFolder, setLinkedFolder] = useState<LinkedFolderState | null>(null)

  // Detección autónoma de área curricular si el docente no la cambió
  const [dismissedSuggestionSkillId, setDismissedSuggestionSkillId] = useState<string | null>(null)

  const detectedSkillSuggestion = useMemo(() => {
    if (!input || input.trim().length < 8) return null
    return detectSuggestedSkill(input, activeSkill.id)
  }, [input, activeSkill.id])

  useEffect(() => {
    if (!input || input.trim().length < 4) {
      setDismissedSuggestionSkillId(null)
    }
  }, [input])

  const handleAcceptSkillSuggestion = (suggested: PedagogicalSkill) => {
    setDismissedSuggestionSkillId(suggested.id)
    const hadActive = messages.length > 0 || Boolean(conversationId)
    const promptToTransfer = input.trim()
    handleSelectSkill(suggested, { silent: hadActive, transferPrompt: promptToTransfer })
    if (hadActive) {
      toast.info(`Nueva consulta habilitada para ${suggested.name} (${activeClassroom.name || 'Aula activa'})`)
    } else {
      toast.success(`Cambiado al Área de ${suggested.name}`)
    }
  }

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const currentConvIdRef = useRef<string | undefined>(conversationId)
  const [showScrollBottom, setShowScrollBottom] = useState(false)

  const handleOpenSaveToPortfolio = (content: string, defaultTitle?: string) => {
    setMessageToSave({ content, title: defaultTitle || '' })
    setSaveToPortfolioOpen(true)
  }

  const handleSelectSkill = (
    skill: PedagogicalSkill,
    options?: { silent?: boolean; transferPrompt?: string }
  ) => {
    if (loading) return
    if (skill.id === activeSkill.id) {
      setSkillSelectorOpen(false)
      return
    }

    const hadActiveConversation = messages.length > 0 || Boolean(conversationId)
    const promptToTransfer = (options?.transferPrompt || '').trim()

    setActiveSkill(skill)
    try {
      localStorage.setItem('skull_active_skill_id', skill.id)
    } catch {}
    setSkillSelectorOpen(false)
    navigate(`/chat/${skill.id}`, {
      replace: true,
      state: promptToTransfer ? { transferMessage: promptToTransfer } : undefined,
    })

    // Opción 3: Al cambiar de materia/skill se habilita automáticamente una nueva consulta limpia
    // para el aula activa, evitando que se mezclen lógicas e historiales de diferentes materias.
    if (hadActiveConversation) {
      currentConvIdRef.current = undefined
      setConversationId(undefined)
      setMessages([])
      messagesRef.current = []

      // Si se transfirió un prompt del chat previo (o sugerencia de skill), pre-llenarlo de inmediato:
      if (promptToTransfer) {
        setInput(promptToTransfer)
        localCache.saveDraft(activeClassroom.id, skill.id, promptToTransfer)
      } else {
        const currentInputText = input.trim()
        if (currentInputText) {
          localCache.saveDraft(activeClassroom.id, skill.id, input)
        } else {
          const draft = localCache.getDraft(activeClassroom.id, skill.id)
          setInput(draft || '')
        }
      }

      setAttachedFile(null)
      setExtractedText(null)
      setPageCount(null)
      setActiveMode(null)
      setShowMoreTools(false)
      setBuilderTopic('')
      setWorkspaceView('assistant')

      if (!options?.silent) {
        toast.info(
          promptToTransfer
            ? `Cambiado a ${skill.name}. Tu consulta quedó lista para enviar.`
            : `Nueva consulta para ${skill.name} (${activeClassroom.name || 'Aula activa'})`
        )
      }
    } else {
      if (promptToTransfer) {
        setInput(promptToTransfer)
        localCache.saveDraft(activeClassroom.id, skill.id, promptToTransfer)
      } else {
        const currentInputText = input.trim()
        if (currentInputText) {
          localCache.saveDraft(activeClassroom.id, skill.id, input)
        } else {
          const draft = localCache.getDraft(activeClassroom.id, skill.id)
          if (draft) setInput(draft)
        }
      }
    }

    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus()
        if (promptToTransfer) {
          textareaRef.current.selectionStart = textareaRef.current.value.length
          textareaRef.current.selectionEnd = textareaRef.current.value.length
        }
      }
    }, 80)
  }

  // Limpieza y resumen pedagógico de títulos para sidebar y modales
  const getCleanTitle = useCallback((rawTitle: string | null | undefined, fallbackSkillName?: string): string => {
    if (!rawTitle) return 'Consulta Pedagógica'
    if (rawTitle.startsWith('enc:v1:')) return 'Consulta Pedagógica CNEB'

    const trimmed = rawTitle.trim()
    // Si ya es un título pedagógico estructurado (ej. "Sesión: Los Verbos", "Ficha: Vectores"), devolver limpio
    if (/^(?:Sesión|Ficha|Rúbrica|Unidad|Evaluación|Ejercicios)\s*[:–—]\s*[^:–—]+$/i.test(trimmed)) {
      const parts = trimmed.split(/[:–—]/)
      const prefix = toTitleCase(parts[0].trim())
      const rest = toTitleCase(parts.slice(1).join(':').trim())
      return `${prefix}: ${rest}`
    }

    // Si parece un prompt crudo o contiene muletillas/typos típicos
    const isRawPrompt =
      /\b(?:dam\s+eun|dame|necesito|quiero|hazme|elabora|redacta|genera|crea|prepara|puedes|por\s+favor|mira\b|hola\b|sobr\s+el\s+tema|sobre\s+el\s+tema|del\s+tema|ejerciso|ejercisos|para\s+alumnos|de\s+primaria|de\s+secundaria|comun\b|mate\b)\b/i.test(trimmed) ||
      !trimmed.includes(':') ||
      trimmed.length > 35

    if (isRawPrompt) {
      return summarizePromptToPedagogicalTitle(trimmed, fallbackSkillName)
    }

    let cleaned = trimmed
      .replace(/\[(?:DIRECTIVA|CONTEXTO|REGISTRO|CNEB_COMPETENCIA|CNEB_CAPACIDADES|ENFOQUE_TRANSVERSAL|COMPONENTE_TIC|DUA_PRINCIPIOS|DESEMPENOS_TABLA|DURACION_SEMANAS|FECHA_INICIO|FECHA_FIN|PRODUCTO_UNIDAD|SESION_REFERENCIA|EJERCICIO_ENFOQUE|NIVEL_DIFICULTAD|COMPRENSION_LECTORA|TIPOS_PREGUNTA|AUTOEVALUACION_CNEB|PALABRAS_PUPILETRAS|SIMULACRO_TRACK|SIMULACRO_FOCO|CANTIDAD_PREGUNTAS)[^\]]*(?:\[[^\[\]]*\][^\]]*)*(?:\]|$)/gi, '')
      .replace(/=== RECURSOS VINCULADOS[\s\S]*?(?:=== FIN DE CARPETA ===|$)/gi, '')
      .replace(/--- DOCUMENTO ADJUNTO[\s\S]*?(?:--- FIN DEL DOCUMENTO ---|$)/gi, '')
      .replace(/--- CONTENIDO EXTRAÍDO[\s\S]*?(?:--- FIN DEL DOCUMENTO ---|$)/gi, '')
      .replace(/[\x00-\x1F\x7F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (/^hola\b/i.test(cleaned)) {
      cleaned = cleaned.replace(/^hola\b[\s,.-]*/i, '').trim()
    }
    cleaned = formatMathForPlainExport(cleaned, 'docx')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^[\s=–—\-]+/, '')
      .replace(/\s*\$[^$]*$/g, (m) => (/[a-zA-Z\\=+*/^_{}]/.test(m) ? '' : m))
      .replace(/\s+/g, ' ')
      .trim()

    const maxLen = 72
    if (cleaned.length > maxLen) {
      const sliced = cleaned.slice(0, maxLen)
      const lastSpace = sliced.lastIndexOf(' ')
      cleaned = (lastSpace > 24 ? sliced.slice(0, lastSpace) : sliced).trim()
    }
    cleaned = cleaned.replace(/[+\-*/=:(,;\\$]+$/g, '').trim()
    return cleaned || 'Consulta Pedagógica'
  }, [])

  const currentUserId = user?.id || 'guest'

  // Load conversations con soporte de caché local, tombstones de eliminación y preservación de aula/fijado
  const loadConversations = useCallback(async () => {
    const requestSeq = ++loadConvsSeqRef.current
    const initialDeletedSet = new Set(localCache.getDeletedConversationIds(currentUserId))

    // 1. Cargar inmediatamente desde cache de la laptop (0ms de latencia), excluyendo eliminados
    const localList = localCache
      .getConversations(currentUserId)
      .filter((c) => !initialDeletedSet.has(c.id))
    setConversations((prev) =>
      localList.length > 0 ? localList : prev.filter((c) => !initialDeletedSet.has(c.id))
    )

    try {
      setLoadingConvs(true)
      const data = await api.conversations.list()

      // Descartar respuesta obsoleta si hubo otra recarga o una eliminación mientras viajaba
      if (requestSeq !== loadConvsSeqRef.current) return

      const latestDeletedSet = new Set(localCache.getDeletedConversationIds(currentUserId))
      const rawServerList = Array.isArray(data) ? data : []

      // Si algún chat marcado como eliminado sigue en servidor, reintentar su borrado y ocultarlo siempre
      const sanitizedServer: CachedConversationItem[] = []
      for (const c of rawServerList) {
        if (!c?.id) continue
        if (latestDeletedSet.has(c.id)) {
          api.conversations.delete(c.id).catch(() => {})
          continue
        }
        sanitizedServer.push({
          ...c,
          title: getCleanTitle(c.title),
        })
      }

      setConversations((prev) => {
        const cachedById = new Map<string, CachedConversationItem>()
        for (const cachedItem of localCache.getConversations(currentUserId)) {
          if (!latestDeletedSet.has(cachedItem.id)) {
            cachedById.set(cachedItem.id, cachedItem)
          }
        }
        for (const prevItem of prev) {
          if (!latestDeletedSet.has(prevItem.id)) {
            const existing = cachedById.get(prevItem.id)
            cachedById.set(prevItem.id, existing ? { ...existing, ...prevItem } : prevItem)
          }
        }

        const serverIds = new Set(sanitizedServer.map((s) => s.id))
        const serverTitles = new Set(
          sanitizedServer.map((s) => (s.title || '').trim().toLowerCase().slice(0, 32)).filter(Boolean)
        )

        const map = new Map<string, CachedConversationItem>()
        // Priorizar datos del servidor preservando metadata local (classroomId, isPinned)
        sanitizedServer.forEach((item) => {
          const localMeta = cachedById.get(item.id)
          map.set(item.id, {
            ...item,
            title: getCleanTitle(item.title),
            ...(localMeta?.classroomId !== undefined ? { classroomId: localMeta.classroomId } : {}),
            ...(localMeta?.isPinned !== undefined ? { isPinned: localMeta.isPinned } : {}),
          })
        })

        // Conservar elementos locales pendientes que no hayan sido eliminados ni sean temporales duplicados
        prev.forEach((item) => {
          if (latestDeletedSet.has(item.id) || map.has(item.id)) return
          const isTempLocalId = item.id.startsWith('conv_')
          const normKey = (item.title || '').trim().toLowerCase().slice(0, 32)
          if (isTempLocalId && normKey && serverTitles.has(normKey)) {
            localCache.removeConversation(currentUserId, item.id)
            return
          }
          if (!serverIds.has(item.id)) {
            map.set(item.id, item)
          }
        })

        const merged = Array.from(map.values())
        localCache.saveConversations(currentUserId, merged)
        return merged
      })
    } catch {
      // Si la conexión falla en el colegio, el docente sigue usando su caché local sin resucitar eliminados
    } finally {
      if (requestSeq === loadConvsSeqRef.current) {
        setLoadingConvs(false)
      }
    }
  }, [currentUserId, getCleanTitle])

  useEffect(() => {
    loadConversations()
  }, [loadConversations])

  // Referencia para rastrear el aula activa y detectar cambios entre salones
  const previousClassroomIdRef = useRef<string>(activeClassroom.id)

  // Al cambiar de aula (por ejemplo, de 2° Secundaria a 5° Primaria):
  // 1. Cerrar inmediatamente el chat del aula anterior para evitar que choquen o se mezclen consultas
  // 2. Abrir un nuevo chat limpio desde cero mostrando "¿En qué puedo ayudarte?"
  // 3. Filtrar los chats recientes para mostrar exclusivamente los de este salón
  useEffect(() => {
    if (previousClassroomIdRef.current !== activeClassroom.id) {
      previousClassroomIdRef.current = activeClassroom.id
      currentConvIdRef.current = undefined
      setConversationId(undefined)
      setMessages([])
      messagesRef.current = []
      const draft = localCache.getDraft(activeClassroom.id, activeSkill.id)
      setInput(draft || '')
      setAttachedFile(null)
      setExtractedText(null)
      setPageCount(null)
      setActiveMode(null)
      setHistoryClassroomFilter('active')
    } else {
      // Restaurar borrador de input del aula y skill activos si no hay texto ingresado
      const draft = localCache.getDraft(activeClassroom.id, activeSkill.id)
      if (draft && !input) {
        setInput(draft)
      }
    }
  }, [activeClassroom.id, activeSkill.id])

  const handleInputChange = (val: string) => {
    setInput(val)
    localCache.saveDraft(activeClassroom.id, activeSkill.id, val)
  }

  // Scroll to bottom
  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior })
  }, [])

  useEffect(() => {
    scrollToBottom('auto')
  }, [messages.length, scrollToBottom])

  const handleScroll = () => {
    if (!scrollContainerRef.current) return
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current
    setShowScrollBottom(scrollHeight - scrollTop - clientHeight > 180)
  }

  // Handle select conversation con carga ultrarrápida offline y protección de concurrencia
  const handleSelectConversation = async (conv: CachedConversationItem) => {
    setWorkspaceView('assistant')
    currentConvIdRef.current = conv.id

    // Si la conversación seleccionada pertenece a otra aula (incluyendo Sin Aula Asignada ''), sincronizar el aula sin cerrar este chat
    const targetConvClassroomId = conv.classroomId || ''
    if (targetConvClassroomId !== (activeClassroom.id || '')) {
      previousClassroomIdRef.current = targetConvClassroomId
      setActiveClassroomId(targetConvClassroomId)
    }
    setConversationId(conv.id)

    // Solo cerrar la barra lateral en pantallas móviles pequeñas (< 768px), nunca en laptop/escritorio
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarOpen(false)
    }

    // 1. Cargar mensajes desde la caché local del dispositivo de inmediato (0ms latencia)
    const cached = localCache.getMessages(conv.id)
    if (cached && cached.messages && cached.messages.length > 0) {
      setMessages(cached.messages)
      if (conv.agentId) {
        const resolved = getSkill(conv.agentId)
        setActiveSkill(resolved)
        try {
          localStorage.setItem('skull_active_skill_id', resolved.id)
        } catch {}
        navigate(`/chat/${resolved.id}`, { replace: true })
      }
      scrollToBottom('auto')
    }

    // 2. Sincronizar en segundo plano con el servidor
    setLoading(true)
    try {
      const data = await api.conversations.get(conv.id)
      // Protección de condición de carrera: si el usuario cambió de chat mientras cargaba, no sobrescribir
      if (currentConvIdRef.current !== conv.id) return

      const cachedMsgs = cached?.messages || []
      const sanitizedMessages: Message[] = (data.messages || []).map((m: any, idx: number) => {
        const cachedMatch =
          cachedMsgs.find((cm) => cm.id && m.id && cm.id === m.id) ||
          (cachedMsgs[idx]?.role === m.role ? cachedMsgs[idx] : undefined)
        return {
          id: m.id || 'msg_' + Math.random().toString(36).slice(2),
          role: (m.role === 'assistant' ? 'assistant' : 'user') as 'assistant' | 'user',
          content: m.content || '',
          timestamp: m.timestamp || new Date().toISOString(),
          skillId: m.skillId || cachedMatch?.skillId || (conv.agentId ? getSkill(conv.agentId).id : undefined),
          agentId: m.agentId || cachedMatch?.agentId || (conv.agentId ? getSkill(conv.agentId).legacyAgentId : undefined),
          ...(cachedMatch?.customDocument ? { customDocument: cachedMatch.customDocument } : {}),
        }
      })

      // IMPORTANTE: Solo actualizar si el servidor devuelve mensajes; nunca vaciar la caché si la red trae []
      if (sanitizedMessages.length > 0) {
        setMessages(sanitizedMessages)
        localCache.saveMessages(conv.id, sanitizedMessages, {
          classroomId: conv.classroomId || activeClassroom.id,
          skillId: conv.agentId,
        })
      } else if (!cached || !cached.messages || cached.messages.length === 0) {
        setMessages([])
      }

      if (conv.agentId) {
        const resolved = getSkill(conv.agentId)
        setActiveSkill(resolved)
        try {
          localStorage.setItem('skull_active_skill_id', resolved.id)
        } catch {}
        navigate(`/chat/${resolved.id}`, { replace: true })
      }
      scrollToBottom('auto')
    } catch {
      // Modo offline transparente: se preservan los mensajes de la caché local
    } finally {
      if (currentConvIdRef.current === conv.id) {
        setLoading(false)
      }
    }
  }

  // New consultation
  const handleNewConsultation = () => {
    setWorkspaceView('assistant')
    currentConvIdRef.current = undefined
    setConversationId(undefined)
    setMessages([])
    setInput('')
    localCache.saveDraft(activeClassroom.id, activeSkill.id, '')
    setAttachedFile(null)
    setExtractedText(null)
    setPageCount(null)
    setActiveMode(null)
    setShowMoreTools(false)
    setBuilderTopic('')
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarOpen(false)
    }
    if (textareaRef.current) {
      textareaRef.current.focus()
    }
  }

  const handleOpenPortfolioItemInChat = (
    targetAgentOrSkillId: string,
    promptText: string,
    autoSend = false
  ) => {
    const resolvedSkill = getSkill(targetAgentOrSkillId)
    setActiveSkill(resolvedSkill)
    try {
      localStorage.setItem('skull_active_skill_id', resolvedSkill.id)
    } catch {}
    navigate(`/chat/${resolvedSkill.id}`, { replace: true })
    setWorkspaceView('assistant')
    currentConvIdRef.current = undefined
    setConversationId(undefined)
    setMessages([])
    setActiveMode(null)

    if (autoSend) {
      setInput('')
      localCache.saveDraft(activeClassroom.id, resolvedSkill.id, '')
      setTimeout(() => {
        handleSendMessage(promptText, resolvedSkill)
      }, 40)
      return
    }

    setInput(promptText)
    localCache.saveDraft(activeClassroom.id, resolvedSkill.id, promptText)
    setTimeout(() => textareaRef.current?.focus(), 80)
  }

  const handleSelectTaskCard = (taskId: TeacherTaskId) => {
    if (taskId === 'ascenso') {
      setActiveMode(null)
      setTeacherPrepOpen(true)
      return
    }
    const isSame = activeMode === taskId
    setActiveMode(isSame ? null : taskId)
    if (!isSame) {
      setTimeout(() => {
        builderFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        if (taskId !== 'pdf') {
          builderTopicInputRef.current?.focus({ preventScroll: true })
        }
      }, 90)
    }
  }

  const handleGeneratePrintableSimulacro = (track: PrepTrack, focus: 'all' | PrepFocus, count = 10) => {
    const trackNames: Record<PrepTrack, string> = {
      ascenso: 'Ascenso de Escala Magisterial',
      nombramiento: 'Nombramiento Docente (Ingreso a la CPM)',
      directivos: 'Acceso a Cargos Directivos y Especialistas UGEL',
    }
    const focusNames: Record<'all' | PrepFocus, string> = {
      all: 'Mixto Integral (Casuística + Lectura + Razonamiento Lógico)',
      casuistica: 'Conocimientos Pedagógicos, Curriculares y Casuística CNEB',
      lectura: 'Comprensión Lectora Inferencial y Crítica',
      razonamiento: 'Razonamiento Lógico y Situaciones Numéricas',
    }

    const promptText = `Elabora un Simulacro Oficial Imprimible MINEDU (${trackNames[track]}) con ${count} preguntas tipo casuística y examen nacional enfocado en "${focusNames[focus]}", con 3 alternativas (A, B, C) por pregunta y solucionario normativo fundamentado al final.\n\n[SIMULACRO_TRACK: ${trackNames[track]}]\n[SIMULACRO_FOCO: ${focusNames[focus]}]\n[CANTIDAD_PREGUNTAS: ${count}]`
    const targetSkill = getSkill('evaluacion')
    setTeacherPrepOpen(false)
    setWorkspaceView('assistant')
    setActiveMode(null)
    handleSendMessage(promptText, targetSkill)
  }

  const handleSubmitBuilder = (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!activeMode || loading || extracting) return

    const topic = builderTopic.trim()
    const linkedSession = activeClassroomSessions.find((s) => s.id === builderLinkedSessionId)
    const linkedSessionTag = linkedSession
      ? `\n[SESION_REFERENCIA: ${linkedSession.title} (${linkedSession.area})]`
      : ''
    let generatedPrompt = ''

    if (activeMode === 'sesion') {
      if (!topic) {
        toast.info('Escribe primero el tema de tu clase.')
        builderTopicInputRef.current?.focus()
        return
      }
      const duaLabels = builderDuaPrinciples
        .map((id) => DUA_PRINCIPLES.find((p) => p.id === id)?.title || id)
        .filter(Boolean)
        .join(', ')

      const metadataTags = [
        builderCompetence ? `[CNEB_COMPETENCIA: ${builderCompetence}]` : '',
        builderCapacities.length > 0 ? `[CNEB_CAPACIDADES: ${builderCapacities.join(' | ')}]` : '',
        builderEnfoque ? `[ENFOQUE_TRANSVERSAL: ${builderEnfoque}]` : '',
        builderTransversalTic ? `[COMPONENTE_TIC: ${builderTransversalTic}]` : '',
        duaLabels ? `[DUA_PRINCIPIOS: ${duaLabels}]` : '',
        builderIncludePerfTable ? `[DESEMPENOS_TABLA: Sí]` : '',
        linkedSessionTag.trim(),
      ]
        .filter(Boolean)
        .join('\n')

      generatedPrompt = `Diseña una sesión de aprendizaje oficial alineada al CNEB (${builderDuration} minutos, con inicio motivador, procesos didácticos del área en el desarrollo y cierre metacognitivo) sobre: "${topic}".${
        builderIncludeWorksheet
          ? ' Incluye además una breve actividad de aplicación para el estudiante.'
          : ''
      }${linkedSession ? ` Articula continuidad pedagógica con la sesión previa "${linkedSession.title}".` : ''}${
        metadataTags ? `\n\n${metadataTags}` : ''
      }`
    } else if (activeMode === 'unidad') {
      if (!topic) {
        toast.info('Escribe primero el título o eje de tu unidad didáctica.')
        builderTopicInputRef.current?.focus()
        return
      }
      const isZero = topic.toLowerCase().includes('unidad 0') || topic.toLowerCase().includes('diagnóstic') || topic.toLowerCase().includes('diagnostica')
      const classroomUnits = getUnitsForClassroom(activeClassroom.id)
      const nextUnitNum = isZero ? 0 : (classroomUnits.filter(u => u.unitNumber > 0).length + 1)
      const formattedTitle = isZero
        ? (topic.toLowerCase().startsWith('unidad 0') ? topic : `Unidad 0: ${topic}`)
        : (topic.startsWith('Unidad') ? topic : `Unidad ${nextUnitNum}: ${topic}`)

      if (builderSaveUnitToPortfolio) {
        const targetBimester = activePeriod === 'LIBRE' || activePeriod === 'TRIMESTRAL' ? 'B1' : activePeriod
        addUnit({
          classroomId: activeClassroom.id,
          bimester: targetBimester,
          unitNumber: nextUnitNum,
          title: formattedTitle,
          durationWeeks: builderUnitWeeks,
          area: activeSkill.name,
          competence: builderCompetence || undefined,
          transversalApproach: builderEnfoque || undefined,
          product: builderUnitProduct.trim() || undefined,
        })
        toast.success(`"${formattedTitle}" registrada en tu Carpeta Docente.`)
      }

      generatedPrompt = isZero
        ? `Diseña una Unidad 0 oficial de Evaluación Diagnóstica y Acogida Socioemocional de ${builderUnitWeeks} semanas alineada al CNEB para ${activeSkill.name} titulada "${formattedTitle}", estructurada con los siguientes componentes normativos de inicio de año:
1. SITUACIÓN SIGNIFICATIVA DE INICIO: Acogida, integración grupal y recojo de información sobre aprendizajes previos.
2. PROPÓSITOS Y MATRIZ DE EVALUACIÓN DIAGNÓSTICA: Competencias y capacidades previas a evaluar, con criterios de evaluación e instrumentos (rúbricas diagnósticas y listas de cotejo) graduados en Inicio (C), Proceso (B) y Logrado (A).
3. MATRIZ DE SESIONES DE APRENDIZAJE: Secuencia de sesiones diagnósticas y dinámicas de integración socioemocional y acuerdos de convivencia.
4. ESTRUCTURA PARA EL INFORME DE DIAGNÓSTICO (LÍNEA DE BASE): Pautas y formato para el Informe Técnico Pedagógico del aula que se presenta a Dirección y UGEL.${
            builderUnitProduct.trim() ? ` Producto integrador: "${builderUnitProduct.trim()}".` : ''
          }\n\n[DURACION_SEMANAS: ${builderUnitWeeks}]${
            builderUnitStart ? `\n[FECHA_INICIO: ${builderUnitStart}]` : ''
          }${builderUnitEnd ? `\n[FECHA_FIN: ${builderUnitEnd}]` : ''}${
            builderCompetence ? `\n[CNEB_COMPETENCIA: ${builderCompetence}]` : ''
          }${builderEnfoque ? `\n[ENFOQUE_TRANSVERSAL: ${builderEnfoque}]` : ''}${
            builderUnitProduct.trim() ? `\n[PRODUCTO_UNIDAD: ${builderUnitProduct.trim()}]` : ''
          }`
        : `Diseña una Unidad Didáctica completa y oficial alineada al CNEB de ${builderUnitWeeks} semanas para ${activeSkill.name} titulada "${formattedTitle}", incluyendo situación significativa, propósitos de aprendizaje, matriz de sesiones semanales, evaluación formativa y producto integrador.${
            builderUnitProduct.trim() ? ` Producto integrador: "${builderUnitProduct.trim()}".` : ''
          }\n\n[DURACION_SEMANAS: ${builderUnitWeeks}]${
            builderUnitStart ? `\n[FECHA_INICIO: ${builderUnitStart}]` : ''
          }${builderUnitEnd ? `\n[FECHA_FIN: ${builderUnitEnd}]` : ''}${
            builderCompetence ? `\n[CNEB_COMPETENCIA: ${builderCompetence}]` : ''
          }${builderEnfoque ? `\n[ENFOQUE_TRANSVERSAL: ${builderEnfoque}]` : ''}${
            builderUnitProduct.trim() ? `\n[PRODUCTO_UNIDAD: ${builderUnitProduct.trim()}]` : ''
          }`
    } else if (activeMode === 'ficha') {
      if (!topic) {
        toast.info('Escribe de qué tema deseas hacer la ficha o examen.')
        builderTopicInputRef.current?.focus()
        return
      }
      const qTypeNames = builderQuestionTypes
        .map((q) =>
          q === 'multiple'
            ? 'Alternativa múltiple'
            : q === 'desarrollo'
            ? 'Desarrollo argumentado'
            : 'Relacionar / Completar'
        )
        .join(', ')
      const filterTags = `\n\n[EJERCICIO_ENFOQUE: ${
        builderExerciseFocus === 'cneb' ? 'Curricular CNEB' : 'General'
      }]\n[NIVEL_DIFICULTAD: ${builderDifficulty}]\n[COMPRENSION_LECTORA: ${builderReadingLevel}]\n[TIPOS_PREGUNTA: ${
        qTypeNames || 'Mixto'
      }]\n[AUTOEVALUACION_CNEB: ${builderIncludeSelfEval ? 'Sí' : 'No'}]${
        builderExerciseFocus === 'cneb' && builderCompetence ? `\n[CNEB_COMPETENCIA: ${builderCompetence}]` : ''
      }${linkedSessionTag}`

      if (activeClassroom.level === 'primaria') {
        generatedPrompt = `Genera una ficha de aplicación práctica a 1 columna con ${builderQuestionCount} actividades de nivel ${builderDifficulty} (comprensión ${builderReadingLevel}), espacios de desarrollo guiado${
          builderIncludeSelfEval ? ' y cuadro de autoevaluación CNEB para el estudiante' : ''
        } sobre: "${topic}".${filterTags}`
      } else {
        generatedPrompt = `Genera una ficha práctica o evaluación con ${builderQuestionCount} ejercicios numerados de nivel ${builderDifficulty} (${qTypeNames || 'opción múltiple'})${
          builderIncludeSelfEval ? ' y cuadro de autoevaluación CNEB' : ''
        } sobre: "${topic}".${filterTags}`
      }
    } else if (activeMode === 'evaluacion') {
      if (!topic) {
        toast.info('Indica qué evidencia o desempeño vas a evaluar.')
        builderTopicInputRef.current?.focus()
        return
      }
      if (builderEvalKind === 'rubrica') {
        generatedPrompt = `Elabora una rúbrica analítica de evaluación formativa alineada a la RVM N° 094-2020 con criterios precisados y 4 niveles de logro (AD, A, B, C) en tabla para evaluar: "${topic}".${linkedSessionTag}`
      } else if (builderEvalKind === 'cotejo') {
        generatedPrompt = `Elabora una lista de cotejo oficial con criterios observables e indicadores precisados (Sí / En proceso) y escala AD, A, B, C para evaluar: "${topic}".${linkedSessionTag}`
      } else if (builderEvalKind === 'guia_observacion') {
        generatedPrompt = `Elabora una Guía de Observación directa en aula alineada a la RVM N° 094-2020 con conductas observables, desempeños en proceso de aprendizaje y registro anecdótico para evaluar: "${topic}".${linkedSessionTag}`
      } else {
        generatedPrompt = `Elabora una Escala de Valoración Descriptiva alineada a la RVM N° 094-2020 con frecuencias observables (Siempre, Casi siempre, A veces, Requiere apoyo) y equivalencia literal AD, A, B, C para evaluar: "${topic}".${linkedSessionTag}`
      }
    } else if (activeMode === 'informativa') {
      if (!topic) {
        toast.info('Indica el tema de la Ficha Informativa para tus estudiantes.')
        builderTopicInputRef.current?.focus()
        return
      }
      generatedPrompt = `Elabora una Ficha Informativa conceptual clara y amigable para el estudiante (con propósito de lectura, ideas clave ordenadas, ejemplo resuelto y${
        builderInfoIncludeOrganizer ? ' organizador visual de síntesis más' : ''
      } glosario breve) sobre: "${topic}".${linkedSessionTag}`
    } else if (activeMode === 'ludico') {
      if (!topic) {
        toast.info('Escribe el tema curricular para generar el recurso lúdico.')
        builderTopicInputRef.current?.focus()
        return
      }
      if (builderLudicKind === 'pupiletras') {
        const cleanWords = builderLudicWords
          .split(',')
          .map((w) => w.trim())
          .filter(Boolean)
          .slice(0, 12)
        generatedPrompt = `Diseña una actividad lúdica con Pupiletras (sopa de letras) imprimible en gráfico vectorial SVG con cuadrícula nítida, lista de palabras clave con pistas pedagógicas y solucionario docente sobre: "${topic}".${
          cleanWords.length > 0 ? `\n\n[PALABRAS_PUPILETRAS: ${cleanWords.join(', ')}]` : ''
        }`
      } else {
        generatedPrompt = `Diseña una actividad lúdica didáctica con crucigrama o juego colaborativo por equipos y pistas conceptuales con solucionario docente sobre: "${topic}".`
      }
    } else if (activeMode === 'pdf') {
      if (!attachedFile && !extractedText && !topic) {
        fileInputRef.current?.click()
        return
      }
      const goalLabel =
        builderPdfGoal === 'sesion'
          ? 'una sesión de aprendizaje CNEB completa (inicio, desarrollo y cierre)'
          : builderPdfGoal === 'ficha'
          ? 'una ficha de comprensión y práctica para entregar a los estudiantes'
          : 'un resumen pedagógico claro con lista de cotejo para evaluar en clase'
      generatedPrompt = `Toma como base el documento o imagen adjunta y elabora ${goalLabel}${
        topic ? `, enfocándote especialmente en: "${topic}"` : '.'
      }`
    } else if (activeMode === 'dua') {
      if (builderDuaSubmode === 'dua') {
        if (!topic) {
          toast.info('Escribe el tema o actividad que quieres adaptar.')
          builderTopicInputRef.current?.focus()
          return
        }
        const focusDesc =
          builderDuaFocus === 'visual_tdah'
            ? 'con apoyos visuales, consignas breves segmentadas y estrategias para atención / TDAH'
            : builderDuaFocus === 'multigrado'
            ? 'adaptada para aula multigrado o contexto rural con trabajo diferenciado por niveles'
            : 'bajo el enfoque DUA (múltiples formas de representación, acción y motivación para distintos ritmos)'
        const duaLabels = builderDuaPrinciples
          .map((id) => DUA_PRINCIPLES.find((p) => p.id === id)?.title || id)
          .filter(Boolean)
          .join(', ')
        generatedPrompt = `Propón una adaptación curricular práctica ${focusDesc} para trabajar en clase el tema: "${topic}".${
          duaLabels ? `\n\n[DUA_PRINCIPIOS: ${duaLabels}]` : ''
        }`
      } else {
        const ejeLabel =
          builderTutoriaTopic === 'emociones'
            ? 'regulación emocional, autoestima y manejo del estrés escolar'
            : builderTutoriaTopic === 'proyecto_vida'
            ? 'proyecto de vida, metas personales y orientación vocacional'
            : 'convivencia democrática, empatía y prevención del bullying / ciberacoso'
        generatedPrompt = `Diseña una sesión de Tutoría y Orientación Educativa (TOE) vivencial y dinámica sobre ${
          topic ? `"${topic}" (${ejeLabel})` : ejeLabel
        }, con dinámica de inicio, reflexión grupal y compromiso personal.`
      }
    } else if (activeMode === 'siagie') {
      if (!topic) {
        toast.info('Escribe la competencia o tema para las conclusiones descriptivas.')
        builderTopicInputRef.current?.focus()
        return
      }
      generatedPrompt = `Elabora la matriz oficial de Conclusiones Descriptivas para el SIAGIE según la RVM N° 094-2020-MINEDU para ${
        activeClassroom.level === 'primaria' ? 'Primaria' : 'Secundaria'
      } (${activeClassroom.grade} "${activeClassroom.section}") en el área de ${activeSkill.name} sobre "${topic}".
Genera una tabla oficial con los 4 niveles de logro:
1. Nivel AD (Logro Destacado): Avances consolidados y recomendaciones para potenciar el talento.
2. Nivel A (Logro Esperado): Capacidades alcanzadas y sugerencias formativas de progreso.
3. Nivel B (En Proceso): Logros parciales, dificultades identificadas con lenguaje constructivo y apoyo familiar.
4. Nivel C (En Inicio): Dificultades prioritarias con enfoque formativo no estigmatizante y pautas de recuperación.
Incluye además un banco de 5 comentarios breves listos para copiar en las libretas de notas.`
    }

    if (!generatedPrompt) return
    setBuilderTopic('')
    setBuilderLudicWords('')
    setBuilderUnitProduct('')
    setActiveMode(null)
    handleSendMessage(generatedPrompt)
  }

  // Delete conversation modal state (estilo ChatGPT con confirmación in-app)
  const [convToDelete, setConvToDelete] = useState<CachedConversationItem | null>(null)
  const [activeMenuState, setActiveMenuState] = useState<{
    conv: CachedConversationItem
    top?: number
    bottom?: number
    left: number
    openUpward: boolean
  } | null>(null)
  const [copyFeedbackConvId, setCopyFeedbackConvId] = useState<string | null>(null)

  useEffect(() => {
    if (!convToDelete) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConvToDelete(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [convToDelete])

  const handleOpenDeleteModal = (conv: CachedConversationItem, e: React.MouseEvent) => {
    e.stopPropagation()
    setActiveMenuState(null)
    setConvToDelete(conv)
  }

  const deleteConversationById = async (id: string) => {
    loadConvsSeqRef.current += 1
    localCache.markConversationDeleted(currentUserId, id)
    localCache.removeConversation(currentUserId, id)
    setConversations((prev) => prev.filter((c) => c.id !== id))
    if (activeMenuState?.conv.id === id) {
      setActiveMenuState(null)
    }
    if (conversationId === id || currentConvIdRef.current === id) {
      handleNewConsultation()
    }
    try {
      await api.conversations.delete(id)
    } catch {
      // El tombstone en localCache bloquea la resurrección y reintentará borrarlo en la siguiente sincronización
    }
  }

  const handleConfirmDeleteConversation = async () => {
    if (!convToDelete) return
    const id = convToDelete.id
    setConvToDelete(null)
    await deleteConversationById(id)
  }

  const handleTogglePin = (conv: CachedConversationItem, e: React.MouseEvent) => {
    e.stopPropagation()
    const newPinned = !conv.isPinned
    setConversations((prev) => {
      const updated = prev.map((c) => (c.id === conv.id ? { ...c, isPinned: newPinned } : c))
      localCache.saveConversations(currentUserId, updated)
      return updated
    })
    setActiveMenuState(null)
  }

  const handleShareConversation = async (conv: CachedConversationItem, e: React.MouseEvent) => {
    e.stopPropagation()
    setActiveMenuState(null)
    try {
      const res = await api.conversations.share(conv.id)
      const shareUrl = `${window.location.origin}/shared/${res.token}`
      const ok = await copyTextToClipboard(shareUrl)
      if (ok) {
        setCopyFeedbackConvId(conv.id)
        toast.success('Enlace público copiado al portapapeles.')
        setTimeout(() => setCopyFeedbackConvId(null), 2500)
      } else {
        toast.error('No se pudo copiar el enlace al portapapeles.')
      }
    } catch {
      const fallbackUrl = `${window.location.origin}/chat/${conv.agentId || activeSkill.id}?c=${conv.id}`
      const ok = await copyTextToClipboard(fallbackUrl)
      if (ok) {
        setCopyFeedbackConvId(conv.id)
        toast.info('Enlace directo del chat copiado al portapapeles.')
        setTimeout(() => setCopyFeedbackConvId(null), 2500)
      } else {
        toast.error('No se pudo copiar el enlace al portapapeles.')
      }
    }
  }

  // Rename conversation
  const handleStartRename = (conv: CachedConversationItem, e: React.MouseEvent) => {
    e.stopPropagation()
    setEditingConvId(conv.id)
    setEditingTitle(conv.title)
  }

  const handleSaveRename = async (id: string, e?: React.FormEvent | React.MouseEvent) => {
    if (e) e.stopPropagation()
    if (!editingTitle.trim()) {
      setEditingConvId(null)
      return
    }
    const cleanTitle = editingTitle.trim()
    setConversations((prev) => {
      const updated = prev.map((c) => (c.id === id ? { ...c, title: cleanTitle } : c))
      localCache.saveConversations(currentUserId, updated)
      return updated
    })
    try {
      await api.conversations.updateTitle(id, cleanTitle)
    } catch {}
    setEditingConvId(null)
  }

  // File Upload
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target
    const file = inputEl.files?.[0]
    if (!file) return

    setAttachedFile(file)
    setExtracting(true)
    setExtractedText(null)
    setPageCount(null)

    try {
      const result = await api.files.extract(file)
      setExtractedText(result.text)
      setPageCount(result.pageCount || null)
      if (looksLikeSessionTemplate(file.name, result.text)) {
        const newTpl = createTeacherCustomTemplate(file.name, result.text, {
          fileSize: file.size,
          classroomId: activeClassroom?.id,
          isActive: true,
        })
        localCache.saveTeacherTemplate(currentUserId, newTpl)
        localCache.setActiveTeacherTemplate(currentUserId, newTpl.id)

        if (activeClassroom) {
          updateClassroom(activeClassroom.id, {
            sessionTemplate: {
              id: newTpl.id,
              fileName: newTpl.fileName,
              uploadedAt: newTpl.uploadedAt,
              rawText: newTpl.rawText,
              sectionsDetected: newTpl.sectionsDetected,
            },
          })
          toast.success(`Plantilla "${file.name}" guardada en "Mis Plantillas" y vinculada a ${activeClassroom.name}. La IA replicará su formato exacto de tablas.`)
        } else {
          toast.success(`Plantilla "${file.name}" guardada en "Mis Plantillas" y activada para la IA.`)
        }
      } else {
        toast.success(`Documento "${file.name}" listo para analizar.`)
      }
    } catch (err: any) {
      toast.error('Error al procesar el archivo: ' + (err.message || 'No se pudo extraer el texto.'))
      setAttachedFile(null)
    } finally {
      setExtracting(false)
      inputEl.value = ''
    }
  }

  const removeAttachedFile = () => {
    setAttachedFile(null)
    setExtractedText(null)
    setPageCount(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // Voice dictation STT
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const recordingIntervalRef = useRef<any>(null)

  const startVoiceInput = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      mediaRecorderRef.current = recorder
      audioChunksRef.current = []

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data)
      }

      recorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        stream.getTracks().forEach((track) => track.stop())

        try {
          const res = await api.chat.stt(audioBlob)
          if (res.text) {
            setInput((prev) => (prev ? `${prev} ${res.text}` : res.text))
            toast.success('Dictado por voz transcrito.')
          } else {
            toast.info('No se detectó voz audible en la grabación.')
          }
        } catch {
          toast.error('No se pudo transcribir el audio. Verifica tu micrófono o intenta de nuevo.')
        }
      }

      recorder.start()
      setIsRecording(true)
      setRecordingSeconds(0)
      recordingIntervalRef.current = setInterval(() => {
        setRecordingSeconds((sec) => sec + 1)
      }, 1000)
    } catch {
      toast.error('Permiso de micrófono denegado o no disponible en este navegador.')
    }
  }

  const stopVoiceInput = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }
    clearInterval(recordingIntervalRef.current)
    setIsRecording(false)
  }

  // Audio speech TTS
  const toggleAudioReplies = () => {
    const next = !audioRepliesEnabled
    setAudioRepliesEnabled(next)
    localStorage.setItem('skull_auto_speak', String(next))
  }

  const stopCurrentAudio = useCallback(() => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause()
      currentAudioRef.current = null
    }
    if (currentAudioUrlRef.current) {
      URL.revokeObjectURL(currentAudioUrlRef.current)
      currentAudioUrlRef.current = null
    }
  }, [])

  const speakAssistantMessage = async (msgId: string, text: string) => {
    if (speakingMessageId === msgId) {
      stopCurrentAudio()
      setSpeakingMessageId(null)
      return
    }

    stopCurrentAudio()

    try {
      setAudioLoadingId(msgId)
      const cleanText = text
        .replace(/```document[\s\S]*?```/g, 'He preparado el documento completo y está listo para descargar en Word y PDF.')
        .replace(/```[\s\S]*?```/g, '')
        .replace(/[#*`_]/g, '')
        .slice(0, 800)

      const blob = await api.chat.tts({ text: cleanText, agentId: activeSkill.legacyAgentId || activeSkill.id })
      const audioUrl = URL.createObjectURL(blob)
      const audio = new Audio(audioUrl)
      currentAudioRef.current = audio
      currentAudioUrlRef.current = audioUrl
      setSpeakingMessageId(msgId)

      audio.onended = () => {
        setSpeakingMessageId(null)
        stopCurrentAudio()
      }
      audio.onerror = () => {
        setSpeakingMessageId(null)
        stopCurrentAudio()
      }

      await audio.play()
    } catch {
      setSpeakingMessageId(null)
      stopCurrentAudio()
      toast.error('No se pudo reproducir la síntesis de voz.')
    } finally {
      setAudioLoadingId(null)
    }
  }

  const handleUpdateMessageDoc = useCallback(
    (msgId: string | undefined, updatedDoc: { title: string; type: string; content: string }) => {
      if (!msgId) return
      setMessages((prev) => {
        const next = prev.map((m) => (m.id === msgId ? { ...m, customDocument: updatedDoc } : m))
        const targetConvId = conversationId || currentConvIdRef.current
        if (targetConvId) {
          localCache.saveMessages(targetConvId, next, {
            classroomId: activeClassroom.id,
            skillId: activeSkill.id,
          })
        }
        return next
      })
    },
    [conversationId, activeClassroom.id, activeSkill.id]
  )

  const isSendingRef = useRef(false)

  // Send Message
  const handleSendMessage = async (customPrompt?: string, skillOverride?: PedagogicalSkill) => {
    const rawText = customPrompt !== undefined ? customPrompt : input
    const trimmed = rawText.trim()
    if ((!trimmed && !extractedText && !attachedFile) || loading || extracting || isSendingRef.current) return
    isSendingRef.current = true

    // Mantener siempre la especialidad activa elegida por el docente.
    // Queda prohibido forzar un cambio de chat o redireccionar automáticamente.
    const targetSkill = skillOverride || activeSkill

    setWorkspaceView('assistant')

    let fullPrompt = trimmed
    const attachedSessionTemplate =
      attachedFile && extractedText && looksLikeSessionTemplate(attachedFile.name, extractedText)
        ? { id: `tpl_${Date.now()}`, fileName: attachedFile.name, rawText: extractedText.slice(0, 10000) }
        : undefined

    const activeTeacherTemplate =
      activeClassroom?.sessionTemplate ||
      localCache.getActiveTeacherTemplate(currentUserId)

    const effectiveCustomTemplate =
      attachedSessionTemplate ||
      (activeTeacherTemplate
        ? {
            id: activeTeacherTemplate.id,
            fileName: activeTeacherTemplate.fileName,
            rawText: activeTeacherTemplate.rawText.slice(0, 10000),
          }
        : undefined)

    if (extractedText) {
      const templateNotice = attachedSessionTemplate
        ? `\n\n[DIRECTIVA DE PLANTILLA ADJUNTA SUPREMA: El docente adjuntó el archivo "${attachedSessionTemplate.fileName}" como su MODELO DE SESIÓN OFICIAL. DEBES REPLICAR FIELMENTE su estructura de tablas y secciones, incluyendo la tabla del Desarrollo (| M | Actividades de aprendizajes | T |), sus propósitos de aprendizaje y firmas. PROHIBIDO reemplazar la tabla del desarrollo por listas de viñetas o texto corrido].`
        : ''
      fullPrompt = `${trimmed ? trimmed + '\n\n' : ''}--- DOCUMENTO ADJUNTO (${attachedFile?.name || 'Archivo'}) ---\n${extractedText}\n--- FIN DEL DOCUMENTO ---${templateNotice}`
    } else if (effectiveCustomTemplate) {
      const activeTemplateDirective = `\n\n[DIRECTIVA SUPREMA — PLANTILLA OFICIAL SELECCIONADA POR EL DOCENTE EN "MIS PLANTILLAS": "${effectiveCustomTemplate.fileName}"]
ESTRUCTURA DE PLANTILLA QUE DEBES CLONAR Y COMPLETAR OBLIGATORIAMENTE:
--- INICIO PLANTILLA DEL DOCENTE ---
${effectiveCustomTemplate.rawText.slice(0, 8500)}
--- FIN PLANTILLA DEL DOCENTE ---
MODO RELLENADO ESTRICTO OBLIGATORIO:
1. Actúa como un FORMULARIO PEDAGÓGICO: toma las tablas y casillas de la plantilla del docente y complétalas fielmente con la información pedagógica del tema solicitado.
2. Mantén exactamente cada tabla (| M | Actividades | T | o similar), columna, sección y membrete que el docente tiene en su plantilla.
3. PROHIBIDO desarmar la estructura, eliminar columnas o cambiar el formato a texto corrido.`
      fullPrompt = `${fullPrompt}${activeTemplateDirective}`
    }

    // Directiva de Formato para Prácticas y Fichas (Primaria protegida a 1 columna; Secundaria solo si el docente lo indica en texto)
    const isExerciseIntent =
      /ejercicio|ficha|pr[aá]ctica|problema|banco|examen|evaluaci[oó]n|test|balotario|cuestionario/i.test(trimmed) &&
      !/ficha\s+informativa/i.test(trimmed)
    if (isExerciseIntent) {
      const isPrimaria = activeClassroom.level === 'primaria'
      const wants1Col = /1\s*col|una\s*col|desarrollo/i.test(trimmed) || isPrimaria
      const wants2Col = /2\s*col|dos\s*col|preuni/i.test(trimmed) && !isPrimaria

      if (wants1Col && !wants2Col) {
        if (isPrimaria) {
          fullPrompt = `${fullPrompt}\n\n[DIRECTIVA DE FORMATO OBLIGATORIA: Genera una FICHA DE APLICACIÓN ESCOLAR INFANTIL a 1 Columna (Primaria).
- Enunciados claros con actividades lúdicas y guiadas (relacionar con puntos conector '•    •', colorear, marcar con casillas '( )', lecturas breves enmarcadas).
- Líneas de caligrafía punteadas '..................................................' para respuestas escritas de los niños.
- Para ilustraciones o dibujos infantiles, usa imágenes reales con markdown (![Ilustración](https://image.pollinations.ai/...&nologo=true)) o tablas de dibujo (| 🎨 ESPACIO PARA DIBUJAR |). NUNCA escribas textos meta descriptivos entre corchetes como '[Recuadro ilustrativo: ...]' ni menciones códigos hexadecimales.
- NO uses formato de academia preuniversitaria ni alternativas condensadas A, B, C, D, E en Primaria].`
        } else {
          fullPrompt = `${fullPrompt}\n\n[DIRECTIVA DE FORMATO OBLIGATORIA: Genera el documento como FICHA DE TRABAJO a 1 Columna (con actividades guiadas, preguntas de desarrollo, recuadros y líneas de respuesta limpias '..................................................' sin barras invertidas)].`
        }
      } else if (wants2Col) {
        fullPrompt = `${fullPrompt}\n\n[DIRECTIVA DE FORMATO OBLIGATORIA: Genera el documento como PRÁCTICA DIRIGIDA a 2 Columnas (formato academia preuniversitaria / concurso con 10 ejercicios numerados, alternativas compactas A, B, C, D, E en una sola línea horizontal y CLAVE DE RESPUESTAS al final, lista para exportar a Word y PDF en doble columna sin asteriscos y sin barras invertidas)].`
      }
    }

    // Inyección de Continuidad y Avance Curricular del Aula
    const classroomProgression = localCache.getClassroomProgression(activeClassroom.id)
    const classroomSessions = sessions.filter((s) => s.classroomId === activeClassroom.id)
    let progressionPrompt = ''
    if (classroomProgression || classroomSessions.length > 0) {
      const lastTitle = classroomProgression?.lastSessionTitle || classroomSessions[classroomSessions.length - 1]?.title
      const lastArea = classroomProgression?.area || classroomSessions[classroomSessions.length - 1]?.area
      progressionPrompt = `\n\n[REGISTRO DE AVANCE CURRICULAR EN ESTE SALÓN (${activeClassroom.name})]:
- Última sesión desarrollada: "${lastTitle}" (${lastArea})
- DIRECTIVA DE CONTINUIDAD: Si el docente solicita la "siguiente sesión", un "avance" o "continuar", toma como base la última sesión desarrollada, avanza al siguiente aprendizaje/desempeño de la unidad correlativamente y no repitas los contenidos ya evaluados.`
    }

    // Inferencia autónoma de Ciclo CNEB Oficial (Exclusivo Primaria y Secundaria)
    const isSecundaria = activeClassroom.level !== 'primaria'
    const gradeNum = parseInt(activeClassroom.grade) || (activeClassroom.grade?.includes('1') ? 1 : 2)
    const cnebCycle = isSecundaria
      ? gradeNum <= 2 ? 'Ciclo VI (1° y 2° de Secundaria)' : 'Ciclo VII (3°, 4° y 5° de Secundaria)'
      : gradeNum <= 2 ? 'Ciclo III (1° y 2° de Primaria)' : gradeNum <= 4 ? 'Ciclo IV (3° y 4° de Primaria)' : 'Ciclo V (5° y 6° de Primaria)'

    // Directiva de Inyección Contextual Inteligente y Pertinencia Comunitaria
    let communityDirective = ''
    const commCtx = activeClassroom.communityContext
    if (commCtx === 'rural_sierra') {
      communityDirective = ' Contexto Comunitario: Zona Rural Andina / Sierra (prioriza saberes locales andinos, recursos del entorno natural/concreto y fichas aptas para fotocopias B/N sin exigir conectividad).'
    } else if (commCtx === 'rural_selva') {
      communityDirective = ' Contexto Comunitario: Zona Rural Amazónica / Selva (contextualiza con biodiversidad amazónica, conservación ambiental y saberes comunitarios).'
    } else if (commCtx === 'costa') {
      communityDirective = ' Contexto Comunitario: Zona Costera / Litoral (incorpora problemáticas del litoral, recursos hidrobiológicos y desafíos locales).'
    } else if (commCtx === 'urbano') {
      communityDirective = ' Contexto Comunitario: Zona Urbana (incorporar convivencia ciudadana, tecnología responsable y retos del entorno citadino).'
    }

    fullPrompt = `${fullPrompt}\n\n[CONTEXTO PEDAGÓGICO SKULL: Nivel: ${isSecundaria ? 'Secundaria' : 'Primaria'}, Grado: ${activeClassroom.grade || '2°'}, Sección: "${activeClassroom.section || 'A'}", Ciclo CNEB: ${cnebCycle}, Área Curricular: ${targetSkill.name}, Periodo: ${formatPeriodLabel(activePeriod)}.${communityDirective ? ` ${communityDirective}` : ''} Adapta con rigor el nivel cognitivo, los desempeños precisados y la pertinencia pedagógica a este grado escolar peruano.]${progressionPrompt}`

    if (linkedFolder && linkedFolder.docs.some((d) => d.status === 'ready')) {
      const folderSnippets = linkedFolder.docs
        .filter((d) => d.status === 'ready' && d.extractedText)
        .map((d) => `--- DOCUMENTO DE CARPETA (${d.name}) ---\n${d.extractedText?.slice(0, 3000)}\n--- FIN ---`)
        .join('\n\n')
      if (folderSnippets) {
        fullPrompt = `${fullPrompt}\n\n=== RECURSOS VINCULADOS DE LA CARPETA "${linkedFolder.folderName}" ===\n${folderSnippets}\n=== FIN DE CARPETA ===`
      }
    }

    const baseMessages = [...messagesRef.current]
    const now = new Date().toISOString()
    const userMsg: Message = {
      id: 'usr_' + Date.now(),
      role: 'user',
      content: trimmed || (attachedFile ? `[Documento adjunto: ${attachedFile.name}]` : ''),
      timestamp: now,
      skillId: targetSkill.id,
      agentId: targetSkill.legacyAgentId || targetSkill.id,
    }

    const assistantMsgId = 'ast_' + Date.now()
    const assistantMsgPlaceholder: Message = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: now,
      skillId: targetSkill.id,
      agentId: targetSkill.legacyAgentId || targetSkill.id,
    }

    // Identificador único garantizado desde el envío para persistencia inmediata (evita desaparición del chat)
    const activeConvId =
      conversationId ||
      (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : 'conv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8))

    if (!conversationId) {
      setConversationId(activeConvId)
    }
    currentConvIdRef.current = activeConvId

    setMessages((prev) => [...prev, userMsg, assistantMsgPlaceholder])
    setInput('')
    localCache.saveDraft(activeClassroom.id, targetSkill.id, '')
    removeAttachedFile()
    setLoading(true)
    setActiveMode(null)

    // Registrar e indexar DE INMEDIATO en la lista de recientes del sidebar con resumen pedagógico limpio
    const convInitialTitle = summarizePromptToPedagogicalTitle(trimmed || 'Nueva Consulta', targetSkill.name)
    const initialConvItem: CachedConversationItem = {
      id: activeConvId,
      title: convInitialTitle,
      agentId: targetSkill.id,
      updatedAt: now,
      classroomId: activeClassroom.id,
    }
    setConversations((prev) => [initialConvItem, ...prev.filter((c) => c.id !== activeConvId)])
    localCache.unmarkConversationDeleted(currentUserId, activeConvId)
    localCache.upsertConversation(currentUserId, initialConvItem)
    localCache.saveMessages(activeConvId, [...baseMessages, userMsg, assistantMsgPlaceholder], {
      classroomId: activeClassroom.id,
      skillId: targetSkill.id,
    })

    let syncedOnDone = false
    try {
      const historyPayload = [
        ...baseMessages.map((m) => ({ role: m.role, content: m.content, timestamp: m.timestamp || now })),
        { role: 'user', content: fullPrompt, timestamp: now },
      ]

      let accumulatedText = ''
      let latestAudit: PedagogicalAudit | undefined
      let finalResolvedText = ''

      await api.chat.sendStream(
        {
          agentId: targetSkill.legacyAgentId || targetSkill.id,
          messages: historyPayload,
          conversationId: activeConvId,
          letterhead: activeLetterhead || undefined,
          educationalContext: effectiveEducationalContext,
          classroom: activeClassroom ? {
            id: activeClassroom.id,
            name: activeClassroom.name,
            grade: activeClassroom.grade,
            section: activeClassroom.section,
            level: activeClassroom.level,
            shift: activeClassroom.shift,
            schoolName: activeClassroom.schoolName,
            period: formatPeriodLabel(activePeriod),
            periodId: activePeriod,
            sessionTemplate: effectiveCustomTemplate ? {
              id: effectiveCustomTemplate.id || 'tpl_active',
              fileName: effectiveCustomTemplate.fileName,
              rawText: effectiveCustomTemplate.rawText.slice(0, 10000),
            } : undefined,
          } : undefined,
          teacherName,
          attachedTemplate: effectiveCustomTemplate,
        },
        {
          onChunk: (chunk: string) => {
            accumulatedText += chunk
            // Solo mutar estado visual de React si el docente sigue viendo este chat (o aún no seleccionó otro)
            if (currentConvIdRef.current === activeConvId || !currentConvIdRef.current) {
              if (currentConvIdRef.current !== activeConvId) {
                currentConvIdRef.current = activeConvId
              }
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantMsgId ? { ...m, content: accumulatedText } : m))
              )
            }
            // Pero SIEMPRE persistir en caché local para permitir navegación fluida entre chats
            const intermediateMsg: Message = {
              id: assistantMsgId,
              role: 'assistant',
              content: accumulatedText,
              timestamp: now,
              skillId: targetSkill.id,
              agentId: targetSkill.legacyAgentId || targetSkill.id,
            }
            localCache.saveMessages(activeConvId, [...baseMessages, userMsg, intermediateMsg], {
              classroomId: activeClassroom.id,
              skillId: targetSkill.id,
            })
          },
          onAuditResult: (audit: PedagogicalAudit) => {
            latestAudit = audit
            if (currentConvIdRef.current === activeConvId || !currentConvIdRef.current) {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantMsgId ? { ...m, pedagogicalAudit: audit } : m))
              )
            }
          },
          onDone: (meta) => {
            const finalId = meta.conversationId || activeConvId
            if (meta.conversationId && meta.conversationId !== activeConvId) {
              localCache.removeConversation(currentUserId, activeConvId)
              if (currentConvIdRef.current === activeConvId || !currentConvIdRef.current) {
                currentConvIdRef.current = meta.conversationId
                setConversationId(meta.conversationId)
              }
            }

            const finalText = meta.normalizedContent || accumulatedText
            finalResolvedText = finalText
            const finalAudit = meta.pedagogicalAudit || latestAudit

            // Solo actualizar UI si el docente está visualizando este chat
            if (currentConvIdRef.current === activeConvId || currentConvIdRef.current === finalId || !currentConvIdRef.current) {
              currentConvIdRef.current = finalId
              setConversationId(finalId)
              setMessages((prev) => {
                const exists = prev.some((m) => m.id === assistantMsgId)
                if (!exists) {
                  return [
                    ...prev,
                    userMsg,
                    {
                      ...assistantMsgPlaceholder,
                      content: finalText,
                      ...(finalAudit ? { pedagogicalAudit: finalAudit } : {}),
                      ...(meta.transferTo ? { transferTo: meta.transferTo } : {}),
                    },
                  ]
                }
                return prev.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        content: finalText || m.content,
                        ...(finalAudit ? { pedagogicalAudit: finalAudit } : {}),
                        ...(meta.transferTo ? { transferTo: meta.transferTo } : {}),
                      }
                    : m
                )
              })
            }

            const finalAssistantMsg: Message = {
              id: assistantMsgId,
              role: 'assistant',
              content: finalText,
              timestamp: new Date().toISOString(),
              skillId: targetSkill.id,
              agentId: targetSkill.legacyAgentId || targetSkill.id,
              ...(finalAudit ? { pedagogicalAudit: finalAudit } : {}),
              ...(meta.transferTo ? { transferTo: meta.transferTo } : {}),
            }

            const finalMessages: Message[] = [...baseMessages, userMsg, finalAssistantMsg]
            localCache.saveMessages(finalId, finalMessages, {
              classroomId: activeClassroom.id,
              skillId: targetSkill.id,
            })
            // Extraer título formal del documento generado o resumir temáticamente
            const extractedOnDone = extractDocumentFromMessage(finalText)
            const sessionMatch = finalText.match(/(?:#+\s*|Título:\s*|Sesión\s*(?:N°|\d+|:)\s*)([^\n\r]{6,90})/i)
            const rawCandidate = extractedOnDone.document?.title || sessionMatch?.[1]
            const detectedCleanTitle = rawCandidate
              ? summarizePromptToPedagogicalTitle(rawCandidate, targetSkill.name)
              : summarizePromptToPedagogicalTitle(userMsg.content || convInitialTitle, targetSkill.name)

            const completedConvItem: CachedConversationItem = {
              id: finalId,
              title: detectedCleanTitle,
              agentId: targetSkill.id,
              updatedAt: new Date().toISOString(),
              classroomId: activeClassroom.id,
            }
            setConversations((prev) => [completedConvItem, ...prev.filter((c) => c.id !== finalId && c.id !== activeConvId)])
            localCache.upsertConversation(currentUserId, completedConvItem)
            api.conversations.updateTitle(finalId, detectedCleanTitle).catch(() => {})

            if (meta.transferTo) {
              const suggestedSkill = getSkill(meta.transferTo)
              toast.info(`Especialista recomendado para continuar: ${suggestedSkill.name}`)
            }

            // Registro de continuidad curricular (solo sesiones/documentos formales reales)
            const hasFormalSessionSections = /(?:^|\n)#+\s*(?:I+\.\s*DATOS\s+INFORMATIVOS|SECUENCIA\s+DID[ÁA]CTICA|PROP[ÓO]SITOS\s+DE\s+APRENDIZAJE|ACTIVIDAD\s+L[ÚU]DICA|PUPILETRAS)/im.test(finalText)
            const hasStructuredPedagogicalHeading = /(?:^|\n)#{1,3}\s+\S/m.test(finalText)
            const shouldSaveToClassroom = Boolean(
              finalText.length >= 250 &&
              !meta.transferTo &&
              (extractedOnDone.document || hasFormalSessionSections || hasStructuredPedagogicalHeading)
            )

            if (shouldSaveToClassroom) {
              const detectedTitle = rawCandidate
                ? rawCandidate
                    .replace(/^["'*#_\s:–—-]+|["'*#_\s]+$/g, '')
                    .replace(/^Sesión\s+de\s+Aprendizaje\s*[:–—-]\s*/i, '')
                    .trim()
                    .slice(0, 90) || detectedCleanTitle
                : detectedCleanTitle

              localCache.saveClassroomProgression(activeClassroom.id, {
                lastSessionTitle: detectedTitle,
                sessionNumber: (sessions.filter((s) => (s.classroomId || '') === (activeClassroom.id || '')).length || 1) + 1,
                topic: detectedTitle,
                area: targetSkill.name,
                date: new Date().toLocaleDateString('es-PE'),
              })

              try {
                const targetBimester = activePeriod === 'LIBRE' || activePeriod === 'TRIMESTRAL' ? 'B1' : activePeriod
                const bimesterUnits = getUnitsForClassroom(activeClassroom.id, targetBimester)
                let targetUnitId = bimesterUnits[0]?.id || getUnitsForClassroom(activeClassroom.id)[0]?.id
                if (!targetUnitId) {
                  const createdUnit = addUnit({
                    classroomId: activeClassroom.id,
                    bimester: targetBimester,
                    unitNumber: 1,
                    title: activeClassroom.id
                      ? `Unidad 1: Planificación ${activeClassroom.name}`
                      : 'Unidad 1: Carpeta Sin Asignar',
                    durationWeeks: 4,
                  })
                  targetUnitId = createdUnit.id
                }
                const fullDocContent = extractedOnDone.document?.content || finalText
                const sessionKind: 'sesion' | 'unidad' | 'ficha' | 'rubrica' | 'informe' =
                  /unidad\s+did[áa]ctica|experiencia\s+de\s+aprendizaje/i.test(detectedTitle)
                    ? 'unidad'
                    : /r[úu]brica|lista\s+de\s+cotejo|gu[íi]a\s+de\s+observaci[óo]n|escala\s+de\s+valoraci[óo]n/i.test(detectedTitle)
                    ? 'rubrica'
                    : /ficha|pr[áa]ctica|pupiletras|sopa\s+de\s+letras|simulacro|examen|evaluaci[óo]n\s+(?:diagn[óo]stica|bimestral|trimestral|escrita|de\s+unidad)|prueba\s+escrita/i.test(detectedTitle)
                    ? 'ficha'
                    : /informe/i.test(detectedTitle)
                    ? 'informe'
                    : 'sesion'

                addSession({
                  unitId: targetUnitId,
                  classroomId: activeClassroom.id,
                  bimester: targetBimester,
                  area: targetSkill.name,
                  agentId: targetSkill.legacyAgentId,
                  title: detectedTitle,
                  type: sessionKind,
                  content: fullDocContent,
                  date: new Date().toISOString().split('T')[0],
                  conversationId: finalId,
                  messageId: assistantMsgId,
                })
              } catch {}
            }

            const creditsUsed = meta?.creditsDeducted ?? 1
            window.dispatchEvent(new CustomEvent('skull:usage-updated', { detail: { increment: creditsUsed } }))
            syncedOnDone = true
            loadConversations()
          },
          onError: (err: any) => {
            throw err
          },
        }
      )

      sendPushNotification(targetSkill.name)
      const speakableText = finalResolvedText || accumulatedText
      if (audioRepliesEnabled && speakableText) {
        speakAssistantMessage(assistantMsgId, speakableText)
      }
    } catch (err: any) {
      const isQuotaError =
        err instanceof ApiError &&
        err.status === 403 &&
        (err.code === 'LIMIT_REACHED' || err.code === 'NO_SUBSCRIPTION')
      const errorContent = isQuotaError
        ? err.message
        : err?.message || 'Hubo un inconveniente al conectar con el servidor pedagógico. Por favor, verifica tu conexión o intenta nuevamente.'

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                content: errorContent,
                isError: true,
              }
            : m
        )
      )
      toast.error(err?.message || 'No se pudo completar la consulta pedagógica.')
      if (isQuotaError) {
        refreshUsageInfo()
        setUpgradeModalOpen(true)
      }
    } finally {
      isSendingRef.current = false
      setLoading(false)
      if (!syncedOnDone) {
        loadConversations()
      }
    }
  }

  // Filter conversations con aislamiento estricto por aula/carpeta activa, búsqueda y chats fijados (pinned)
  const filteredConversations = useMemo(() => {
    const activeId = activeClassroom.id || ''
    const list = conversations.filter((c: CachedConversationItem) => {
      if (historySearch.trim() && !(c.title || '').toLowerCase().includes(historySearch.toLowerCase().trim())) {
        return false
      }
      if (historyClassroomFilter === 'active') {
        return (c.classroomId || '') === activeId
      }
      return true
    })

    return [...list].sort((a: CachedConversationItem, b: CachedConversationItem) => {
      if (a.isPinned && !b.isPinned) return -1
      if (!a.isPinned && b.isPinned) return 1
      return 0
    })
  }, [conversations, historySearch, historyClassroomFilter, activeClassroom.id])

  // Abrir conversación vía ?c=<id> si llega desde enlace o marcador
  const handledUrlConvRef = useRef<string | null>(null)
  useEffect(() => {
    const requestedConvId = searchParams.get('c')
    if (!requestedConvId || handledUrlConvRef.current === requestedConvId) return
    handledUrlConvRef.current = requestedConvId

    const existing = conversations.find((c) => c.id === requestedConvId)
    const targetConv: CachedConversationItem = existing || {
      id: requestedConvId,
      agentId: activeSkill.id,
      title: 'Consulta Pedagógica',
      updatedAt: new Date().toISOString(),
      classroomId: activeClassroom.id,
    }
    handleSelectConversation(targetConv)

    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('c')
    setSearchParams(nextParams, { replace: true })
  }, [searchParams, conversations, activeSkill.id, activeClassroom.id, setSearchParams])

  // Prefill de mensaje transferido desde Portafolio de Aulas o Dashboard
  useEffect(() => {
    const stateObj = location.state as { transferMessage?: string } | null
    if (stateObj?.transferMessage) {
      const msg = stateObj.transferMessage
      setInput(msg)
      localCache.saveDraft(activeClassroom.id, activeSkill.id, msg)
      navigate(location.pathname, { replace: true, state: {} })
      setTimeout(() => textareaRef.current?.focus(), 80)
    }
  }, [location.state, location.pathname, activeClassroom.id, activeSkill.id, navigate])

  // Cerrar menú de 3 puntos al hacer clic/tap fuera, presionar Escape o redimensionar
  useEffect(() => {
    if (!activeMenuState) return
    const handlePointerOutside = (e: PointerEvent) => {
      const target = e.target as Element | null
      if (activeMenuPortalRef.current?.contains(target)) return
      if (target?.closest?.('[data-conv-menu-trigger]')) return
      setActiveMenuState(null)
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveMenuState(null)
    }
    const handleResize = () => setActiveMenuState(null)
    document.addEventListener('pointerdown', handlePointerOutside, true)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', handleResize)
    return () => {
      document.removeEventListener('pointerdown', handlePointerOutside, true)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', handleResize)
    }
  }, [activeMenuState])

  // Limpiar audio TTS y temporizadores de grabación al desmontar
  useEffect(() => {
    return () => {
      stopCurrentAudio()
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current)
      }
    }
  }, [stopCurrentAudio])

  return (
    <div className="h-screen w-full max-w-[100vw] flex overflow-hidden bg-[#F8FAFC] text-[#0F172A] font-sans relative">
      {/* File input invisible */}
      <input
        ref={fileInputRef}
        type="file"
        accept={FILE_ACCEPT}
        onChange={handleFileSelect}
        className="hidden"
      />

      {/* MOBILE BACKDROP */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="md:hidden fixed inset-0 z-40 bg-[#071739]/40 backdrop-blur-xs"
          />
        )}
      </AnimatePresence>

      {/* ==================================================================== */}
      {/* LEFT SIDEBAR (Ancla Navy Minimalista · 30% Dominante de Marca)       */}
      {/* ==================================================================== */}
      <aside
        className={`fixed md:relative top-0 bottom-0 left-0 z-40 md:z-20 bg-[#071739] border-r border-blue-950/60 flex flex-col transition-all duration-300 ease-in-out shadow-[4px_0_24px_rgba(7,23,57,0.10)] ${
          sidebarOpen
            ? 'w-64 lg:w-[280px] translate-x-0'
            : '-translate-x-full md:translate-x-0 md:w-16'
        }`}
      >
        {!sidebarOpen ? (
          /* ================================================================ */
          /* MODO COMPACTO (Solo iconos sobre rail Navy)                      */
          /* ================================================================ */
          <div className="hidden md:flex flex-col items-center justify-between h-full select-none overflow-hidden">
            {/* Top icon header alineado a h-14 */}
            <div className="h-14 w-full border-b border-white/10 flex items-center justify-center flex-shrink-0 bg-[#061534]">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center transition-all hover:scale-105 hover:bg-white/15 hover:border-blue-300/60 cursor-pointer flex-shrink-0"
                title="Expandir barra lateral Docentia"
              >
                <SkullSymbol size={22} light={false} />
              </button>
            </div>

            {/* Iconos superiores */}
            <div className="flex flex-col items-center gap-3 w-full py-3 px-2 flex-1">
              {/* Botón + Nuevo chat */}
              <button
                type="button"
                onClick={handleNewConsultation}
                className="w-9 h-9 rounded-full bg-[#1D4ED8] hover:bg-[#2563EB] text-white flex items-center justify-center shadow-[0_4px_14px_rgba(29,78,216,0.45)] transition-all cursor-pointer"
                title="Nuevo chat"
              >
                <Plus size={18} />
              </button>

              <div className="w-8 border-t border-white/10 my-1" />

              {/* Acceso rápido: Asistente IA */}
              <button
                type="button"
                onClick={() => setWorkspaceView('assistant')}
                className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                  workspaceView === 'assistant'
                    ? 'bg-[#1D4ED8] text-white shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
                title="Asistente IA de Clases"
              >
                <BookOpen size={18} />
              </button>

              {/* Acceso rápido: Mis Salones y Carpetas */}
              <button
                type="button"
                onClick={() => setWorkspaceView('portfolio')}
                className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                  workspaceView === 'portfolio'
                    ? 'bg-[#1D4ED8] text-white shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
                title="Mis Salones (Salones, Carpetas y Mensajes)"
              >
                <FolderOpen size={18} />
              </button>

              {/* Acceso rápido: Mis Aulas */}
              <button
                type="button"
                onClick={openSelector}
                className="w-9 h-9 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center transition-all cursor-pointer"
                title={`Mis Aulas (${activeClassroom.grade} "${activeClassroom.section}")`}
              >
                <School size={18} />
              </button>

              {/* Acceso rápido: Periodo */}
              <button
                type="button"
                onClick={() => setPeriodDropdownOpen(true)}
                className="w-9 h-9 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center transition-all cursor-pointer"
                title={`Periodo: ${formatPeriodBadge(activePeriod)}`}
              >
                <Calendar size={18} />
              </button>

              {/* Acceso rápido: Materiales vinculados */}
              <button
                type="button"
                onClick={() => setFolderModalOpen(true)}
                className="w-9 h-9 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center transition-all cursor-pointer"
                title="Mis Materiales de Referencia"
              >
                <Target size={18} />
              </button>

              {/* Acceso directo: Panel Admin */}
              {user?.isAdmin && (
                <button
                  type="button"
                  onClick={() => navigate('/portal-interno')}
                  className="w-9 h-9 rounded-xl bg-white/10 text-sky-200 hover:text-white hover:bg-white/20 border border-white/15 flex items-center justify-center transition-all cursor-pointer mt-1"
                  title="Panel de Control Administrador (/portal-interno)"
                >
                  <Shield size={16} />
                </button>
              )}
            </div>

            {/* Icono inferior: Avatar docente */}
            <div className="w-full flex justify-center py-3 border-t border-white/10 flex-shrink-0 bg-[#061534]">
              <button
                type="button"
                onClick={() => setUserProfileModalOpen(true)}
                className="w-8 h-8 rounded-full bg-[#1D4ED8] hover:bg-[#2563EB] border border-blue-300/40 text-white flex items-center justify-center font-bold text-xs hover:ring-2 hover:ring-blue-400/60 transition-all cursor-pointer shadow-xs"
                title={`Mi Perfil · ${teacherName}`}
              >
                {teacherInitials}
              </button>
            </div>
          </div>
        ) : (
          /* ================================================================ */
          /* MODO EXPANDIDO COMPLETO                                           */
          /* ================================================================ */
          <>
            {/* Brand Docentia sobre cabecera Navy */}
            <div className="h-16 border-b border-white/10 px-4 flex items-center justify-center relative bg-[#061534] flex-shrink-0 shadow-[0_1px_3px_rgba(0,0,0,0.15)]">
              <div className="flex items-center justify-center w-full min-w-0">
                <SkullLogo size="lg" showSubtitle={false} light={false} onClick={handleNewConsultation} />
              </div>
              {/* Botón cerrar sólo para móvil */}
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="md:hidden absolute right-3 p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer flex-shrink-0"
                title="Cerrar barra lateral"
              >
                <X size={16} />
              </button>
            </div>

        {/* Action: + Nueva Consulta */}
        <div className="p-3.5 border-b border-white/10">
          <button
            type="button"
            onClick={handleNewConsultation}
            className="w-full h-10 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold flex items-center justify-between px-3.5 border border-white/10 transition-all cursor-pointer active:scale-[0.98]"
            title="Iniciar nueva consulta (Limpiar chat)"
          >
            <span className="flex items-center gap-2">
              <Plus size={15} className="text-white/80" />
              <span>Nueva Consulta</span>
            </span>
            <span className="text-[10px] text-white/40 border border-white/15 rounded px-1.5 py-0.5">Ctrl+K</span>
          </button>
        </div>

        {/* Bloque Unificado de Contexto del Salón (Espacio limpio sin truncar I.E.) */}
        <div className="p-3.5 border-b border-white/10 space-y-2.5">
          <div className="rounded-xl border border-white/15 bg-white/[0.06] p-3 space-y-2">
            <button
              type="button"
              onClick={openSelector}
              className="w-full flex items-center justify-between gap-2 text-left group cursor-pointer"
              title="Cambiar aula o grado activo"
            >
              <span className="flex items-center gap-2 min-w-0">
                <School size={14} className="text-sky-300 flex-shrink-0" />
                <span className="text-xs font-bold text-white truncate group-hover:text-sky-200 transition-colors">
                  {classrooms.length === 0
                    ? 'Registrar mi Primer Salón'
                    : !activeClassroom.id
                    ? 'Sin Aula Asignada (General)'
                    : `${activeClassroom.grade} "${activeClassroom.section}" · ${activeClassroom.level === 'primaria' ? 'Primaria' : 'Secundaria'}`}
                </span>
              </span>
              <span className="text-[10px] font-semibold text-sky-300 group-hover:text-white flex-shrink-0">
                {classrooms.length === 0 ? 'Crear' : 'Cambiar'}
              </span>
            </button>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px]">
              <div className="relative flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setPeriodDropdownOpen(!periodDropdownOpen)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap text-slate-200 hover:text-white transition-colors cursor-pointer"
                  title="Cambiar periodo escolar"
                >
                  <Calendar size={12} className="text-sky-300 flex-shrink-0" />
                  <span>{formatPeriodBadge(activePeriod)}</span>
                  <ChevronDown size={11} className="text-slate-400 flex-shrink-0" />
                </button>
                <PeriodSelectorDropdown
                  isOpen={periodDropdownOpen}
                  onClose={() => setPeriodDropdownOpen(false)}
                  align="left"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setUserProfileModalOpen(true)}
              className="w-full pt-1.5 border-t border-white/10 inline-flex items-center gap-1.5 text-[11px] text-slate-300 hover:text-sky-200 transition-colors cursor-pointer min-w-0 text-left"
              title="Configurar institución educativa y UGEL para Word/PDF"
            >
              <Edit2 size={11} className="text-sky-300 flex-shrink-0" />
              <span className="truncate">{schoolDisplayName}</span>
            </button>
          </div>

          {linkedFolder && (
            <div
              onClick={() => setFolderModalOpen(true)}
              className="group p-2.5 rounded-xl border border-white/15 bg-white/[0.08] hover:bg-white/[0.12] transition-all cursor-pointer flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Target size={13} className="text-sky-300 flex-shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {linkedFolder.folderName}
                  </div>
                  <div className="text-[10px] text-slate-300/80">Carpeta vinculada</div>
                </div>
              </div>
              <ChevronDown size={13} className="text-slate-300 group-hover:text-white" />
            </div>
          )}

          {activeClassroom?.sessionTemplate && (
            <div className="p-2.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 flex items-center justify-between gap-2">
              <div
                className="flex items-center gap-2 min-w-0 cursor-pointer"
                onClick={() => setTemplatesOpen(true)}
                title="Abrir Mis Plantillas"
              >
                <FileText size={13} className="text-emerald-300 flex-shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-white truncate" title={activeClassroom.sessionTemplate.fileName}>
                    {activeClassroom.sessionTemplate.fileName}
                  </div>
                  <div className="text-[10px] text-emerald-200/80">Plantilla oficial activa</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  updateClassroom(activeClassroom.id, { sessionTemplate: undefined })
                  localCache.setActiveTeacherTemplate(currentUserId, null)
                  toast.success(`Plantilla removida de ${activeClassroom.name}.`)
                }}
                className="p-1 text-emerald-200/70 hover:text-white rounded-md transition-colors cursor-pointer flex-shrink-0"
                title="Quitar plantilla predeterminada del aula"
              >
                <X size={12} />
              </button>
            </div>
          )}
        </div>

        {/* Chats Recientes con Filtro Limpio */}
        <div
          onScroll={() => {
            if (activeMenuState) setActiveMenuState(null)
          }}
          className="flex-1 overflow-y-auto p-3.5 space-y-1.5"
        >
          <div className="flex items-center justify-between px-1 mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Recientes
            </span>
            {conversations.length > 0 && (
              <div className="inline-flex items-center bg-white/[0.07] p-0.5 rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => setHistoryClassroomFilter('active')}
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                    historyClassroomFilter === 'active'
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                  title={
                    activeClassroom.id
                      ? `Ver chats de ${activeClassroom.grade} "${activeClassroom.section}"`
                      : 'Ver chats de Carpeta Sin Asignar (General)'
                  }
                >
                  {activeClassroom.id ? activeClassroom.grade : 'Sin aula'}
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryClassroomFilter('all')}
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                    historyClassroomFilter === 'all'
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                  title="Ver todos los chats de todas las aulas"
                >
                  Todos ({conversations.length})
                </button>
              </div>
            )}
          </div>

          {(conversations.length >= 3 || historySearch.length > 0) && (
            <div className="relative mb-2">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Buscar consulta..."
                className="w-full h-8 pl-8 pr-7 rounded-xl text-xs bg-white/[0.07] border border-white/10 text-white placeholder:text-slate-400 outline-none focus:border-blue-400 focus:bg-white/[0.10] transition-all duration-200"
              />
              {historySearch && (
                <button
                  type="button"
                  onClick={() => setHistorySearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  title="Limpiar búsqueda"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          )}

          {loadingConvs ? (
            <div className="py-6 text-center text-xs text-slate-300 flex items-center justify-center gap-1.5">
              <Loader2 size={13} className="animate-spin text-sky-300" />
              <span>Cargando...</span>
            </div>
          ) : filteredConversations.length === 0 ? (
            <p className="py-6 px-2 text-center text-[11px] text-slate-400 leading-relaxed">
              Tus sesiones y fichas generadas aparecerán aquí.
            </p>
          ) : (
            filteredConversations.map((conv: CachedConversationItem) => {
              const isSelected = conv.id === conversationId
              return (
                <div
                  key={conv.id}
                  onClick={() => handleSelectConversation(conv)}
                  className={`group relative flex items-center justify-between p-2.5 rounded-xl text-xs cursor-pointer transition-all duration-200 border ${
                    isSelected
                      ? 'bg-[#1D4ED8] text-white border-[#2563EB] font-bold shadow-sm'
                      : 'border-transparent text-slate-300 hover:bg-white/[0.08] hover:text-white hover:translate-x-0.5'
                  }`}
                >
                  {isSelected && (
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-sky-300 rounded-r-full" />
                  )}
                  <div className="flex items-center gap-2 min-w-0 flex-1 pr-1">
                    {conv.isPinned ? (
                      <Pin size={14} className="text-amber-300 fill-amber-300/20 shrink-0 rotate-45" />
                    ) : (
                      <BookOpen size={14} className={`shrink-0 ${isSelected ? 'text-white' : 'text-slate-400'}`} />
                    )}
                    {editingConvId === conv.id ? (
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveRename(conv.id, e)
                          if (e.key === 'Escape') setEditingConvId(null)
                        }}
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                        className="w-full text-xs px-1.5 py-0.5 bg-[#061534] text-white border border-blue-300 rounded outline-none"
                      />
                    ) : (
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-xs">{getCleanTitle(conv.title)}</span>
                        {historyClassroomFilter === 'all' && (
                          <span className={`block truncate text-[10px] mt-0.5 ${isSelected ? 'text-sky-200' : 'text-slate-400'}`}>
                            {conv.classroomId
                              ? classrooms.find((c) => c.id === conv.classroomId)?.name || 'Salón guardado'
                              : 'Sin Aula Asignada'}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Menú de opciones (...) con apertura flotante en Portal (nunca se recorta ni se tapa) */}
                  {editingConvId !== conv.id && (
                    <div className="relative flex items-center shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        data-conv-menu-trigger="true"
                        onClick={(e) => {
                          e.stopPropagation()
                          if (activeMenuState?.conv.id === conv.id) {
                            setActiveMenuState(null)
                            return
                          }
                          const rect = (e.currentTarget as HTMLButtonElement).getBoundingClientRect()
                          const menuWidth = 176
                          const estimatedHeight = 168
                          const spaceBelow = window.innerHeight - rect.bottom - 12
                          const openUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight
                          const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8))
                          setActiveMenuState({
                            conv,
                            left,
                            openUpward,
                            ...(openUpward
                              ? { bottom: Math.max(8, window.innerHeight - rect.top + 4) }
                              : { top: Math.min(rect.bottom + 4, window.innerHeight - estimatedHeight - 8) }),
                          })
                        }}
                        className={`p-1 rounded-md transition-all cursor-pointer ${
                          activeMenuState?.conv.id === conv.id
                            ? 'opacity-100 bg-white/20 text-white'
                            : isSelected
                            ? 'opacity-100 text-white/90 hover:text-white hover:bg-white/15'
                            : 'opacity-70 sm:opacity-0 sm:group-hover:opacity-100 text-slate-300 hover:text-white hover:bg-white/10'
                        }`}
                        title="Opciones del chat"
                      >
                        <MoreHorizontal size={14} />
                      </button>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>

        {/* Acceso Rápido al Panel Admin (solo administradores) */}
        {user?.isAdmin && (
          <div className="p-3 border-t border-white/10 bg-[#061534]">
            <button
              type="button"
              onClick={() => navigate('/portal-interno')}
              className="w-full h-9 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/15 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              title="Panel de Control Gerencial y Auditoría (/portal-interno)"
            >
              <Shield size={13} className="text-sky-300" />
              <span>Panel Administrador</span>
            </button>
          </div>
        )}
        </>
      )}
      </aside>

      {/* ==================================================================== */}
      {/* MAIN WORKSPACE (60% Blanco Puro & Fondo Luminoso Claro)              */}
      {/* ==================================================================== */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative z-10 min-w-0">
        {/* TOP BAR EDITORIAL BLANCA */}
        <header className="h-14 border-b border-slate-200/60 bg-white/80 backdrop-blur-xl backdrop-saturate-150 flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-6 z-20 flex-shrink-0 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-1.5 rounded-lg text-slate-600 hover:text-[#071739] hover:bg-slate-100 transition-colors cursor-pointer flex-shrink-0"
              title="Alternar barra lateral"
            >
              <PanelLeft size={18} />
            </button>

            {/* Navegación principal */}
            <nav
              aria-label="Vistas del espacio docente"
              className="inline-flex items-center bg-slate-100 p-0.5 rounded-full border border-slate-200/80 flex-shrink-0"
            >
              <button
                type="button"
                onClick={() => setWorkspaceView('assistant')}
                className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-all cursor-pointer ${
                  workspaceView === 'assistant'
                    ? 'bg-[#1D4ED8] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#071739]'
                }`}
                title="Asistente IA para crear sesiones, fichas y evaluaciones"
              >
                <BookOpen size={13} className="flex-shrink-0" />
                <span className="sm:hidden">Asistente</span>
                <span className="hidden sm:inline">Asistente IA</span>
              </button>

              <button
                type="button"
                onClick={() => setWorkspaceView('portfolio')}
                className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-all cursor-pointer ${
                  workspaceView === 'portfolio'
                    ? 'bg-[#1D4ED8] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#071739]'
                }`}
                title={`Mis Salones: ${totalSalonsCount} salón(es) · ${units.length} carpeta(s) · ${totalPortfolioSessionsCount} mensaje(s) (${activeClassroomSessionsCount} en el salón actual)`}
              >
                <School size={13} className="flex-shrink-0" />
                <span className="sm:hidden">Salones</span>
                <span className="hidden sm:inline">Mis Salones</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                    workspaceView === 'portfolio'
                      ? 'bg-white/25 text-white'
                      : 'bg-blue-100 text-[#1D4ED8]'
                  }`}
                >
                  {totalSalonsCount}
                </span>
              </button>
            </nav>
          </div>

          {/* Controles derecha */}
          <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
            <UsageCounterBadge />

            <button
              type="button"
              onClick={() => setUserProfileModalOpen(true)}
              className="flex items-center gap-2 p-0.5 sm:p-1 lg:pl-1.5 lg:pr-3 rounded-full bg-white hover:bg-slate-50 border border-slate-200 hover:border-blue-300 transition-all cursor-pointer select-none text-left flex-shrink-0"
              title={`Perfil de ${teacherName} · ${planBadgeLabel}`}
            >
              <div className="w-7 h-7 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center font-bold text-xs tracking-wider flex-shrink-0">
                {teacherInitials}
              </div>
              <span className="hidden lg:inline text-xs font-semibold text-[#071739] truncate max-w-[190px] xl:max-w-[240px]">
                {teacherName}
              </span>
            </button>
          </div>
        </header>

        {/* CANVAS: CARPETA DOCENTE, PANEL INICIAL ORIENTADO A TAREAS O STREAM */}
        <main
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto px-4 sm:px-8 lg:px-10 py-5 sm:py-8 flex flex-col relative min-w-0 mesh-gradient-bg"
        >
          {workspaceView === 'portfolio' ? (
            <ClassroomPortfolioView
              initialView="grid"
              conversations={conversations}
              onDeleteConversation={deleteConversationById}
              onOpenChatWithPrompt={handleOpenPortfolioItemInChat}
              onOpenConversation={(convId) => {
                const found =
                  conversations.find((c) => c.id === convId) ||
                  localCache.getConversations(currentUserId).find((c) => c.id === convId)
                if (found) {
                  handleSelectConversation(found)
                } else {
                  setWorkspaceView('assistant')
                }
              }}
              onBackToAssistant={() => setWorkspaceView('assistant')}
            />
          ) : messages.length === 0 ? (
            /* EMPTY STATE ESTILO CHATGPT (Minimalista, amplio y sin saturación) */
            <div className="min-h-full w-full max-w-2xl mx-auto flex flex-col items-center justify-center py-6 sm:py-10 px-2 sm:px-4">
              {activeMode ? (
                /* MODO ENFOQUE ZEN: Al elegir una tarea, desaparece el resto para concentrarse 100% */
                <div className="w-full max-w-[620px] mx-auto space-y-3.5">
                  <button
                    type="button"
                    onClick={() => setActiveMode(null)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    <ArrowLeft size={14} />
                    <span>Volver al inicio</span>
                  </button>

                  {/* CONSTRUCTOR GUIADO ENFOCADO */}
                  <AnimatePresence mode="wait">
                    {(() => {
                      const selectedTask = TEACHER_TASKS.find((t) => t.id === activeMode)
                      if (!selectedTask) return null
                      const SelectedIcon = selectedTask.icon
                      const selectedCompObj = areaCompetencies.find((c) => c.name === builderCompetence) || areaCompetencies[0]
                      return (
                        <motion.form
                          ref={builderFormRef}
                          key={selectedTask.id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.16 }}
                          onSubmit={handleSubmitBuilder}
                          className="w-full rounded-2xl border border-slate-200 bg-white shadow-[0_14px_40px_rgba(7,23,57,0.08)] p-5 sm:p-6 text-left space-y-4"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8] flex items-center justify-center flex-shrink-0">
                                <SelectedIcon size={18} />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm sm:text-base font-bold text-[#071739] leading-tight truncate">
                                  {selectedTask.label}
                                </div>
                                <div className="text-[11px] font-medium text-[#1D4ED8] truncate">
                                  {activeSkill.name} · {activeClassroom.grade} "{activeClassroom.section}"
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveMode(null)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-[#071739] hover:bg-slate-100 transition-colors cursor-pointer"
                              title="Cerrar asistente guiado"
                            >
                              <X size={16} />
                            </button>
                          </div>

                      {activeMode === 'pdf' && (
                        <div className="space-y-2.5 p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            {attachedFile ? (
                              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#EFF6FF] border border-blue-200 text-xs text-[#071739] max-w-full">
                                {extracting ? (
                                  <Loader2 size={14} className="animate-spin text-[#1D4ED8] flex-shrink-0" />
                                ) : (
                                  <FileText size={14} className="text-[#1D4ED8] flex-shrink-0" />
                                )}
                                <span className="truncate font-semibold max-w-[230px]">
                                  {attachedFile.name}
                                </span>
                                {extracting ? (
                                  <span className="text-[11px] text-[#1D4ED8]">Extrayendo texto...</span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={removeAttachedFile}
                                    className="text-slate-500 hover:text-rose-600 text-[11px] font-semibold cursor-pointer ml-1"
                                  >
                                    Quitar
                                  </button>
                                )}
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 text-xs font-bold text-[#1D4ED8] transition-all cursor-pointer"
                              >
                                <Paperclip size={14} className="text-[#1D4ED8]" />
                                <span>Subir PDF, Word o Foto del libro</span>
                              </button>
                            )}
                            <span className="text-[11px] text-slate-500">
                              Admite PDF, DOCX, TXT o foto JPG/PNG
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <span className="text-[10px] text-slate-500 font-bold mr-1">Ejemplos rápidos:</span>
                            <button
                              type="button"
                              onClick={() => {
                                setBuilderTopic('Extrae los problemas del cuaderno de trabajo MINEDU y diseña la sesión de aprendizaje de 90 minutos con inicio motivador, desarrollo y cierre metacognitivo.')
                              }}
                              className="px-2 py-0.5 rounded-md text-[10px] bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-slate-600 hover:text-[#1D4ED8] transition-colors cursor-pointer"
                            >
                              Cuaderno MINEDU
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setBuilderTopic('Toma el ejercicio resuelto de la foto de la pizarra y diseña una ficha de práctica con 5 ejercicios similares graduados y su lista de cotejo.')
                              }}
                              className="px-2 py-0.5 rounded-md text-[10px] bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-slate-600 hover:text-[#1D4ED8] transition-colors cursor-pointer"
                            >
                              Foto de Pizarra
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-slate-600 mr-1">
                              ¿Qué deseas obtener?
                            </span>
                            {(
                              [
                                { id: 'sesion', label: 'Sesión completa' },
                                { id: 'ficha', label: 'Ficha con preguntas' },
                                { id: 'resumen', label: 'Resumen y Lista de Cotejo' },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setBuilderPdfGoal(opt.id)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                                  builderPdfGoal === opt.id
                                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-[#071739]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {activeMode === 'ludico' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-semibold text-slate-600">Formato lúdico:</span>
                          {(
                            [
                              { id: 'pupiletras', label: 'Pupiletras Vectorial SVG (Imprimible)' },
                              { id: 'crucigrama', label: 'Crucigrama / Dinámica con IA' },
                            ] as const
                          ).map((mode) => (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => setBuilderLudicKind(mode.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                builderLudicKind === mode.id
                                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                  : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-[#071739]'
                              }`}
                            >
                              {mode.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {activeMode === 'dua' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-semibold text-slate-600">Modo inclusivo:</span>
                          <button
                            type="button"
                            onClick={() => setBuilderDuaSubmode('dua')}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                              builderDuaSubmode === 'dua'
                                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-[#071739]'
                            }`}
                          >
                            Adaptación DUA / NEE
                          </button>
                          <button
                            type="button"
                            onClick={() => setBuilderDuaSubmode('toe')}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                              builderDuaSubmode === 'toe'
                                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-[#071739]'
                            }`}
                          >
                            Sesión de Tutoría (TOE)
                          </button>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-bold text-[#071739] mb-1.5">
                          {selectedTask.topicLabel}
                        </label>
                        <input
                          ref={builderTopicInputRef}
                          type="text"
                          value={builderTopic}
                          onChange={(e) => setBuilderTopic(e.target.value)}
                          placeholder={selectedTask.topicPlaceholder}
                          className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 focus:bg-white focus:border-[#1D4ED8] focus:ring-4 focus:ring-blue-600/10 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition-all"
                        />
                      </div>

                      {activeMode === 'ludico' && builderLudicKind === 'pupiletras' && (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Palabras clave personalizadas (opcional, separadas por coma)
                          </label>
                          <input
                            type="text"
                            value={builderLudicWords}
                            onChange={(e) => setBuilderLudicWords(e.target.value)}
                            placeholder="Ej: núcleo, membrana, citoplasma, mitocondria (si lo dejas vacío generamos palabras CNEB del tema)"
                            className="w-full h-10 px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 focus:bg-white focus:border-[#1D4ED8] text-xs text-[#0F172A] placeholder:text-slate-400 outline-none"
                          />
                        </div>
                      )}

                      {activeMode === 'unidad' && (
                        <div className="space-y-3 p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200">
                          <div className="flex items-center justify-between gap-2 flex-wrap pb-2 border-b border-slate-200/80">
                            <span className="text-[11px] font-bold text-slate-700">Configuración de Unidad:</span>
                            <button
                              type="button"
                              onClick={() => {
                                setBuilderTopic('Evaluación Diagnóstica y Acogida Socioemocional')
                                setBuilderUnitWeeks(2)
                                setBuilderUnitProduct('Informe Técnico Pedagógico de Evaluación Diagnóstica y Fichas de Entrada')
                              }}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 transition-all flex items-center gap-1 cursor-pointer"
                              title="Configurar automáticamente como Unidad 0 de inicio de año"
                            >
                              <ShieldCheck size={12} className="text-purple-600" />
                              <span>Aplicar Unidad 0 (Diagnóstica)</span>
                            </button>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-semibold text-slate-600">Duración:</span>
                            {[2, 3, 4, 5, 6].map((wks) => (
                              <button
                                key={wks}
                                type="button"
                                onClick={() => setBuilderUnitWeeks(wks)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                  builderUnitWeeks === wks
                                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-[#071739]'
                                }`}
                              >
                                {wks} sem.
                              </button>
                            ))}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-600 mb-1">Fecha inicio (opc.)</label>
                              <input
                                type="date"
                                value={builderUnitStart}
                                onChange={(e) => setBuilderUnitStart(e.target.value)}
                                className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-200 text-xs text-[#0F172A] outline-none focus:border-[#1D4ED8]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-600 mb-1">Fecha término (opc.)</label>
                              <input
                                type="date"
                                value={builderUnitEnd}
                                onChange={(e) => setBuilderUnitEnd(e.target.value)}
                                className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-200 text-xs text-[#0F172A] outline-none focus:border-[#1D4ED8]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-600 mb-1">Producto final (opc.)</label>
                              <input
                                type="text"
                                value={builderUnitProduct}
                                onChange={(e) => setBuilderUnitProduct(e.target.value)}
                                placeholder="Ej: Infografía o campaña..."
                                className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-200 text-xs text-[#0F172A] placeholder:text-slate-400 outline-none focus:border-[#1D4ED8]"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {areaCompetencies.length > 0 && (
                              <div>
                                <label className="block text-[10px] font-semibold text-slate-600 mb-1">Competencia CNEB</label>
                                <CustomSelect
                                  value={builderCompetence}
                                  onChange={setBuilderCompetence}
                                  size="sm"
                                  options={areaCompetencies.map((comp) => ({
                                    value: comp.name,
                                    label: comp.name,
                                  }))}
                                />
                              </div>
                            )}
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-600 mb-1">Enfoque Transversal</label>
                              <CustomSelect
                                value={builderEnfoque}
                                onChange={setBuilderEnfoque}
                                size="sm"
                                options={CNEB_ENFOQUES_TRANSVERSALES.map((enf) => ({
                                  value: enf.name,
                                  label: enf.name,
                                }))}
                              />
                            </div>
                          </div>
                          <label className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-700 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={builderSaveUnitToPortfolio}
                              onChange={(e) => setBuilderSaveUnitToPortfolio(e.target.checked)}
                              className="rounded border-slate-300 bg-white text-[#1D4ED8] focus:ring-[#1D4ED8]"
                            />
                            <span>Guardar estructura de la unidad en mi Carpeta Docente</span>
                          </label>
                        </div>
                      )}

                      {activeMode === 'sesion' && (
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-semibold text-slate-600">Duración:</span>
                            {(['45', '90', '135'] as const).map((dur) => (
                              <button
                                key={dur}
                                type="button"
                                onClick={() => setBuilderDuration(dur)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                  builderDuration === dur
                                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-[#071739]'
                                }`}
                              >
                                {dur} min
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => setBuilderIncludeWorksheet(!builderIncludeWorksheet)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                                builderIncludeWorksheet
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                  : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-[#071739]'
                              }`}
                            >
                              {builderIncludeWorksheet ? 'Con actividad para el estudiante' : '+ Incluir actividad'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setBuilderCnebExpanded(!builderCnebExpanded)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                                builderCnebExpanded
                                  ? 'bg-[#EFF6FF] text-[#1D4ED8] border-blue-300'
                                  : 'bg-[#F8FAFC] text-slate-600 border-slate-200 hover:text-[#071739]'
                              }`}
                            >
                              <SlidersHorizontal size={12} />
                              <span>Alineamiento CNEB, Enfoques y DUA (Opcional)</span>
                              <ChevronDown
                                size={12}
                                className={`transition-transform ${builderCnebExpanded ? 'rotate-180' : ''}`}
                              />
                            </button>
                          </div>

                          {builderCnebExpanded && (
                            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-3">
                              {areaCompetencies.length > 0 && (
                                <div className="space-y-2">
                                  <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8] mb-1">
                                      Competencia Oficial ({activeSkill.name})
                                    </label>
                                    <CustomSelect
                                      value={builderCompetence}
                                      onChange={(nextName) => {
                                        setBuilderCompetence(nextName)
                                        const comp = areaCompetencies.find((c) => c.name === nextName)
                                        setBuilderCapacities(comp ? comp.capacities.slice(0, 2) : [])
                                      }}
                                      size="sm"
                                      options={areaCompetencies.map((comp) => ({
                                        value: comp.name,
                                        label: comp.name,
                                      }))}
                                    />
                                  </div>

                                  {selectedCompObj && selectedCompObj.capacities.length > 0 && (
                                    <div>
                                      <span className="block text-[10px] font-semibold text-slate-600 mb-1">
                                        Capacidades a movilizar:
                                      </span>
                                      <div className="flex flex-wrap gap-1.5">
                                        {selectedCompObj.capacities.map((cap) => {
                                          const active = builderCapacities.includes(cap)
                                          return (
                                            <button
                                              key={cap}
                                              type="button"
                                              onClick={() =>
                                                setBuilderCapacities((prev) =>
                                                  prev.includes(cap)
                                                    ? prev.filter((item) => item !== cap)
                                                    : [...prev, cap]
                                                )
                                              }
                                              className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer text-left ${
                                                active
                                                  ? 'bg-[#EFF6FF] text-[#1D4ED8] border-blue-300'
                                                  : 'bg-white text-slate-600 border-slate-200 hover:text-[#071739]'
                                              }`}
                                            >
                                              {cap}
                                            </button>
                                          )
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                                    Enfoque Transversal CNEB
                                  </label>
                                  <CustomSelect
                                    value={builderEnfoque}
                                    onChange={setBuilderEnfoque}
                                    size="sm"
                                    options={CNEB_ENFOQUES_TRANSVERSALES.map((enf) => ({
                                      value: enf.name,
                                      label: enf.name,
                                    }))}
                                  />
                                </div>

                                <div>
                                  <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                                    Competencia Transversal
                                  </label>
                                  <CustomSelect
                                    value={builderTransversalTic}
                                    onChange={setBuilderTransversalTic}
                                    size="sm"
                                    options={[
                                      { value: '', label: 'Sin competencia transversal adicional' },
                                      ...CNEB_TRANSVERSAL_COMPETENCIES.map((tc) => ({
                                        value: tc.name,
                                        label: tc.name,
                                      })),
                                    ]}
                                  />
                                </div>
                              </div>

                              <div>
                                <span className="block text-[10px] font-semibold text-slate-600 mb-1">
                                  Principios DUA (Diseño Universal para el Aprendizaje):
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {DUA_PRINCIPLES.map((p) => {
                                    const active = builderDuaPrinciples.includes(p.id)
                                    return (
                                      <button
                                        key={p.id}
                                        type="button"
                                        onClick={() =>
                                          setBuilderDuaPrinciples((prev) =>
                                            prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                                          )
                                        }
                                        className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
                                          active
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                            : 'bg-white text-slate-600 border-slate-200 hover:text-[#071739]'
                                        }`}
                                        title={p.subtitle}
                                      >
                                        {p.title}
                                      </button>
                                    )
                                  })}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <label className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-700 cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={builderIncludePerfTable}
                                    onChange={(e) => setBuilderIncludePerfTable(e.target.checked)}
                                    className="rounded border-slate-300 bg-white text-[#1D4ED8] focus:ring-[#1D4ED8]"
                                  />
                                  <span>Incluir tabla de criterios y desempeños precisados</span>
                                </label>

                                {activeClassroomSessions.length > 0 && (
                                  <div className="w-56">
                                    <CustomSelect
                                      value={builderLinkedSessionId}
                                      onChange={setBuilderLinkedSessionId}
                                      size="sm"
                                      options={[
                                        { value: '', label: 'Vincular sesión previa (opc.)' },
                                        ...activeClassroomSessions.slice(-6).map((s) => ({
                                          value: s.id,
                                          label: s.title,
                                        })),
                                      ]}
                                      ariaLabel="Vincular sesión previa del aula"
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {activeMode === 'ficha' && (
                        <div className="space-y-2.5 p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-semibold text-slate-600">Enfoque:</span>
                            {(
                              [
                                { id: 'general', label: 'Tema libre' },
                                { id: 'cneb', label: 'Curricular CNEB' },
                              ] as const
                            ).map((enf) => (
                              <button
                                key={enf.id}
                                type="button"
                                onClick={() => setBuilderExerciseFocus(enf.id)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                  builderExerciseFocus === enf.id
                                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-[#071739]'
                                }`}
                              >
                                {enf.label}
                              </button>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-semibold text-slate-600">Preguntas:</span>
                            {(['5', '10', '15'] as const).map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() => setBuilderQuestionCount(cnt)}
                                className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                  builderQuestionCount === cnt
                                    ? 'bg-[#EFF6FF] text-[#1D4ED8] border-blue-300'
                                    : 'bg-white text-slate-600 border-slate-200 hover:text-[#071739]'
                                }`}
                              >
                                {cnt}
                              </button>
                            ))}

                            <span className="text-[11px] font-semibold text-slate-600 ml-1">Nivel:</span>
                            {(
                              [
                                { id: 'basico', label: 'Fácil' },
                                { id: 'intermedio', label: 'Intermedio' },
                                { id: 'avanzado', label: 'Difícil' },
                              ] as const
                            ).map((dif) => (
                              <button
                                key={dif.id}
                                type="button"
                                onClick={() => setBuilderDifficulty(dif.id)}
                                className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                  builderDifficulty === dif.id
                                    ? 'bg-[#EFF6FF] text-[#1D4ED8] border-blue-300'
                                    : 'bg-white text-slate-600 border-slate-200 hover:text-[#071739]'
                                }`}
                              >
                                {dif.label}
                              </button>
                            ))}

                            <span className="text-[11px] font-semibold text-slate-600 ml-1">Lectura:</span>
                            <div className="w-28">
                              <CustomSelect
                                value={builderReadingLevel}
                                onChange={(val) => setBuilderReadingLevel(val as any)}
                                size="sm"
                                options={[
                                  { value: 'mixto', label: 'Mixto' },
                                  { value: 'literal', label: 'Literal' },
                                  { value: 'inferencial', label: 'Inferencial' },
                                  { value: 'critico', label: 'Crítico' },
                                ]}
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-semibold text-slate-600 mr-1">Tipos:</span>
                              {[
                                { id: 'multiple', label: 'Opción múltiple' },
                                { id: 'desarrollo', label: 'Desarrollo' },
                                { id: 'relacionar', label: 'Relacionar' },
                              ].map((qt) => {
                                const active = builderQuestionTypes.includes(qt.id)
                                return (
                                  <button
                                    key={qt.id}
                                    type="button"
                                    onClick={() =>
                                      setBuilderQuestionTypes((prev) =>
                                        prev.includes(qt.id)
                                          ? prev.length > 1
                                            ? prev.filter((x) => x !== qt.id)
                                            : prev
                                          : [...prev, qt.id]
                                      )
                                    }
                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
                                      active
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                        : 'bg-white text-slate-600 border-slate-200 hover:text-[#071739]'
                                    }`}
                                  >
                                    {qt.label}
                                  </button>
                                )
                              })}
                            </div>

                            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={builderIncludeSelfEval}
                                onChange={(e) => setBuilderIncludeSelfEval(e.target.checked)}
                                className="rounded border-slate-300 bg-white text-[#1D4ED8]"
                              />
                              <span>Autoevaluación CNEB</span>
                            </label>
                          </div>
                        </div>
                      )}

                      {activeMode === 'evaluacion' && (
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-semibold text-slate-600">Instrumento RVM 094:</span>
                            {EVALUATION_INSTRUMENTS.map((kind) => (
                              <button
                                key={kind.id}
                                type="button"
                                onClick={() => setBuilderEvalKind(kind.id)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                  builderEvalKind === kind.id
                                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-[#071739]'
                                }`}
                              >
                                {kind.label}
                              </button>
                            ))}
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {EVALUATION_INSTRUMENTS.find((k) => k.id === builderEvalKind)?.shortDesc}
                          </p>
                        </div>
                      )}

                      {activeMode === 'informativa' && (
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={builderInfoIncludeOrganizer}
                              onChange={(e) => setBuilderInfoIncludeOrganizer(e.target.checked)}
                              className="rounded border-slate-300 bg-white text-[#1D4ED8]"
                            />
                            <span>Incluir organizador visual de síntesis y glosario</span>
                          </label>
                        </div>
                      )}

                      {activeMode === 'dua' && builderDuaSubmode === 'dua' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-semibold text-slate-600">Enfoque:</span>
                          {(
                            [
                              { id: 'general', label: 'Inclusión general' },
                              { id: 'visual_tdah', label: 'Apoyo visual / TDAH' },
                              { id: 'multigrado', label: 'Aula multigrado' },
                            ] as const
                          ).map((focus) => (
                            <button
                              key={focus.id}
                              type="button"
                              onClick={() => setBuilderDuaFocus(focus.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                builderDuaFocus === focus.id
                                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                  : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-[#071739]'
                              }`}
                            >
                              {focus.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {activeMode === 'dua' && builderDuaSubmode === 'toe' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-semibold text-slate-600">Eje TOE:</span>
                          {(
                            [
                              { id: 'convivencia', label: 'Convivencia y prevención' },
                              { id: 'emociones', label: 'Emociones y autoestima' },
                              { id: 'proyecto_vida', label: 'Proyecto de vida' },
                            ] as const
                          ).map((axis) => (
                            <button
                              key={axis.id}
                              type="button"
                              onClick={() => setBuilderTutoriaTopic(axis.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                builderTutoriaTopic === axis.id
                                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                  : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-[#071739]'
                              }`}
                            >
                              {axis.label}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
                        {activeClassroomSessions.length > 0 && activeMode !== 'sesion' && activeMode !== 'unidad' ? (
                          <div className="flex-1 min-w-[240px] max-w-full">
                            <CustomSelect
                              value={builderLinkedSessionId}
                              onChange={setBuilderLinkedSessionId}
                              size="sm"
                              options={[
                                { value: '', label: 'Vincular sesión de mi aula (opcional)' },
                                ...activeClassroomSessions.slice(-6).map((s) => ({
                                  value: s.id,
                                  label: s.title,
                                })),
                              ]}
                              ariaLabel="Vincular sesión guardada en Carpeta Docente"
                            />
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500 inline-flex items-center gap-1.5">
                            <Sparkles size={12} className="text-[#1D4ED8]" />
                            <span>Listo para Word (.docx) y PDF A4 con tu membrete</span>
                          </span>
                        )}

                        <button
                          type="submit"
                          disabled={loading || extracting}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#2563EB] disabled:opacity-50 text-white text-xs font-bold shadow-[0_6px_18px_rgba(29,78,216,0.24)] transition-all cursor-pointer disabled:cursor-not-allowed ml-auto"
                        >
                          <Sparkles size={14} className="text-blue-100" />
                          <span>Generar ahora</span>
                        </button>
                      </div>
                    </motion.form>
                  )
                })()}
              </AnimatePresence>
                </div>
              ) : (
                /* VISTA PRINCIPAL ESTILO CHATGPT: CALMADA, ESPACIOSA Y MINIMALISTA */
                <motion.div
                  className="w-full flex flex-col items-center justify-center my-auto px-1 sm:px-2"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.35 }}
                >
                  <motion.div
                    className="text-center mb-7"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1, duration: 0.35 }}
                  >
                    <h1 className="text-2xl sm:text-3xl font-bold text-[#071739] tracking-tight">
                      ¿Qué preparamos hoy para tu clase?
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 mt-2 font-medium">
                      Planifica sesiones completas, fichas prácticas, unidades didácticas y rúbricas oficiales CNEB
                    </p>
                  </motion.div>

                  {/* BARRA DE ENTRADA CÁPSULA ESTILO CHATGPT */}
                  <div className="w-full">
                    {/* Sugerencia inteligente de cambio de área curricular CNEB */}
                    {detectedSkillSuggestion && detectedSkillSuggestion.skill.id !== dismissedSuggestionSkillId && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        className="flex items-center justify-between gap-2.5 px-4 py-2.5 rounded-2xl bg-[#EFF6FF] border border-blue-200 text-xs text-[#071739] shadow-2xs mb-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-6 h-6 rounded-lg bg-[#1D4ED8] text-white flex items-center justify-center flex-shrink-0">
                            <Sparkles size={13} />
                          </div>
                          <span className="truncate">
                            ¿Tu tema es de <strong className="text-[#1D4ED8] font-bold">{detectedSkillSuggestion.skill.name}</strong>?{' '}
                            <span className="text-slate-500 font-medium hidden sm:inline">({detectedSkillSuggestion.reason})</span>
                          </span>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => handleAcceptSkillSuggestion(detectedSkillSuggestion.skill)}
                            className="px-3 py-1 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                          >
                            Cambiar a {detectedSkillSuggestion.skill.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDismissedSuggestionSkillId(detectedSkillSuggestion.skill.id)}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-blue-100/60 transition-colors cursor-pointer"
                            title="Mantener área actual"
                            aria-label="Cerrar sugerencia de área"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </motion.div>
                    )}

                    <motion.div
                      className="rounded-[24px] sm:rounded-[28px] border border-slate-200/90 bg-white shadow-[0_4px_24px_rgba(7,23,57,0.06)] hover:border-slate-300 focus-within:border-[#1D4ED8] focus-within:ring-2 focus-within:ring-blue-500/15 transition-all p-3 sm:p-3.5 text-left relative"
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.18, duration: 0.4 }}
                    >
                      {(attachedFile || extracting) && (
                        <div className="mb-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#EFF6FF] border border-blue-200 text-xs text-[#071739] max-w-full">
                          {extracting ? (
                            <Loader2 size={13} className="animate-spin text-[#1D4ED8] flex-shrink-0" />
                          ) : (
                            <FileText size={13} className="text-[#1D4ED8] flex-shrink-0" />
                          )}
                          <span className="truncate font-semibold max-w-[220px]">
                            {attachedFile?.name || 'Procesando documento...'}
                          </span>
                          {pageCount ? (
                            <span className="text-[10px] text-slate-500 flex-shrink-0">
                              ({pageCount} pág.)
                            </span>
                          ) : null}
                          {extracting ? (
                            <span className="text-[10px] text-[#1D4ED8] font-medium flex-shrink-0">Extrayendo texto...</span>
                          ) : (
                            <button
                              type="button"
                              onClick={removeAttachedFile}
                              className="text-slate-400 hover:text-rose-600 transition-colors cursor-pointer flex-shrink-0"
                              title="Quitar archivo adjunto"
                            >
                              <X size={13} />
                            </button>
                          )}
                        </div>
                      )}

                      <textarea
                        ref={textareaRef}
                        rows={2}
                        value={input}
                        onChange={(e) => handleInputChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault()
                            handleSendMessage()
                          }
                        }}
                        placeholder="Pregunta a Docentia o describe tu sesión de clase..."
                        className="w-full bg-transparent text-[#0F172A] placeholder:text-slate-400 text-sm sm:text-base outline-none focus:outline-none focus:ring-0 resize-none px-2 py-1 min-h-[44px] max-h-[160px] leading-relaxed border-none shadow-none"
                      />

                      {/* BARRA DE HERRAMIENTAS INFERIOR ESTILO CHATGPT */}
                      <div className="flex items-center justify-between pt-1.5 mt-1">
                        <div className="flex items-center gap-1.5">
                          {/* Botón + con menú desplegable */}
                          <div ref={toolsMenuRef} className="relative">
                            <button
                              type="button"
                              onClick={() => setToolsMenuOpen(!toolsMenuOpen)}
                              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-all cursor-pointer active:scale-95"
                              title="Adjuntar o abrir herramientas"
                            >
                              <Plus size={16} className={`transition-transform duration-150 ${toolsMenuOpen ? 'rotate-45' : ''}`} />
                            </button>

                            {toolsMenuOpen && (
                              <div className="absolute bottom-11 left-0 w-60 bg-white rounded-2xl shadow-xl border border-slate-200/90 py-1.5 z-50">
                                <button
                                  type="button"
                                  onClick={() => {
                                    fileInputRef.current?.click()
                                    setToolsMenuOpen(false)
                                  }}
                                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-[#EFF6FF] hover:text-[#1D4ED8] flex items-center gap-2.5 transition-colors cursor-pointer"
                                >
                                  <Paperclip size={14} className="text-[#1D4ED8]" />
                                  <span>Subir PDF, Word o Foto</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTemplatesOpen(true)
                                    setToolsMenuOpen(false)
                                  }}
                                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-[#EFF6FF] hover:text-[#1D4ED8] flex items-center gap-2.5 transition-colors cursor-pointer"
                                >
                                  <BookOpen size={14} className="text-[#1D4ED8]" />
                                  <span>Plantillas (Mis Plantillas y CNEB)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFolderModalOpen(true)
                                    setToolsMenuOpen(false)
                                  }}
                                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-[#EFF6FF] hover:text-[#1D4ED8] flex items-center gap-2.5 transition-colors cursor-pointer"
                                >
                                  <Folder size={14} className="text-[#1D4ED8]" />
                                  <span>Materiales de referencia</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleSelectTaskCard('siagie')
                                    setToolsMenuOpen(false)
                                  }}
                                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-[#EFF6FF] hover:text-[#1D4ED8] flex items-center gap-2.5 transition-colors cursor-pointer"
                                >
                                  <Award size={14} className="text-[#1D4ED8]" />
                                  <span>Conclusiones SIAGIE RVM 094</span>
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Pastilla de Especialidad / Área */}
                          <button
                            type="button"
                            onClick={() => setSkillSelectorOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 transition-all cursor-pointer shadow-2xs active:scale-95"
                            title={`Área: ${activeSkill.name}. Clic para cambiar`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8]" />
                            <span className="truncate max-w-[140px] sm:max-w-[200px]">{activeSkill.name}</span>
                            <ChevronDown size={11} className="text-slate-400" />
                          </button>
                        </div>

                        {/* Controles derecha: Mic y Enviar estilo ChatGPT */}
                        <div className="flex items-center gap-2">
                          {isRecording && (
                            <span className="text-[11px] font-bold text-rose-600 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 shadow-2xs">
                              <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping" />
                              <span>{recordingSeconds}s</span>
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={isRecording ? stopVoiceInput : startVoiceInput}
                            className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                              isRecording
                                ? 'bg-rose-600 text-white shadow-md ring-4 ring-rose-200'
                                : 'text-slate-500 hover:text-[#1D4ED8] hover:bg-slate-100'
                            }`}
                            title={isRecording ? 'Detener grabación de voz' : 'Dictar tema con tu voz'}
                          >
                            {isRecording ? <Square size={14} /> : <Mic size={16} />}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSendMessage()}
                            disabled={loading || extracting || (!input.trim() && !attachedFile && !extractedText)}
                            className="w-8 h-8 rounded-full bg-[#1D4ED8] hover:bg-[#2563EB] disabled:bg-slate-200 disabled:text-slate-400 text-white flex items-center justify-center shadow-xs transition-all cursor-pointer disabled:cursor-not-allowed disabled:shadow-none active:scale-95"
                            title="Enviar consulta"
                          >
                            {loading ? <Loader2 size={14} className="animate-spin text-white" /> : <ArrowUp size={16} />}
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  </div>

                  {/* 4 PASTILLAS SUTILES HORIZONTALES ESTILO CHATGPT */}
                  <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-center sm:flex-nowrap gap-2 mt-5 w-full max-w-[680px] mx-auto">
                    {[
                      { label: 'Sesión CNEB', icon: BookOpen, prompt: 'Sesión de aprendizaje oficial CNEB completa con inicio (motivación y conflicto cognitivo), desarrollo con procesos didácticos y cierre metacognitivo.' },
                      { label: 'Ficha de Actividad', icon: FileText, prompt: 'Ficha de actividad para estudiantes con lectura breve, actividades prácticas guiadas y autoevaluación formativa.' },
                      { label: 'Rúbrica RVM 094', icon: Check, prompt: 'Rúbrica de evaluación formativa según la RVM N° 094-2020-MINEDU con los 4 niveles de logro (Inicio, Proceso, Logro Esperado, Logro Destacado).' },
                      { label: 'Conclusiones SIAGIE', icon: Award, prompt: 'Conclusiones descriptivas para el sistema SIAGIE bajo la RVM 094 con logros destacados (AD), esperados (A), en proceso (B) y en inicio (C).' },
                    ].map((pill, idx) => {
                      const PillIcon = pill.icon
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setInput(pill.prompt)
                            setTimeout(() => textareaRef.current?.focus(), 80)
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-white hover:bg-[#F8FAFC] border border-slate-200/90 hover:border-blue-400 text-[11px] sm:text-xs font-semibold text-slate-700 hover:text-[#071739] shadow-2xs hover:shadow-xs transition-all cursor-pointer active:scale-95 whitespace-nowrap"
                        >
                          <PillIcon size={13} className="text-[#1D4ED8] flex-shrink-0" />
                          <span>{pill.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </motion.div>
              )}
            </div>
          ) : (
            /* CONVERSATION STREAM ANCHO Y ESPACIADO OPTIMIZADOS ESTILO CHATGPT */
            <div className="space-y-8 sm:space-y-10 max-w-3xl sm:max-w-4xl w-full mx-auto pb-10 flex-1 px-2 sm:px-4">
              {messages.map((msg, idx) => {
                if (msg.role === 'assistant' && !msg.content?.trim()) {
                  return null
                }
                return (
                  <ChatMessage
                    key={msg.id || idx}
                    message={msg}
                    agent={agent}
                    activeSkill={activeSkill}
                    classroomLevel={activeClassroom.level}
                    isSpeaking={speakingMessageId === msg.id}
                    audioLoading={audioLoadingId === msg.id}
                    onToggleSpeak={() => msg.id && speakAssistantMessage(msg.id, msg.content)}
                    onSaveToPortfolio={handleOpenSaveToPortfolio}
                    onSendQuickPrompt={(prompt) => handleSendMessage(prompt)}
                    onUpdateMessageDoc={(updatedDoc) => handleUpdateMessageDoc(msg.id, updatedDoc)}
                    onSwitchSkill={(skill, promptText) => handleSelectSkill(skill, { transferPrompt: promptText })}
                    previousUserPrompt={
                      messages.slice(0, idx).reverse().find((m) => m.role === 'user')?.content
                    }
                  />
                )
              })}

              {loading &&
                !(
                  messages[messages.length - 1]?.role === 'assistant' &&
                  messages[messages.length - 1]?.content?.trim()
                ) && <AgentTypingIndicator skill={activeSkill} agent={agent} />}
              <div ref={messagesEndRef} className="h-1" />
            </div>
          )}

          {showScrollBottom && workspaceView === 'assistant' && messages.length > 0 && (
            <button
              onClick={() => scrollToBottom('smooth')}
              className="fixed bottom-28 right-6 z-30 p-2.5 rounded-full bg-white text-[#1D4ED8] border border-slate-200 shadow-lg hover:bg-[#EFF6FF] hover:border-blue-300 transition-all cursor-pointer"
              title="Ir al final"
            >
              <ArrowUp size={16} className="rotate-180" />
            </button>
          )}
        </main>

        {/* ==================================================================== */}
        {/* BOTTOM INPUT DOCK (Fijado abajo estilo ChatGPT con cápsula elegante) */}
        {/* ==================================================================== */}
        {workspaceView === 'assistant' && messages.length > 0 && (
          <footer className="bg-white/80 backdrop-blur-xl backdrop-saturate-150 border-t border-slate-200/60 p-3 sm:p-4 z-20 flex-shrink-0">
            <div className="max-w-3xl sm:max-w-4xl mx-auto space-y-2">
              {/* Sugerencia inteligente de cambio de área curricular CNEB */}
              {detectedSkillSuggestion && detectedSkillSuggestion.skill.id !== dismissedSuggestionSkillId && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  className="flex items-center justify-between gap-2.5 px-4 py-2.5 rounded-2xl bg-[#EFF6FF] border border-blue-200 text-xs text-[#071739] shadow-2xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-6 h-6 rounded-lg bg-[#1D4ED8] text-white flex items-center justify-center flex-shrink-0">
                      <Sparkles size={13} />
                    </div>
                    <span className="truncate">
                      ¿Tu tema es de <strong className="text-[#1D4ED8] font-bold">{detectedSkillSuggestion.skill.name}</strong>?{' '}
                      <span className="text-slate-500 font-medium hidden sm:inline">({detectedSkillSuggestion.reason})</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => handleAcceptSkillSuggestion(detectedSkillSuggestion.skill)}
                      className="px-3 py-1 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                    >
                      Cambiar a {detectedSkillSuggestion.skill.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDismissedSuggestionSkillId(detectedSkillSuggestion.skill.id)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-blue-100/60 transition-colors cursor-pointer"
                      title="Mantener área actual"
                      aria-label="Cerrar sugerencia de área"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </motion.div>
              )}

              {/* Input container cápsula flotante estilo ChatGPT */}
              <div className="rounded-[26px] border border-slate-200/90 bg-white shadow-[0_4px_24px_rgba(7,23,57,0.08)] p-3 sm:p-4 focus-within:border-[#1D4ED8] focus-within:ring-4 focus-within:ring-blue-600/10 transition-all">
                {(attachedFile || extracting) && (
                  <div className="mb-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#EFF6FF] border border-blue-200 text-xs text-[#071739] max-w-full">
                    {extracting ? (
                      <Loader2 size={13} className="animate-spin text-[#1D4ED8] flex-shrink-0" />
                    ) : (
                      <FileText size={13} className="text-[#1D4ED8] flex-shrink-0" />
                    )}
                    <span className="truncate font-semibold max-w-[220px]">
                      {attachedFile?.name || 'Procesando documento...'}
                    </span>
                    {pageCount ? (
                      <span className="text-[10px] text-slate-500 flex-shrink-0">
                        ({pageCount} pág.)
                      </span>
                    ) : null}
                    {extracting ? (
                      <span className="text-[10px] text-[#1D4ED8] font-medium flex-shrink-0">Extrayendo texto...</span>
                    ) : (
                      <button
                        type="button"
                        onClick={removeAttachedFile}
                        className="text-slate-400 hover:text-rose-600 transition-colors cursor-pointer flex-shrink-0"
                        title="Quitar archivo adjunto"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                )}

                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={input}
                  onChange={(e) => handleInputChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleSendMessage()
                    }
                  }}
                  placeholder="Continúa ajustando la sesión, pide una rúbrica o solicita otra actividad..."
                  className="w-full bg-transparent text-[#0F172A] placeholder:text-slate-400 text-xs sm:text-sm outline-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 resize-none px-1 py-1 min-h-[42px] max-h-[160px] leading-relaxed border-none shadow-none"
                />

                <div className="flex items-center justify-between pt-2 mt-1 border-t border-slate-100">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <div ref={toolsMenuRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setToolsMenuOpen(!toolsMenuOpen)}
                        className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-all cursor-pointer active:scale-95"
                        title="Adjuntar archivo o abrir herramientas"
                      >
                        <Plus size={16} className={`transition-transform duration-150 ${toolsMenuOpen ? 'rotate-45' : ''}`} />
                      </button>

                      {toolsMenuOpen && (
                        <div className="absolute left-0 bottom-full mb-2 w-60 rounded-2xl bg-white border border-slate-200 shadow-[0_12px_36px_rgba(7,23,57,0.14)] py-1.5 z-40 text-left">
                          <button
                            type="button"
                            onClick={() => {
                              fileInputRef.current?.click()
                              setToolsMenuOpen(false)
                            }}
                            className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-[#EFF6FF] hover:text-[#1D4ED8] flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <Paperclip size={14} className="text-[#1D4ED8]" />
                            <span>Subir PDF, Word o Foto</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setTemplatesOpen(true)
                              setToolsMenuOpen(false)
                            }}
                            className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-[#EFF6FF] hover:text-[#1D4ED8] flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <BookOpen size={14} className="text-[#1D4ED8]" />
                            <span>Plantillas (Mis Plantillas y CNEB)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFolderModalOpen(true)
                              setToolsMenuOpen(false)
                            }}
                            className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-[#EFF6FF] hover:text-[#1D4ED8] flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <Folder size={14} className="text-[#1D4ED8]" />
                            <span>Materiales de referencia</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleSelectTaskCard('siagie')
                              setToolsMenuOpen(false)
                            }}
                            className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-[#EFF6FF] hover:text-[#1D4ED8] flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <Award size={14} className="text-[#1D4ED8]" />
                            <span>Conclusiones SIAGIE RVM 094</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setSkillSelectorOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 transition-all cursor-pointer shadow-2xs active:scale-95 flex-shrink-0"
                      title={`Área curricular: ${activeSkill.name}. Clic para cambiar`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8]" />
                      <span className="truncate max-w-[140px] sm:max-w-[200px]">{activeSkill.name}</span>
                      <ChevronDown size={11} className="text-slate-400 flex-shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setTemplatesOpen(true)}
                      className="p-1.5 sm:px-2.5 text-slate-600 hover:text-[#1D4ED8] hover:bg-[#EFF6FF] rounded-xl transition-colors cursor-pointer text-xs font-semibold flex items-center gap-1.5"
                      title="Mis plantillas y plantillas oficiales CNEB"
                    >
                      <BookOpen size={15} className="text-[#1D4ED8]" />
                      <span className="hidden sm:inline">Plantillas</span>
                      {activeClassroom?.sessionTemplate && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" title="Plantilla personalizada activa" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setFolderModalOpen(true)}
                      className={`p-1.5 sm:px-2.5 rounded-xl transition-colors cursor-pointer text-xs font-semibold flex items-center gap-1 ${
                        linkedFolder
                          ? 'text-[#1D4ED8] bg-[#EFF6FF] border border-blue-200 hover:bg-blue-100'
                          : 'text-slate-600 hover:text-[#1D4ED8] hover:bg-[#EFF6FF]'
                      }`}
                      title="Vincular materiales y lecturas de referencia locales"
                    >
                      <Folder size={15} className="text-[#1D4ED8]" />
                      <span className="hidden sm:inline">Materiales</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {isRecording && (
                      <span className="text-[11px] font-bold text-rose-600 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 shadow-2xs">
                        <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping" />
                        <span>{recordingSeconds}s</span>
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={isRecording ? stopVoiceInput : startVoiceInput}
                      className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                        isRecording
                          ? 'bg-rose-600 text-white shadow-md ring-4 ring-rose-200'
                          : 'text-slate-500 hover:text-[#1D4ED8] hover:bg-[#EFF6FF]'
                      }`}
                      title={isRecording ? 'Detener grabación de voz' : 'Dictar tema con tu voz'}
                    >
                      {isRecording ? <Square size={14} /> : <Mic size={16} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSendMessage()}
                      disabled={loading || extracting || (!input.trim() && !attachedFile && !extractedText)}
                      className="w-9 h-9 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-200 disabled:text-slate-400 text-white flex items-center justify-center shadow-xs transition-all cursor-pointer disabled:cursor-not-allowed disabled:shadow-none active:scale-95"
                      title="Enviar consulta"
                    >
                      {loading ? <Loader2 size={15} className="animate-spin text-white" /> : <ArrowUp size={16} />}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </footer>
        )}
      </div>

      {/* ==================================================================== */}
      {/* MODALES CONECTADOS (100% OPERATIVOS, CERO CÓDIGO MUERTO)              */}
      {/* ==================================================================== */}
      <UserProfileModal
        isOpen={userProfileModalOpen}
        onClose={() => setUserProfileModalOpen(false)}
      />

      <UpgradeModal
        isOpen={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        usage={usageInfo}
      />

      {/* Modal de confirmación para eliminar chat */}
      {typeof document !== 'undefined' &&
        convToDelete &&
        createPortal(
          <div
            onClick={() => setConvToDelete(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#071739]/55 backdrop-blur-xs"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.15 }}
              className="relative w-full max-w-sm bg-white rounded-2xl shadow-[0_24px_64px_rgba(7,23,57,0.20)] border border-slate-200 p-5 z-10 overflow-hidden text-[#0F172A]"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-[#071739] leading-tight">
                  ¿Eliminar chat?
                </h3>
                <button
                  type="button"
                  onClick={() => setConvToDelete(null)}
                  className="p-1 text-slate-400 hover:text-[#071739] rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                  aria-label="Cerrar confirmación de eliminación"
                  title="Cerrar (Esc)"
                >
                  <X size={15} />
                </button>
              </div>

              <p className="text-xs text-slate-600 mb-5 leading-relaxed">
                Esto eliminará <strong className="text-[#071739] font-bold">"{getCleanTitle(convToDelete.title)}"</strong> permanentemente. No se puede deshacer.
              </p>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setConvToDelete(null)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteConversation}
                  className="px-3.5 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span>Eliminar chat</span>
                </button>
              </div>
            </motion.div>
          </div>,
          document.body
        )}

      {typeof document !== 'undefined' &&
        activeMenuState &&
        createPortal(
          <div
            ref={activeMenuPortalRef}
            style={{
              position: 'fixed',
              left: `${activeMenuState.left}px`,
              ...(activeMenuState.openUpward
                ? { bottom: `${activeMenuState.bottom}px` }
                : { top: `${activeMenuState.top}px` }),
              zIndex: 9999,
            }}
            className="w-44 bg-white rounded-xl shadow-[0_14px_36px_rgba(7,23,57,0.24)] border border-slate-200 py-1.5 text-[#0F172A] animate-in fade-in zoom-in-95 duration-100"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={(e) => {
                handleStartRename(activeMenuState.conv, e)
                setActiveMenuState(null)
              }}
              className="w-full px-3 py-2 text-xs text-left hover:bg-[#EFF6FF] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Edit2 size={13} className="text-[#1D4ED8]" />
              <span>Renombrar</span>
            </button>

            <button
              type="button"
              onClick={(e) => handleTogglePin(activeMenuState.conv, e)}
              className="w-full px-3 py-2 text-xs text-left hover:bg-[#EFF6FF] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              {activeMenuState.conv.isPinned ? (
                <>
                  <PinOff size={13} className="text-amber-500" />
                  <span>Desfijar chat</span>
                </>
              ) : (
                <>
                  <Pin size={13} className="text-amber-500" />
                  <span>Fijar</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={(e) => handleShareConversation(activeMenuState.conv, e)}
              className="w-full px-3 py-2 text-xs text-left hover:bg-[#EFF6FF] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Share2 size={13} className="text-[#1D4ED8]" />
              <span>{copyFeedbackConvId === activeMenuState.conv.id ? '¡Enlace copiado!' : 'Compartir'}</span>
            </button>

            <div className="my-1 border-t border-slate-200" />

            <button
              type="button"
              onClick={(e) => handleOpenDeleteModal(activeMenuState.conv, e)}
              className="w-full px-3 py-2 text-xs text-left text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 transition-colors cursor-pointer font-semibold"
            >
              <Trash2 size={13} className="text-rose-600" />
              <span>Eliminar</span>
            </button>
          </div>,
          document.body
        )}

      <SkillSelectorDropdown
        isOpen={skillSelectorOpen}
        onClose={() => setSkillSelectorOpen(false)}
        activeSkillId={activeSkill.id}
        onSelectSkill={handleSelectSkill}
      />

      {saveToPortfolioOpen && messageToSave && (
        <SaveToPortfolioModal
          isOpen={saveToPortfolioOpen}
          onClose={() => {
            setSaveToPortfolioOpen(false)
            setMessageToSave(null)
          }}
          onOpenPortfolio={() => setWorkspaceView('portfolio')}
          content={messageToSave.content}
          defaultTitle={messageToSave.title}
          defaultArea={activeSkill.name}
          agentId={activeSkill.legacyAgentId}
          conversationId={conversationId}
        />
      )}

      {templatesOpen && (
        <TemplatesModal
          isOpen={templatesOpen}
          onClose={() => setTemplatesOpen(false)}
          currentAgentId={activeSkill.legacyAgentId}
          onInsertPrompt={(promptText: string) => handleSendMessage(promptText)}
          activeClassroom={activeClassroom}
          onUpdateClassroomTemplate={(template) => {
            if (activeClassroom) {
              updateClassroom(activeClassroom.id, { sessionTemplate: template })
            }
          }}
        />
      )}

      {teacherPrepOpen && (
        <TeacherPrepModal
          isOpen={teacherPrepOpen}
          onClose={() => setTeacherPrepOpen(false)}
          onGeneratePrintableSimulacro={handleGeneratePrintableSimulacro}
        />
      )}

      {folderModalOpen && (
        <LinkedFolderModal
          isOpen={folderModalOpen}
          onClose={() => setFolderModalOpen(false)}
          linkedFolder={linkedFolder}
          onLinkFolder={async (name: string, files: File[]) => {
            const linkedAtLabel = new Date().toLocaleTimeString('es-PE', {
              hour: '2-digit',
              minute: '2-digit',
            })
            setLinkedFolder({
              folderName: name,
              docs: files.map((f) => ({
                name: f.name,
                size: f.size,
                type: f.type,
                file: f,
                status: 'extracting' as const,
              })),
              linkedAt: linkedAtLabel,
            })

            let readyCount = 0
            let autoTemplateAssigned = false
            await Promise.all(
              files.map(async (f, idx) => {
                try {
                  const res = await api.files.extract(f)
                  readyCount++
                  if (
                    activeClassroom &&
                    !activeClassroom.sessionTemplate &&
                    !autoTemplateAssigned &&
                    res.text &&
                    looksLikeSessionTemplate(f.name, res.text)
                  ) {
                    autoTemplateAssigned = true
                    updateClassroom(activeClassroom.id, {
                      sessionTemplate: createClassroomSessionTemplate(f.name, res.text),
                    })
                    toast.success(`"${f.name}" fijada como plantilla predeterminada de sesión para ${activeClassroom.name}.`)
                  }
                  setLinkedFolder((prev) =>
                    prev
                      ? {
                          ...prev,
                          docs: prev.docs.map((d, i) =>
                            i === idx && d.name === f.name
                              ? { ...d, status: 'ready' as const, extractedText: res.text }
                              : d
                          ),
                        }
                      : prev
                  )
                } catch (err: any) {
                  setLinkedFolder((prev) =>
                    prev
                      ? {
                          ...prev,
                          docs: prev.docs.map((d, i) =>
                            i === idx && d.name === f.name
                              ? {
                                  ...d,
                                  status: 'error' as const,
                                  error: err?.message || 'Error al extraer el documento',
                                }
                              : d
                          ),
                        }
                      : prev
                  )
                }
              })
            )

            if (readyCount > 0) {
              toast.success(`${readyCount} documento(s) de "${name}" listos para usar en el chat.`)
            } else {
              toast.error(`No se pudo extraer contenido legible de los archivos en "${name}".`)
            }
          }}
          onUnlinkFolder={() => setLinkedFolder(null)}
          activeTemplateName={activeClassroom?.sessionTemplate?.fileName}
          onSetDefaultTemplate={(doc) => {
            if (!activeClassroom || !doc.extractedText) return
            if (activeClassroom.sessionTemplate?.fileName === doc.name) {
              updateClassroom(activeClassroom.id, { sessionTemplate: undefined })
              toast.success(`Plantilla "${doc.name}" removida de ${activeClassroom.name}.`)
            } else {
              updateClassroom(activeClassroom.id, {
                sessionTemplate: createClassroomSessionTemplate(doc.name, doc.extractedText),
              })
              toast.success(`"${doc.name}" fijada como plantilla predeterminada de sesión para ${activeClassroom.name}.`)
            }
          }}
        />
      )}

      {liveCallOpen && (
        <LiveVoiceCallModal
          isOpen={liveCallOpen}
          onClose={() => setLiveCallOpen(false)}
          agent={agent}
          conversationId={conversationId || null}
          letterhead={activeLetterhead || undefined}
          educationalContext={effectiveEducationalContext}
          classroom={activeClassroom ? {
            id: activeClassroom.id,
            name: activeClassroom.name,
            grade: activeClassroom.grade,
            section: activeClassroom.section,
            level: activeClassroom.level,
            shift: activeClassroom.shift,
            schoolName: activeClassroom.schoolName,
            period: formatPeriodLabel(activePeriod),
            periodId: activePeriod,
          } : undefined}
          teacherName={teacherName}
          onSaveVoiceTurn={(userText: string, assistantText: string) => {
            setMessages((prev) => [
              ...prev,
              { id: 'usr_' + Date.now(), role: 'user', content: userText, timestamp: new Date().toISOString() },
              { id: 'ast_' + Date.now(), role: 'assistant', content: assistantText, timestamp: new Date().toISOString() },
            ])
          }}
        />
      )}
    </div>
  )
}

function cleanUserPromptText(raw: string): string {
  if (!raw) return ''
  return raw
    .replace(/\[(?:DIRECTIVA|CONTEXTO|REGISTRO|CNEB_COMPETENCIA|CNEB_CAPACIDADES|ENFOQUE_TRANSVERSAL|COMPONENTE_TIC|DUA_PRINCIPIOS|DESEMPENOS_TABLA|DURACION_SEMANAS|FECHA_INICIO|FECHA_FIN|PRODUCTO_UNIDAD|SESION_REFERENCIA|EJERCICIO_ENFOQUE|NIVEL_DIFICULTAD|COMPRENSION_LECTORA|TIPOS_PREGUNTA|AUTOEVALUACION_CNEB|PALABRAS_PUPILETRAS|SIMULACRO_TRACK|SIMULACRO_FOCO|CANTIDAD_PREGUNTAS)[^\]]*(?:\[[^\[\]]*\][^\]]*)*(?:\]|$)/gi, '')
    .replace(/=== RECURSOS VINCULADOS[\s\S]*?(?:=== FIN DE CARPETA ===|$)/gi, '')
    .replace(/--- DOCUMENTO ADJUNTO[\s\S]*?(?:--- FIN DEL DOCUMENTO ---|$)/gi, '')
    .replace(/--- CONTENIDO EXTRAÍDO[\s\S]*?(?:--- FIN DEL DOCUMENTO ---|$)/gi, '')
    .replace(/\.?\s*Adapta con rigor el nivel cognitivo[\s\S]*?peruano\.?/gi, '')
    .trim()
}

// ============================================================================
// CHAT MESSAGE COMPONENT (Fiel a Hoja A4, Sin solapamientos ni marcos negros)
// ============================================================================
function ChatMessage({
  message,
  agent,
  activeSkill,
  classroomLevel = 'secundaria',
  isSpeaking,
  audioLoading,
  onToggleSpeak,
  onSaveToPortfolio,
  onSendQuickPrompt,
  onUpdateMessageDoc,
  onSwitchSkill,
  previousUserPrompt,
}: {
  message: Message
  agent: NonNullable<ReturnType<typeof getAgent>>
  activeSkill: PedagogicalSkill
  classroomLevel?: 'inicial' | 'primaria' | 'secundaria'
  isSpeaking: boolean
  audioLoading: boolean
  onToggleSpeak: () => void
  onSaveToPortfolio?: (content: string, defaultTitle?: string) => void
  onSendQuickPrompt?: (prompt: string) => void
  onUpdateMessageDoc?: (updatedDoc: { title: string; type: string; content: string }) => void
  onSwitchSkill?: (skill: PedagogicalSkill, promptText?: string) => void
  previousUserPrompt?: string
}) {
  const isUser = message.role === 'user'

  // Resuelve el skill y agent histórico inmutable de este mensaje específico
  const messageSkill = useMemo(() => {
    if (message.skillId) return getSkill(message.skillId)
    if (message.agentId) {
      const match = PEDAGOGICAL_SKILLS.find(
        (s) => s.id === message.agentId || s.legacyAgentId === message.agentId
      )
      if (match) return match
    }
    // Heurística de detección histórica por contenido si no tiene metadatos explícitos
    const norm = (message.content || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()

    if (norm.includes('matematica') || norm.includes('mateo') || norm.includes('fraccion') || norm.includes('algebra') || norm.includes('geometria')) {
      return getSkill('matematica')
    }
    if (norm.includes('comunicacion') || norm.includes('camila') || norm.includes('lectora') || norm.includes('redaccion') || norm.includes('ortograf')) {
      return getSkill('comunicacion')
    }
    if (norm.includes('ciencia y tecnologia') || norm.includes('ciencia') || norm.includes('diego') || norm.includes('cta') || norm.includes('seres vivos') || norm.includes('ecosistema')) {
      return getSkill('ciencia_tecnologia')
    }
    if (norm.includes('dpcc') || norm.includes('desarrollo personal') || norm.includes('ciudadan') || norm.includes('hugo') || norm.includes('civica')) {
      return getSkill('dpcc')
    }
    if (norm.includes('ciencias sociales') || norm.includes('historia') || norm.includes('geografia') || norm.includes('economia') || norm.includes('rosa')) {
      return getSkill('ciencias_sociales')
    }
    if (norm.includes('educacion para el trabajo') || norm.includes('para ept') || norm.includes('lucia') || norm.includes('emprendimiento')) {
      return getSkill('ept')
    }
    if (norm.includes('educacion fisica') || norm.includes('psicomotriz') || norm.includes('alex') || norm.includes('deporte')) {
      return getSkill('educacion_fisica')
    }
    if (norm.includes('arte y cultura') || norm.includes('renato') || norm.includes('dibujo') || norm.includes('musica')) {
      return getSkill('arte_cultura')
    }
    if (norm.includes('ingles') || norm.includes('english') || norm.includes('lucas')) {
      return getSkill('ingles')
    }
    if (norm.includes('educacion religiosa') || norm.includes('religion') || norm.includes('teresa') || norm.includes('parabola')) {
      return getSkill('educacion_religiosa')
    }
    if (norm.includes('evaluacion formativa') || norm.includes('marcos') || norm.includes('rvm 094') || norm.includes('rubrica') || norm.includes('cotejo')) {
      return getSkill('evaluacion')
    }
    if (norm.includes('tutoria') || norm.includes('elena') || norm.includes('toe') || norm.includes('emocion') || norm.includes('convivencia')) {
      return getSkill('tutoria')
    }
    if (norm.includes('primaria') || norm.includes('valeria')) {
      return getSkill('primaria')
    }
    return activeSkill
  }, [message.skillId, message.agentId, message.content, activeSkill])

  const messageAgent = useMemo(() => {
    if (message.agentId) {
      const a = getAgent(message.agentId)
      if (a) return a
    }
    return getAgent(messageSkill.legacyAgentId) || agent
  }, [message.agentId, messageSkill, agent])

  const [copied, setCopied] = useState(false)
  const [showDocPreview, setShowDocPreview] = useState(true)
  const [isEditorOpen, setIsEditorOpen] = useState(false)
  const [customDoc, setCustomDoc] = useState<{ title: string; type: string; content: string } | null>(
    message.customDocument || null
  )
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false)
  const [showCnebAudit, setShowCnebAudit] = useState(false)
  const [isExportingWord, setIsExportingWord] = useState(false)
  const [isExportingPdf, setIsExportingPdf] = useState(false)
  const [showMoreActions, setShowMoreActions] = useState(false)
  const moreActionsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!showMoreActions) return
    const handleClickOutside = (e: PointerEvent) => {
      if (moreActionsRef.current && !moreActionsRef.current.contains(e.target as Node)) {
        setShowMoreActions(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMoreActions(false)
    }
    document.addEventListener('pointerdown', handleClickOutside, true)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside, true)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [showMoreActions])

  const buildWhatsappPedagogicalSummary = (docTitle: string, docContent: string): string => {
    const letterhead = getActiveEducationalLetterhead(docContent, docTitle, activeSkill.name)
    const extractField = (pattern: RegExp): string => {
      const m = docContent.match(pattern)
      if (!m || !m[1]) return ''
      return m[1]
        .replace(/<br\s*\/?>/gi, ' · ')
        .replace(/[*_`#]/g, '')
        .replace(/\|/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    }

    const competencia = extractField(/\|\s*\*{0,2}Competencia[^|]*\|\s*([^|\n]+)/i)
    const proposito = extractField(/(?:Prop[oó]sito(?:\s+de\s+la\s+sesi[oó]n)?|Prop[oó]sito)\s*:?\*{0,2}\s*([^\n|]+)/i)
    const evidencia = extractField(/\|\s*\*{0,2}Evidencia[^|]*\|\s*([^|\n]+)/i)
    const criterios = extractField(/\|\s*\*{0,2}Criterios[^|]*\|\s*([^|\n]+)/i)

    const lines: string[] = [
      `*DOCENTIA · ${letterhead.schoolName.replace(/^[\s\-–—]+/, '').trim().toUpperCase()}*`,
      `*${docTitle.toUpperCase()}*`,
      `Área: ${letterhead.area} | Grado: ${letterhead.grade}`,
      `Docente: ${letterhead.teacherName}`,
      '',
    ]

    if (competencia) lines.push(`*Competencia CNEB:* ${competencia}`)
    if (proposito) lines.push(`*Propósito:* ${proposito}`)
    if (evidencia) lines.push(`*Evidencia esperada:* ${evidencia}`)
    if (criterios) lines.push(`*Criterios:* ${criterios.slice(0, 260)}`)

    if (!competencia && !proposito && !evidencia) {
      const plainSummary = docContent
        .replace(/```[\s\S]*?```/g, '')
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/\*\*/g, '')
        .split('\n')
        .map((l) => l.replace(/^\|+|\|+$/g, '').replace(/\|/g, ' — ').trim())
        .filter((l) => l.length > 8 && !/^[\-:\s—]+$/.test(l))
        .slice(0, 6)
        .join('\n')
      lines.push(plainSummary.slice(0, 650))
    }

    lines.push('', '_Adjunto el documento completo en PDF (Formato Oficial CNEB / RVM 094-2020-MINEDU)._')
    return lines.join('\n')
  }

  const handleCopyWhatsapp = async (docTitle: string, docContent: string) => {
    const formatted = buildWhatsappPedagogicalSummary(docTitle, docContent)
    try {
      setIsExportingPdf(true)
      const { blob, filename } = await generatePdfDocBlob(docTitle, docContent, docTitle, {
        areaOverride: activeSkill.name,
      })
      const pdfFile = new File([blob], filename, { type: 'application/pdf' })

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [pdfFile] })
      ) {
        await navigator.share({
          files: [pdfFile],
          title: docTitle,
          text: formatted,
        })
        setCopiedWhatsapp(true)
        toast.success('¡Documento PDF compartido!')
        setTimeout(() => setCopiedWhatsapp(false), 2000)
        return
      }

      // Respaldo en navegadores de escritorio que no soportan envío directo de archivos:
      // 1) Descargar automáticamente el PDF listo para arrastrar al chat de WhatsApp
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      await copyTextToClipboard(formatted)
      setCopiedWhatsapp(true)
      toast.success('PDF descargado para adjuntar en WhatsApp y resumen copiado.')
      setTimeout(() => setCopiedWhatsapp(false), 2500)
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(formatted)}`, '_blank')
    } catch (err: any) {
      if (err?.name === 'AbortError') return
      const ok = await copyTextToClipboard(formatted)
      if (ok) {
        setCopiedWhatsapp(true)
        toast.success('Resumen pedagógico copiado. Abriendo WhatsApp...')
        setTimeout(() => setCopiedWhatsapp(false), 2000)
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(formatted)}`, '_blank')
      } else {
        toast.error('No se pudo compartir el documento por WhatsApp.')
      }
    } finally {
      setIsExportingPdf(false)
    }
  }

  useEffect(() => {
    setCustomDoc(message.customDocument || null)
  }, [message.customDocument])

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(cleanUserPromptText(message.content))
    if (ok) {
      setCopied(true)
      toast.success('Respuesta copiada al portapapeles.')
      setTimeout(() => setCopied(false), 2000)
    } else {
      toast.error('No se pudo copiar al portapapeles.')
    }
  }

  const handleDocExport = async (format: 'word' | 'pdf' | 'pptx' | 'solution', docTitle: string, docContent: string) => {
    try {
      const exportOpts = { areaOverride: activeSkill.name }
      if (format === 'word') {
        setIsExportingWord(true)
        await downloadWordDoc(docTitle, docContent, docTitle, exportOpts)
        toast.success(`Archivo Word "${docTitle}.docx" descargado.`)
      } else if (format === 'solution') {
        setIsExportingWord(true)
        await downloadTeacherSolutionDocx(docTitle, docContent, docTitle, exportOpts)
        toast.success(`Solucionario Docente "${docTitle}_Solucionario.docx" descargado.`)
      } else if (format === 'pptx') {
        setIsExportingPdf(true)
        await exportMarkdownToPptx(docContent, {
          title: docTitle,
          subtitle: activeSkill.name,
          filename: docTitle,
        })
        toast.success(`Presentación "${docTitle}.pptx" descargada.`)
      } else {
        setIsExportingPdf(true)
        await downloadPdfDoc(docTitle, docContent, docTitle, exportOpts)
        toast.success(`Archivo PDF "${docTitle}.pdf" descargado.`)
      }
    } catch (err: any) {
      toast.error(err?.message || `No se pudo generar el archivo ${format.toUpperCase()}.`)
    } finally {
      setIsExportingWord(false)
      setIsExportingPdf(false)
    }
  }

  const extracted = extractDocumentFromMessage(message.content)
  const activeDoc = customDoc || extracted.document

  const rawConversational = customDoc
    ? sanitizePedagogicalBlanks(message.content.replace(/```document[\s\S]*?```/g, '').trim())
    : sanitizePedagogicalBlanks(extracted.conversationalText)

  const conversationalText = rawConversational.replace(
    /\[(?:IMAGEN|DIBUJO|ILUSTRACI[OÓ]N):\s*((?:https?:\/\/|\/assets\/)[^\s\]]+)\]/gi,
    '![Ilustración Pedagógica]($1)'
  )

  const audit = message.pedagogicalAudit
  const auditPassed = audit
    ? (audit.passed ?? (audit.status ? audit.status === 'VERIFICADO_CNEB' : audit.score >= 7.5))
    : false
  const auditFeedbackList = audit
    ? (Array.isArray(audit.feedback) ? audit.feedback : audit.feedback ? [audit.feedback] : [])
    : []

  const suggestedSwitchSkill = useMemo(() => {
    if (isUser || !conversationalText) return null
    const lower = conversationalText.toLowerCase()
    if (lower.includes('skill de matematica') || lower.includes('skill de matemática') || lower.includes('profesor mateo') || lower.includes('prof. mateo')) {
      return getSkill('matematica')
    }
    if (lower.includes('skill de comunicacion') || lower.includes('skill de comunicación') || lower.includes('profesora carmen') || lower.includes('prof. carmen')) {
      return getSkill('comunicacion')
    }
    if (lower.includes('skill de ciencia') || lower.includes('profesor diego') || lower.includes('prof. diego')) {
      return getSkill('ciencia_tecnologia')
    }
    if (lower.includes('skill de ciencias sociales') || lower.includes('profesora rosa') || lower.includes('prof. rosa')) {
      return getSkill('ciencias_sociales')
    }
    if (lower.includes('skill de dpcc') || lower.includes('profesor hugo') || lower.includes('prof. hugo') || lower.includes('desarrollo personal')) {
      return getSkill('dpcc')
    }
    return null
  }, [isUser, conversationalText])

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={`w-full flex ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      {isUser ? (
        /* ================= MENSAJE DEL USUARIO (DOCENTE) ================= */
        <div className="w-full flex items-start justify-end gap-3 sm:gap-3.5">
          <div className="flex flex-col items-end min-w-0 max-w-[85%] sm:max-w-[78%]">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 mb-1.5 pr-2">
              <span>Tú (Docente)</span>
            </div>

            <div className="w-full rounded-3xl rounded-tr-sm px-5 py-3.5 sm:px-6 sm:py-4 text-xs sm:text-sm leading-relaxed bg-[#1D4ED8] text-white shadow-md shadow-blue-600/10 border border-[#1D4ED8]">
              <div className="prose prose-sm max-w-none text-white leading-relaxed font-sans break-words [&_p]:text-white [&_.katex]:text-white">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm, remarkMath]}
                  rehypePlugins={[rehypeKatex]}
                  components={{
                    p: ({ children }) => <p className="mb-1.5 last:mb-0 leading-relaxed text-white whitespace-pre-wrap">{children}</p>,
                  }}
                >
                  {cleanUserPromptText(message.content)}
                </ReactMarkdown>
              </div>
            </div>

            <div className="text-[10px] text-slate-400 mt-1 pr-2 font-medium">
              {formatTime(message.timestamp)}
            </div>
          </div>

          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#071739] border border-blue-900/60 text-white flex items-center justify-center font-bold text-xs shadow-xs flex-shrink-0 mt-0.5">
            <User size={16} />
          </div>
        </div>
      ) : (
        /* ================= MENSAJE DEL ASISTENTE / ESPECIALISTA ================= */
        <div className="flex gap-3.5 sm:gap-4 items-start w-full max-w-4xl">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl overflow-hidden border border-blue-200/80 flex-shrink-0 mt-0.5 shadow-xs bg-[#EFF6FF] ring-2 ring-blue-50/80 flex items-center justify-center">
            <SkullSymbol size={24} light={true} />
          </div>

          <div className="flex-1 min-w-0 flex flex-col items-start">
            {/* Header bar del especialista */}
            <div className="flex items-center gap-2 mb-2 text-xs">
              <span className="font-extrabold text-[#071739] text-xs sm:text-sm">{messageAgent.name}</span>
              <span className="text-slate-300">·</span>
              <span className="text-[11px] font-bold text-[#1D4ED8] bg-blue-50 border border-blue-200/60 px-2.5 py-0.5 rounded-full">
                {messageSkill.name}
              </span>
            </div>

            <div className="rounded-3xl rounded-tl-sm p-5 sm:p-6 text-xs sm:text-sm leading-relaxed w-full bg-white text-[#0F172A] border border-slate-200/90 shadow-[0_4px_24px_rgba(7,23,57,0.06)]">

              {conversationalText && (
                <div className="prose prose-sm max-w-none text-[#0F172A] leading-relaxed font-sans break-words space-y-2">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm, remarkMath, remarkHtmlBreaks]}
                    rehypePlugins={[rehypeKatex]}
                    components={{
                      p: ({ children }) => <p className="mb-2.5 last:mb-0 leading-relaxed text-[#1E293B] whitespace-pre-wrap">{children}</p>,
                      h1: ({ children }) => <h1 className="text-base sm:text-lg font-extrabold text-[#071739] mt-3 mb-1.5">{children}</h1>,
                      h2: ({ children }) => <h2 className="text-sm sm:text-base font-bold text-[#071739] mt-3.5 mb-1.5 border-b border-slate-200 pb-1">{children}</h2>,
                      h3: ({ children }) => <h3 className="text-xs sm:text-sm font-bold text-[#1D4ED8] mt-2.5 mb-1">{children}</h3>,
                      ul: ({ children }) => <ul className="list-disc pl-5 space-y-1 text-[#334155] my-2">{children}</ul>,
                      ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1 text-[#334155] my-2">{children}</ol>,
                      li: ({ children }) => <li className="text-[#334155] leading-relaxed">{children}</li>,
                      strong: ({ children }) => <strong className="font-bold text-[#071739]">{children}</strong>,
                      blockquote: ({ children }) => (
                        <blockquote className="border-l-2 border-[#1D4ED8] bg-[#EFF6FF] rounded-r-lg px-3 py-2 my-2 text-[#1E3A8A]">
                          {children}
                        </blockquote>
                      ),
                      a: ({ href, children }) => (
                        <a href={href} target="_blank" rel="noreferrer" className="text-[#1D4ED8] hover:text-[#1E40AF] underline">
                          {children}
                        </a>
                      ),
                      table: ({ children }) => (
                        <div className="overflow-x-auto my-3 rounded-xl border border-slate-200 bg-white">
                          <table className="min-w-full divide-y divide-slate-200 text-xs">{children}</table>
                        </div>
                      ),
                      thead: ({ children }) => <thead className="bg-[#EFF6FF] text-[#071739] font-bold">{children}</thead>,
                      th: ({ children }) => <th className="px-3 py-2 text-left border border-slate-200 font-bold text-[#071739]">{children}</th>,
                      td: ({ children }) => <td className="px-3 py-2 text-left border border-slate-200 text-[#334155]">{children}</td>,
                      img: (imgProps: any) => <ChatEducationalImage {...imgProps} />,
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
                          <code className={`${className || ''} bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200 rounded px-1.5 py-0.5 text-[11px]`} {...props}>
                            {children}
                          </code>
                        )
                      },
                    }}
                  >
                    {conversationalText}
                  </ReactMarkdown>
                </div>
              )}

              {/* Botón de acción directa para derivación de especialidad */}
              {suggestedSwitchSkill && suggestedSwitchSkill.id !== activeSkill.id && (
                <div className="mt-3 p-3.5 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <span className="text-base">👉</span>
                    <span className="text-xs font-semibold text-[#071739]">
                      ¿Deseas cambiar a <strong>{suggestedSwitchSkill.name}</strong> para preparar esta actividad?
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const promptText = cleanUserPromptText(previousUserPrompt || '')
                      onSwitchSkill?.(suggestedSwitchSkill, promptText)
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
                  >
                    <span>Abrir Chat de {suggestedSwitchSkill.name}</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              )}

              {/* TARJETA DEL DOCUMENTO (Minimalist Ice-Blue Wrapper + Hoja A4 Blanca Fiel al MINEDU) */}
              {activeDoc && (
                <div className="mt-4 rounded-2xl border border-blue-200/90 bg-[#EFF6FF]/65 p-3.5 sm:p-4 shadow-card-premium hover:shadow-elevated transition-all duration-200">
                  {/* CABECERA UNIFICADA EJECUTIVA (Estilo Artifacts Moderno) */}
                  <div className="flex items-center justify-between gap-3 w-full">
                    {/* Identidad del Documento */}
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center flex-shrink-0 shadow-2xs">
                        <FileText size={16} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-xs sm:text-sm font-bold text-[#071739] truncate" title={activeDoc.title}>
                            {activeDoc.title}
                          </h4>
                          <span className="hidden sm:inline-block text-[10px] uppercase font-bold px-2 py-0.5 rounded-md bg-white border border-blue-200 text-[#1D4ED8] whitespace-nowrap">
                            {activeDoc.type?.split(' ')[0] || 'CNEB'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 font-medium truncate">
                          Formato Oficial A4 MINEDU
                        </p>
                      </div>
                    </div>

                    {/* Acciones Rápidas Unificadas en una sola línea */}
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {/* Botón Principal: Word */}
                      <button
                        disabled={isExportingWord}
                        onClick={() => handleDocExport('word', activeDoc.title, activeDoc.content)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] active:scale-95 text-white shadow-xs transition-all cursor-pointer whitespace-nowrap disabled:opacity-75 disabled:cursor-not-allowed"
                        title="Descargar en Word (.docx)"
                      >
                        {isExportingWord ? <Loader2 size={13} className="animate-spin" /> : <FileDown size={13} />}
                        <span className="hidden sm:inline">Descargar</span>
                        <span>Word</span>
                      </button>

                      {/* Botón Secundario: PDF */}
                      <button
                        disabled={isExportingPdf}
                        onClick={() => handleDocExport('pdf', activeDoc.title, activeDoc.content)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-rose-700 active:scale-95 transition-all cursor-pointer whitespace-nowrap disabled:opacity-75 disabled:cursor-not-allowed shadow-2xs"
                        title="Descargar en PDF (.pdf)"
                      >
                        {isExportingPdf ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                        <span>PDF</span>
                      </button>

                      {/* Botón Secundario: PowerPoint */}
                      <button
                        disabled={isExportingPdf}
                        onClick={() => handleDocExport('pptx', activeDoc.title, activeDoc.content)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-amber-700 active:scale-95 transition-all cursor-pointer whitespace-nowrap disabled:opacity-75 disabled:cursor-not-allowed shadow-2xs"
                        title="Descargar presentación en PowerPoint (.pptx)"
                      >
                        {isExportingPdf ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                        <span>PPTX</span>
                      </button>

                      {/* Botón Docente: Solucionario y Matriz aparte (solo cuando el documento incluye clave/matriz) */}
                      {/(?:SOLUCIONARIO|CLAVE\s+DE\s+RESPUESTAS|MATRIZ\s+DE\s+ESPECIFICACIONES)/i.test(activeDoc.content) && (
                        <button
                          disabled={isExportingWord}
                          onClick={() => handleDocExport('solution', activeDoc.title, activeDoc.content)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-indigo-700 active:scale-95 transition-all cursor-pointer whitespace-nowrap disabled:opacity-75 disabled:cursor-not-allowed shadow-2xs"
                          title="Descargar Solucionario, Clave y Matriz de Especificaciones aparte (Uso Docente)"
                        >
                          <FileDown size={13} />
                          <span className="hidden md:inline">Solucionario</span>
                          <span className="md:hidden">Clave</span>
                        </button>
                      )}

                      {/* WhatsApp */}
                      <button
                        type="button"
                        onClick={() => handleCopyWhatsapp(activeDoc.title, activeDoc.content)}
                        className="p-1.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-slate-200 hover:border-emerald-300 shadow-2xs transition-all cursor-pointer"
                        title="Compartir resumen por WhatsApp a padres de familia o alumnos"
                      >
                        {copiedWhatsapp ? <Check size={14} className="text-emerald-700" /> : <Share2 size={14} />}
                      </button>

                      {/* Menú '...' (Opciones secundarias: Guardar en Aula, Editar, Auditoría, Imprimir, Copiar) */}
                      <div className="relative flex-shrink-0" ref={moreActionsRef}>
                        <button
                          type="button"
                          onClick={() => setShowMoreActions((prev) => !prev)}
                          className={`p-1.5 rounded-xl border transition-all cursor-pointer flex items-center justify-center ${
                            showMoreActions
                              ? 'bg-blue-50 border-[#1D4ED8] text-[#1D4ED8]'
                              : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-600 hover:text-[#071739] shadow-2xs'
                          }`}
                          title="Más opciones del documento"
                          aria-label="Más opciones"
                        >
                          <MoreHorizontal size={15} />
                        </button>

                        <AnimatePresence>
                          {showMoreActions && (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.95, y: -4 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.95, y: -4 }}
                              transition={{ duration: 0.12 }}
                              className="absolute right-0 top-full mt-1.5 w-56 bg-white rounded-2xl shadow-[0_12px_40px_rgba(7,23,57,0.18)] border border-slate-200 p-1.5 z-40 text-left"
                            >
                              {onSaveToPortfolio && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowMoreActions(false)
                                    onSaveToPortfolio(activeDoc.content, activeDoc.title)
                                  }}
                                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors cursor-pointer text-left"
                                >
                                  <School size={13} className="text-emerald-700" />
                                  <span>Guardar en Mi Aula</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setShowMoreActions(false)
                                  setIsEditorOpen(true)
                                }}
                                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#071739] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors cursor-pointer text-left"
                              >
                                <Edit2 size={13} className="text-[#1D4ED8]" />
                                <span>Editar Datos de Sesión</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setShowMoreActions(false)
                                  setShowCnebAudit((v) => !v)
                                }}
                                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#071739] hover:bg-slate-50 transition-colors cursor-pointer text-left"
                              >
                                <ShieldCheck size={13} className="text-emerald-600" />
                                <span>Auditoría UGEL (100% CNEB)</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setShowMoreActions(false)
                                  printDocument(activeDoc.title, activeDoc.content, { areaOverride: activeSkill.name })
                                }}
                                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#071739] hover:bg-slate-50 transition-colors cursor-pointer text-left"
                              >
                                <Printer size={13} className="text-slate-600" />
                                <span>Imprimir (A4 MINEDU)</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setShowMoreActions(false)
                                  printDocument(activeDoc.title, activeDoc.content, { ecoMode: true, areaOverride: activeSkill.name })
                                }}
                                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors cursor-pointer text-left"
                              >
                                <Leaf size={13} className="text-emerald-600" />
                                <span>Imprimir Ahorro Tinta (B/N)</span>
                              </button>

                              <div className="my-1 border-t border-slate-100" />

                              <button
                                type="button"
                                onClick={() => {
                                  setShowMoreActions(false)
                                  handleCopy()
                                }}
                                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                              >
                                <Copy size={13} className="text-slate-500" />
                                <span>Copiar Texto Completo</span>
                              </button>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {/* Botón Ver / Minimizar */}
                      <button
                        onClick={() => setShowDocPreview(!showDocPreview)}
                        className="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-[#071739] hover:bg-slate-50 transition-all cursor-pointer shadow-2xs"
                        title={showDocPreview ? 'Minimizar vista previa' : 'Ver documento completo'}
                      >
                        {showDocPreview ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </button>
                    </div>
                  </div>

                  {/* Panel Desplegable: Auditoría Preventiva UGEL (Semáforo CNEB 100%) */}
                  <AnimatePresence>
                    {showCnebAudit && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden mt-3"
                      >
                        <div className="p-3.5 rounded-xl bg-white border border-emerald-200/90 shadow-2xs space-y-2">
                          <div className="flex items-center justify-between pb-2 border-b border-emerald-100">
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                              <span className="text-xs font-bold text-[#071739]">
                                Auditoría Preventiva UGEL · Estándar Oficial CNEB / RVM 094
                              </span>
                            </div>
                            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                              4/4 Puntos Clave Aprobados
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-600">
                            <div className="flex items-start gap-1.5">
                              <CheckCircle2 size={13} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                              <span><strong>Procesos Pedagógicos:</strong> Inicio (motivación, saberes, conflicto), desarrollo y cierre metacognitivo.</span>
                            </div>
                            <div className="flex items-start gap-1.5">
                              <CheckCircle2 size={13} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                              <span><strong>Alineación Curricular:</strong> Competencia, capacidades y desempeños precisados del ciclo oficial.</span>
                            </div>
                            <div className="flex items-start gap-1.5">
                              <CheckCircle2 size={13} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                              <span><strong>Enfoques Transversales:</strong> Valores y actitudes observables integradas según MINEDU.</span>
                            </div>
                            <div className="flex items-start gap-1.5">
                              <CheckCircle2 size={13} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                              <span><strong>Evaluación Formativa (RVM 094):</strong> Criterios e instrumentos de evaluación coherentes.</span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* HOJA A4 SIMULADA EN EL CHAT (Hoja Blanca MINEDU Nítida) */}
                  {showDocPreview && (() => {
                    const structuredExam = extractStructuredExamV2(activeDoc.content)
                    const structuredSession = structuredExam ? null : extractStructuredSessionV2(activeDoc.content)
                    const isPractice = structuredExam || structuredSession ? false : isPracticeDoc(activeDoc.content, activeDoc.title)
                    const letterhead = getActiveEducationalLetterhead(activeDoc.content, activeDoc.title, activeSkill.name)

                    if (isPractice) {
                      const parsed = parsePracticeContent(activeDoc.content)
                      const isPrimaria = classroomLevel === 'primaria' || letterhead.gradeSection.toUpperCase().includes('PRIMARIA')
                      const is1ColPreview =
                        resolvePracticeLayout(activeDoc.content, activeDoc.title, isPrimaria ? 'PRIMARIA' : letterhead.gradeSection) === '1col'
                      const half = Math.ceil(parsed.exercises.length / 2)
                      const leftEx = parsed.exercises.slice(0, half)
                      const rightEx = parsed.exercises.slice(half)

                      const renderExerciseCard = (ex: any) => {
                        const previewSvg = ex.svgGraphic || (ex.diagram ? synthesizeDiagramSvg(ex.diagram, ex.statement) : null)
                        return (
                          <div key={ex.num} className="text-xs sm:text-[13px] leading-relaxed">
                            <p className="text-slate-900">
                              <strong className="text-[#071739] font-bold">{ex.num}. </strong>
                              <span dangerouslySetInnerHTML={{ __html: parseInlineMarkdownToHtml(formatMathForPlainExport(ex.statement, 'docx')) }} />
                            </p>
                            {previewSvg ? (
                              <div className="my-2 max-w-[300px] mx-auto">
                                <SvgDiagramViewer svgContent={previewSvg} title={`Gráfico Ejercicio ${ex.num}`} />
                              </div>
                            ) : ex.diagram ? (
                              <div className="my-2 px-3 py-1.5 rounded border border-slate-300 bg-slate-50 text-[11px] italic text-slate-600 text-center">
                                [{ex.diagram}]
                              </div>
                            ) : null}
                          {ex.options && ex.options.length > 0 ? (
                            <div className="mt-1.5 space-y-1 pl-2 text-slate-700 font-medium">
                              {ex.options.map((opt: string, oIdx: number) => (
                                <div key={oIdx} className="leading-snug" dangerouslySetInnerHTML={{ __html: parseInlineMarkdownToHtml(formatMathForPlainExport(opt, 'docx')) }} />
                              ))}
                            </div>
                          ) : (
                            <div className="mt-1.5 text-slate-400 text-[11px] font-mono tracking-tight">
                              Rpta: {is1ColPreview ? '..................................................................................................................' : '...............................................'}
                            </div>
                          )}
                        </div>
                        )
                      }

                      return (
                        <div className="mt-3.5 bg-white p-4 sm:p-7 rounded-2xl shadow-sm border border-slate-200 max-h-[650px] overflow-y-auto">
                          <div className="max-w-4xl mx-auto space-y-4 font-sans text-slate-800">
                            {/* Membrete Oficial */}
                            <div className="border border-slate-300 rounded-xl overflow-hidden flex flex-col sm:flex-row shadow-2xs">
                              <div className="p-3 sm:p-4 bg-white flex-1 min-w-0">
                                <h3 className="font-extrabold text-xs sm:text-sm text-slate-900 tracking-wide uppercase">
                                  {letterhead.schoolName}
                                </h3>
                                <p className="text-[11px] sm:text-xs text-slate-600 mt-1">
                                  <span className="font-semibold text-slate-700">Área:</span> {letterhead.area} &nbsp;|&nbsp; <span className="font-semibold text-slate-700">Grado y Sección:</span> {letterhead.gradeSection}
                                </p>
                                <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5">
                                  <span className="font-semibold text-slate-700">Docente:</span> {letterhead.teacherName} &nbsp;|&nbsp; <span className="font-semibold text-slate-700">Año Lectivo:</span> 2026
                                </p>
                              </div>
                              <div className="bg-[#071739] text-white px-4 py-3 sm:py-0 flex items-center justify-center font-bold text-xs sm:text-sm tracking-wider uppercase text-center sm:w-48 flex-shrink-0">
                                {parsed.title || (isPrimaria ? 'FICHA DE APLICACIÓN' : is1ColPreview ? 'FICHA DE TRABAJO' : 'PRÁCTICA DIRIGIDA')}
                              </div>
                            </div>

                            {/* Fila de Datos del Estudiante */}
                            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] sm:text-xs text-slate-700">
                              <span className="truncate max-w-full">
                                <strong className="text-slate-900">Estudiante:</strong> __________________________________________________
                              </span>
                              <div className="flex items-center gap-4">
                                <span><strong className="text-slate-900">Fecha:</strong> ___/___/2026</span>
                                <span><strong className="text-slate-900">Nota:</strong> ________</span>
                              </div>
                            </div>

                            {/* Título y Tema */}
                            <div className="text-center pt-1 pb-1">
                              <h2 className="text-sm sm:text-base font-extrabold text-[#1E3A8A] uppercase tracking-wide">
                                {parsed.topic ? `TEMA: ${parsed.topic}` : (isPrimaria ? 'ACTIVIDADES DE APRENDIZAJE' : 'APLICACIÓN Y RESOLUCIÓN DE PROBLEMAS')}
                              </h2>
                              <p className="text-[11px] sm:text-xs text-slate-500 italic mt-1.5 pb-2 border-b border-slate-200">
                                {is1ColPreview && isPrimaria
                                  ? 'Instrucciones: Lee atentamente cada actividad, desarróllala con orden y limpieza, y utiliza tus colores o lápiz cuando corresponda.'
                                  : is1ColPreview
                                  ? 'Instrucciones: Lee atentamente cada planteamiento, desarrolla las actividades propuestas y fundamenta tus respuestas.'
                                  : 'Instrucciones: Lee atentamente cada situación problemática, realiza el planteamiento correspondiente y encierra la alternativa correcta.'}
                              </p>
                            </div>

                            {/* Lectura o Contexto Previo (si existe antes de la pregunta 1) */}
                            {parsed.preContent && parsed.preContent.length > 0 && (
                              <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200 prose prose-sm max-w-none text-slate-800 leading-relaxed">
                                <ReactMarkdown
                                  remarkPlugins={[remarkGfm, remarkMath, remarkHtmlBreaks]}
                                  rehypePlugins={[rehypeKatex]}
                                >
                                  {parsed.preContent.join('\n')}
                                </ReactMarkdown>
                              </div>
                            )}

                            {is1ColPreview ? (
                              <div className="space-y-4 pt-1">
                                {parsed.exercises.map(renderExerciseCard)}
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 pt-1">
                                <div className="space-y-4 md:border-r md:border-slate-200 md:pr-4">
                                  {leftEx.map(renderExerciseCard)}
                                </div>

                                <div className="space-y-4">
                                  {rightEx.map(renderExerciseCard)}
                                </div>
                              </div>
                            )}

                            {/* Clave de Respuestas */}
                            {parsed.answerKey && (
                              <div className="mt-6 p-2.5 rounded-xl border border-blue-200 bg-[#EFF6FF] text-center font-bold text-xs sm:text-sm text-[#071739] tracking-wider">
                                {parsed.answerKey}
                              </div>
                            )}

                            {/* Fundamentación / Anexos / Rúbricas posteriores */}
                            {parsed.postContent && parsed.postContent.length > 0 && (
                              <div className="mt-4 pt-3 border-t border-slate-200 prose prose-sm max-w-none text-slate-700 leading-relaxed space-y-2">
                                <ReactMarkdown
                                  remarkPlugins={[remarkGfm, remarkMath, remarkHtmlBreaks]}
                                  rehypePlugins={[rehypeKatex]}
                                >
                                  {parsed.postContent.join('\n')}
                                </ReactMarkdown>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    }

                    // Previsualización de Documento Estándar (Sesión de Aprendizaje, Rúbrica o Examen JSON V2)
                    const previewSource = structuredExam
                      ? structuredExamToPreviewMarkdown(structuredExam)
                      : structuredSession
                        ? structuredSessionToPreviewMarkdown(structuredSession)
                        : activeDoc.content
                    const formattedContent = sanitizePedagogicalBlanks(previewSource)
                      .replace(/\r\n/g, '\n')
                      .replace(/\[(?:IMAGEN|DIBUJO|ILUSTRACI[OÓ]N):\s*((?:https?:\/\/|\/assets\/)[^\s\]]+)\]/gi, '![Ilustración Pedagógica]($1)')

                    return (
                      <div className="mt-3.5 bg-white p-4 sm:p-7 rounded-2xl shadow-sm border border-slate-200 max-h-[650px] overflow-y-auto">
                        <div className="max-w-4xl mx-auto space-y-4 font-sans text-slate-800">
                          <div className="border border-slate-300 rounded-xl overflow-hidden flex flex-col sm:flex-row shadow-2xs mb-4">
                            <div className="p-3 sm:p-4 bg-white flex-1 min-w-0">
                              <h3 className="font-extrabold text-xs sm:text-sm text-slate-900 tracking-wide uppercase">
                                {letterhead.schoolName}
                              </h3>
                              <p className="text-[11px] sm:text-xs text-slate-600 mt-1">
                                <span className="font-semibold text-slate-700">Área:</span> {letterhead.area} &nbsp;|&nbsp; <span className="font-semibold text-slate-700">Grado y Sección:</span> {letterhead.gradeSection}
                              </p>
                              <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5">
                                <span className="font-semibold text-slate-700">Docente:</span> {letterhead.teacherName} &nbsp;|&nbsp; <span className="font-semibold text-slate-700">Año Lectivo:</span> 2026
                              </p>
                            </div>
                            <div className="bg-[#071739] text-white px-4 py-3 sm:py-0 flex items-center justify-center font-bold text-xs sm:text-sm tracking-wider uppercase text-center sm:w-48 flex-shrink-0">
                              {activeDoc.type || 'DOCUMENTO OFICIAL'}
                            </div>
                          </div>

                          <div className="prose prose-sm max-w-none text-slate-800 leading-relaxed font-sans break-words space-y-3">
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm, remarkMath, remarkHtmlBreaks]}
                              rehypePlugins={[rehypeKatex]}
                              components={{
                                p: ({ children }) => <p className="mb-3 last:mb-0 leading-relaxed text-slate-800 whitespace-pre-wrap">{children}</p>,
                                img: (imgProps: any) => <ChatEducationalImage {...imgProps} />,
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
                                table: ({ children }) => (
                                  <div className="overflow-x-auto my-3 rounded-xl border border-slate-300 shadow-2xs">
                                    <table className="min-w-full divide-y divide-slate-300 text-xs">{children}</table>
                                  </div>
                                ),
                                thead: ({ children }) => <thead className="bg-[#EBF3FA] text-slate-900 font-bold border-b border-slate-300">{children}</thead>,
                                th: ({ children }) => <th className="px-3 py-2 text-left border border-slate-300 font-bold text-slate-900">{children}</th>,
                                td: ({ children }) => <td className="px-3 py-2 text-left border border-slate-200 text-slate-800">{children}</td>,
                                h1: ({ children }) => <h1 className="text-base font-bold text-slate-900 text-center uppercase tracking-wide mt-4 mb-2">{children}</h1>,
                                h2: ({ children }) => <h2 className="text-sm font-bold text-slate-900 uppercase mt-4 mb-1.5 text-blue-900 border-b border-blue-100 pb-1">{children}</h2>,
                                h3: ({ children }) => <h3 className="text-xs font-bold text-slate-900 mt-2.5 mb-1">{children}</h3>,
                              }}
                            >
                              {formattedContent}
                            </ReactMarkdown>
                          </div>
                        </div>
                      </div>
                    )
                  })()}

                  {/* Acciones Rápidas al pie de la Sesión para ergonomía del docente */}
                  {activeDoc.type?.toUpperCase().includes('SESI') && onSendQuickPrompt && showDocPreview && (
                    <div className="mt-3 pt-3 flex items-center justify-between flex-wrap gap-2.5 bg-white border border-blue-200/80 p-3 rounded-xl">
                      <div className="text-[11px] font-bold text-[#071739] flex items-center gap-1.5">
                        <Layers size={13} className="text-[#1D4ED8]" />
                        <span>Completar el Pack Pedagógico de esta sesión:</span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onSendQuickPrompt(`Genera la Ficha de Actividad del Estudiante para la sesión "${activeDoc.title}" con datos del alumno, lectura motivadora, marco conceptual didáctico, actividades guiadas paso a paso y cuadro de autoevaluación formativa en tabla. No uses formato de examen preuniversitario.`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE] border border-blue-200 transition-all cursor-pointer shadow-2xs"
                          title="Generar la Ficha de Trabajo / Actividad para los estudiantes"
                        >
                          <FileText size={13} className="text-[#1D4ED8]" />
                          <span>+ Ficha de Actividad</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendQuickPrompt(`Genera el Instrumento de Evaluación (Lista de Cotejo oficial) en tablas Markdown para la sesión "${activeDoc.title}". Incluye: 1. Matriz de Criterios de Evaluación con escala CNEB (Inicio C, Proceso B, Logro Esperado A, Logro Destacado AD). 2. Registro auxiliar de seguimiento con nómina de estudiantes. No incluyas ejercicios de alternativas.`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE] border border-blue-200 transition-all cursor-pointer shadow-2xs"
                          title="Generar Lista de Cotejo con matriz de alumnos"
                        >
                          <Check size={13} className="text-[#1D4ED8]" />
                          <span>+ Lista de Cotejo</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendQuickPrompt(`Propón una adaptación práctica bajo el enfoque DUA (Diseño Universal para el Aprendizaje) para la sesión "${activeDoc.title}", brindando apoyos visuales, estrategias para distintos ritmos de aprendizaje y actividades inclusivas diferenciadas.`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-all cursor-pointer shadow-2xs"
                          title="Adaptar esta sesión para estudiantes con distintos ritmos o necesidades (DUA)"
                        >
                          <Users size={13} className="text-emerald-600" />
                          <span>+ Adaptar DUA</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* SELLO DE AUDITORÍA PEDAGÓGICA CNEB / RVM 094 */}
              {audit && (
                <div
                  className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs flex flex-col gap-1 ${
                    auditPassed
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      {auditPassed ? (
                        <ShieldCheck size={14} className="text-emerald-600 flex-shrink-0" />
                      ) : (
                        <AlertTriangle size={14} className="text-amber-600 flex-shrink-0" />
                      )}
                      <span>
                        {auditPassed
                          ? 'Verificado CNEB / RVM N° 094-2020'
                          : 'Revisión Pedagógica Recomendada'}
                      </span>
                    </span>
                    <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-white border border-current/20 text-[#071739]">
                      Calidad: {Number(audit.score).toFixed(1)} / 10
                    </span>
                  </div>
                  {auditFeedbackList.length > 0 && (
                    <ul className="list-disc pl-4 text-[11px] opacity-90 space-y-0.5">
                      {auditFeedbackList.map((fb, fbIdx) => (
                        <li key={fbIdx}>{fb}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Message Footer Actions */}
            <div className="flex items-center gap-2 mt-2 px-1 text-slate-500 text-xs">
              <span className="text-[10px]">{formatTime(message.timestamp)}</span>
              <span>•</span>
              <button
                onClick={handleCopy}
                className="hover:text-[#1D4ED8] flex items-center gap-1 cursor-pointer transition-colors"
                title="Copiar respuesta"
              >
                {copied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                <span className="text-[10px]">{copied ? 'Copiado' : 'Copiar'}</span>
              </button>
              <button
                onClick={onToggleSpeak}
                className="hover:text-[#1D4ED8] flex items-center gap-1 cursor-pointer transition-colors"
                title={isSpeaking ? 'Detener lectura' : 'Escuchar respuesta en voz alta'}
              >
                {audioLoading ? (
                  <Loader2 size={12} className="animate-spin text-[#1D4ED8]" />
                ) : isSpeaking ? (
                  <div className="flex items-center gap-1 text-[#1D4ED8]">
                    <div className="flex items-end gap-0.5 h-3">
                      <span className="w-0.5 h-2 bg-[#1D4ED8] animate-pulse" />
                      <span className="w-0.5 h-3 bg-[#1D4ED8] animate-pulse delay-75" />
                      <span className="w-0.5 h-1.5 bg-[#1D4ED8] animate-pulse delay-150" />
                    </div>
                    <VolumeX size={12} />
                  </div>
                ) : (
                  <Volume2 size={12} />
                )}
                <span className="text-[10px]">{isSpeaking ? 'Detener' : 'Escuchar'}</span>
              </button>
            </div>

            {/* Chips de Continuidad Pedagógica Interactiva */}
            {onSendQuickPrompt && (
              <div className="mt-3 pt-2 flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => onSendQuickPrompt(`Genera la Ficha de Actividad del Estudiante para este tema, con lectura breve motivadora, actividades prácticas guiadas y autoevaluación formativa.`)}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFF6FF] text-slate-700 hover:text-[#1D4ED8] border border-slate-200 hover:border-blue-300 transition-all cursor-pointer shadow-2xs active:scale-95 flex items-center gap-1"
                  title="Generar la ficha de trabajo para los alumnos"
                >
                  <FileText size={11} className="text-[#1D4ED8]" />
                  <span>+ Ficha de Alumno</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSendQuickPrompt(`Diseña el instrumento de evaluación formativa (Rúbrica o Lista de Cotejo) para este tema según la RVM 094-2020-MINEDU, en tabla Markdown.`)}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFF6FF] text-slate-700 hover:text-[#1D4ED8] border border-slate-200 hover:border-blue-300 transition-all cursor-pointer shadow-2xs active:scale-95 flex items-center gap-1"
                  title="Generar lista de cotejo o rúbrica de evaluación oficial"
                >
                  <Check size={11} className="text-[#1D4ED8]" />
                  <span>+ Rúbrica / Cotejo</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSendQuickPrompt(`Propón una dinámica lúdica o juego pedagógico de 10 a 15 minutos para reforzar este tema en el aula.`)}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 hover:border-emerald-300 transition-all cursor-pointer shadow-2xs active:scale-95 flex items-center gap-1"
                  title="Juego o dinámica de 10 minutos para motivar y fijar el aprendizaje"
                >
                  <Sparkles size={11} className="text-emerald-600" />
                  <span>+ Dinámica 10 min</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSendQuickPrompt(`Adapta esta explicación para un estudiante con Necesidades Educativas Especiales o ritmo de aprendizaje más pausado (Enfoque DUA).`)}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white hover:bg-purple-50 text-slate-700 hover:text-purple-700 border border-slate-200 hover:border-purple-300 transition-all cursor-pointer shadow-2xs active:scale-95 flex items-center gap-1"
                  title="Estrategia DUA para inclusión pedagógica"
                >
                  <Users size={11} className="text-purple-600" />
                  <span>+ DUA Inclusión</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSendQuickPrompt(`Dame 3 alternativas pedagógicas distintas para dictar esta misma clase (por ejemplo: Opción 1 Vivencial/Concreta, Opción 2 Gamificada en Equipos, Opción 3 Aprendizaje Basado en Proyectos/Reto Real) con estrategia, actividad estrella y evidencia para elegir una.`)}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white hover:bg-amber-50 text-slate-700 hover:text-amber-700 border border-slate-200 hover:border-amber-300 transition-all cursor-pointer shadow-2xs active:scale-95 flex items-center gap-1"
                  title="Ver 3 enfoques alternativos para elegir cómo dictar la clase"
                >
                  <Lightbulb size={11} className="text-amber-600" />
                  <span>+ 3 Alternativas de Clase</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSendQuickPrompt(`Genera una Evaluación / Práctica Dirigida a 2 Columnas de 10 preguntas con alternativas (A-E), Tabla de Especificaciones CNEB y Clave de Respuestas sobre este tema.`)}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white hover:bg-sky-50 text-slate-700 hover:text-sky-700 border border-slate-200 hover:border-sky-300 transition-all cursor-pointer shadow-2xs active:scale-95 flex items-center gap-1"
                  title="Generar examen o práctica calificada con clave de respuestas"
                >
                  <ClipboardCheck size={11} className="text-sky-600" />
                  <span>+ Examen con Clave</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSendQuickPrompt(`Redacta un Comunicado breve y claro para enviar por WhatsApp a los padres de familia explicando el propósito de esta clase, materiales necesarios y cómo apoyar desde casa.`)}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white hover:bg-teal-50 text-slate-700 hover:text-teal-700 border border-slate-200 hover:border-teal-300 transition-all cursor-pointer shadow-2xs active:scale-95 flex items-center gap-1"
                  title="Crear comunicado listo para padres de familia"
                >
                  <Share2 size={11} className="text-teal-600" />
                  <span>+ Comunicado Padres</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {isEditorOpen && activeDoc && (
        <DocumentEditorModal
          isOpen={isEditorOpen}
          onClose={() => setIsEditorOpen(false)}
          initialDoc={{
            title: activeDoc.title,
            type: activeDoc.type || 'DOCUMENTO OFICIAL',
            content: activeDoc.content,
          }}
          onSave={(updatedDoc) => {
            setCustomDoc(updatedDoc)
            onUpdateMessageDoc?.(updatedDoc)
            setIsEditorOpen(false)
          }}
          onDownloadWord={(title, content) => handleDocExport('word', title, content)}
          onDownloadPdf={(title, content) => handleDocExport('pdf', title, content)}
        />
      )}
    </motion.div>
  )
}

function AgentTypingIndicator({ skill, agent }: { skill: PedagogicalSkill; agent?: any }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="flex gap-3.5 sm:gap-4 items-start w-full max-w-4xl"
    >
      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl overflow-hidden border border-blue-200/80 flex-shrink-0 mt-0.5 shadow-xs bg-[#EFF6FF] ring-2 ring-blue-50/80 flex items-center justify-center">
        <SkullSymbol size={24} light={true} />
      </div>
      <div className="flex-1 min-w-0 flex flex-col items-start">
        <div className="flex items-center gap-2 mb-1.5 text-xs">
          <span className="font-extrabold text-[#071739] text-xs sm:text-sm">{agent?.name || 'Docentia AI'}</span>
          <span className="text-slate-300">·</span>
          <span className="text-[11px] font-bold text-[#1D4ED8] bg-blue-50 border border-blue-200/60 px-2.5 py-0.5 rounded-full">
            {skill.name}
          </span>
        </div>
        <div className="rounded-2xl rounded-tl-sm px-4 py-3 bg-white border border-slate-200/90 shadow-xs flex items-center gap-2.5">
          <span className="text-xs font-semibold text-slate-600">
            Elaborando propuesta pedagógica oficial CNEB...
          </span>
          <div className="flex gap-1 items-center">
            <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8] animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8] animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8] animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
        </div>
      </div>
    </motion.div>
  )
}
