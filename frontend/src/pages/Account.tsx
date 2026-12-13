import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ChevronLeft, LogOut,
  Zap, Clock, Save, Check, KeyRound, Trash2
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

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)

  // Account deletion state
  const [deletePassword, setDeletePassword] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deletingAccount, setDeletingAccount] = useState(false)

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

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentPassword || newPassword.length < 6) {
      toast.error('La nueva contraseña debe tener al menos 6 caracteres.')
      return
    }
    setChangingPassword(true)
    try {
      const res = await api.auth.changePassword({ currentPassword, newPassword })
      toast.success(res.message || 'Contraseña actualizada correctamente.')
      setCurrentPassword('')
      setNewPassword('')
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo actualizar la contraseña.')
    } finally {
      setChangingPassword(false)
    }
  }

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!deletePassword) {
      toast.error('Ingresa tu contraseña para confirmar la eliminación.')
      return
    }
    setDeletingAccount(true)
    try {
      await api.account.deleteAccount(deletePassword)
      toast.success('Tu cuenta ha sido eliminada permanentemente.')
      logout()
      navigate('/login', { replace: true })
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo eliminar la cuenta.')
    } finally {
      setDeletingAccount(false)
    }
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
              <label htmlFor="account-fullname" className="block text-xs font-semibold text-[#071739] mb-1">
                Nombre Completo
              </label>
              <input
                id="account-fullname"
                type="text"
                maxLength={100}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-[#0F172A] placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-600/15 transition-all"
              />
            </div>

            <div>
              <label htmlFor="account-email" className="block text-xs font-semibold text-[#071739] mb-1">
                Correo Electrónico (Identificador de acceso)
              </label>
              <input
                id="account-email"
                type="email"
                value={email}
                readOnly
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-slate-100 text-xs text-slate-500 cursor-not-allowed focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="account-school" className="block text-xs font-semibold text-[#071739] mb-1">
                  Institución Educativa
                </label>
                <input
                  id="account-school"
                  type="text"
                  maxLength={150}
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-[#0F172A] placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-600/15 transition-all"
                />
              </div>
              <div>
                <label htmlFor="account-ugel" className="block text-xs font-semibold text-[#071739] mb-1">
                  DRE / UGEL
                </label>
                <input
                  id="account-ugel"
                  type="text"
                  maxLength={100}
                  value={dreUgel}
                  onChange={(e) => setDreUgel(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-[#0F172A] placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-600/15 transition-all"
                />
              </div>
            </div>

            <div>
              <label htmlFor="account-level" className="block text-xs font-semibold text-[#071739] mb-1">
                Nivel y Área Asignada
              </label>
              <input
                id="account-level"
                type="text"
                maxLength={100}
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

        {/* Security: Password Change & Account Deletion */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-[0_4px_18px_rgba(7,23,57,0.04)] space-y-5"
        >
          <div className="flex items-center gap-2">
            <KeyRound size={15} className="text-[#1D4ED8]" />
            <h3 className="text-xs font-bold text-[#1D4ED8] uppercase tracking-wider">
              Seguridad de la Cuenta
            </h3>
          </div>

          <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label htmlFor="account-curr-pass" className="block text-xs font-semibold text-[#071739] mb-1">
                Contraseña Actual
              </label>
              <input
                id="account-curr-pass"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-[#0F172A] focus:bg-white focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label htmlFor="account-new-pass" className="block text-xs font-semibold text-[#071739] mb-1">
                Nueva Contraseña (mín. 6 caracteres)
              </label>
              <input
                id="account-new-pass"
                type="password"
                required
                minLength={6}
                maxLength={128}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-[#0F172A] focus:bg-white focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={changingPassword}
                className="px-4 py-2 rounded-full text-xs font-bold border border-slate-200 hover:border-[#2563EB] text-[#071739] hover:bg-[#EFF6FF] transition-all cursor-pointer disabled:opacity-50"
              >
                {changingPassword ? 'Actualizando...' : 'Actualizar contraseña'}
              </button>
            </div>
          </form>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <p className="text-xs font-bold text-rose-700">Zona de Peligro</p>
                <p className="text-[11px] text-slate-500">
                  Elimina permanentemente tu cuenta y todo tu historial pedagógico.
                </p>
              </div>
              {!showDeleteConfirm && (
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-xl transition-all cursor-pointer"
                >
                  <Trash2 size={14} />
                  <span>Eliminar cuenta</span>
                </button>
              )}
            </div>

            {showDeleteConfirm && (
              <form onSubmit={handleDeleteAccount} className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 space-y-3">
                <p className="text-xs font-semibold text-rose-800">
                  Esta acción no se puede deshacer. Ingresa tu contraseña para confirmar:
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    required
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Contraseña actual"
                    aria-label="Contraseña para confirmar eliminación de cuenta"
                    className="flex-1 h-9 px-3 rounded-xl border border-rose-200 bg-white text-xs text-[#0F172A] focus:outline-none focus:border-rose-500"
                  />
                  <button
                    type="submit"
                    disabled={deletingAccount}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-all cursor-pointer disabled:opacity-50"
                  >
                    {deletingAccount ? 'Eliminando...' : 'Confirmar eliminación'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeleteConfirm(false)
                      setDeletePassword('')
                    }}
                    className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-white transition-all cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}
          </div>
        </motion.div>
      </main>
    </div>
  )
}
