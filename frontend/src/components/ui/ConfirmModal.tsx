import React, { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { AlertTriangle, Info, Trash2, X } from 'lucide-react'

export interface ConfirmModalProps {
  isOpen: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'primary' | 'warning'
  variant?: 'light' | 'dark'
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmModal({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'danger',
  variant = 'light',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onCancel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, loading, onCancel])

  const isDark = variant === 'dark'

  const icon =
    tone === 'danger' ? (
      <Trash2 size={24} className={isDark ? 'text-rose-400' : 'text-rose-600'} />
    ) : tone === 'warning' ? (
      <AlertTriangle size={24} className={isDark ? 'text-amber-300' : 'text-amber-600'} />
    ) : (
      <Info size={24} className={isDark ? 'text-sky-300' : 'text-[#1D4ED8]'} />
    )

  const iconBg = isDark
    ? tone === 'danger'
      ? 'bg-rose-500/15 border-rose-400/35 ring-8 ring-rose-500/10'
      : tone === 'warning'
      ? 'bg-amber-500/15 border-amber-400/35 ring-8 ring-amber-500/10'
      : 'bg-blue-500/15 border-blue-400/35 ring-8 ring-blue-500/10'
    : tone === 'danger'
    ? 'bg-rose-50 border-rose-200 ring-8 ring-rose-50/60'
    : tone === 'warning'
    ? 'bg-amber-50 border-amber-200 ring-8 ring-amber-50/60'
    : 'bg-blue-50 border-blue-200 ring-8 ring-blue-50/60'

  const confirmBtnStyle =
    tone === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-600/25 active:scale-[0.98]'
      : tone === 'warning'
      ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-lg shadow-amber-600/25 active:scale-[0.98]'
      : 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-lg shadow-blue-600/25 active:scale-[0.98]'

  if (!isOpen || typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      <div
        className={`fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-md transition-all ${
          isDark ? 'bg-slate-950/80' : 'bg-slate-950/60'
        }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        onClick={() => !loading && onCancel()}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className={`relative w-full max-w-lg rounded-3xl p-7 sm:p-8 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.35)] border ${
            isDark
              ? 'bg-[#071532]/98 border-blue-400/30 text-white backdrop-blur-xl'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Cerrar"
            className={`absolute top-4 right-4 p-1.5 rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
              isDark
                ? 'text-slate-400 hover:text-white hover:bg-white/10'
                : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
            }`}
          >
            <X size={18} />
          </button>

          {/* Glowing Icon Badge Centered */}
          <div className="flex flex-col items-center text-center">
            <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center flex-shrink-0 transition-transform ${iconBg}`}>
              {icon}
            </div>

            <h3
              id="confirm-modal-title"
              className={`text-base sm:text-lg font-extrabold tracking-tight mt-4 leading-snug ${
                isDark ? 'text-white' : 'text-[#071739]'
              }`}
            >
              {title}
            </h3>

            <p
              className={`text-xs sm:text-sm mt-2 leading-relaxed whitespace-pre-line max-w-sm ${
                isDark ? 'text-slate-300' : 'text-slate-600'
              }`}
            >
              {description}
            </p>
          </div>

          {/* Action Buttons Grid */}
          <div className="grid grid-cols-2 gap-3 mt-6 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className={`h-11 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center ${
                isDark
                  ? 'text-slate-200 bg-white/10 hover:bg-white/15'
                  : 'text-slate-700 bg-slate-100 hover:bg-slate-200/90'
              }`}
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={loading}
              className={`h-11 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center ${confirmBtnStyle}`}
            >
              {loading ? 'Procesando...' : confirmLabel}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  )
}

