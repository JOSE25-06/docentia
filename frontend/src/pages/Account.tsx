import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ChevronLeft, LogOut,
  Zap, Clock, Save, Check
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { api } from '@/lib/api'
import SkullLogo from '@/components/brand/SkullLogo'

export default function Account() {
  const { user, logout, updateUser } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [savedSuccess, setSavedSuccess] = useState(false)

  // Usage info from backend
  const [usageData, setUsageData] = useState<{
    questionsThisMonth: number
    creditsRemaining?: number
    limit: number | null
    plan: string
    isUnlimited: boolean
  }>({
    questionsThisMonth: 0,
    limit: 250,
    plan: 'Plan Docente Junior (250 Créditos)',
    isUnlimited: false,
  })

  // Form fields
  const [fullName, setFullName] = useState(user?.name || '')
  const [email, setEmail] = useState(user?.email || '')
  const [schoolName, setSchoolName] = useState(user?.school_name || '')
  const [dreUgel, setDreUgel] = useState(user?.ugel ? (user.dre ? `${user.ugel} - ${user.dre}` : user.ugel) : '')
  const [levelArea, setLevelArea] = useState(user?.level === 'primaria' ? 'Primaria' : user?.level === 'secundaria' ? 'Secundaria' : '')

  useEffect(() => {
    api.account.usage()
      .then((res: any) => {
        if (res) {
          const isUnlimited = Boolean(res.isUnlimited || res.isAdmin || res.plan === 'pro')
          const isSenior = res.plan === 'senior'
          const planLabel = isUnlimited
            ? (res.isAdmin ? 'Administrador · Acceso Ilimitado' : 'Plan Docente PRO (Ilimitado)')
            : isSenior
            ? 'Plan Docente Senior (500 Créditos)'
            : 'Plan Docente Junior (250 Créditos)'
          setUsageData({
            questionsThisMonth: res.creditsUsed ?? res.questionsUsed ?? 0,
            creditsRemaining: res.creditsRemaining,
            limit: isUnlimited ? null : (res.limit || (isSenior ? 500 : 250)),
            plan: planLabel,
            isUnlimited,
          })
        }
      })
      .catch(() => {})

    try {
      const uid = user?.id
      const keyProfile = uid ? `skull_teacher_profile_${uid}` : 'skull_teacher_profile'
      const stored = uid ? localStorage.getItem(keyProfile) : null
      if (stored) {
        const p = JSON.parse(stored)
        if (p.fullName) setFullName(p.fullName)
        else if (user?.name) setFullName(user.name)
        if (p.email) setEmail(p.email)
        else if (user?.email) setEmail(user.email)
        if (p.schoolName) setSchoolName(p.schoolName)
        else if (user?.school_name) setSchoolName(user.school_name)
        if (p.dreUgel) setDreUgel(p.dreUgel)
        if (p.levelArea) setLevelArea(p.levelArea)
      } else if (user) {
        if (user.name) setFullName(user.name)
        if (user.email) setEmail(user.email)
        if (user.school_name) setSchoolName(user.school_name)
        if (user.ugel) setDreUgel(user.dre ? `${user.ugel} - ${user.dre}` : user.ugel)
        if (user.level) setLevelArea(user.level === 'primaria' ? 'Primaria' : user.level === 'secundaria' ? 'Secundaria' : user.level)
      }
    } catch {}
  }, [user])

  const handleSave = async () => {
    setLoading(true)
    try {
      const profileData = {
        fullName: fullName.trim(),
        email: email.trim(),
        schoolName: schoolName.trim(),
        dreUgel: dreUgel.trim(),
        levelArea: levelArea.trim(),
      }
      const uid = user?.id
      const keyProfile = uid ? `skull_teacher_profile_${uid}` : 'skull_teacher_profile'
      const keyLetterhead = uid ? `skull_letterhead_${uid}` : 'skull_letterhead'

      localStorage.setItem(keyProfile, JSON.stringify(profileData))
      let letterhead: Record<string, any> = {}
      try {
        const rawLetterhead = localStorage.getItem(keyLetterhead)
        if (rawLetterhead) {
          const parsed = JSON.parse(rawLetterhead)
          if (parsed && typeof parsed === 'object') letterhead = parsed
        }
      } catch {
        letterhead = {}
      }
      letterhead.schoolName = schoolName.trim()
      letterhead.firmName = schoolName.trim()
      letterhead.attorneyName = fullName.trim()
      letterhead.teacherName = fullName.trim()
      letterhead.dreUgel = dreUgel.trim()
      letterhead.levelArea = levelArea.trim()
      localStorage.setItem(keyLetterhead, JSON.stringify(letterhead))

      updateUser({
        name: fullName.trim(),
        school_name: schoolName.trim(),
      })

      window.dispatchEvent(new CustomEvent('skull:profile-updated'))

      try {
        const currentWs = await api.account.getWorkspace().catch(() => ({ data: {} }))
        await api.account.saveWorkspace({
          ...(currentWs?.data && typeof currentWs.data === 'object' ? currentWs.data : {}),
          teacherProfile: profileData,
          letterhead,
        })
      } catch {
        // Local persistence still succeeded
      }

      setSavedSuccess(true)
      toast.success('Perfil docente y membrete escolar actualizados.')
      setTimeout(() => setSavedSuccess(false), 2500)
    } catch (err: any) {
      toast.error(err?.message || 'Error al guardar cambios')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const isUnlimited = usageData.isUnlimited
  const limit = usageData.limit ?? 250
  const used = usageData.questionsThisMonth
  const available = usageData.creditsRemaining ?? Math.max(0, limit - used)
  const percentUsed = isUnlimited ? 100 : Math.min(100, Math.round((used / limit) * 100))

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A] relative overflow-hidden">
      {/* Header */}
      <header className="h-14 flex items-center justify-between px-4 sm:px-8 bg-white border-b border-slate-200 sticky top-0 z-40 shadow-[0_1px_4px_rgba(7,23,57,0.03)]">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-[#071739] hover:bg-[#EFF6FF] border border-slate-200 hover:border-[#2563EB] transition-all cursor-pointer"
          >
            <ChevronLeft size={16} className="text-[#1D4ED8]" />
            <span>Volver al Workspace</span>
          </button>
        </div>
        <div className="flex items-center gap-3">
          <SkullLogo size="sm" light={true} />
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-2xl w-full mx-auto p-4 sm:p-8 space-y-6 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <h1 className="text-xl font-bold text-[#071739] tracking-tight">Mi Perfil y Membresía</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Estado de cuenta, créditos y datos institucionales
          </p>
        </motion.div>

        {/* Usage Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-[0_4px_18px_rgba(7,23,57,0.04)] space-y-4"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center shadow-2xs">
                <Zap size={16} className="fill-white" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#071739]">Saldo de Créditos</h3>
                <p className="text-xs text-slate-500">{usageData.plan}</p>
              </div>
            </div>
            <span className="text-xs font-bold text-[#1D4ED8] bg-[#EFF6FF] px-3 py-1 rounded-full border border-blue-200">
              {isUnlimited ? '∞ Ilimitado' : `${available} créditos disponibles`}
            </span>
          </div>

          <div>
            <div className="w-full h-2 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
              <div
                className="h-full bg-[#1D4ED8] rounded-full transition-all duration-500"
                style={{ width: `${percentUsed}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mt-2">
              <span>{used} créditos consumidos</span>
              <span>{isUnlimited ? 'Sin límite mensual' : `Límite mensual: ${limit} créditos`}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-500 pt-1">
            <Clock size={13} className="text-[#1D4ED8]" />
            <span>Se renueva automáticamente el primer día de cada mes.</span>
          </div>
        </motion.div>

        {/* Teacher Details Form */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-[0_4px_18px_rgba(7,23,57,0.04)] space-y-4"
        >
          <h3 className="text-xs font-bold text-[#1D4ED8] uppercase tracking-wider">
            Datos del Docente
          </h3>

          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#071739] mb-1">
                Nombre Completo
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-[#0F172A] placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-600/15 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#071739] mb-1">
                Correo Electrónico
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-[#0F172A] placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-600/15 transition-all"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#071739] mb-1">
                  Institución Educativa
                </label>
                <input
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-[#0F172A] placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-600/15 transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#071739] mb-1">
                  DRE / UGEL
                </label>
                <input
                  type="text"
                  value={dreUgel}
                  onChange={(e) => setDreUgel(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-[#0F172A] placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-600/15 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#071739] mb-1">
                Nivel y Área Asignada
              </label>
              <input
                type="text"
                value={levelArea}
                onChange={(e) => setLevelArea(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-[#0F172A] placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-600/15 transition-all"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-xl transition-all cursor-pointer"
            >
              <LogOut size={14} />
              <span>Cerrar sesión</span>
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={loading}
              className="px-4 py-2 rounded-full text-xs font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
            >
              {savedSuccess ? (
                <>
                  <Check size={14} className="text-white" />
                  <span>¡Cambios Guardados!</span>
                </>
              ) : (
                <>
                  <Save size={14} />
                  <span>Guardar cambios</span>
                </>
              )}
            </button>
          </div>
        </motion.div>
      </main>
    </div>
  )
}
