import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { SafeMarkdown as ReactMarkdown } from '@/components/SafeMarkdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import { ArrowRight, ExternalLink, Loader2, FileText, FileDown, Download } from 'lucide-react'
import { toast } from 'sonner'
import { api, resolveAssetUrl } from '@/lib/api'
import { getAgent } from '@/lib/agents'
import {
  extractDocumentFromMessage,
  downloadWordDoc,
  downloadPdfDoc,
  sanitizePedagogicalBlanks,
  formatMathForPlainExport,
} from '@/lib/exportDoc'
import { remarkHtmlBreaks } from '@/lib/markdownPlugins'
import SvgDiagramViewer from '@/components/chat/SvgDiagramViewer'
import MermaidViewer from '@/components/chat/MermaidViewer'
import ChartRenderer from '@/components/chat/ChartRenderer'
import SkullLogo from '@/components/brand/SkullLogo'

function safeTime(ts?: string): string {
  if (!ts) return ''
  try {
    const d = new Date(ts)
    if (isNaN(d.getTime())) return ''
    return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

function cleanSharedUserText(raw: string): string {
  if (!raw) return ''
  return raw
    .replace(/\[(?:DIRECTIVA|CONTEXTO|REGISTRO)[^\]]*(?:\[[^\[\]]*\][^\]]*)*(?:\]|$)/gi, '')
    .replace(/=== RECURSOS VINCULADOS[\s\S]*?(?:=== FIN DE CARPETA ===|$)/gi, '')
    .replace(/--- DOCUMENTO ADJUNTO[\s\S]*?(?:--- FIN DEL DOCUMENTO ---|$)/gi, '')
    .replace(/--- CONTENIDO EXTRAÍDO[\s\S]*?(?:--- FIN DEL DOCUMENTO ---|$)/gi, '')
    .replace(/\.?\s*Adapta con rigor el nivel cognitivo[\s\S]*?peruano\.?/gi, '')
    .trim()
}

function formatSharedHeadingTitle(raw: string): string {
  const cleaned = cleanSharedUserText(raw)
    .replace(/[\x00-\x1F\x7F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned) return 'Consulta Pedagógica'
  let formatted = formatMathForPlainExport(cleaned, 'docx')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
  // Si algún título legacy vino truncado con "$" sin cerrar (ej. "$x +"), limpiar residuo incompleto
  formatted = formatted
    .replace(/\s*\$[^$]*$/g, (m) => (/[a-zA-Z\\=+*/^_{}]/.test(m) ? '' : m))
    .replace(/[+\-*/=:(,;\\$]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return formatted || cleaned
}

export default function SharedConversation() {
  const { token } = useParams<{ token: string }>()
  const navigate = useNavigate()
  const [data, setData] = useState<{ id: string; agentId: string; title: string; messages: any[]; updatedAt: string } | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!token) {
      setError('Enlace compartido inválido o incompleto.')
      setLoading(false)
      return
    }
    api.conversations.getShared(token)
      .then(setData)
      .catch((e) => setError(e?.message || 'No se pudo cargar la consulta compartida.'))
      .finally(() => setLoading(false))
  }, [token])

  const agent = data ? getAgent(data.agentId) : null

  const handleExportSharedDoc = async (format: 'word' | 'pdf', docTitle: string, docContent: string) => {
    try {
      if (format === 'word') {
        await downloadWordDoc(docTitle, docContent, docTitle)
        toast.success('Documento Word (.docx) descargado.')
      } else {
        await downloadPdfDoc(docTitle, docContent, docTitle)
        toast.success('Documento PDF (.pdf) descargado.')
      }
    } catch (err: any) {
      toast.error(err?.message || `No se pudo generar el archivo ${format.toUpperCase()}.`)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-[#0F172A]">
        <div className="flex flex-col items-center gap-3 bg-white border border-slate-200 rounded-2xl px-6 py-5 shadow-sm">
          <Loader2 className="w-8 h-8 text-[#1D4ED8] animate-spin" />
          <p className="text-xs font-semibold text-slate-600">Cargando consulta pedagógica...</p>
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-[#F8FAFC] text-[#0F172A]">
        <div className="text-center max-w-sm bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <h2 className="text-[#071739] text-sm font-bold mb-1">Enlace no válido</h2>
          <p className="text-xs text-slate-500 mb-5">
            {error || 'Este enlace ha expirado o no existe.'}
          </p>
          <button
            onClick={() => navigate('/dashboard')}
            className="px-4 py-2 rounded-full text-xs font-bold transition-all bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-xs cursor-pointer"
          >
            Ir a Docentia
          </button>
        </div>
      </div>
    )
  }

  const messages = (data.messages || []) as { role: string; content: string; timestamp: string }[]

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A] relative overflow-hidden">
      {/* Header */}
      <header className="h-14 flex items-center justify-between px-4 md:px-8 bg-white border-b border-slate-200 shadow-[0_1px_4px_rgba(7,23,57,0.03)] flex-shrink-0 sticky top-0 z-40">
        <SkullLogo size="sm" light={true} />
        <div className="flex items-center gap-3">
          {agent && (
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full overflow-hidden border border-blue-200 bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
                <FileText size={13} />
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-bold text-[#071739] leading-tight">{agent.name}</p>
                <p className="text-[10px] font-semibold text-[#1D4ED8]">{agent.role}</p>
              </div>
            </div>
          )}
          <div className="w-px h-4 bg-slate-200" />
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200 hover:bg-[#1D4ED8] hover:text-white transition-all cursor-pointer"
          >
            <span>Consultar en Docentia</span>
            <ExternalLink size={12} />
          </button>
        </div>
      </header>

      {/* Conversation */}
      <div className="flex-1 max-w-4xl mx-auto w-full px-4 md:px-8 py-8 relative z-10">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          {/* Title */}
          <div className="mb-6 bg-white p-5 rounded-2xl border border-slate-200 border-l-4 border-l-[#1D4ED8] shadow-[0_4px_18px_rgba(7,23,57,0.04)]">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1D4ED8] block mb-1">
              CONSULTA PEDAGÓGICA COMPARTIDA
            </span>
            <h1 className="text-lg sm:text-xl font-bold text-[#071739]">{formatSharedHeadingTitle(data.title)}</h1>
            {agent && (
              <p className="text-xs font-medium text-slate-600 mt-1">
                Especialista: <span className="text-[#071739] font-semibold">{agent.name}</span> ({agent.role})
              </p>
            )}
          </div>

          {/* Messages */}
          <div className="space-y-4">
            {messages.map((msg, i) => {
              const isUser = msg.role === 'user'
              const displayUserContent = isUser ? cleanSharedUserText(msg.content) : ''
              const extracted = !isUser ? extractDocumentFromMessage(msg.content) : null
              const sharedDoc = extracted?.document || null
              const conversationalText = !isUser
                ? sanitizePedagogicalBlanks(extracted?.conversationalText || '')
                : ''

              return (
                <div key={i} className={`flex gap-2.5 sm:gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                  {!isUser && agent && (
                    <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 mt-1 border border-blue-200 bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center font-bold text-xs">
                      {agent.name[0]}
                    </div>
                  )}
                  <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} ${isUser ? 'max-w-[85%]' : 'w-full max-w-3xl'}`}>
                    {!isUser && (
                      <p className="text-xs font-bold text-[#071739] mb-1 px-1">{agent?.name || 'Docentia IA'}</p>
                    )}
                    <div
                      className={`px-4 py-3.5 text-xs sm:text-sm leading-relaxed w-full ${
                        isUser
                          ? 'bg-[#1D4ED8] border border-[#1D4ED8] text-white rounded-2xl rounded-tr-sm shadow-xs'
                          : 'bg-white border border-slate-200 text-[#0F172A] rounded-2xl rounded-tl-sm shadow-[0_4px_18px_rgba(7,23,57,0.04)]'
                      }`}
                    >
                      {isUser ? (
                        <div className="prose prose-sm max-w-none text-white leading-relaxed font-sans break-words [&_p]:text-white [&_.katex]:text-white">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm, remarkMath]}
                            rehypePlugins={[rehypeKatex]}
                            components={{
                              p: ({ children }) => <p className="mb-1.5 last:mb-0 leading-relaxed text-white whitespace-pre-wrap">{children}</p>,
                            }}
                          >
                            {displayUserContent}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <>
                          {conversationalText && (
                            <div className="prose prose-sm max-w-none text-[#1E293B]">
                              <ReactMarkdown
                                remarkPlugins={[remarkGfm, remarkMath, remarkHtmlBreaks]}
                                rehypePlugins={[rehypeKatex]}
                                components={{
                                  img: ({ src, alt }) => (
                                    <img
                                      src={resolveAssetUrl(src || '')}
                                      alt={alt || 'Recurso pedagógico'}
                                      className="rounded-xl border border-slate-200 max-h-72 object-contain my-2 bg-white"
                                    />
                                  ),
                                  code: ({ inline, className, children, ...props }: any) => {
                                    const match = /language-(\w+)/.exec(className || '')
                                    const lang = match ? match[1].toLowerCase() : ''
                                    const codeContent = String(children).replace(/\n$/, '')
                                    if (!inline && (lang === 'svg' || codeContent.trim().startsWith('<svg'))) {
                                      return <SvgDiagramViewer svgContent={codeContent} />
                                    }
                                    if (!inline && lang === 'mermaid') {
                                      return <MermaidViewer chart={codeContent} />
                                    }
                                    if (!inline && lang === 'chart') {
                                      return <ChartRenderer jsonContent={codeContent} />
                                    }
                                    return (
                                      <code className={`${className || ''} bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200 rounded px-1.5 py-0.5 text-[11px]`} {...props}>
                                        {children}
                                      </code>
                                    )
                                  },
                                }}
                              >
                                {conversationalText}
                              </ReactMarkdown>
                            </div>
                          )}

                          {sharedDoc && (
                            <div className="mt-3 rounded-2xl border border-blue-200/90 bg-[#EFF6FF]/65 p-4 shadow-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-blue-200/70">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-8 h-8 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center flex-shrink-0">
                                    <FileText size={16} />
                                  </div>
                                  <div className="min-w-0">
                                    <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded bg-white border border-blue-200 text-[#1D4ED8]">
                                      {sharedDoc.type}
                                    </span>
                                    <h4 className="text-xs sm:text-sm font-bold text-[#071739] truncate mt-0.5">
                                      {sharedDoc.title}.docx
                                    </h4>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleExportSharedDoc('word', sharedDoc.title, sharedDoc.content)}
                                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white cursor-pointer"
                                  >
                                    <FileDown size={13} />
                                    <span>Word (.docx)</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleExportSharedDoc('pdf', sharedDoc.title, sharedDoc.content)}
                                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                                  >
                                    <Download size={13} />
                                    <span>PDF</span>
                                  </button>
                                </div>
                              </div>

                              <div className="mt-3 bg-white p-4 sm:p-6 rounded-xl text-slate-800 max-h-[540px] overflow-y-auto prose prose-sm max-w-none border border-slate-200">
                                <ReactMarkdown
                                  remarkPlugins={[remarkGfm, remarkMath, remarkHtmlBreaks]}
                                  rehypePlugins={[rehypeKatex]}
                                  components={{
                                    table: ({ children }) => (
                                      <div className="overflow-x-auto my-3 rounded-xl border border-slate-300">
                                        <table className="min-w-full divide-y divide-slate-300 text-xs">{children}</table>
                                      </div>
                                    ),
                                    thead: ({ children }) => <thead className="bg-[#EBF3FA] text-slate-900 font-bold">{children}</thead>,
                                    th: ({ children }) => <th className="px-3 py-2 text-left border border-slate-300 font-bold text-slate-900">{children}</th>,
                                    td: ({ children }) => <td className="px-3 py-2 text-left border border-slate-200 text-slate-800">{children}</td>,
                                    img: ({ src, alt }) => (
                                      <img
                                        src={resolveAssetUrl(src || '')}
                                        alt={alt || 'Recurso pedagógico'}
                                        className="rounded-xl border border-slate-200 max-h-72 object-contain my-2 mx-auto"
                                      />
                                    ),
                                    code: ({ inline, className, children, ...props }: any) => {
                                      const match = /language-(\w+)/.exec(className || '')
                                      const lang = match ? match[1].toLowerCase() : ''
                                      const codeContent = String(children).replace(/\n$/, '')
                                      if (!inline && (lang === 'svg' || codeContent.trim().startsWith('<svg'))) {
                                        return <SvgDiagramViewer svgContent={codeContent} />
                                      }
                                      if (!inline && lang === 'mermaid') {
                                        return <MermaidViewer chart={codeContent} />
                                      }
                                      if (!inline && lang === 'chart') {
                                        return <ChartRenderer jsonContent={codeContent} />
                                      }
                                      return (
                                        <code className={className} {...props}>
                                          {children}
                                        </code>
                                      )
                                    },
                                  }}
                                >
                                  {sanitizePedagogicalBlanks(sharedDoc.content)}
                                </ReactMarkdown>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                    {safeTime(msg.timestamp) && (
                      <p className="text-[10px] text-slate-400 mt-1 px-1">
                        {safeTime(msg.timestamp)}
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {/* CTA footer */}
          <div className="mt-10 py-6 border-t border-slate-200 text-center">
            <p className="text-xs text-slate-600 mb-3">
              ¿Eres docente en Perú? Diseña sesiones, rúbricas formativas y adaptaciones CNEB con Docentia.
            </p>
            <button
              onClick={() => navigate('/dashboard')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-xs transition-all cursor-pointer"
            >
              <span>Comenzar a consultar gratis</span>
              <ArrowRight size={13} />
            </button>
            <p className="text-[10px] mt-4 uppercase tracking-wider text-slate-400">
              Docentia · Inteligencia Artificial para la Formación Docente · Perú 2026
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
