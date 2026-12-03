import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowRight,
  BookOpen,
  Calculator,
  ClipboardCheck,
  Compass,
  Cpu,
  Eye,
  EyeOff,
  FlaskConical,
  Globe2,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  Palette,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { api } from '@/lib/api'
import { DocentiaLogo, DocentiaSymbol } from '@/components/brand/SkullLogo'
import {
  BottomGradient,
  BoxReveal,
  Input,
  Label,
  OrbitIconConfig,
  TechOrbitDisplay,
} from '@/components/ui/modern-animated-sign-in'

interface SubjectMedallionProps {
  icon: React.ReactNode
  label: string
}

function SubjectOrbitMedallion({ icon, label }: SubjectMedallionProps) {
  return (
    <div
      title={label}
      aria-label={label}
      className="group flex items-center justify-center w-14 h-14 rounded-full backdrop-blur-md bg-[#091c42]/90 border border-blue-400/30 shadow-[0_10px_28px_rgba(2,8,24,0.7)] text-slate-200 hover:text-white hover:border-blue-400/70 hover:bg-[#0e2658] transition-all duration-300 hover:scale-110 select-none"
    >
      {icon}
    </div>
  )
}

const SCHOOL_SUBJECT_ORBITS: OrbitIconConfig[] = [
  // Órbita interior — Áreas nucleares CNEB
  {
    component: () => (
      <SubjectOrbitMedallion
        icon={<Calculator size={22} strokeWidth={1.65} className="text-sky-300" />}
        label="Matemática"
      />
    ),
    radius: 145,
    duration: 24,
    delay: 0,
    path: true,
  },
  {
    component: () => (
      <SubjectOrbitMedallion
        icon={<BookOpen size={22} strokeWidth={1.65} className="text-blue-300" />}
        label="Comunicación"
      />
    ),
    radius: 145,
    duration: 24,
    delay: 6,
    path: false,
  },
  {
    component: () => (
      <SubjectOrbitMedallion
        icon={<FlaskConical size={22} strokeWidth={1.65} className="text-slate-100" />}
        label="Ciencia y Tecnología"
      />
    ),
    radius: 145,
    duration: 24,
    delay: 12,
    path: false,
  },
  {
    component: () => (
      <SubjectOrbitMedallion
        icon={<GraduationCap size={22} strokeWidth={1.65} className="text-sky-200" />}
        label="Primaria"
      />
    ),
    radius: 145,
    duration: 24,
    delay: 18,
    path: false,
  },

  // Órbita exterior — Áreas complementarias y gestión curricular
  {
    component: () => (
      <SubjectOrbitMedallion
        icon={<Globe2 size={22} strokeWidth={1.65} className="text-blue-200" />}
        label="Ciencias Sociales"
      />
    ),
    radius: 252,
    duration: 36,
    delay: 0,
    reverse: true,
    path: true,
  },
  {
    component: () => (
      <SubjectOrbitMedallion
        icon={<Cpu size={22} strokeWidth={1.65} className="text-slate-200" />}
        label="Computación e Innovación"
      />
    ),
    radius: 252,
    duration: 36,
    delay: 7.2,
    reverse: true,
    path: false,
  },
  {
    component: () => (
      <SubjectOrbitMedallion
        icon={<Palette size={22} strokeWidth={1.65} className="text-sky-300" />}
        label="Arte y Cultura"
      />
    ),
    radius: 252,
    duration: 36,
    delay: 14.4,
    reverse: true,
    path: false,
  },
  {
    component: () => (
      <SubjectOrbitMedallion
        icon={<Compass size={22} strokeWidth={1.65} className="text-blue-300" />}
        label="Tutoría y Orientación"
      />
    ),
    radius: 252,
    duration: 36,
    delay: 21.6,
    reverse: true,
    path: false,
  },
  {
    component: () => (
      <SubjectOrbitMedallion
        icon={<ClipboardCheck size={22} strokeWidth={1.65} className="text-slate-100" />}
        label="Evaluación RVM 094"
      />
    ),
    radius: 252,
    duration: 36,
    delay: 28.8,
    reverse: true,
    path: false,
  },
]

export default function Login() {
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState(() => searchParams.get('email') || '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [demoLoading, setDemoLoading] = useState(false)
  const [error, setError] = useState('')
  const [recoveryOpen, setRecoveryOpen] = useState(false)

  const { login } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    document.title = 'Docentia | Ingreso Docente · Plataforma Pedagógica'
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await api.auth.login({ email, password })
      login(res.token, res.user)
      toast.success(`Bienvenido a Docentia, ${res.user.name || res.user.email}`)
      navigate('/dashboard')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al conectar con el servidor'
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleDemoAccess = async () => {
    setError('')
    setDemoLoading(true)
    try {
      const res = await api.auth.demoLogin()
      login(res.token, res.user)
      toast.success('¡Bienvenido al Modo Exploración de Docentia!')
      navigate('/dashboard')
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar el modo de exploración en este momento.'
      setError(msg)
      toast.error(msg)
    } finally {
      setDemoLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full relative overflow-x-hidden overflow-y-auto bg-gradient-to-br from-[#05122b] via-[#071739] to-[#0b2354] text-white flex items-center justify-center px-4 py-6 sm:px-8 lg:px-12 xl:px-16 select-none">
      {/* Subtle Neural Mesh Background & Ambient Auroras */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-48 -left-32 w-[520px] h-[520px] rounded-full bg-blue-600/15 blur-[130px]" />
        <div className="absolute -bottom-48 -right-24 w-[560px] h-[560px] rounded-full bg-indigo-500/15 blur-[140px]" />
        <div className="absolute top-1/2 left-1/3 -translate-y-1/2 w-[420px] h-[420px] rounded-full bg-cyan-500/10 blur-[120px]" />

        {/* Constellation Neural SVG - Top Right */}
        <svg
          className="absolute top-0 right-0 w-[440px] h-[340px] opacity-20 text-blue-400"
          viewBox="0 0 440 340"
          fill="none"
        >
          <path
            d="M210 20L290 65L380 35L420 120L340 165L255 110L210 20ZM290 65L255 110M340 165L415 245L310 265L255 110M380 35L340 165M290 65L420 120"
            stroke="currentColor"
            strokeWidth="1"
          />
          {[
            [210, 20],
            [290, 65],
            [380, 35],
            [420, 120],
            [340, 165],
            [255, 110],
            [415, 245],
            [310, 265],
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="3" fill="currentColor" />
          ))}
        </svg>

        {/* Constellation Neural SVG - Bottom Left */}
        <svg
          className="absolute bottom-0 left-0 w-[420px] h-[320px] opacity-20 text-blue-400"
          viewBox="0 0 420 320"
          fill="none"
        >
          <path
            d="M15 290L85 235L175 280L245 215L140 160L45 190L15 290ZM85 235L140 160M175 280L85 235M45 190L85 235M140 160L60 95L15 140"
            stroke="currentColor"
            strokeWidth="1"
          />
          {[
            [15, 290],
            [85, 235],
            [175, 280],
            [245, 215],
            [140, 160],
            [45, 190],
            [60, 95],
            [15, 140],
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="3" fill="currentColor" />
          ))}
        </svg>
      </div>

      {/* Main Split Container */}
      <div className="relative z-10 w-full max-w-[1320px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 xl:gap-14 items-center min-w-0">
        {/* Left Orbital Showcase (Desktop - Deep Trust Navy) */}
        <motion.div
          initial={{ opacity: 1, x: 0 }}
          animate={{ opacity: 1, x: 0 }}
          className="hidden lg:flex lg:col-span-7 min-w-0 flex-col items-center justify-center"
        >
          <TechOrbitDisplay
            iconsArray={SCHOOL_SUBJECT_ORBITS}
            className="h-[580px] xl:h-[640px] max-w-[660px]"
            centerNode={
              <motion.div
                animate={{ scale: [1, 1.035, 1] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                className="relative flex flex-col items-center justify-center w-32 h-32 rounded-full bg-gradient-to-b from-[#0d2454] to-[#06132e] border border-blue-400/50 shadow-[0_0_70px_rgba(59,130,246,0.45)]"
              >
                <div className="absolute inset-0 rounded-full bg-blue-500/15 blur-md" />
                <SkullCenterBadge />
              </motion.div>
            }
          />
        </motion.div>

        {/* Right Sign-In Column (Minimalist Editorial Pure White Card) */}
        <motion.div
          initial={{ opacity: 1, y: 0 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-5 min-w-0 flex flex-col items-center lg:items-end w-full"
        >
          <div className="w-full max-w-[460px] rounded-3xl bg-white border border-white/80 shadow-[0_28px_80px_rgba(2,10,30,0.42)] p-6 sm:p-9 flex flex-col items-center min-w-0 text-[#0F172A]">
            {/* Docentia Brand Logo (Navy & Royal Blue on Crisp White) */}
            <BoxReveal boxColor="#1d4ed8" duration={0.35} className="mb-6">
              <DocentiaLogo
                size="lg"
                light={true}
                showSubtitle={true}
                subtitle="PLATAFORMA PEDAGÓGICA"
                onClick={() => navigate('/login')}
              />
            </BoxReveal>

            {/* Headings */}
            <div className="text-center mb-6 flex flex-col items-center">
              <BoxReveal boxColor="#1d4ed8" duration={0.4}>
                <h2 className="text-2xl font-extrabold text-[#071739] tracking-tight">
                  Ingreso Docente
                </h2>
              </BoxReveal>
              <BoxReveal boxColor="#1d4ed8" duration={0.45}>
                <p className="text-xs sm:text-[13px] text-slate-500 mt-1.5 font-medium">
                  Tu espacio para inspirar, guiar y transformar
                </p>
              </BoxReveal>
            </div>

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="w-full min-w-0 space-y-4">
              <div className="space-y-1.5 min-w-0">
                <Label htmlFor="docentia-email">Correo Electrónico</Label>
                <div className="relative w-full min-w-0">
                  <Mail
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none z-10"
                  />
                  <Input
                    id="docentia-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="docente@colegio.edu.pe"
                    required
                    autoFocus
                    className="pl-10 text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1.5 min-w-0">
                <Label htmlFor="docentia-password">Contraseña</Label>
                <div className="relative w-full min-w-0">
                  <Lock
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none z-10"
                  />
                  <Input
                    id="docentia-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="pl-10 pr-10 text-xs sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#1D4ED8] transition-colors cursor-pointer z-10"
                  >
                    {showPassword ? <Eye size={15} /> : <EyeOff size={15} />}
                  </button>
                </div>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-xs p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold"
                >
                  {error}
                </motion.div>
              )}

              {/* Primary Solid Cobalt Button */}
              <button
                type="submit"
                disabled={loading}
                className="relative group/btn w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs uppercase tracking-[0.08em] font-bold shadow-[0_8px_24px_rgba(29,78,216,0.28)] hover:shadow-[0_12px_28px_rgba(29,78,216,0.36)] active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer mt-2 text-center"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <span>INGRESAR A LA PLATAFORMA</span>
                    <ArrowRight size={14} className="group-hover/btn:translate-x-0.5 transition-transform flex-shrink-0" />
                  </>
                )}
              </button>

              {/* Direct Exploration / Demo Access Button */}
              <button
                type="button"
                disabled={demoLoading || loading}
                onClick={handleDemoAccess}
                className="relative group/btn w-full min-h-[42px] py-2 px-4 rounded-xl text-xs font-bold bg-[#EFF6FF] hover:bg-blue-100/90 text-[#1D4ED8] active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer border border-blue-200 disabled:opacity-50 text-center"
              >
                {demoLoading && (
                  <div className="w-4 h-4 border-2 border-[#1D4ED8]/30 border-t-[#1D4ED8] rounded-full animate-spin flex-shrink-0" />
                )}
                <span>
                  {demoLoading
                    ? 'Iniciando entorno...'
                    : 'Acceso Directo (Modo Exploración)'}
                </span>
                {!demoLoading && (
                  <ArrowRight size={13} className="text-[#1D4ED8] group-hover/btn:translate-x-0.5 transition-transform flex-shrink-0" />
                )}
              </button>
            </form>

            {/* Password change / recovery link */}
            <div className="mt-5 text-center text-xs text-slate-500">
              <span>¿Deseas cambiar tu contraseña? </span>
              <button
                type="button"
                onClick={() => setRecoveryOpen(true)}
                className="text-[#1D4ED8] hover:text-[#1E40AF] font-semibold hover:underline cursor-pointer transition-colors"
              >
                Actualizar aquí
              </button>
            </div>

            {/* Educational Standard Strip */}
            <div className="mt-5 pt-4 border-t border-slate-100 w-full flex items-center justify-center gap-2 text-[11px] font-semibold text-slate-500">
              <BookOpen size={13} className="text-[#1D4ED8]" />
              <span>Alineado al CNEB y RVM 094-2020 MINEDU</span>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-4 w-full max-w-[460px] text-center text-[11px] text-blue-200/75 flex items-center justify-center gap-1.5">
            <span>© 2026 DOCENTIA · Perú</span>
          </div>
        </motion.div>
      </div>

      {/* Modal informativo para cambio / recuperación de contraseña */}
      <AnimatePresence>
        {recoveryOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setRecoveryOpen(false)}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 p-7 shadow-2xl text-[#0F172A] space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] border border-blue-200 flex items-center justify-center text-[#1D4ED8]">
                    <KeyRound size={17} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#071739]">
                      Actualización de Credenciales
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Soporte institucional Docentia
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRecoveryOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                Por seguridad de tus sesiones y rúbricas académicas, las claves institucionales se gestionan junto a tu coordinación académica o soporte directo de Docentia.
              </p>

              <div className="rounded-xl bg-[#EFF6FF] border border-blue-200/80 p-3.5 text-xs space-y-1.5 text-slate-700">
                <p className="font-bold text-[#071739]">¿Deseas explorar la plataforma ahora?</p>
                <p className="text-[11px] text-slate-600">
                  Usa el botón <strong className="text-[#1D4ED8]">Acceso Directo (Modo Exploración)</strong> para probar todas las áreas curriculares CNEB sin esperar activación.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRecoveryOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRecoveryOpen(false)
                    handleDemoAccess()
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white cursor-pointer flex items-center gap-1.5 shadow-sm"
                >
                  <span>Entrar al Modo Exploración</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function SkullCenterBadge() {
  return (
    <div className="relative flex flex-col items-center justify-center gap-1">
      <DocentiaSymbol size={52} light={false} />
      <span className="text-[10px] font-bold tracking-[0.16em] uppercase text-sky-300">
        Docentia
      </span>
    </div>
  )
}
