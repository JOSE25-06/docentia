import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  MessageSquare,
  Sparkles,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react'
import { api } from '@/lib/api'
import { getAgent } from '@/lib/agents'
import type { Message } from '@/types'

interface LiveVoiceCallModalProps {
  isOpen: boolean
  onClose: () => void
  agent: NonNullable<ReturnType<typeof getAgent>>
  conversationId: string | null
  onSaveVoiceTurn: (userText: string, assistantText: string) => void
  letterhead?: any
  educationalContext?: 'urbano' | 'rural_1' | 'rural_2'
  classroom?: {
    id?: string
    name: string
    grade: string
    section: string
    level: 'inicial' | 'primaria' | 'secundaria'
    shift?: string
    schoolName?: string
    period?: string
    periodId?: string
  }
  teacherName?: string
}

type CallStatus = 'connecting' | 'listening' | 'thinking' | 'speaking' | 'muted'

export default function LiveVoiceCallModal({
  isOpen,
  onClose,
  agent,
  conversationId,
  onSaveVoiceTurn,
  letterhead,
  educationalContext,
  classroom,
  teacherName,
}: LiveVoiceCallModalProps) {
  const [status, setStatus] = useState<CallStatus>('connecting')
  const [callDuration, setCallDuration] = useState(0)
  const [userLiveTranscript, setUserLiveTranscript] = useState('')
  const [lastAssistantText, setLastAssistantText] = useState('')
  const [isMuted, setIsMuted] = useState(false)
  const [isAudioMuted, setIsAudioMuted] = useState(false)
  const [showSubtitles, setShowSubtitles] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const recognitionRef = useRef<any>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null)
  const currentAudioUrlRef = useRef<string | null>(null)
  const conversationHistoryRef = useRef<{ role: 'user' | 'assistant'; content: string }[]>([])
  const isComponentMounted = useRef(true)
  const currentConvIdRef = useRef<string | null>(conversationId || null)
  const statusRef = useRef<CallStatus>('connecting')
  const isMutedRef = useRef(false)
  const isAudioMutedRef = useRef(false)
  const isOpenRef = useRef(isOpen)

  const updateStatus = (next: CallStatus) => {
    statusRef.current = next
    setStatus(next)
  }

  useEffect(() => {
    isOpenRef.current = isOpen
  }, [isOpen])

  useEffect(() => {
    isMutedRef.current = isMuted
  }, [isMuted])

  useEffect(() => {
    isAudioMutedRef.current = isAudioMuted
  }, [isAudioMuted])

  // Sync currentConvIdRef when conversationId or isOpen changes
  useEffect(() => {
    currentConvIdRef.current = conversationId || null
  }, [conversationId, isOpen])

  // Initialize Speech Recognition
  useEffect(() => {
    isComponentMounted.current = true
    if (!isOpen) {
      cleanupCall()
      return
    }

    setCallDuration(0)
    setErrorMessage(null)
    setUserLiveTranscript('')
    setLastAssistantText('')
    conversationHistoryRef.current = []

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

    if (!SpeechRecognition) {
      setErrorMessage(
        'Tu navegador no soporta reconocimiento de voz en vivo. Te recomendamos usar Google Chrome, Microsoft Edge o Safari.'
      )
      setStatus('listening')
      return
    }

    try {
      const rec = new SpeechRecognition()
      rec.continuous = true
      rec.interimResults = true
      rec.lang = 'es-PE'

      rec.onstart = () => {
        setErrorMessage(null)
      }

      rec.onresult = (event: any) => {
        let finalTranscript = ''
        let interimTranscript = ''

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript
          if (event.results[i].isFinal) {
            finalTranscript += transcript
          } else {
            interimTranscript += transcript
          }
        }

        const fullText = (finalTranscript + ' ' + interimTranscript).trim()
        if (fullText) {
          setUserLiveTranscript(fullText)

          // Reset silence timer for automatic voice activity detection
          if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
          silenceTimerRef.current = setTimeout(() => {
            if (fullText.trim().length > 2) {
              handleUserSpoke(fullText)
            }
          }, 1100)
        }
      }

      rec.onerror = (e: any) => {
        console.warn('SpeechRecognition error:', e.error)
        const isAppleDevice = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
        if (e.error === 'not-allowed') {
          if (isAppleDevice) {
            setErrorMessage('Micrófono bloqueado en iOS/Safari. Ve a Ajustes > Safari > Micrófono > Permitir, o toca el icono de ajustes en la barra.')
          } else {
            setErrorMessage('Acceso al micrófono denegado. Haz clic en el ícono de candado en tu navegador para permitir el micrófono.')
          }
        } else if (e.error === 'no-speech') {
          // No speech detected, silently keep listening
        }
      }

      rec.onend = () => {
        // Solo reiniciar reconocimiento si seguimos activamente escuchando
        if (
          isComponentMounted.current &&
          isOpenRef.current &&
          !isMutedRef.current &&
          (statusRef.current === 'listening' || statusRef.current === 'connecting')
        ) {
          try {
            rec.start()
          } catch {
            // Already started or restarting
          }
        }
      }

      recognitionRef.current = rec

      // Request browser audio permission if needed and start recognition
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ audio: true })
          .then((stream) => {
            // Keep permission active and release stream
            stream.getTracks().forEach(track => track.stop())
          })
          .catch(() => {
            const isAppleDevice = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
            if (isAppleDevice) {
              setErrorMessage('Se requiere acceso al micrófono. En iPhone/iPad activa: Ajustes > Safari > Micrófono > Permitir.')
            } else {
              setErrorMessage('Por favor concede permiso de micrófono en tu navegador para hablar.')
            }
          })
      }

      // Simulate connection tone and play greeting
      const connectTimer = setTimeout(() => {
        playWelcomeGreeting()
      }, 700)

      return () => {
        clearTimeout(connectTimer)
        cleanupCall()
      }
    } catch (err) {
      console.error('Recognition init failed:', err)
      setStatus('listening')
    }
  }, [isOpen])

  // Call timer ticker
  useEffect(() => {
    if (!isOpen) return
    const timer = setInterval(() => {
      setCallDuration((d) => d + 1)
    }, 1000)
    return () => clearInterval(timer)
  }, [isOpen])

  const cleanupCall = () => {
    isComponentMounted.current = false
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch {
        // ignore
      }
      recognitionRef.current = null
    }
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }
    if (currentAudioUrlRef.current) {
      URL.revokeObjectURL(currentAudioUrlRef.current)
      currentAudioUrlRef.current = null
    }
  }

  const startListening = () => {
    if (isMutedRef.current || !isOpenRef.current) return
    updateStatus('listening')
    setUserLiveTranscript('')
    if (recognitionRef.current) {
      try {
        recognitionRef.current.start()
      } catch {
        // Already running
      }
    }
  }

  const stopListening = () => {
    if (!recognitionRef.current) return
    try {
      recognitionRef.current.stop()
    } catch {
      // ignore
    }
  }

  // Play Teacher specialist initial voice greeting when call starts
  const playWelcomeGreeting = async () => {
    updateStatus('speaking')
    const agentRoleClean = agent.role.replace(/^Especialista en\s+/i, '')
    const isMale = ['mateo', 'diego', 'carlos', 'andres', 'sebastian', 'rodrigo', 'marco'].includes(agent.id)
    const titlePrefix = isMale ? 'el docente' : 'la docente'
    const welcome = `Estimado colega, le saluda ${titlePrefix} ${agent.name}, especialista en ${agentRoleClean} de Docentia. Le escucho atentamente, ¿en qué sesión de clase, competencia CNEB o instrumento pedagógico necesita apoyo hoy?`
    setLastAssistantText(welcome)
    conversationHistoryRef.current.push({ role: 'assistant', content: welcome })

    await playAssistantSpeech(welcome)
  }

  // Process user speech and send to teacher backend
  const handleUserSpoke = async (spokenText: string) => {
    if (!spokenText.trim() || statusRef.current === 'thinking' || statusRef.current === 'speaking') return

    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
    stopListening()
    updateStatus('thinking')

    const userText = spokenText.trim()
    conversationHistoryRef.current.push({ role: 'user', content: userText })

    try {
      const now = new Date().toISOString()
      const messagesPayload = [
        ...conversationHistoryRef.current.map((m) => ({
          role: m.role,
          content: m.content,
          timestamp: now,
        })),
      ]

      const res = await api.chat.send({
        agentId: agent.id,
        messages: messagesPayload,
        conversationId: currentConvIdRef.current || undefined,
        letterhead: letterhead || undefined,
        educationalContext,
        classroom,
        teacherName,
      })

      if (res?.conversationId && !currentConvIdRef.current) {
        currentConvIdRef.current = res.conversationId
      }

      const assistantReply = typeof res.message === 'string' ? res.message : (res.message as any)?.content || 'Comprendo la consulta pedagógica planteada. Te orientaré de acuerdo al CNEB y las orientaciones del MINEDU.'
      conversationHistoryRef.current.push({ role: 'assistant', content: assistantReply })
      setLastAssistantText(assistantReply)

      // Notify parent to save in chat transcript
      onSaveVoiceTurn(userText, assistantReply)

      // Synthesize and speak response
      await playAssistantSpeech(assistantReply)
    } catch (err: any) {
      console.error('Call AI error:', err)
      const fallbackReply = 'He tomado nota de tu consulta escolar. Por favor, reitérame el punto principal para orientarte con precisión.'
      setLastAssistantText(fallbackReply)
      await playAssistantSpeech(fallbackReply)
    }
  }

  // Synthesize neural speech and play aloud
  const playAssistantSpeech = async (text: string) => {
    updateStatus('speaking')
    setUserLiveTranscript('')

    try {
      // Clean markdown tags for natural speech
      const cleanText = text
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\[(.*?)\]\((.*?)\)/g, '$1')
        .replace(/[>#*_~|]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()

      const audioBlob = await api.chat.tts({ text: cleanText, agentId: agent.id })

      if (currentAudioUrlRef.current) {
        URL.revokeObjectURL(currentAudioUrlRef.current)
      }

      const audioUrl = URL.createObjectURL(audioBlob)
      currentAudioUrlRef.current = audioUrl

      const audio = new Audio(audioUrl)
      audioRef.current = audio
      audio.muted = isAudioMutedRef.current

      audio.onended = () => {
        if (!isComponentMounted.current) return
        if (!isMutedRef.current) startListening()
        else updateStatus('muted')
      }

      audio.onerror = () => {
        if (!isComponentMounted.current) return
        if (!isMutedRef.current) startListening()
        else updateStatus('muted')
      }

      await audio.play()
    } catch (error) {
      console.error('Voice playback error:', error)
      // If TTS fails, wait a short moment and resume listening
      setTimeout(() => {
        if (!isComponentMounted.current) return
        if (!isMutedRef.current) startListening()
        else updateStatus('muted')
      }, 2000)
    }
  }

  const toggleMuteMic = () => {
    if (isMutedRef.current) {
      isMutedRef.current = false
      setIsMuted(false)
      startListening()
    } else {
      isMutedRef.current = true
      setIsMuted(true)
      stopListening()
      updateStatus('muted')
    }
  }

  const toggleMuteSpeaker = () => {
    const next = !isAudioMutedRef.current
    isAudioMutedRef.current = next
    setIsAudioMuted(next)
    if (audioRef.current) {
      audioRef.current.muted = next
    }
  }

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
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

  return createPortal(
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#071739]/60 backdrop-blur-sm"
      >
        <div className="relative w-full max-w-lg rounded-3xl overflow-hidden flex flex-col items-center justify-between p-6 sm:p-8 min-h-[560px] bg-white border border-slate-200 shadow-[0_24px_72px_rgba(7,23,57,0.22)]">
          {/* Header Bar */}
          <div className="w-full flex items-center justify-between z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] border border-blue-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                Consulta por Voz en Vivo
              </span>
            </div>
            <div className="px-3 py-1 rounded-full bg-[#F8FAFC] border border-slate-200 text-[#071739] font-mono font-semibold text-[11px]">
              {formatDuration(callDuration)}
            </div>
          </div>

          {/* Center: Animated Specialist Teacher Avatar & Sound Wave Ripples */}
          <div className="relative flex flex-col items-center justify-center my-auto py-6 z-10">
            {/* Pulsing Ripple Rings when speaking or listening */}
            {(status === 'speaking' || status === 'listening') && (
              <>
                <motion.div
                  initial={{ scale: 0.9, opacity: 0.55 }}
                  animate={{ scale: [1, 1.38, 1.55], opacity: [0.55, 0.2, 0] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
                  className="absolute w-44 h-44 rounded-full"
                  style={{
                    background:
                      status === 'speaking'
                        ? 'radial-gradient(circle, rgba(29,78,216,0.22) 0%, transparent 70%)'
                        : 'radial-gradient(circle, rgba(16,185,129,0.22) 0%, transparent 70%)',
                  }}
                />
                <motion.div
                  initial={{ scale: 0.9, opacity: 0.65 }}
                  animate={{ scale: [1, 1.22, 1.38], opacity: [0.65, 0.25, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut', delay: 0.4 }}
                  className="absolute w-44 h-44 rounded-full"
                  style={{
                    background:
                      status === 'speaking'
                        ? 'radial-gradient(circle, rgba(29,78,216,0.26) 0%, transparent 70%)'
                        : 'radial-gradient(circle, rgba(16,185,129,0.26) 0%, transparent 70%)',
                  }}
                />
              </>
            )}

            {/* Avatar */}
            <div
              className="w-36 h-36 sm:w-40 sm:h-40 rounded-full overflow-hidden relative shadow-lg transition-all duration-500 bg-[#EFF6FF]"
              style={{
                border:
                  status === 'speaking'
                    ? '3px solid #1D4ED8'
                    : status === 'listening'
                    ? '3px solid #10b981'
                    : status === 'thinking'
                    ? '3px solid #2563EB'
                    : '3px solid #CBD5E1',
                boxShadow:
                  status === 'speaking'
                    ? '0 10px 30px rgba(29,78,216,0.22)'
                    : status === 'listening'
                    ? '0 10px 30px rgba(16,185,129,0.22)'
                    : '0 8px 20px rgba(7,23,57,0.10)',
              }}
            >
              <div className="w-full h-full bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
                <Sparkles size={44} />
              </div>
            </div>

            {/* Specialist Name & Status Pill */}
            <div className="mt-4 text-center">
              <h3 className="text-lg font-extrabold text-[#071739] tracking-tight">{agent.name}</h3>
              <p className="text-xs text-[#1D4ED8] font-medium mb-3">{agent.role}</p>

              {/* Status Indicator */}
              <div
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all"
                style={{
                  background:
                    status === 'speaking'
                      ? '#EFF6FF'
                      : status === 'listening'
                      ? '#ECFDF5'
                      : status === 'thinking'
                      ? '#EFF6FF'
                      : '#F8FAFC',
                  border:
                    status === 'speaking'
                      ? '1px solid #BFDBFE'
                      : status === 'listening'
                      ? '1px solid #A7F3D0'
                      : status === 'thinking'
                      ? '1px solid #BFDBFE'
                      : '1px solid #E2E8F0',
                  color:
                    status === 'speaking'
                      ? '#1D4ED8'
                      : status === 'listening'
                      ? '#047857'
                      : status === 'thinking'
                      ? '#1D4ED8'
                      : '#475569',
                }}
              >
                {status === 'speaking' && (
                  <>
                    <div className="flex items-end gap-0.5 h-3">
                      <span className="w-0.5 bg-[#1D4ED8] rounded-full wave-bar" style={{ animationDelay: '0s' }} />
                      <span className="w-0.5 bg-[#1D4ED8] rounded-full wave-bar" style={{ animationDelay: '0.2s' }} />
                      <span className="w-0.5 bg-[#1D4ED8] rounded-full wave-bar" style={{ animationDelay: '0.4s' }} />
                    </div>
                    <span>{agent.name} está hablando...</span>
                  </>
                )}

                {status === 'listening' && (
                  <>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                    <span>Te escucho... habla libremente</span>
                  </>
                )}

                {status === 'thinking' && (
                  <>
                    <RefreshCw size={12} className="animate-spin text-[#1D4ED8]" />
                    <span>Analizando consulta pedagógica...</span>
                  </>
                )}

                {status === 'muted' && <span>Micrófono en silencio</span>}
                {status === 'connecting' && <span>Conectando voz encriptada...</span>}
              </div>
            </div>
          </div>

          {/* Live Subtitles & Transcript Box */}
          {showSubtitles && (
            <div className="w-full p-3.5 rounded-2xl border border-slate-200 bg-[#F8FAFC] text-center mb-6 max-h-28 overflow-y-auto z-10 transition-all">
              {errorMessage ? (
                <div className="flex items-center justify-center gap-2 text-rose-600 text-xs font-medium">
                  <AlertTriangle size={14} />
                  <span>{errorMessage}</span>
                </div>
              ) : userLiveTranscript ? (
                <p className="text-xs text-[#071739] font-medium italic">
                  "{userLiveTranscript}"
                </p>
              ) : lastAssistantText ? (
                <p className="text-xs text-slate-700 font-normal line-clamp-3">
                  {lastAssistantText}
                </p>
              ) : (
                <p className="text-[11px] text-slate-500 font-normal">
                  Habla por tu micrófono para consultar con tu docente especialista...
                </p>
              )}
            </div>
          )}

          {/* Action Control Buttons Bar */}
          <div className="w-full flex items-center justify-center gap-4 sm:gap-5 z-10">
            {/* Mute Mic */}
            <button
              onClick={toggleMuteMic}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all border cursor-pointer ${
                isMuted
                  ? 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                  : 'bg-[#F8FAFC] border-slate-200 text-[#071739] hover:bg-slate-100 hover:border-blue-300'
              }`}
              title={isMuted ? 'Activar micrófono' : 'Silenciar micrófono'}
            >
              {isMuted ? <MicOff size={18} /> : <Mic size={18} />}
            </button>

            {/* Speaker Sound */}
            <button
              onClick={toggleMuteSpeaker}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all border cursor-pointer ${
                isAudioMuted
                  ? 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                  : 'bg-[#F8FAFC] border-slate-200 text-[#071739] hover:bg-slate-100 hover:border-blue-300'
              }`}
              title={isAudioMuted ? 'Activar audio' : 'Silenciar audio del asesor'}
            >
              {isAudioMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>

            {/* Subtitles Toggle */}
            <button
              onClick={() => setShowSubtitles(!showSubtitles)}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all border cursor-pointer ${
                showSubtitles
                  ? 'bg-[#EFF6FF] border-blue-200 text-[#1D4ED8] hover:bg-blue-100'
                  : 'bg-[#F8FAFC] border-slate-200 text-slate-500 hover:bg-slate-100'
              }`}
              title="Mostrar u ocultar subtítulos"
            >
              <MessageSquare size={18} />
            </button>

            {/* End Call (Red Button) */}
            <button
              type="button"
              onClick={onClose}
              className="w-14 h-14 rounded-full flex items-center justify-center transition-all shadow-lg bg-rose-600 hover:bg-rose-700 text-white hover:scale-105 active:scale-95 cursor-pointer"
              aria-label="Finalizar consulta por voz"
              title="Finalizar consulta por voz"
            >
              <PhoneOff size={22} />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body
  )
}
