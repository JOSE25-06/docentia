  import React, { useMemo, useState } from 'react'
import DOMPurify from 'dompurify'
import { Shapes, Copy, Check, Download, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'

interface SvgDiagramViewerProps {
  svgContent: string
  title?: string
  className?: string
}

export const SvgDiagramViewer: React.FC<SvgDiagramViewerProps> = ({
  svgContent,
  title = 'Gráfico Pedagógico',
  className = '',
}) => {
  const [copied, setCopied] = useState(false)
  const [downloading, setDownloading] = useState(false)

  // Extraer el código SVG limpio, incluso si viene dentro de bloques markdown ```svg
  const cleanSvg = useMemo(() => {
    if (!svgContent) return ''
    let code = svgContent.trim()
    if (code.startsWith('```')) {
      code = code.replace(/^```[a-z]*\n?/i, '').replace(/```$/g, '').trim()
    }
    const svgMatch = code.match(/<svg[\s\S]*<\/svg>/i)
    return svgMatch ? svgMatch[0] : code
  }, [svgContent])

  // Detección de bloque incompleto durante streaming
  const isIncomplete = useMemo(() => {
    return cleanSvg.includes('<svg') && !cleanSvg.includes('</svg>')
  }, [cleanSvg])

  // Sanitización de seguridad estricta para evitar XSS o scripts maliciosos
  const sanitizedSvg = useMemo(() => {
    if (!cleanSvg || isIncomplete) return ''
    try {
      return DOMPurify.sanitize(cleanSvg, {
        USE_PROFILES: { svg: true, svgFilters: true },
        ADD_TAGS: ['use'],
      })
    } catch (e) {
      console.error('[SvgDiagramViewer] Error al sanitizar SVG:', e)
      return ''
    }
  }, [cleanSvg, isIncomplete])

  const handleCopy = async () => {
    if (!cleanSvg) return
    try {
      await navigator.clipboard.writeText(cleanSvg)
      setCopied(true)
      toast.success('Código SVG copiado.')
      setTimeout(() => setCopied(false), 2000)
    } catch (e) {
      console.warn('Error al copiar al portapapeles:', e)
      toast.error('No se pudo copiar al portapapeles.')
    }
  }

  const handleDownloadPng = async () => {
    if (!sanitizedSvg || downloading) return
    setDownloading(true)
    try {
      const blob = new Blob([sanitizedSvg], { type: 'image/svg+xml;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const img = new Image()

      const viewBoxMatch = sanitizedSvg.match(/viewBox=["'][\d.\-]+\s+[\d.\-]+\s+([\d.]+)\s+([\d.]+)["']/i)
      const widthAttr = sanitizedSvg.match(/\bwidth=["']([\d.]+)(?:px)?["']/i)
      const heightAttr = sanitizedSvg.match(/\bheight=["']([\d.]+)(?:px)?["']/i)
      const parsedW = (viewBoxMatch ? parseFloat(viewBoxMatch[1]) : 0) || (widthAttr ? parseFloat(widthAttr[1]) : 0) || 800
      const parsedH = (viewBoxMatch ? parseFloat(viewBoxMatch[2]) : 0) || (heightAttr ? parseFloat(heightAttr[1]) : 0) || 600

      img.onload = () => {
        const canvas = document.createElement('canvas')
        const scale = 2 // Alta resolución (Retina / Impresión)
        const baseW = img.naturalWidth > 0 ? img.naturalWidth : parsedW
        const baseH = img.naturalHeight > 0 ? img.naturalHeight : parsedH
        canvas.width = Math.round(baseW * scale)
        canvas.height = Math.round(baseH * scale)
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          const pngUrl = canvas.toDataURL('image/png', 1.0)
          const a = document.createElement('a')
          a.href = pngUrl
          a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') || 'grafico'}_grafico.png`
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          toast.success('Gráfico PNG descargado.')
        }
        URL.revokeObjectURL(url)
        setDownloading(false)
      }

      img.onerror = () => {
        URL.revokeObjectURL(url)
        setDownloading(false)
        toast.error('No se pudo exportar el gráfico a PNG.')
      }

      img.src = url
    } catch (err) {
      console.error('Error al descargar PNG:', err)
      toast.error('Error al descargar el gráfico PNG.')
      setDownloading(false)
    }
  }

  if (isIncomplete) {
    return (
      <div className="my-4 p-4 rounded-xl border border-blue-200 bg-blue-50/50 flex items-center gap-3 animate-pulse text-blue-900 text-xs sm:text-sm font-medium">
        <Shapes className="w-5 h-5 text-blue-600 animate-spin" />
        <span>Dibujando representación gráfica pedagógica en tiempo real...</span>
      </div>
    )
  }

  if (!sanitizedSvg) {
    return (
      <div className="my-3 p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-xs flex items-center gap-2">
        <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
        <span>El código gráfico generado no contiene un formato vectorial válido.</span>
      </div>
    )
  }

  return (
    <div className={`my-4 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs transition-all hover:border-blue-300 ${className}`}>
      {/* Barra superior de herramientas pedagógicas */}
      <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-1 rounded bg-blue-100 text-blue-800">
            <Shapes className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs font-bold text-slate-800 truncate tracking-tight">{title}</span>
          <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
            Vectorial Exacto
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            onClick={handleCopy}
            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 rounded-md transition-colors text-[11px] flex items-center gap-1"
            title="Copiar código SVG"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{copied ? 'Copiado' : 'Copiar SVG'}</span>
          </button>

          <button
            onClick={handleDownloadPng}
            disabled={downloading}
            className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-md transition-colors text-[11px] flex items-center gap-1"
            title="Descargar imagen PNG en alta resolución"
          >
            <Download className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden md:inline">{downloading ? 'Descargando...' : 'PNG'}</span>
          </button>
        </div>
      </div>

      {/* Contenedor del Gráfico SVG */}
      <div className="p-4 sm:p-6 bg-white flex items-center justify-center overflow-x-auto min-h-[160px]">
        <div
          className="w-full max-w-xl mx-auto flex items-center justify-center [&>svg]:max-w-full [&>svg]:h-auto [&>svg]:mx-auto select-none"
          dangerouslySetInnerHTML={{ __html: sanitizedSvg }}
        />
      </div>
    </div>
  )
}

export default SvgDiagramViewer

