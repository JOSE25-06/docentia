import React, { useState, useRef, useEffect, useId } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, Check, Search } from 'lucide-react'

export interface CustomSelectOption {
  value: string
  label: string
  subtitle?: string
  icon?: React.ReactNode
}

export interface CustomSelectProps {
  value: string
  onChange: (value: string) => void
  options: Array<string | CustomSelectOption>
  placeholder?: string
  disabled?: boolean
  className?: string
  triggerClassName?: string
  dropdownClassName?: string
  size?: 'sm' | 'md' | 'lg'
  searchable?: boolean
  searchPlaceholder?: string
  ariaLabel?: string
}

export default function CustomSelect({
  value,
  onChange,
  options,
  placeholder = 'Selecciona una opción...',
  disabled = false,
  className = '',
  triggerClassName = '',
  dropdownClassName = '',
  size = 'md',
  searchable = false,
  searchPlaceholder = 'Buscar opción...',
  ariaLabel,
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const listboxId = useId()

  // Normaliza las opciones ya sea string[] o CustomSelectOption[]
  const normalizedOptions: CustomSelectOption[] = options.map((opt) => {
    if (typeof opt === 'string') {
      return { value: opt, label: opt }
    }
    return opt
  })

  // Opción activa seleccionada
  const selectedOption = normalizedOptions.find((opt) => opt.value === value)

  // Filtrado si es searchable
  const filteredOptions = normalizedOptions.filter((opt) => {
    if (!searchTerm.trim()) return true
    const term = searchTerm.toLowerCase()
    return (
      opt.label.toLowerCase().includes(term) ||
      (opt.subtitle && opt.subtitle.toLowerCase().includes(term))
    )
  })

  // Cerrar al hacer clic/tap fuera
  useEffect(() => {
    if (!isOpen) return
    const handleClickOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
        setSearchTerm('')
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
        setSearchTerm('')
      }
    }
    document.addEventListener('pointerdown', handleClickOutside, true)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside, true)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  // Focus en el buscador al abrir si es searchable
  useEffect(() => {
    if (isOpen && searchable && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 50)
    }
  }, [isOpen, searchable])

  const sizeClasses =
    size === 'sm'
      ? 'h-8 px-2.5 text-[11px] rounded-lg'
      : size === 'lg'
      ? 'h-11 px-3.5 text-sm rounded-xl'
      : 'h-10 px-3 text-xs rounded-xl'

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Botón Disparador */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            setIsOpen(!isOpen)
            if (isOpen) setSearchTerm('')
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel || placeholder}
        className={`w-full flex items-center justify-between gap-2 bg-white border text-left transition-all cursor-pointer font-medium select-none disabled:opacity-50 disabled:cursor-not-allowed ${sizeClasses} ${
          isOpen
            ? 'border-[#1D4ED8] ring-2 ring-blue-500/15 shadow-xs'
            : 'border-slate-200 hover:border-slate-300 hover:bg-[#F8FAFC]'
        } ${selectedOption ? 'text-[#0F172A]' : 'text-slate-400'} ${triggerClassName}`}
      >
        <span className="flex items-center gap-2 truncate">
          {selectedOption?.icon && <span className="flex-shrink-0">{selectedOption.icon}</span>}
          <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        </span>

        <ChevronDown
          size={14}
          className={`text-slate-400 flex-shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[#1D4ED8]' : ''
          }`}
        />
      </button>

      {/* Menú Desplegable Flotante Elegante */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id={listboxId}
            role="listbox"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 2, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute left-0 top-full mt-1.5 z-50 min-w-full w-max max-w-[min(92vw,520px)] bg-white/98 backdrop-blur-md rounded-2xl border border-slate-200 shadow-[0_12px_36px_rgba(7,23,57,0.12)] p-1.5 overflow-hidden text-[#0F172A] ${dropdownClassName}`}
          >
            {/* Buscador interno opcional */}
            {searchable && (
              <div className="relative px-2 pt-1 pb-2 border-b border-slate-100 mb-1">
                <Search size={13} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full h-8 pl-8 pr-2.5 rounded-lg text-xs bg-[#F8FAFC] border border-slate-200 text-[#0F172A] placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#1D4ED8] transition-all"
                />
              </div>
            )}

            {/* Lista de Opciones */}
            <div className="max-h-56 overflow-y-auto space-y-0.5 pr-0.5">
              {filteredOptions.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-400">
                  No se encontraron opciones
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(opt.value)
                        setIsOpen(false)
                        setSearchTerm('')
                      }}
                      title={opt.label}
                      className={`w-full px-3 py-2 text-xs rounded-xl font-medium text-left flex items-center justify-between gap-2 transition-all cursor-pointer select-none ${
                        isSelected
                          ? 'bg-[#EFF6FF] text-[#1D4ED8] font-bold shadow-2xs'
                          : 'hover:bg-[#F8FAFC] hover:text-[#1D4ED8] text-slate-700'
                      }`}
                    >
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        {opt.icon && <span className="flex-shrink-0 mt-0.5">{opt.icon}</span>}
                        <div className="min-w-0 flex-1">
                          <div className="whitespace-normal break-words leading-snug">{opt.label}</div>
                          {opt.subtitle && (
                            <div className="text-[10px] text-slate-400 font-normal whitespace-normal break-words mt-0.5">
                              {opt.subtitle}
                            </div>
                          )}
                        </div>
                      </div>

                      {isSelected && (
                        <div className="w-4 h-4 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                          <Check size={11} className="text-[#1D4ED8]" strokeWidth={3} />
                        </div>
                      )}
                    </button>
                  )
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

