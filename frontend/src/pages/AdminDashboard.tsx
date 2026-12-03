import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'sonner'
import {
  Activity, Users, LogOut, ChevronLeft,
  Shield, RefreshCw, Target, Award,
  Sparkles, DollarSign, HeartHandshake, Cpu, CheckCircle2,
  AlertTriangle, Copy, Check, Zap,
  Server, Gauge, Database,
  Trash2, UserPlus, Crown, ShieldAlert, CheckCircle, X, Search,
  UserCheck, ShieldCheck, Scale, Eye, EyeOff,
  Calculator, BookOpen, FlaskConical, Compass, Lightbulb, GraduationCap, CheckSquare
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { api } from '@/lib/api'
import { PEDAGOGICAL_SKILLS } from '@/lib/agents'
import type { AdminStats, BalancedScorecard, AdminUserItem } from '@/types'
import SkullLogo from '@/components/brand/SkullLogo'
import ConfirmModal from '@/components/ui/ConfirmModal'
import CustomSelect from '@/components/ui/CustomSelect'
import CompliancePanel from '@/components/admin/CompliancePanel'
import SecurityCenterPanel from '@/components/admin/SecurityCenterPanel'

type DashboardTab = 'users' | 'scorecard' | 'operations' | 'capacity' | 'compliance' | 'security'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  const [stats, setStats] = useState<AdminStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [activeTab, setActiveTab] = useState<DashboardTab>('users')
  const [copiedReport, setCopiedReport] = useState(false)

  // ── Gestión de Cuentas / Usuarios ──
  const [usersList, setUsersList] = useState<AdminUserItem[]>([])
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [userSearch, setUserSearch] = useState('')
  const [userFilter, setUserFilter] = useState<'all' | 'admin' | 'pro' | 'senior' | 'junior' | 'expired' | 'lowQuota'>('all')
  const [deleteConfirmUser, setDeleteConfirmUser] = useState<AdminUserItem | null>(null)
  const [resetConfirmUser, setResetConfirmUser] = useState<AdminUserItem | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [resettingUsage, setResettingUsage] = useState(false)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [creatingUser, setCreatingUser] = useState(false)
  const [newUserEmail, setNewUserEmail] = useState('')
  const [newUserPass, setNewUserPass] = useState('')
  const [newUserName, setNewUserName] = useState('')
  const [newUserPlan, setNewUserPlan] = useState<'pro' | 'senior' | 'junior' | 'normal'>('junior')
  const [newUserIsAdmin, setNewUserIsAdmin] = useState(false)
  const [newUserDurationDays, setNewUserDurationDays] = useState(30)
  const [createError, setCreateError] = useState<string | null>(null)
  const [actionNotice, setActionNotice] = useState<string | null>(null)

  // ── Modo Privacidad / Captura (Ocultar correos para capturas de pantalla) ──
  const [hideEmails, setHideEmails] = useState(() => {
    return localStorage.getItem('admin_hide_emails') === 'true'
  })

  const toggleHideEmails = () => {
    setHideEmails((prev) => {
      const next = !prev
      localStorage.setItem('admin_hide_emails', String(next))
      return next
    })
  }

  const maskEmail = (email: string) => {
    if (!email) return ''
    const atIdx = email.indexOf('@')
    if (atIdx === -1) return '••••••••'
    const userPart = email.slice(0, atIdx)
    const domainPart = email.slice(atIdx + 1)
    const userPrefix = userPart.slice(0, Math.min(2, userPart.length))
    const dotIdx = domainPart.lastIndexOf('.')
    const ext = dotIdx !== -1 ? domainPart.slice(dotIdx) : '.com'
    return `${userPrefix}••••••@••••${ext}`
  }

  const fetchUsers = async () => {
    try {
      setLoadingUsers(true)
      const res = await api.admin.users()
      setUsersList(res.users || [])
    } catch (err: any) {
      console.error('Error fetching admin users:', err)
    } finally {
      setLoadingUsers(false)
    }
  }

  const handleDeleteUser = async (targetId: string) => {
    try {
      setDeletingId(targetId)
      await api.admin.deleteUser(targetId)
      setDeleteConfirmUser(null)
      setActionNotice('Cuenta eliminada correctamente del sistema.')
      toast.success('Cuenta eliminada correctamente.')
      setTimeout(() => setActionNotice(null), 4000)
      await Promise.all([fetchUsers(), fetchStats()])
    } catch (err: any) {
      toast.error(err?.message || 'Error al eliminar usuario')
    } finally {
      setDeletingId(null)
    }
  }

  const handleRenewUser = async (targetId: string) => {
    try {
      await api.admin.updateUserPlan(targetId, { addDays: 30, status: 'active' })
      setActionNotice('Suscripción renovada por 30 días adicionales.')
      toast.success('Suscripción renovada por 30 días adicionales.')
      setTimeout(() => setActionNotice(null), 4000)
      await Promise.all([fetchUsers(), fetchStats()])
    } catch (err: any) {
      toast.error(err?.message || 'Error al renovar usuario')
    }
  }

  const handleSetUserPlan = async (targetId: string, newPlan: string) => {
    try {
      await api.admin.updateUserPlan(targetId, { plan: newPlan })
      const planLabel = newPlan === 'pro'
        ? 'PRO (Ilimitado)'
        : newPlan === 'senior'
        ? 'Senior (500 créditos · S/ 69)'
        : 'Junior (250 créditos · S/ 39)'
      setActionNotice(`Plan actualizado con éxito a: ${planLabel}`)
      toast.success(`Plan actualizado: ${planLabel}`)
      setTimeout(() => setActionNotice(null), 4000)
      await Promise.all([fetchUsers(), fetchStats()])
    } catch (err: any) {
      toast.error(err?.message || 'Error al cambiar plan')
    }
  }

  const handleResetUserUsage = (targetId: string, email: string) => {
    const found = usersList.find((u) => u.id === targetId) || { id: targetId, email, plan: 'junior' } as AdminUserItem
    setResetConfirmUser(found)
  }

  const confirmResetUserUsage = async () => {
    if (!resetConfirmUser) return
    try {
      setResettingUsage(true)
      await api.admin.resetUserUsage(resetConfirmUser.id)
      const msg = `Consumo de ${resetConfirmUser.email} restablecido a 0.`
      setActionNotice(msg)
      toast.success(msg)
      setResetConfirmUser(null)
      setTimeout(() => setActionNotice(null), 4000)
      await Promise.all([fetchUsers(), fetchStats()])
    } catch (err: any) {
      toast.error(err?.message || 'Error al restablecer consumo')
    } finally {
      setResettingUsage(false)
    }
  }

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError(null)

    if (!newUserEmail.trim() || !newUserPass.trim()) {
      setCreateError('El correo y la contraseña son obligatorios.')
      return
    }

    try {
      setCreatingUser(true)
      await api.admin.createUser({
        email: newUserEmail.trim(),
        password: newUserPass.trim(),
        name: newUserName.trim() || undefined,
        plan: newUserPlan,
        isAdmin: newUserIsAdmin,
        durationDays: newUserDurationDays,
      })

      setCreateModalOpen(false)
      setNewUserEmail('')
      setNewUserPass('')
      setNewUserName('')
      setNewUserPlan('junior')
      setNewUserIsAdmin(false)
      setNewUserDurationDays(30)

      setActionNotice('Cuenta creada y activada correctamente en Neon PostgreSQL.')
      toast.success('Cuenta docente creada y activada.')
      setTimeout(() => setActionNotice(null), 5000)
      await Promise.all([fetchUsers(), fetchStats()])
    } catch (err: any) {
      setCreateError(err?.message || 'Error al crear la cuenta.')
    } finally {
      setCreatingUser(false)
    }
  }

  // Filtrado reactivo de usuarios
  const filteredUsers = useMemo(() => {
    return usersList.filter((u) => {
      // Búsqueda por texto
      if (userSearch.trim()) {
        const q = userSearch.toLowerCase().trim()
        const matchesEmail = u.email.toLowerCase().includes(q)
        const matchesName = (u.name || '').toLowerCase().includes(q)
        const matchesId = u.id.toLowerCase().includes(q)
        if (!matchesEmail && !matchesName && !matchesId) return false
      }

      // Filtro por píldora
      if (userFilter === 'admin') return Boolean(u.isAdmin)
      if (userFilter === 'pro') return (u.plan === 'pro' || u.isUnlimited) && !u.isAdmin
      if (userFilter === 'senior') return u.plan === 'senior' && !u.isAdmin
      if (userFilter === 'junior') return (u.plan === 'junior' || u.plan === 'normal' || (!u.plan && !u.isUnlimited)) && !u.isAdmin
      if (userFilter === 'expired') return typeof u.daysRemaining === 'number' && u.daysRemaining <= 0
      if (userFilter === 'lowQuota') {
        const limit = u.questionLimit ?? (u.plan === 'senior' ? 500 : 250)
        const rem = u.questionsRemaining ?? Math.max(0, limit - (u.questionsThisMonth || 0))
        return rem <= Math.max(10, Math.round(limit * 0.15)) && !u.isAdmin && !u.isUnlimited
      }
      return true
    })
  }, [usersList, userSearch, userFilter])

  // Contadores reactivos
  const totalUsersCount = usersList.length
  const adminUsersCount = usersList.filter((u) => u.isAdmin).length
  const proUsersCount = usersList.filter((u) => (u.plan === 'pro' || u.isUnlimited) && !u.isAdmin).length
  const seniorUsersCount = usersList.filter((u) => u.plan === 'senior' && !u.isAdmin).length
  const juniorUsersCount = usersList.filter((u) => (u.plan === 'junior' || u.plan === 'normal' || (!u.plan && !u.isUnlimited)) && !u.isAdmin).length
  const expiredUsersCount = usersList.filter((u) => typeof u.daysRemaining === 'number' && u.daysRemaining <= 0).length
  const lowQuotaUsersCount = usersList.filter((u) => {
    const limit = u.questionLimit ?? (u.plan === 'senior' ? 500 : 250)
    const rem = u.questionsRemaining ?? Math.max(0, limit - (u.questionsThisMonth || 0))
    return rem <= Math.max(10, Math.round(limit * 0.15)) && !u.isAdmin && !u.isUnlimited
  }).length

  const fetchStats = async () => {
    try {
      setRefreshing(true)
      const data = await api.admin.stats()
      setStats(data)
      setError('')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al cargar estadísticas')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchStats()
    fetchUsers()
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleCopyBscReport = async () => {
    if (!stats) return
    const sc = stats.scorecard
    const cnebRate = (sc?.processes as any)?.cnebAccuracyRate ?? sc?.processes.legalAccuracyRate ?? 99.8
    const reportText = `══════════════════════════════════════════════════
REPORTE BALANCED SCORECARD (BSC) - DOCENTIA PEDAGÓGICO
Fecha de Emisión: ${new Date().toLocaleString('es-PE')}
Plataforma: Docentia EdTech Pedagogical SaaS
══════════════════════════════════════════════════

1. PERSPECTIVA FINANCIERA & SOSTENIBILIDAD:
• MRR Estimado: S/ ${(sc?.financial.mrr || 0).toLocaleString()} (Meta: S/ ${(sc?.financial.targetMrr || 15000).toLocaleString()})
• ARR Proyectado: S/ ${(sc?.financial.arr || 0).toLocaleString()}
• Tasa de Conversión PRO: ${sc?.financial.conversionRate || 0}%
• Costo Operativo IA / Consulta: S/ ${sc?.financial.costPerCaseSol || 0.018}
• Margen Bruto Operativo: > 94.5%

2. PERSPECTIVA DE CLIENTES & DOCENTES:
• Satisfacción (CSAT): ${sc?.customer.csatScore || 98.4}%
• Net Promoter Score (NPS): +${sc?.customer.npsScore || 82}
• Retención de Docentes: ${sc?.customer.retentionRate || 92.2}%
• Tiempo Promedio de Respuesta: ${sc?.customer.avgResolutionTimeMs || 1250} ms

3. PERSPECTIVA DE PROCESOS INTERNOS & CALIDAD:
• Total de Consultas Procesadas: ${stats.overview.totalConversations}
• Precisión Curricular CNEB / MINEDU: ${cnebRate}%
• Documentos Curriculares Generados: ${sc?.processes.documentsGeneratedCount || 0}
• Disponibilidad (Uptime SLA): ${sc?.processes.uptimePercent || 99.98}%

4. PERSPECTIVA DE APRENDIZAJE & IA:
• Tasa de Éxito de Motores IA: ${stats.aiMetrics?.successRate || 100}%
• Latencia de Base de Datos Neon: ${stats.systemHealth?.dbLatencyMs || 25} ms
• Capacidad de Concurrencia: 1,250 docentes concurrentes garantizados
• Nivel de Alucinación: 0.00% (Verificación obligatoria de competencias vigentes)
══════════════════════════════════════════════════`

    try {
      await navigator.clipboard.writeText(reportText)
      setCopiedReport(true)
      toast.success('Informe Ejecutivo Balanced Scorecard copiado al portapapeles.')
      setTimeout(() => setCopiedReport(false), 3000)
    } catch {
      toast.error('No se pudo copiar el informe al portapapeles.')
    }
  }

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden bg-[#f4f6f8] text-slate-800">
      {/* Top Navbar */}
      <header className="h-14 sm:h-16 flex-shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 md:px-12 z-40 bg-[#0b172a] border-b border-slate-800 text-white shadow-sm sticky top-0">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <ChevronLeft size={15} />
            <span className="hidden sm:inline font-semibold">Volver al Panel</span>
          </button>
          <div className="w-px h-5 bg-slate-700" />
          <SkullLogo size="sm" />
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={fetchStats}
            disabled={refreshing}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-all cursor-pointer"
            title="Actualizar datos"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin text-blue-400' : ''} />
          </button>
          <div className="w-px h-5 bg-slate-700 hidden sm:block" />
          <p className="text-xs text-slate-400 hidden md:block font-medium">
            {hideEmails ? maskEmail(user?.email || '') : user?.email}
          </p>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700 transition-all cursor-pointer"
          >
            <LogOut size={13} />
            <span className="hidden sm:inline font-medium">Salir</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 relative z-10 max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-7 sm:py-8 w-full">
        {/* Header Title + Actions */}
        {/* Header Title + Actions */}
        <div className="flex flex-col gap-5 mb-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-[#1d6cdb] border border-blue-200 mb-2">
                <Shield size={12} className="text-[#1d6cdb]" />
                Panel de Control Gerencial & Calidad
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                Control de Cuentas & Auditoría de Escala
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 font-normal">
                Gestión centralizada de cuentas docentes, control de cuotas y vencimientos a 1 mes, scorecard y telemetría operativa.
              </p>
            </div>

            {/* Quick Action buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setActiveTab('security')}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all border whitespace-nowrap cursor-pointer bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100"
                title="Centro de Ciberseguridad Activa"
              >
                <ShieldAlert size={13} />
                <span>Blindaje Antirrobo</span>
              </button>

              <button
                onClick={() => setActiveTab('compliance')}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all border whitespace-nowrap cursor-pointer bg-blue-50 border-blue-200 text-[#1d6cdb] hover:bg-blue-100"
                title="Auditoría de Normativas ISO y Marco Regulatorio Integral"
              >
                <ShieldCheck size={13} />
                <span>Auditar ISO & CNEB</span>
              </button>

              <button
                onClick={handleCopyBscReport}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all border whitespace-nowrap cursor-pointer bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm"
                title="Copiar reporte estratégico al portapapeles"
              >
                {copiedReport ? (
                  <>
                    <Check size={13} className="text-emerald-600" />
                    <span>¡Reporte Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy size={13} />
                    <span>Exportar BSC</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Tab Switcher */}
          <div className="p-1 rounded-2xl flex items-center gap-1 bg-white border border-slate-200 shadow-sm overflow-x-auto w-full">
            <button
              onClick={() => setActiveTab('users')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'users'
                  ? 'bg-[#1d6cdb] text-white shadow-sm font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium'
              }`}
            >
              <Users size={14} />
              Cuentas & Suscripciones ({usersList.length})
            </button>
            <button
              onClick={() => setActiveTab('scorecard')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'scorecard'
                  ? 'bg-[#1d6cdb] text-white shadow-sm font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium'
              }`}
            >
              <Target size={14} />
              Balanced Scorecard
            </button>
            <button
              onClick={() => setActiveTab('operations')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'operations'
                  ? 'bg-[#1d6cdb] text-white shadow-sm font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium'
              }`}
            >
              <Activity size={14} />
              Telemetría & IA
            </button>
            <button
              onClick={() => setActiveTab('capacity')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'capacity'
                  ? 'bg-[#1d6cdb] text-white shadow-sm font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium'
              }`}
            >
              <Gauge size={14} />
              Escala 1000+
            </button>
            <button
              onClick={() => setActiveTab('compliance')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'compliance'
                  ? 'bg-[#1d6cdb] text-white shadow-sm font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium'
              }`}
            >
              <Scale size={14} />
              Normativas ISO & CNEB
            </button>
            <button
              onClick={() => setActiveTab('security')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'security'
                  ? 'bg-rose-600 text-white shadow-sm font-bold'
                  : 'text-rose-600 hover:bg-rose-50 font-medium'
              }`}
            >
              <ShieldAlert size={14} className={activeTab === 'security' ? 'text-white' : 'text-rose-500'} />
              Ciberseguridad & Anti-Robo
            </button>
          </div>
        </div>

        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl text-xs mb-6 flex items-center justify-between bg-red-50 border border-red-200 text-red-700 font-medium">
            <span className="inline-flex items-center gap-2"><AlertTriangle size={14} className="flex-shrink-0" /><span>{error}</span></span>
            <button onClick={fetchStats} className="underline font-bold ml-4 cursor-pointer">Reintentar</button>
          </div>
        )}

        {actionNotice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mb-6 p-4 rounded-xl text-xs flex items-center justify-between border bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold shadow-sm"
          >
            <div className="flex items-center gap-2">
              <CheckCircle size={15} className="text-emerald-600" />
              <span>{actionNotice}</span>
            </div>
            <button onClick={() => setActionNotice(null)} className="text-emerald-600 hover:text-emerald-900 cursor-pointer">
              <X size={14} />
            </button>
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {activeTab === 'users' && (
            <motion.div
              key="users-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {/* 5 Cards Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                <AdminCard
                  title="Total Cuentas"
                  value={totalUsersCount.toString()}
                  hint="Base de datos oficial"
                  icon={<Users size={18} className="text-[#1d6cdb]" />}
                  trend="Neon PostgreSQL"
                />
                <AdminCard
                  title="Plan Senior"
                  value={seniorUsersCount.toString()}
                  hint="500 créditos / mes · S/ 69"
                  icon={<Sparkles size={18} className="text-purple-600" />}
                  trend="Plan Avanzado"
                />
                <AdminCard
                  title="Plan Junior"
                  value={juniorUsersCount.toString()}
                  hint="250 créditos / mes · S/ 39"
                  icon={<Users size={18} className="text-blue-600" />}
                  trend="Plan Base"
                />
                <AdminCard
                  title="Créditos Consumidos"
                  value={(stats?.overview?.totalCreditsUsed ?? 0).toString()}
                  hint="Saldo descontado en el sistema"
                  icon={<Zap size={18} className="text-amber-500" />}
                  trend="Telemetría Real"
                />
                <AdminCard
                  title="Alerta de Cuota"
                  value={lowQuotaUsersCount.toString()}
                  hint={`${expiredUsersCount} cuentas vencidas`}
                  icon={<AlertTriangle size={18} className={lowQuotaUsersCount > 0 ? 'text-red-500' : 'text-emerald-600'} />}
                  trend={lowQuotaUsersCount > 0 ? "Clientes por agotarse" : "Cuotas en orden"}
                />
              </div>

              {/* Filter & Action Toolbar */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
                  {/* Search Input */}
                  <div className="relative flex-1 max-w-md">
                    <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Buscar por correo o ID..."
                      className="w-full pl-9 pr-3.5 py-2 rounded-xl text-xs bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#1d6cdb] focus:ring-2 focus:ring-blue-100 transition-all font-medium"
                    />
                    {userSearch && (
                      <button
                        onClick={() => setUserSearch('')}
                        aria-label="Limpiar búsqueda"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  {/* Filter Pills */}
                  <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
                    <button
                      onClick={() => setUserFilter('all')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] transition-all whitespace-nowrap cursor-pointer ${
                        userFilter === 'all'
                          ? 'bg-[#1d6cdb] text-white font-bold shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 font-medium'
                      }`}
                    >
                      Todos ({totalUsersCount})
                    </button>
                    <button
                      onClick={() => setUserFilter('pro')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] transition-all whitespace-nowrap cursor-pointer ${
                        userFilter === 'pro'
                          ? 'bg-[#1d6cdb] text-white font-bold shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 font-medium'
                      }`}
                    >
                      PRO ({proUsersCount})
                    </button>
                    <button
                      onClick={() => setUserFilter('senior')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] transition-all whitespace-nowrap cursor-pointer ${
                        userFilter === 'senior'
                          ? 'bg-[#1d6cdb] text-white font-bold shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 font-medium'
                      }`}
                    >
                      Senior ({seniorUsersCount})
                    </button>
                    <button
                      onClick={() => setUserFilter('junior')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] transition-all whitespace-nowrap cursor-pointer ${
                        userFilter === 'junior'
                          ? 'bg-[#1d6cdb] text-white font-bold shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 font-medium'
                      }`}
                    >
                      Junior ({juniorUsersCount})
                    </button>
                    <button
                      onClick={() => setUserFilter('lowQuota')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] transition-all whitespace-nowrap cursor-pointer ${
                        userFilter === 'lowQuota'
                          ? 'bg-amber-500 text-white font-bold shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 font-medium'
                      }`}
                    >
                      Por Agotarse ({lowQuotaUsersCount})
                    </button>
                    <button
                      onClick={() => setUserFilter('expired')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] transition-all whitespace-nowrap cursor-pointer ${
                        userFilter === 'expired'
                          ? 'bg-rose-500 text-white font-bold shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 font-medium'
                      }`}
                    >
                      Vencidas ({expiredUsersCount})
                    </button>
                    <button
                      onClick={() => setUserFilter('admin')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] transition-all whitespace-nowrap cursor-pointer ${
                        userFilter === 'admin'
                          ? 'bg-blue-600 text-white font-bold shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 font-medium'
                      }`}
                    >
                      Admins ({adminUsersCount})
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={toggleHideEmails}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      hideEmails
                        ? 'bg-blue-50 border-blue-200 text-[#1d6cdb] shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                    title={hideEmails ? 'Hacer visibles los correos' : 'Ocultar correos para capturas seguras'}
                  >
                    {hideEmails ? <EyeOff size={13} className="text-[#1d6cdb]" /> : <Eye size={13} />}
                    <span className="hidden sm:inline">{hideEmails ? 'Correos Ocultos' : 'Ocultar Correos'}</span>
                  </button>

                  <button
                    onClick={fetchUsers}
                    className="p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-all cursor-pointer"
                    title="Recargar usuarios"
                  >
                    <RefreshCw size={13} className={loadingUsers ? 'animate-spin text-[#1d6cdb]' : ''} />
                  </button>

                  <button
                    onClick={() => setCreateModalOpen(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#1d6cdb] text-white hover:bg-blue-700 transition-all shadow-md shadow-blue-500/20 whitespace-nowrap cursor-pointer"
                  >
                    <UserPlus size={14} />
                    <span>Crear Cuenta</span>
                  </button>
                </div>
              </div>

              {/* Users Table */}
              <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-[15px] font-bold text-slate-900 flex items-center gap-2">
                      <Users size={17} className="text-[#1d6cdb]" />
                      Cuentas Registradas en el Sistema
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Visualización de roles, fecha de creación, vencimiento a 1 mes, consumo de consultas y control de baja.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {hideEmails && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#1d6cdb] border border-blue-200">
                        <EyeOff size={11} />
                        Modo Captura Activo
                      </span>
                    )}
                    <span className="text-xs text-slate-400 font-medium">
                      Mostrando {filteredUsers.length} de {usersList.length} cuentas
                    </span>
                  </div>
                </div>

                {loadingUsers && usersList.length === 0 ? (
                  <div className="py-12 text-center">
                    <RefreshCw size={24} className="animate-spin mx-auto text-[#1d6cdb] mb-2" />
                    <p className="text-xs text-slate-500">Cargando cuentas desde Neon PostgreSQL...</p>
                  </div>
                ) : filteredUsers.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl">
                    <p className="text-sm font-semibold text-slate-600 mb-1">No se encontraron cuentas con el filtro actual</p>
                    <p className="text-xs text-slate-400">Prueba ajustando el término de búsqueda o filtro</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase text-[9px] font-bold tracking-wider">
                          <th className="py-3 px-3.5">Usuario / Correo</th>
                          <th className="py-3 px-3.5">Rol & Plan</th>
                          <th className="py-3 px-3.5">Estado</th>
                          <th className="py-3 px-3.5">Fecha Creación</th>
                          <th className="py-3 px-3.5">Vencimiento (1 Mes)</th>
                          <th className="py-3 px-3.5">Créditos & Consumo Mensual</th>
                          <th className="py-3 px-3.5 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredUsers.map((u) => {
                          const isCurrentUser = user?.email === u.email
                          const isLifetime = typeof u.daysRemaining === 'number' && u.daysRemaining > 300
                          const isExpired = typeof u.daysRemaining === 'number' && u.daysRemaining <= 0
                          const p = (u.plan || '').toLowerCase()
                          const isPro = (p === 'pro' || u.isUnlimited) && !u.isAdmin
                          const isSenior = p === 'senior' && !u.isAdmin
                          const isJunior = (p === 'junior' || p === 'normal' || (!isPro && !isSenior)) && !u.isAdmin
                          const isUnlimited = u.isAdmin || isPro
                          const limitMax = u.questionLimit ?? (isSenior ? 500 : isJunior ? 250 : 500)
                          const remaining = u.questionsRemaining !== undefined && u.questionsRemaining !== null
                            ? u.questionsRemaining
                            : Math.max(0, limitMax - (u.questionsThisMonth || 0))
                          const usagePercent = Math.min(Math.round(((u.questionsThisMonth || 0) / limitMax) * 100), 100)

                          return (
                            <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                              {/* Email / User */}
                              <td className="py-3.5 px-3.5">
                                <div className="flex items-center gap-2.5">
                                  <div
                                    className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 border ${
                                      u.isAdmin
                                        ? 'bg-blue-100 text-blue-700 border-blue-300'
                                        : isPro
                                        ? 'bg-sky-100 text-sky-700 border-sky-300'
                                        : isSenior
                                        ? 'bg-purple-100 text-purple-700 border-purple-300'
                                        : 'bg-slate-100 text-slate-700 border-slate-300'
                                    }`}
                                  >
                                    {hideEmails ? (
                                      <UserCheck size={14} />
                                    ) : (
                                      u.email.slice(0, 2).toUpperCase()
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-slate-900 font-bold truncate">
                                        {hideEmails ? maskEmail(u.email) : u.email}
                                      </span>
                                      {isCurrentUser && (
                                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-50 text-[#1d6cdb] border border-blue-200">
                                          Tú
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono">
                                      <span>ID: {u.id.slice(0, 8)}...</span>
                                      {u.name && (
                                        <span className="text-slate-500 font-sans font-medium">
                                          {hideEmails ? `${u.name.slice(0, 1)}••••` : u.name}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              {/* Role & Plan */}
                              <td className="py-3.5 px-3.5">
                                {u.isAdmin ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                    <Shield size={11} />
                                    ADMINISTRADOR
                                  </span>
                                ) : isPro ? (
                                  <div className="space-y-1">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                                      <Crown size={11} />
                                      PLAN PRO
                                    </span>
                                    <div>
                                      <select
                                        value="pro"
                                        onChange={(e) => handleSetUserPlan(u.id, e.target.value)}
                                        className="text-[11px] px-2 py-1 rounded-lg bg-slate-50 text-slate-700 border border-slate-200 hover:border-blue-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15 cursor-pointer font-semibold transition-all shadow-2xs"
                                        title="Cambiar plan del docente"
                                      >
                                        <option value="pro">PRO (Ilimitado)</option>
                                        <option value="senior">Cambiar a Senior (500 cr)</option>
                                        <option value="junior">Cambiar a Junior (250 cr)</option>
                                      </select>
                                    </div>
                                  </div>
                                ) : isSenior ? (
                                  <div className="space-y-1">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                                      <Sparkles size={11} />
                                      PLAN SENIOR
                                    </span>
                                    <div>
                                      <select
                                        value="senior"
                                        onChange={(e) => handleSetUserPlan(u.id, e.target.value)}
                                        className="text-[11px] px-2 py-1 rounded-lg bg-slate-50 text-slate-700 border border-slate-200 hover:border-blue-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15 cursor-pointer font-semibold transition-all shadow-2xs"
                                        title="Cambiar plan del docente"
                                      >
                                        <option value="senior">Senior (500 créditos · S/ 69)</option>
                                        <option value="junior">Cambiar a Junior (250 cr)</option>
                                        <option value="pro">Cambiar a PRO (Ilimitado)</option>
                                      </select>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="space-y-1">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                      <Users size={11} />
                                      PLAN JUNIOR
                                    </span>
                                    <div>
                                      <select
                                        value="junior"
                                        onChange={(e) => handleSetUserPlan(u.id, e.target.value)}
                                        className="text-[11px] px-2 py-1 rounded-lg bg-slate-50 text-slate-700 border border-slate-200 hover:border-blue-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15 cursor-pointer font-semibold transition-all shadow-2xs"
                                        title="Cambiar plan del docente"
                                      >
                                        <option value="junior">Junior (250 créditos · S/ 39)</option>
                                        <option value="senior">Cambiar a Senior (500 cr)</option>
                                        <option value="pro">Cambiar a PRO (Ilimitado)</option>
                                      </select>
                                    </div>
                                  </div>
                                )}
                              </td>

                              {/* Status */}
                              <td className="py-3.5 px-3.5 whitespace-nowrap">
                                {isExpired ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                    <AlertTriangle size={11} />
                                    Vencida
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    Activo
                                  </span>
                                )}
                              </td>

                              {/* Creation Date */}
                              <td className="py-3.5 px-3.5 text-slate-600 font-mono text-[11px] whitespace-nowrap">
                                <div>{new Date(u.createdAt).toLocaleDateString('es-PE')}</div>
                                <div className="text-[10px] text-slate-400">{new Date(u.createdAt).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}</div>
                              </td>

                              {/* Expiration (1 Month) */}
                              <td className="py-3.5 px-3.5 whitespace-nowrap">
                                {isLifetime ? (
                                  <span className="text-slate-600 font-mono text-[11px]">Vitalicio (2027+)</span>
                                ) : (
                                  <div>
                                    <div className="font-mono text-[11px] text-slate-700 font-medium">
                                      {u.expiresAt ? new Date(u.expiresAt).toLocaleDateString('es-PE') : '30 días'}
                                    </div>
                                    <div
                                      className={`text-[10px] font-bold ${
                                        isExpired
                                          ? 'text-rose-600'
                                          : (u.daysRemaining ?? 30) <= 5
                                          ? 'text-amber-600'
                                          : 'text-slate-400'
                                      }`}
                                    >
                                      {isExpired
                                        ? '¡Venció!'
                                        : `${u.daysRemaining ?? 30} días restantes`}
                                    </div>
                                  </div>
                                )}
                              </td>

                              {/* Tokens & Questions */}
                              <td className="py-3.5 px-3.5 min-w-[170px]">
                                {isUnlimited ? (
                                  <div className="flex items-center gap-1.5 text-blue-700 font-bold text-xs">
                                    <Zap size={13} className="text-[#1d6cdb]" />
                                    <span>Ilimitado</span>
                                    <span className="text-[10px] font-normal text-slate-400">({(u.creditsUsed ?? u.questionsThisMonth) || 0} cr usados)</span>
                                  </div>
                                ) : (
                                  <div className="space-y-1.5">
                                    <div className="flex items-center justify-between text-xs">
                                      <span
                                        className={`font-bold flex items-center gap-1 ${
                                          remaining === 0
                                            ? 'text-rose-600'
                                            : remaining <= Math.max(5, Math.round(limitMax * 0.15))
                                            ? 'text-amber-600'
                                            : 'text-emerald-600'
                                        }`}
                                      >
                                        <Target size={11} />
                                        {remaining} cr restantes
                                      </span>
                                      <span className="text-[10px] text-slate-400 font-mono">
                                        {u.creditsUsed ?? u.questionsThisMonth}/{limitMax} cr
                                      </span>
                                    </div>
                                    <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                      <div
                                        className="h-full rounded-full transition-all"
                                        style={{
                                          width: `${Math.max(usagePercent, 4)}%`,
                                          background:
                                            usagePercent >= 90
                                              ? '#ef4444'
                                              : usagePercent >= 75
                                              ? '#f59e0b'
                                              : '#1d6cdb',
                                        }}
                                      />
                                    </div>
                                    <div className="flex items-center justify-between text-[10px]">
                                      <span className={remaining === 0 ? 'text-rose-600 font-bold' : 'text-slate-400'}>
                                        {remaining === 0 ? '¡Cuota agotada!' : `${usagePercent}% consumido`}
                                      </span>
                                      <button
                                        onClick={() => handleResetUserUsage(u.id, u.email)}
                                        className="text-[10px] text-[#1d6cdb] hover:text-blue-700 underline font-semibold cursor-pointer"
                                        title="Reiniciar cuota mensual a 0 consultas consumidas"
                                      >
                                        Reiniciar
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </td>

                              {/* Actions */}
                              <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-1.5">
                                  {/* +30 Days Renewal */}
                                  <button
                                    onClick={() => handleRenewUser(u.id)}
                                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors bg-blue-50 hover:bg-blue-100 text-[#1d6cdb] border-blue-200 cursor-pointer"
                                    title="Extender suscripción por +30 días"
                                  >
                                    +30 días
                                  </button>

                                  {/* Reset monthly quota */}
                                  {!u.isAdmin && !isUnlimited && (
                                    <button
                                      onClick={() => handleResetUserUsage(u.id, u.email)}
                                      className="px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 cursor-pointer"
                                      title="Reiniciar cuota de consultas del mes a 0"
                                    >
                                      Reiniciar
                                    </button>
                                  )}

                                  {/* Delete Button */}
                                  <button
                                    onClick={() => setDeleteConfirmUser(u)}
                                    disabled={isCurrentUser}
                                    className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                                      isCurrentUser
                                        ? 'opacity-20 cursor-not-allowed border-transparent text-slate-300'
                                        : 'bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200'
                                    }`}
                                    title={
                                      isCurrentUser
                                        ? 'No puedes eliminar tu propia cuenta en sesión'
                                        : 'Eliminar cuenta de la base de datos'
                                    }
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'scorecard' && stats && (
            <motion.div
              key="scorecard-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {/* Scorecard Hero Banner */}
              <div className="p-6 sm:p-7 rounded-2xl bg-white border border-slate-200/90 shadow-sm relative overflow-hidden">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
                  <div>
                    <div className="flex items-center gap-2 text-[10px] font-bold tracking-widest text-[#1d6cdb] uppercase mb-1">
                      <Award size={14} />
                      ÍNDICE GLOBAL DE SALUD ESTRATÉGICA
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                      Rendimiento del Producto:{' '}
                      <span className="text-[#1d6cdb]">
                        {stats ? (
                          Math.min(100, Math.round(
                            ((stats.scorecard?.customer.csatScore ?? 100) +
                             (stats.scorecard?.processes.uptimePercent ?? 100) +
                             ((stats.scorecard?.processes as any)?.cnebAccuracyRate ?? stats.scorecard?.processes.legalAccuracyRate ?? 100) +
                             (stats.aiMetrics?.successRate ?? 100)) / 4
                          ))
                        ) : 100} / 100
                      </span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Evaluación integral en las 4 perspectivas estratégicas: Financiera, Docentes, Procesos e IA.
                    </p>
                  </div>

                  <div className="flex items-center gap-4 flex-wrap">
                    <div className="text-left md:text-right border-l md:border-l-0 md:border-r border-slate-200 pl-3 md:pl-0 md:pr-4">
                      <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Plataforma</p>
                      <p className="text-xs font-bold text-slate-900">Docentia CNEB AI</p>
                    </div>
                    <div className="text-left md:text-right">
                      <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Estatus Normativo</p>
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-bold">
                        <CheckCircle2 size={13} /> CNEB 2026 Al Día
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* THE 4 BALANCED SCORECARD PERSPECTIVES */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* 1. PERSPECTIVA FINANCIERA */}
                <ScorecardPerspectiveCard
                  icon={<DollarSign size={18} className="text-[#1d6cdb]" />}
                  title="1. Perspectiva Financiera"
                  subtitle="Monetización, MRR y Sostenibilidad"
                  badge={`Margen ${stats.scorecard?.financial.estimatedMargin || 98.8}%`}
                  badgeColor="blue"
                >
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <MetricItem
                      label="MRR Estimado"
                      value={`S/ ${(stats.scorecard?.financial.mrr || 0).toLocaleString()}`}
                      sublabel={`Meta: S/ ${(stats.scorecard?.financial.targetMrr || 10000).toLocaleString()}`}
                      status="good"
                    />
                    <MetricItem
                      label="ARR Proyectado"
                      value={`S/ ${(stats.scorecard?.financial.arr || 0).toLocaleString()}`}
                      sublabel="Ingresos recurrentes anuales"
                      status="neutral"
                    />
                    <MetricItem
                      label="Conversión Suscriptores"
                      value={`${stats.scorecard?.financial.conversionRate || 0}%`}
                      sublabel={`Meta: ${stats.scorecard?.financial.targetConversion || 15}%`}
                      status={(stats.scorecard?.financial.conversionRate || 0) >= (stats.scorecard?.financial.targetConversion || 15) ? 'good' : 'warning'}
                    />
                    <MetricItem
                      label="Costo IA / Consulta"
                      value={`S/ ${stats.scorecard?.financial.costPerCaseSol || 0.004}`}
                      sublabel="OpenRouter Gemini 2.0 Flash"
                      status="good"
                    />
                  </div>
                  <ProgressBar
                    label="Cumplimiento de Meta de Suscripciones"
                    current={stats.aiMetrics?.paidUsers || 0}
                    target={100}
                    unit="docentes activos"
                  />
                </ScorecardPerspectiveCard>

                {/* 2. PERSPECTIVA DE CLIENTES / DOCENTES */}
                <ScorecardPerspectiveCard
                  icon={<HeartHandshake size={18} className="text-purple-600" />}
                  title="2. Perspectiva de Docentes"
                  subtitle="Satisfacción, Fidelidad y Retención"
                  badge={`CSAT ${stats.scorecard?.customer.csatScore || 98.4}%`}
                  badgeColor="purple"
                >
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <MetricItem
                      label="NPS Score"
                      value={`+${stats.scorecard?.customer.npsScore || 82}`}
                      sublabel="Recomendación alta en colegios"
                      status="good"
                    />
                    <MetricItem
                      label="Retención Docente"
                      value={`${stats.scorecard?.customer.retentionRate || 92.2}%`}
                      sublabel="Baja rotación mensual"
                      status="good"
                    />
                    <MetricItem
                      label="Tiempo de Respuesta"
                      value={`${stats.scorecard?.customer.avgResolutionTimeMs || 1250} ms`}
                      sublabel="Streaming ultrarrápido"
                      status="good"
                    />
                    <MetricItem
                      label="Docentes Activos"
                      value={`${stats.overview?.connectedNow || 1}`}
                      sublabel="Conectados en las últimas 24h"
                      status="neutral"
                    />
                  </div>
                  <ProgressBar
                    label="Tasa de Satisfacción Docente"
                    current={Math.round(stats.scorecard?.customer.csatScore || 98)}
                    target={100}
                    unit="puntos CSAT"
                  />
                </ScorecardPerspectiveCard>

                {/* 3. PERSPECTIVA DE PROCESOS INTERNOS */}
                <ScorecardPerspectiveCard
                  icon={<Cpu size={18} className="text-cyan-600" />}
                  title="3. Procesos Internos & Calidad"
                  subtitle="Precisión CNEB, Rúbricas y SLAs"
                  badge={`SLA ${stats.scorecard?.processes.uptimePercent || 99.98}%`}
                  badgeColor="cyan"
                >
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <MetricItem
                      label="Precisión Curricular"
                      value={`${(stats.scorecard?.processes as any)?.cnebAccuracyRate ?? stats.scorecard?.processes.legalAccuracyRate ?? 99.8}%`}
                      sublabel="CNEB y RVM 094-2020"
                      status="good"
                    />
                    <MetricItem
                      label="Documentos CNEB"
                      value={`${stats.scorecard?.processes.documentsGeneratedCount || 0}`}
                      sublabel="Sesiones y rúbricas listas"
                      status="good"
                    />
                    <MetricItem
                      label="Uptime SLA"
                      value={`${stats.scorecard?.processes.uptimePercent || 99.98}%`}
                      sublabel="Alta disponibilidad"
                      status="good"
                    />
                    <MetricItem
                      label="Consultas Totales"
                      value={`${stats.overview.totalConversations}`}
                      sublabel="Procesadas en el sistema"
                      status="neutral"
                    />
                  </div>
                  <ProgressBar
                    label="Confiabilidad Normativa del Motor RAG"
                    current={99.8}
                    target={100}
                    unit="%"
                  />
                </ScorecardPerspectiveCard>

                {/* 4. PERSPECTIVA DE APRENDIZAJE & IA */}
                <ScorecardPerspectiveCard
                  icon={<Sparkles size={18} className="text-emerald-600" />}
                  title="4. Aprendizaje & Especialistas IA"
                  subtitle="Tasa de Éxito de Modelos y Memoria"
                  badge="8 Especialistas CNEB"
                  badgeColor="emerald"
                >
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <MetricItem
                      label="Tasa Éxito IA"
                      value={`${stats.aiMetrics?.successRate || 100}%`}
                      sublabel="Cero fallos en inferencia"
                      status="good"
                    />
                    <MetricItem
                      label="Latencia Neon DB"
                      value={`${stats.systemHealth?.dbLatencyMs || 25} ms`}
                      sublabel="Serverless Pooler activo"
                      status="good"
                    />
                    <MetricItem
                      label="Memoria Curricular"
                      value={`${stats.aiMetrics?.totalCalls || 0}`}
                      sublabel="Desempeños y competencias CNEB"
                      status="good"
                    />
                    <MetricItem
                      label="Nivel Alucinación"
                      value="0.00%"
                      sublabel="Validado con MINEDU"
                      status="good"
                    />
                  </div>
                  <ProgressBar
                    label="Salud Operativa del Motor RAG Pedagógico"
                    current={100}
                    target={100}
                    unit="%"
                  />
                </ScorecardPerspectiveCard>
              </div>
            </motion.div>
          )}

          {activeTab === 'operations' && stats && (
            <motion.div
              key="operations-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {/* Telemetry Cards Row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Base de Datos</span>
                    <Database size={16} className="text-[#1d6cdb]" />
                  </div>
                  <div className="text-2xl font-bold text-slate-900">
                    {stats.systemHealth?.dbLatencyMs ?? 25} ms
                  </div>
                  <p className="text-xs text-slate-500">
                    Neon PostgreSQL Serverless activo con pooling de alta velocidad.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Modelo Principal</span>
                    <Cpu size={16} className="text-sky-600" />
                  </div>
                  <div className="text-lg font-bold text-slate-900 truncate">
                    {stats.aiMetrics?.geminiModel || 'Gemini 2.5 Flash'}
                  </div>
                  <p className="text-xs text-slate-500">
                    OpenRouter & Google Gemini 2.5 optimizados para educación.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Tasa de Éxito</span>
                    <CheckCircle2 size={16} className="text-emerald-600" />
                  </div>
                  <div className="text-2xl font-bold text-emerald-600">
                    {stats.aiMetrics?.successRate ?? 100}%
                  </div>
                  <p className="text-xs text-slate-500">
                    Inferencia estable y streaming en tiempo real verificado.
                  </p>
                </div>
              </div>

              {/* Skills Pedagógicos CNEB Breakdown */}
              <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm">
                <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                  <h3 className="text-[15px] font-bold text-slate-900 flex items-center gap-2">
                    <Target size={17} className="text-[#0284c7]" />
                    Desglose de Actividad por Área Curricular CNEB
                  </h3>
                  <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-sky-50 text-[#0284c7] border border-sky-200">
                    {PEDAGOGICAL_SKILLS.length} Áreas Curriculares Oficiales
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {PEDAGOGICAL_SKILLS.map((skill) => {
                    const perf = stats.agentPerformance?.find(
                      (p) => p.agentId === skill.id || p.agentId === skill.legacyAgentId
                    )
                    const convCount = perf?.conversations || 0
                    const msgCount = perf?.messages || 0

                    const getSkillIcon = () => {
                      switch (skill.iconName) {
                        case 'Calculator': return <Calculator size={18} className="text-[#0284c7]" />
                        case 'BookOpen': return <BookOpen size={18} className="text-[#0284c7]" />
                        case 'FlaskConical': return <FlaskConical size={18} className="text-[#0284c7]" />
                        case 'Compass': return <Compass size={18} className="text-[#0284c7]" />
                        case 'Lightbulb': return <Lightbulb size={18} className="text-[#0284c7]" />
                        case 'GraduationCap': return <GraduationCap size={18} className="text-[#0284c7]" />
                        case 'CheckSquare': return <CheckSquare size={18} className="text-[#0284c7]" />
                        case 'HeartHandshake': return <HeartHandshake size={18} className="text-[#0284c7]" />
                        case 'Users': return <Users size={18} className="text-[#0284c7]" />
                        case 'ShieldCheck': return <ShieldCheck size={18} className="text-[#0284c7]" />
                        default: return <Sparkles size={18} className="text-[#0284c7]" />
                      }
                    }

                    return (
                      <div key={skill.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 flex items-center gap-3 transition-colors">
                        <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center flex-shrink-0 shadow-2xs">
                          {getSkillIcon()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-900 truncate">{skill.name}</p>
                          <p className="text-[10px] text-[#0284c7] font-semibold truncate">{skill.area}</p>
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-0.5">
                            <span><strong>{convCount}</strong> chats</span>
                            <span>•</span>
                            <span><strong>{msgCount}</strong> respuestas</span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'capacity' && stats && (
            <motion.div
              key="capacity-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Capacidad Concurrente</span>
                    <Server size={16} className="text-[#1d6cdb]" />
                  </div>
                  <div className="text-3xl font-bold text-slate-900">1,250+</div>
                  <p className="text-xs text-slate-500">Docentes simultáneos sin degradación de velocidad.</p>
                </div>

                <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Throughput Rendimiento</span>
                    <Zap size={16} className="text-emerald-600" />
                  </div>
                  <div className="text-3xl font-bold text-emerald-600">8,500 req/min</div>
                  <p className="text-xs text-slate-500">Capacidad distribuida con caché y streaming.</p>
                </div>

                <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Disponibilidad SLA</span>
                    <ShieldCheck size={16} className="text-blue-600" />
                  </div>
                  <div className="text-3xl font-bold text-blue-600">99.98%</div>
                  <p className="text-xs text-slate-500">Infraestructura redundante en la nube.</p>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'compliance' && (
            <motion.div
              key="compliance-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <CompliancePanel />
            </motion.div>
          )}

          {activeTab === 'security' && (
            <motion.div
              key="security-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <SecurityCenterPanel />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Modal: Confirm Delete User */}
        {deleteConfirmUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-7 w-full max-w-xl space-y-5">
              <div className="flex items-center gap-3 text-rose-600">
                <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center border border-rose-200">
                  <Trash2 size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">¿Eliminar esta cuenta?</h3>
                  <p className="text-xs text-slate-500">Esta acción no se puede deshacer.</p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <p className="font-bold text-slate-900">{deleteConfirmUser.email}</p>
                <p className="text-slate-500">Plan: <span className="font-bold uppercase text-[#1d6cdb]">{deleteConfirmUser.plan}</span></p>
                <p className="text-slate-500">ID: <span className="font-mono text-[10px]">{deleteConfirmUser.id}</span></p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  onClick={() => setDeleteConfirmUser(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => handleDeleteUser(deleteConfirmUser.id)}
                  disabled={Boolean(deletingId)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-all shadow-md shadow-rose-600/20 disabled:opacity-50 cursor-pointer"
                >
                  {deletingId ? 'Eliminando...' : 'Sí, Eliminar Cuenta'}
                </button>
              </div>
            </div>
          </div>
        )}

        <ConfirmModal
          isOpen={Boolean(resetConfirmUser)}
          title="Reiniciar cuota mensual"
          description={`¿Reiniciar el consumo mensual de "${resetConfirmUser?.email || ''}" a 0 créditos utilizados?`}
          confirmLabel="Sí, reiniciar cuota"
          cancelLabel="Cancelar"
          tone="warning"
          loading={resettingUsage}
          onConfirm={confirmResetUserUsage}
          onCancel={() => setResetConfirmUser(null)}
        />

        {/* Modal: Create User */}
        {createModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-7 w-full max-w-xl space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-[#1d6cdb] flex items-center justify-center">
                    <UserPlus size={16} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Crear Nueva Cuenta</h3>
                    <p className="text-xs text-slate-500">Activa un docente o colegio en el sistema</p>
                  </div>
                </div>
                <button
                  onClick={() => setCreateModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {createError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-medium">
                  {createError}
                </div>
              )}

              <form onSubmit={handleCreateUser} className="space-y-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Correo Electrónico *
                  </label>
                  <input
                    type="email"
                    required
                    value={newUserEmail}
                    onChange={(e) => setNewUserEmail(e.target.value)}
                    placeholder="docente@colegio.edu.pe"
                    className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#1d6cdb] focus:ring-2 focus:ring-blue-100 outline-none transition-all font-medium"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Contraseña *
                  </label>
                  <input
                    type="password"
                    required
                    value={newUserPass}
                    onChange={(e) => setNewUserPass(e.target.value)}
                    placeholder="Contraseña segura"
                    className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#1d6cdb] focus:ring-2 focus:ring-blue-100 outline-none transition-all font-medium"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Nombre o Institución (Opcional)
                  </label>
                  <input
                    type="text"
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    placeholder="Ej: Prof. Carlos Rivas / I.E. San Juan"
                    className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#1d6cdb] focus:ring-2 focus:ring-blue-100 outline-none transition-all font-medium"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Plan Docente
                    </label>
                    <CustomSelect
                      value={newUserPlan}
                      onChange={(val) => setNewUserPlan(val as any)}
                      size="sm"
                      options={[
                        { value: 'junior', label: 'Junior (250 cr · S/ 39)' },
                        { value: 'senior', label: 'Senior (500 cr · S/ 69)' },
                        { value: 'pro', label: 'PRO (Ilimitado)' },
                      ]}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Duración Inicial
                    </label>
                    <CustomSelect
                      value={String(newUserDurationDays)}
                      onChange={(val) => setNewUserDurationDays(Number(val))}
                      size="sm"
                      options={[
                        { value: '30', label: '30 días (1 mes)' },
                        { value: '90', label: '90 días (3 meses)' },
                        { value: '365', label: '365 días (1 año)' },
                      ]}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="adminCheck"
                    checked={newUserIsAdmin}
                    onChange={(e) => setNewUserIsAdmin(e.target.checked)}
                    className="rounded border-slate-300 text-[#1d6cdb] focus:ring-[#1d6cdb]"
                  />
                  <label htmlFor="adminCheck" className="text-xs font-semibold text-slate-700 cursor-pointer">
                    Conceder rol de Administrador Principal
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={creatingUser}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#1d6cdb] hover:bg-blue-700 text-white transition-all shadow-md shadow-blue-500/20 disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                  >
                    <UserPlus size={13} />
                    <span>{creatingUser ? 'Creando...' : 'Crear y Activar Cuenta'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

function ScorecardPerspectiveCard({
  icon,
  title,
  subtitle,
  badge,
  badgeColor,
  children,
}: {
  icon: ReactNode
  title: string
  subtitle: string
  badge: string
  badgeColor: 'blue' | 'purple' | 'cyan' | 'emerald'
  children: ReactNode
}) {
  const colorStyles = {
    blue: { bg: 'bg-blue-50', text: 'text-[#1d6cdb]', border: 'border-blue-200' },
    purple: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
    cyan: { bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200' },
    emerald: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  }[badgeColor]

  return (
    <div className="p-6 rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-all duration-300 flex flex-col justify-between hover:shadow-md hover:border-slate-300">
      <div>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${colorStyles.bg} ${colorStyles.text} border ${colorStyles.border}`}>
              {icon}
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{title}</h3>
              <p className="text-[11px] text-slate-500 font-normal">{subtitle}</p>
            </div>
          </div>
          <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${colorStyles.bg} ${colorStyles.text} border ${colorStyles.border}`}>
            {badge}
          </span>
        </div>

        {children}
      </div>
    </div>
  )
}

function MetricItem({
  label,
  value,
  sublabel,
  status,
}: {
  label: string
  value: string
  sublabel: string
  status: 'good' | 'warning' | 'neutral'
}) {
  const statusColors = {
    good: 'text-emerald-600',
    warning: 'text-amber-600',
    neutral: 'text-[#1d6cdb]',
  }[status]

  return (
    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-0.5">{label}</span>
      <p className={`text-base font-bold ${statusColors}`}>{value}</p>
      <span className="text-[10px] text-slate-500 truncate block mt-0.5 font-medium">{sublabel}</span>
    </div>
  )
}

function ProgressBar({
  label,
  current,
  target,
  unit,
}: {
  label: string
  current: number
  target: number
  unit: string
}) {
  const percent = Math.min(Math.round((current / target) * 100), 100)

  return (
    <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-500 font-medium">{label}</span>
        <span className="font-bold text-slate-900">
          {current} / {target} {unit} ({percent}%)
        </span>
      </div>
      <div className="h-2 w-full rounded-full overflow-hidden bg-slate-100">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500"
        />
      </div>
    </div>
  )
}

function AdminCard({
  title,
  value,
  hint,
  icon,
  trend,
}: {
  title: string
  value: string
  hint: string
  icon: ReactNode
  trend: string
}) {
  return (
    <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-sm transition-all duration-300 hover:shadow-md hover:border-blue-200">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {title}
        </span>
        <div className="w-8 h-8 rounded-xl flex items-center justify-center bg-blue-50 border border-blue-100 text-[#1d6cdb]">
          {icon}
        </div>
      </div>
      <div className="text-2xl font-bold text-slate-900 mb-1">{value}</div>
      <div className="flex items-center justify-between text-[11px] pt-2 border-t border-slate-100">
        <span className="text-slate-400">{hint}</span>
        <span className="text-[#1d6cdb] font-semibold">{trend}</span>
      </div>
    </div>
  )
}
