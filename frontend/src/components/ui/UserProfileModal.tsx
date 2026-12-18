import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  User,
  Zap,
  Clock,
  LogOut,
  Save,
  Check,
  Shield,
  Upload,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { api } from '@/lib/api'

interface UserProfileModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function UserProfileModal({ isOpen, onClose }: UserProfileModalProps) {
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
  const [schoolLogo, setSchoolLogo] = useState<string>('')

  useEffect(() => {
    if (!isOpen) return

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
      const keyLogo = uid ? `skull_school_logo_${uid}` : 'skull_school_logo'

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
        if (p.schoolLogo) setSchoolLogo(p.schoolLogo)
      } else if (user) {
        if (user.name) setFullName(user.name)
        if (user.email) setEmail(user.email)
        if (user.school_name) setSchoolName(user.school_name)
        if (user.ugel) setDreUgel(user.dre ? `${user.ugel} - ${user.dre}` : user.ugel)
        if (user.level) setLevelArea(user.level === 'primaria' ? 'Primaria' : user.level === 'secundaria' ? 'Secundaria' : user.level)
      }
      const savedLogo = uid ? localStorage.getItem(keyLogo) : null
      if (savedLogo) setSchoolLogo(savedLogo)
    } catch {}
  }, [isOpen, user])

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Por favor selecciona un archivo de imagen (PNG o JPG).')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('La insignia no debe superar los 2MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const rawDataUrl = reader.result
        const img = new Image()
        img.onload = () => {
          try {
            const MAX_DIM = 200
            const scale = Math.min(1, MAX_DIM / Math.max(img.width || 1, img.height || 1))
            const targetW = Math.max(1, Math.round(img.width * scale))
            const targetH = Math.max(1, Math.round(img.height * scale))
            const canvas = document.createElement('canvas')
            canvas.width = targetW
            canvas.height = targetH
            const ctx = canvas.getContext('2d')
            if (ctx) {
              ctx.clearRect(0, 0, targetW, targetH)
              ctx.drawImage(img, 0, 0, targetW, targetH)
              const compressed = canvas.toDataURL('image/png')
              setSchoolLogo(compressed)
              toast.success('Insignia optimizada y vinculada correctamente.')
              return
            }
          } catch {}
          setSchoolLogo(rawDataUrl)
          toast.success('Insignia cargada correctamente.')
        }
        img.onerror = () => {
          setSchoolLogo(rawDataUrl)
          toast.success('Insignia cargada correctamente.')
        }
        img.src = rawDataUrl
      }
    }
    reader.readAsDataURL(file)
  }

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || typeof document === 'undefined') return null

  const handleSave = async () => {
    setLoading(true)
    try {
      const profileData = {
        fullName: fullName.trim(),
        email: email.trim(),
        schoolName: schoolName.trim(),
        dreUgel: dreUgel.trim(),
        levelArea: levelArea.trim(),
        schoolLogo: schoolLogo.trim(),
      }
      const uid = user?.id
      const keyProfile = uid ? `skull_teacher_profile_${uid}` : 'skull_teacher_profile'
      const keyLogo = uid ? `skull_school_logo_${uid}` : 'skull_school_logo'
      const keyLetterhead = uid ? `skull_letterhead_${uid}` : 'skull_letterhead'

      localStorage.setItem(keyProfile, JSON.stringify(profileData))
      if (schoolLogo) {
        localStorage.setItem(keyLogo, schoolLogo)
      } else {
        localStorage.removeItem(keyLogo)
      }
      // También guardar en letterhead institucional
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
      letterhead.schoolLogo = schoolLogo
      localStorage.setItem(keyLetterhead, JSON.stringify(letterhead))

      updateUser({
        name: fullName.trim(),
        school_name: schoolName.trim(),
      })

      window.dispatchEvent(new CustomEvent('skull:profile-updated'))
      window.dispatchEvent(new CustomEvent('skull:letterhead-updated'))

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

      toast.success('Perfil docente guardado correctamente.')
      setSavedSuccess(true)
      setTimeout(() => {
        setSavedSuccess(false)
        onClose()
      }, 900)
    } catch (err: any) {
      toast.error(err?.message || 'Error al guardar el perfil')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    logout()
    onClose()
    navigate('/login')
  }

  const isUnlimited = usageData.isUnlimited
  const limit = usageData.limit ?? 250
  const used = usageData.questionsThisMonth
  const available = usageData.creditsRemaining ?? Math.max(0, limit - used)
  const percentUsed = isUnlimited ? 100 : Math.min(100, Math.round((used / limit) * 100))

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.15 }}
          className="relative w-full max-w-2xl sm:max-w-3xl bg-white rounded-3xl shadow-[0_24px_80px_rgba(7,23,57,0.22)] border border-slate-200 overflow-hidden z-10 flex flex-col max-h-[92vh] text-[#0F172A]"
        >
          {/* Header */}
          <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-200 flex items-center justify-between bg-[#F8FAFC]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8] flex items-center justify-center">
                <User size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#071739] leading-tight">
                  Mi Perfil y Membresía
                </h3>
                <p className="text-xs text-slate-500">
                  Estado de cuenta, créditos y datos institucionales
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-[#071739] hover:bg-slate-200/70 transition-colors cursor-pointer"
              aria-label="Cerrar perfil de usuario"
              title="Cerrar (Esc)"
            >
              <X size={18} />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 sm:p-6 overflow-y-auto space-y-6 bg-white">
            {/* Usage Card */}
            <div className="rounded-2xl border border-blue-200 bg-[#EFF6FF]/65 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#1D4ED8] text-white flex items-center justify-center shadow-2xs">
                    <Zap size={14} className="fill-white" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#071739]">
                      Saldo de Créditos
                    </h4>
                    <p className="text-[11px] text-slate-600 font-medium">
                      {usageData.plan}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#1D4ED8] bg-white px-2.5 py-1 rounded-full border border-blue-200">
                  {isUnlimited ? '∞ Ilimitado' : `${available} créditos disponibles`}
                </span>
              </div>

              {/* Progress bar */}
              <div>
                <div className="w-full h-2 rounded-full bg-white border border-blue-200 overflow-hidden">
                  <div
                    className="h-full bg-[#1D4ED8] rounded-full transition-all duration-500"
                    style={{ width: `${percentUsed}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 mt-1.5">
                  <span>{used} créditos consumidos</span>
                  <span>{isUnlimited ? 'Sin límite mensual' : `Límite mensual: ${limit} créditos`}</span>
                </div>
              </div>

              {/* Reset Note */}
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-1">
                <Clock size={12} className="text-[#1D4ED8]" />
                <span>Se renueva automáticamente el primer día de cada mes.</span>
              </div>
            </div>

            {/* Teacher Details Form */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold text-[#1D4ED8] uppercase tracking-wider">
                Datos del Docente
              </h4>

              <div className="space-y-3">
                <div>
                  <label htmlFor="modal-profile-name" className="block text-xs font-semibold text-[#071739] mb-1">
                    Nombre Completo
                  </label>
                  <input
                    id="modal-profile-name"
                    type="text"
                    maxLength={100}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ej. Prof. Valentino"
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-[#0F172A] placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-600/15 transition-all"
                  />
                </div>

                <div>
                  <label htmlFor="modal-profile-email" className="block text-xs font-semibold text-[#071739] mb-1">
                    Correo Electrónico (Identificador de acceso)
                  </label>
                  <input
                    id="modal-profile-email"
                    type="email"
                    value={email}
                    readOnly
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-slate-100 text-xs text-slate-500 cursor-not-allowed focus:outline-none"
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
                      placeholder="I.E. Alfonso Ugarte"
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
                      placeholder="UGEL 03 - Lima"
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
                    placeholder="Secundaria - Matemática"
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-[#0F172A] placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-600/15 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#071739] mb-1.5">
                    Escudo o Insignia de la I.E. (Word y PDF oficial)
                  </label>
                  {schoolLogo ? (
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-3.5 p-3 rounded-2xl bg-[#F8FAFC] border border-blue-200">
                      <div className="w-14 h-14 rounded-xl bg-white border border-slate-200 p-1 flex items-center justify-center overflow-hidden shadow-2xs flex-shrink-0">
                        <img src={schoolLogo} alt="Insignia I.E." className="max-w-full max-h-full object-contain" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-[#071739] truncate">Insignia Oficial Vinculada</p>
                        <p className="text-[11px] text-slate-500">Se incluirá en el membrete oficial de tus sesiones, fichas y carpetas pedagógicas.</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <label className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-[#071739] hover:bg-slate-50 cursor-pointer transition-all shadow-2xs">
                          Cambiar
                          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoUpload} className="hidden" />
                        </label>
                        <button
                          type="button"
                          onClick={() => setSchoolLogo('')}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                          title="Eliminar insignia"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center p-4 rounded-2xl border-2 border-dashed border-slate-200 hover:border-blue-400 bg-[#F8FAFC] hover:bg-blue-50/40 cursor-pointer transition-all group">
                      <div className="w-9 h-9 rounded-xl bg-white text-[#1D4ED8] flex items-center justify-center shadow-2xs mb-1.5 group-hover:scale-105 transition-transform border border-blue-100">
                        <Upload size={16} />
                      </div>
                      <span className="text-xs font-bold text-[#071739]">Subir Escudo o Insignia Institucional</span>
                      <span className="text-[11px] text-slate-400 mt-0.5">PNG o JPG (máx. 2MB). Se colocará en el encabezado oficial de Word y PDF.</span>
                      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoUpload} className="hidden" />
                    </label>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between bg-[#F8FAFC]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 px-2.5 py-1.5 rounded-xl transition-all cursor-pointer"
              >
                <LogOut size={14} />
                <span>Cerrar sesión</span>
              </button>

              {user?.isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    navigate('/portal-interno')
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE] text-xs font-semibold transition-all border border-blue-200 cursor-pointer"
                  title="Ir al Panel de Control de Administrador"
                >
                  <Shield size={13} className="text-[#1D4ED8]" />
                  <span>Panel Admin</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={loading}
                className="px-4 py-2 rounded-full text-xs font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                {savedSuccess ? (
                  <>
                    <Check size={14} />
                    <span>¡Guardado!</span>
                  </>
                ) : (
                  <>
                    <Save size={14} />
                    <span>Guardar cambios</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  )
}
