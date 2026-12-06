export interface User {
  id: string
  email: string
  name: string | null
  isAdmin: boolean
  school_name?: string | null
  dre?: string | null
  ugel?: string | null
  level?: string | null
}

export interface Agent {
  id: string
  name: string
  role: string
  specialty: string
  description: string
  initial: string
  color: string
  bgColor: string
  welcomeMessage: string
  image: string
  badge: string
  suggestions: string[]
}

export interface PedagogicalSkill {
  id: string
  name: string
  area: string
  shortDescription: string
  description: string
  iconName: 'Calculator' | 'BookOpen' | 'FlaskConical' | 'Compass' | 'Lightbulb' | 'GraduationCap' | 'CheckSquare' | 'HeartHandshake' | 'Users' | 'ShieldCheck'
  color: string
  bgColor: string
  legacyAgentId: string
  welcomeMessage: string
  suggestions: string[]
}

export interface PedagogicalAudit {
  passed?: boolean
  status?: 'VERIFICADO_CNEB' | 'REVISABLE'
  score: number
  isPedagogicalTask?: boolean
  feedback?: string | string[]
  missingSections?: string[]
  dimensions?: Record<string, number | { score: number; passed: boolean; feedback?: string }>
}

export interface Message {
  id?: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  transferTo?: string
  isVoice?: boolean
  isError?: boolean
  lastUserPrompt?: string
  pedagogicalAudit?: PedagogicalAudit
  customDocument?: {
    title: string
    type: string
    content: string
  }
  skillId?: string
  agentId?: string
}

export interface Conversation {
  id: string
  agentId: string
  title: string
  updatedAt: string
  messages?: Message[]
  classroomId?: string
  classroomName?: string
}

export interface Subscription {
  status: string
  plan: string
  currentPeriodEnd: string | null
}

export interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
}

export interface AdminUserItem {
  id: string
  email: string
  name: string | null
  isAdmin: boolean
  createdAt: string
  conversationsCount: number
  questionsThisMonth: number
  creditsUsed?: number
  questionLimit?: number | null
  questionsRemaining?: number | null
  creditsRemaining?: number | null
  isUnlimited?: boolean
  plan: string
  status: string
  expiresAt: string | null
  daysRemaining: number | null
  subscription: {
    id: string
    status: string
    plan: string
    currentPeriodEnd: string | null
    isExpired: boolean
    daysRemaining: number
  } | null
}

export interface AdminOverview {
  totalUsers: number
  activeSubscriptions: number
  totalConversations: number
  connectedNow: number
  totalCreditsUsed?: number
  creditsThisMonth?: number
}

export interface AdminRegistrationPoint {
  day: string
  total: number
}

export interface AdminAgentPerformance {
  agentId: string
  name?: string
  area?: string
  iconName?: string
  conversations: number
  messages: number
}

export interface AdminSystemHealth {
  status: string
  dbLatencyMs: number
  uptimeSeconds: number
  memoryUsageMB: number
  memoryTotalMB?: number
  currentRps?: number
  availabilityPercent?: number
  p95LatencyMs?: number
  nodeVersion: string
}

export interface AdminAiMetrics {
  totalCalls: number
  successfulCalls: number
  failedCalls: number
  successRate: number
  avgDurationMs: number
  deepseekCount?: number
  geminiCount: number
  anthropicCount: number
  groqCount?: number
  openaiCount?: number
  openrouterCount?: number
  trialUsers: number
  paidUsers: number
  freeLimit: number
  geminiModel: string
  anthropicModel: string
  hasDeepseekKey?: boolean
  hasGeminiKey: boolean
  hasAnthropicKey: boolean
  hasGroqKey?: boolean
  hasOpenrouterKey?: boolean
  hasElevenLabsKey: boolean
}

export interface AdminErrorLog {
  id: string
  timestamp: string
  route: string
  method: string
  statusCode: number
  message: string
  agentId?: string
  details?: string
}

export interface BalancedScorecard {
  financial: {
    mrr: number
    arr: number
    conversionRate: number
    targetMrr: number
    targetConversion: number
    costPerCaseSol: number
    totalApiCostSol?: number
    totalCreditsUsed?: number
    juniorUsersCount?: number
    seniorUsersCount?: number
    estimatedMargin: number
  }
  customer: {
    csatScore: number
    activeUsers: number
    retentionRate: number
    avgResolutionTimeMs: number
    targetResolutionTimeMs: number
    npsScore: number
  }
  processes: {
    totalCasesResolved: number
    legalAccuracyRate?: number
    cnebAccuracyRate?: number
    uptimePercent: number
    documentsGeneratedCount: number
    directResolutionRate: number
  }
  learning: {
    aiSuccessRate: number
    modelTier: string
    dbLatencyMs: number
    targetLatencyMs: number
    voiceHdAdoption: number
  }
}

export interface AdminStats {
  overview: AdminOverview
  registrations: AdminRegistrationPoint[]
  agentPerformance: AdminAgentPerformance[]
  systemHealth?: AdminSystemHealth
  aiMetrics?: AdminAiMetrics
  scorecard?: BalancedScorecard
  recentErrors?: AdminErrorLog[]
  recentAiCalls?: Array<{
    id: string
    timestamp: string
    agentId: string
    provider: 'gemini' | 'anthropic' | 'groq' | 'openai' | 'deepseek' | 'openrouter'
    model: string
    success: boolean
    durationMs: number
    error?: string
  }>
}

export interface ClassroomSessionTemplate {
  id: string
  fileName: string
  uploadedAt: string
  rawText: string
  sectionsDetected?: string[]
}

export interface Classroom {
  id: string
  name: string
  level: 'secundaria' | 'primaria'
  grade: string
  section: string
  subject?: string
  schoolName?: string
  shift?: 'mañana' | 'tarde'
  studentCount?: number
  color?: string
  communityContext?: 'urbano' | 'rural_sierra' | 'rural_selva' | 'costa'
  schoolLogo?: string
  sessionTemplate?: ClassroomSessionTemplate
}

export type BimesterId = 'B0' | 'B1' | 'B2' | 'B3' | 'B4' | 'T1' | 'T2' | 'T3'

export interface PedagogicalUnit {
  id: string
  classroomId: string
  bimester: BimesterId
  unitNumber: number
  title: string
  situation?: string
  durationWeeks?: number
  startDate?: string
  endDate?: string
  product?: string
  area?: string
  competence?: string
  transversalApproach?: string
}

export interface PedagogicalSessionItem {
  id: string
  unitId: string
  classroomId: string
  bimester: BimesterId
  area: string
  agentId: string
  title: string
  competence?: string
  durationMinutes?: number
  date?: string
  type: 'sesion' | 'rubrica' | 'informe' | 'ficha' | 'unidad'
  content?: string
  conversationId?: string
  messageId?: string
}

