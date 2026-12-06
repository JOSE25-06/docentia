import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Folder, FolderCheck, X, FileText, CheckCircle2, AlertCircle, RefreshCw, Sparkles, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

export interface LinkedDoc {
  name: string
  size: number
  type: string
  file: File
  extractedText?: string
  status: 'pending' | 'extracting' | 'ready' | 'error'
  error?: string
}

export interface LinkedFolderState {
  folderName: string
  docs: LinkedDoc[]
  linkedAt: string
}

interface LinkedFolderModalProps {
  isOpen: boolean
  onClose: () => void
  linkedFolder: LinkedFolderState | null
  onLinkFolder: (folderName: string, files: File[]) => void
  onUnlinkFolder: () => void
  onExtractDoc?: (doc: LinkedDoc) => Promise<void>
  activeTemplateName?: string
  onSetDefaultTemplate?: (doc: LinkedDoc) => void
}

export default function LinkedFolderModal({
  isOpen,
  onClose,
  linkedFolder,
  onLinkFolder,
  onUnlinkFolder,
  activeTemplateName,
  onSetDefaultTemplate,
}: LinkedFolderModalProps) {
  const [dragActive, setDragActive] = useState(false)
  const folderInputRef = React.useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || typeof document === 'undefined') return null

  const handlePickDirectoryNative = async () => {
    try {
      if ('showDirectoryPicker' in window) {
        const dirHandle = await (window as any).showDirectoryPicker({ mode: 'read' })
        const folderName = dirHandle.name || 'Carpeta de Recursos'
        const collectedFiles: File[] = []

        const scanDirectory = async (handle: any) => {
          for await (const entry of handle.values()) {
            if (entry.kind === 'file') {
              const file = await entry.getFile()
              const ext = file.name.split('.').pop()?.toLowerCase() || ''
              if (['pdf', 'docx', 'doc', 'txt', 'png', 'jpg', 'jpeg'].includes(ext)) {
                collectedFiles.push(file)
              }
            } else if (entry.kind === 'directory') {
              await scanDirectory(entry)
            }
          }
        }

        await scanDirectory(dirHandle)

        if (collectedFiles.length > 0) {
          onLinkFolder(folderName, collectedFiles)
        } else {
          toast.error('No se encontraron documentos compatibles (.pdf, .docx, .doc, .txt, .jpg, .png) dentro de la carpeta seleccionada.')
        }
      } else {
        folderInputRef.current?.click()
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('Error al seleccionar carpeta:', err)
        folderInputRef.current?.click()
      }
    }
  }

  const handleFolderInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files
    if (!fileList || fileList.length === 0) return

    const files = Array.from(fileList).filter((f) => {
      const ext = f.name.split('.').pop()?.toLowerCase() || ''
      return ['pdf', 'docx', 'doc', 'txt', 'png', 'jpg', 'jpeg'].includes(ext)
    })

    if (files.length > 0) {
      const firstPath = (fileList[0] as any).webkitRelativePath || ''
      const folderName = firstPath ? firstPath.split('/')[0] : 'Carpeta de Materiales'
      onLinkFolder(folderName, files)
    } else {
      toast.error('No se encontraron documentos válidos (.pdf, .docx, .txt, .jpg) en la carpeta seleccionada.')
    }
  }

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  return createPortal(
    <AnimatePresence>
      <div
        onClick={onClose}
        className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-md"
      >
        <motion.div
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="relative w-full max-w-3xl sm:max-w-4xl lg:max-w-5xl bg-white border border-slate-200/90 rounded-3xl shadow-[0_24px_80px_rgba(7,23,57,0.22)] overflow-hidden flex flex-col max-h-[92vh] text-[#0F172A]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-4 px-6 py-4 sm:py-5 border-b border-slate-200 bg-[#F8FAFC] flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8] shadow-2xs">
                <Folder size={20} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[#071739] flex items-center gap-2">
                  Vincular Carpeta de Recursos
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200">
                    Docente Cowork
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Conecta una carpeta local (sesiones, lecturas o fichas) para consultas cruzadas con la IA.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-[#071739] hover:bg-slate-200/70 transition-all cursor-pointer"
              aria-label="Cerrar vincular carpeta"
              title="Cerrar (Esc)"
            >
              <X size={18} />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 overflow-y-auto space-y-5 flex-1 bg-white">
            {linkedFolder ? (
              <div className="space-y-4">
                {/* Active Folder Card */}
                <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-white border border-emerald-200 flex items-center justify-center text-emerald-600 flex-shrink-0">
                      <FolderCheck size={20} />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-[#071739] truncate flex items-center gap-2">
                        {linkedFolder.folderName}
                        <span className="text-xs text-emerald-700 font-semibold">● Vinculada</span>
                      </h4>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {linkedFolder.docs.length} documentos pedagógicos cargados · Vinculada {linkedFolder.linkedAt}
                      </p>
                      <p className="text-xs text-emerald-800 font-medium mt-1.5 flex items-center gap-1.5">
                        <CheckCircle2 size={12} className="text-emerald-600 flex-shrink-0" />
                        <span>Los especialistas pedagógicos analizarán estos materiales para contextualizar tus respuestas.</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={handlePickDirectoryNative}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-[#071739] hover:border-[#2563EB] hover:bg-[#EFF6FF] text-xs font-semibold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    >
                      <RefreshCw size={12} />
                      <span>Cambiar</span>
                    </button>
                    <button
                      onClick={onUnlinkFolder}
                      className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 transition-all cursor-pointer"
                      title="Desvincular carpeta"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Documents List */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Documentos en la carpeta ({linkedFolder.docs.length})
                    </span>
                  </div>

                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {linkedFolder.docs.map((doc, idx) => (
                      <div
                        key={doc.name + idx}
                        className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText size={14} className="text-[#1D4ED8] flex-shrink-0" />
                          <span className="truncate text-[#071739] font-medium max-w-[260px] sm:max-w-md">
                            {doc.name}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            ({formatBytes(doc.size)})
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          {doc.status === 'ready' && onSetDefaultTemplate && doc.extractedText && (
                            <button
                              type="button"
                              onClick={() => onSetDefaultTemplate(doc)}
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-colors cursor-pointer ${
                                activeTemplateName === doc.name
                                  ? 'bg-[#071739] text-white border-[#071739]'
                                  : 'bg-white text-[#1D4ED8] border-blue-200 hover:bg-[#EFF6FF]'
                              }`}
                              title="Usar este archivo como plantilla predeterminada para nuevas sesiones del aula activa"
                            >
                              {activeTemplateName === doc.name ? 'Modelo activo' : 'Fijar modelo'}
                            </button>
                          )}
                          {doc.status === 'ready' && (
                            <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                              <CheckCircle2 size={11} /> Listo
                            </span>
                          )}
                          {doc.status === 'extracting' && (
                            <span className="flex items-center gap-1 text-[10px] font-medium text-[#1D4ED8] bg-[#EFF6FF] px-2 py-0.5 rounded-full border border-blue-200">
                              <RefreshCw size={10} className="animate-spin" /> Leyendo
                            </span>
                          )}
                          {doc.status === 'error' && (
                            <span className="flex items-center gap-1 text-[10px] font-medium text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                              <AlertCircle size={10} /> Error
                            </span>
                          )}
                          {doc.status === 'pending' && (
                            <span className="text-[10px] text-slate-400">Pendiente</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* Empty state: Select folder */
              <div
                onClick={handlePickDirectoryNative}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragActive(true)
                }}
                onDragLeave={() => setDragActive(false)}
                className={`p-8 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                  dragActive
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                    : 'border-blue-300 bg-[#EFF6FF]/40 hover:border-[#1D4ED8] hover:bg-[#EFF6FF]'
                }`}
              >
                <div className="w-14 h-14 rounded-2xl bg-white border border-blue-200 flex items-center justify-center text-[#1D4ED8] mb-3 shadow-2xs">
                  <Folder size={26} />
                </div>
                <h4 className="text-sm font-bold text-[#071739] mb-1">
                  Haz clic para vincular una carpeta de materiales
                </h4>
                <p className="text-xs text-slate-600 max-w-sm mb-4 leading-relaxed">
                  Permite a Docentia IA acceder directamente a tus sesiones, rúbricas y lecturas para brindarte respuestas adaptadas a tu grupo.
                </p>
                <div className="flex items-center gap-2 text-[11px] font-semibold px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-xs">
                  <span>Seleccionar carpeta local</span>
                </div>
              </div>
            )}

            {/* Hidden fallback directory input */}
            <input
              ref={folderInputRef}
              type="file"
              {...({ webkitdirectory: '', directory: '' } as any)}
              multiple
              className="hidden"
              onChange={handleFolderInputChange}
            />
          </div>

          {/* Footer */}
          <div className="px-5 py-3 border-t border-slate-200 bg-[#F8FAFC] flex items-center justify-between text-xs text-slate-500">
            <span>Privacidad garantizada: tus archivos se procesan de manera segura en tu sesión.</span>
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-slate-200/80 hover:bg-slate-200 text-[#071739] font-semibold text-xs transition-all cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  )
}
