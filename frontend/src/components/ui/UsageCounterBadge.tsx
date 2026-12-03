import { useState, useEffect, useCallback } from 'react'
import { api } from '@/lib/api'
import { Zap } from 'lucide-react'
import UpgradeModal from './UpgradeModal'

interface UsageCounterBadgeProps {
  className?: string
  compact?: boolean
}

export default function UsageCounterBadge({
  className = '',
  compact = false,
}: UsageCounterBadgeProps) {
  const [usage, setUsage] = useState<{
    plan: string
    questionsUsed: number
    creditsUsed?: number
    creditsRemaining?: number
    limit: number | null
    isUnlimited?: boolean
    isAdmin?: boolean
  } | null>(null)
  const [modalOpen, setModalOpen] = useState(false)

  const fetchUsage = useCallback(() => {
    api.account.usage()
      .then((data: any) => {
        setUsage({
          plan: data.plan,
          questionsUsed: data.creditsUsed ?? data.questionsUsed ?? 0,
          creditsUsed: data.creditsUsed ?? data.questionsUsed ?? 0,
          creditsRemaining: data.creditsRemaining,
          limit: data.limit,
          isUnlimited: Boolean(data.isUnlimited || data.isAdmin || data.plan === 'pro'),
          isAdmin: Boolean(data.isAdmin),
        })
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    fetchUsage()

    const handleUsageUpdate = (e?: Event) => {
      const customEvt = e as CustomEvent<{ optimisticDecrement?: boolean; increment?: number }>
      if (customEvt?.detail?.optimisticDecrement || customEvt?.detail?.increment) {
        const inc = customEvt?.detail?.increment ?? 1
        setUsage((prev) =>
          prev
            ? {
                ...prev,
                questionsUsed: prev.questionsUsed + inc,
                creditsUsed: (prev.creditsUsed ?? prev.questionsUsed) + inc,
              }
            : prev
        )
      }
      setTimeout(fetchUsage, 400)
    }

    window.addEventListener('skull:usage-updated', handleUsageUpdate)
    window.addEventListener('focus', fetchUsage)

    return () => {
      window.removeEventListener('skull:usage-updated', handleUsageUpdate)
      window.removeEventListener('focus', fetchUsage)
    }
  }, [fetchUsage])

  if (!usage) return null

  const isUnlimited = Boolean(usage.isUnlimited || usage.isAdmin || usage.plan === 'pro')
  const isSenior = usage.plan === 'senior' || isUnlimited
  const used = usage.creditsUsed ?? usage.questionsUsed
  const limit = usage.limit || (isSenior ? 500 : 250)
  const remaining = usage.creditsRemaining ?? Math.max(0, limit - used)
  const approxSessions = Math.max(1, Math.floor(remaining / 3))
  const planTitle = usage.isAdmin ? 'Administrador' : isUnlimited ? 'PRO Ilimitado' : isSenior ? 'Senior' : 'Junior'

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full select-none transition-all hover:bg-blue-100/80 hover:border-blue-300 active:scale-95 cursor-pointer bg-[#EFF6FF] text-[#071739] shadow-2xs border border-blue-200/80 ${className}`}
        title={isUnlimited ? `Plan ${planTitle}: Créditos ilimitados este mes (${used} usados).` : `Plan ${planTitle}: ${remaining} de ${limit} créditos disponibles (~${approxSessions} sesiones completas este mes).`}
      >
        <Zap size={12} className="text-[#1D4ED8] fill-blue-500/20 flex-shrink-0" />
        <span className="text-[11px] sm:text-xs font-medium tracking-tight text-[#071739] flex items-center gap-1">
          {isUnlimited ? (
            <>
              <span className="sm:hidden font-bold text-[#071739]">{compact ? '∞' : '∞ PRO'}</span>
              <span className="hidden sm:inline">
                <strong className="font-bold text-[#071739]">∞</strong> <span className="text-[#1D4ED8] font-semibold">{usage.isAdmin ? 'Admin' : 'Ilimitado'}</span>
              </span>
            </>
          ) : (
            <>
              <span className="sm:hidden font-bold text-[#071739]">{remaining} cr</span>
              <span className="hidden sm:inline flex items-center gap-1">
                <strong className="font-bold text-[#071739]">{remaining}</strong> <span className="text-slate-600 font-medium">créditos</span>
                <span className="text-[10px] text-blue-700 font-bold bg-blue-100/80 px-1.5 py-0.2 rounded-full border border-blue-200/60 ml-0.5">
                  ~{approxSessions} ses
                </span>
              </span>
            </>
          )}
        </span>
      </button>

      <UpgradeModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        usage={{
          plan: usage.plan,
          questionsUsed: used,
          limit: isUnlimited ? null : limit,
          isUnlimited,
          isAdmin: usage.isAdmin,
        }}
      />
    </>
  )
}
