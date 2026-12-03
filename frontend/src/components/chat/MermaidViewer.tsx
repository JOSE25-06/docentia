import React, { useEffect, useId, useState } from 'react'
import mermaid from 'mermaid'
import DOMPurify from 'dompurify'
import { toast } from 'sonner'
import { GitFork, Copy, Check, Download, AlertCircle } from 'lucide-react'

interface MermaidViewerProps {
  chart: string
  title?: string
  className?: string
}

// Inicializar configuración de Mermaid con tipografía, seguridad strict y estilo limpio pedagógico
try {
  mermaid.initialize({
    startOnLoad: false,
    theme: 'base',
    themeVariables: {
      primaryColor: '#EEF2FF',
      primaryTextColor: '#1E293B',
      primaryBorderColor: '#6366F1',
      lineColor: '#475569',
      secondaryColor: '#F8FAFC',
      tertiaryColor: '#FFFFFF',
      fontFamily: 'Montserrat, system-ui, sans-serif',
      fontSize: '13px',
    },
    securityLevel: 'strict',
  })
} catch (e) {
  console.warn('[MermaidViewer] Error al inicializar mermaid:', e)
}

export const MermaidViewer: React.FC<MermaidViewerProps> = ({
  chart,
  title = 'Organizador Visual',
  className = '',
}) => {
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, '_')
  const elementId = `mermaid_${rawId}`
  const [svgHtml, setSvgHtml] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [downloading, setDownloading] = useState(false)

  // Limpiar el código de bloques markdown
  const cleanChart = React.useMemo(() => {
    if (!chart) return ''
    let code = chart.trim()
    if (code.startsWith('```')) {
      code = code.replace(/^```[a-z]*\n?/i, '').replace(/```$/g, '').trim()
    }
    return code
  }, [chart])

  useEffect(() => {
    let isMounted = true
    if (!cleanChart) {
      setSvgHtml('')
      setError(null)
      return
    }

    // Renderizar diagrama con mermaid
    const renderDiagram = async () => {
      try {
        setError(null)
        const { svg } = await mermaid.render(elementId, cleanChart)
        const safeSvg = DOMPurify.sanitize(svg, {
          USE_PROFILES: { svg: true, svgFilters: true },
          ADD_TAGS: ['use', 'foreignObject'],
          ADD_ATTR: ['dominant-baseline', 'text-anchor', 'requiredExtensions', 'xmlns'],
          FORBID_TAGS: ['script', 'iframe', 'object', 'embed'],
          FORBID_ATTR: ['onerror', 'onload', 'onclick'],
        })
        if (isMounted) {
          setSvgHtml(safeSvg)
        }
      } catch (err: any) {
        if (isMounted) {
          console.warn('[MermaidViewer] Error al renderizar diagrama:', err)
          setError(err?.message || 'Error de sintaxis en el organizador visual.')
          // Limpiar elementos residuales creados por mermaid en caso de fallo
          const el = document.getElementById(elementId)
          if (el) el.remove()
        }
      }
    }

    renderDiagram()

    return () => {
      isMounted = false
    }
  }, [cleanChart, elementId])

  const handleCopy = async () => {
    if (!cleanChart) return
    try {
      await navigator.clipboard.writeText(cleanChart)
      setCopied(true)
      toast.success('Código del organizador visual copiado.')
      setTimeout(() => setCopied(false), 2000)
    } catch (e) {
      console.warn('Error al copiar al portapapeles:', e)
      toast.error('No se pudo copiar al portapapeles.')
    }
  }

  const handleDownloadPng = async () => {
    if (!svgHtml || downloading) return
    setDownloading(true)
    try {
      const blob = new Blob([svgHtml], { type: 'image/svg+xml;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const img = new Image()

      const viewBoxMatch = svgHtml.match(/viewBox=["'][\d.\-]+\s+[\d.\-]+\s+([\d.]+)\s+([\d.]+)["']/i)
      const widthAttr = svgHtml.match(/\bwidth=["']([\d.]+)(?:px)?["']/i)
      const heightAttr = svgHtml.match(/\bheight=["']([\d.]+)(?:px)?["']/i)
      const parsedW = (viewBoxMatch ? parseFloat(viewBoxMatch[1]) : 0) || (widthAttr ? parseFloat(widthAttr[1]) : 0) || 900
      const parsedH = (viewBoxMatch ? parseFloat(viewBoxMatch[2]) : 0) || (heightAttr ? parseFloat(heightAttr[1]) : 0) || 600

      img.onload = () => {
        const canvas = document.createElement('canvas')
        const scale = 2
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
          a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') || 'organizador'}_organizador.png`
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          toast.success('Imagen PNG descargada.')
        }
        URL.revokeObjectURL(url)
        setDownloading(false)
      }

      img.onerror = () => {
        URL.revokeObjectURL(url)
        setDownloading(false)
        toast.error('No se pudo exportar el diagrama a PNG.')
      }

      img.src = url
    } catch (err) {
      console.error('Error al descargar PNG:', err)
      toast.error('Error al generar la imagen PNG.')
      setDownloading(false)
    }
  }

  return (
    <div className={`my-4 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs transition-all hover:border-indigo-300 ${className}`}>
      {/* Barra de herramientas superior */}
      <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-1 rounded bg-indigo-100 text-indigo-800">
            <GitFork className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs font-bold text-slate-800 truncate tracking-tight">{title}</span>
          <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
            Organizador Visual
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            onClick={handleCopy}
            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 rounded-md transition-colors text-[11px] flex items-center gap-1"
            title="Copiar código fuente Mermaid"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{copied ? 'Copiado' : 'Copiar'}</span>
          </button>

          {svgHtml && !error && (
            <button
              onClick={handleDownloadPng}
              disabled={downloading}
              className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-md transition-colors text-[11px] flex items-center gap-1"
              title="Descargar imagen PNG"
            >
              <Download className="w-3.5 h-3.5 text-indigo-600" />
              <span className="hidden md:inline">{downloading ? 'Descargando...' : 'PNG'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Contenedor del Diagrama */}
      <div className="p-4 sm:p-6 bg-white flex items-center justify-center overflow-x-auto min-h-[140px]">
        {error ? (
          <div className="w-full p-4 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            <div className="flex items-center gap-2 font-semibold text-amber-800 mb-1">
              <AlertCircle className="w-4 h-4 text-amber-600" />
              <span>Esquema en estructuración pedagógica</span>
            </div>
            <pre className="mt-2 p-2.5 bg-white/80 rounded border border-amber-200/70 font-mono text-[11px] overflow-x-auto text-slate-700">
              {cleanChart}
            </pre>
          </div>
        ) : svgHtml ? (
          <div
            className="w-full max-w-2xl mx-auto flex items-center justify-center [&>svg]:max-w-full [&>svg]:h-auto [&>svg]:mx-auto select-none"
            dangerouslySetInnerHTML={{ __html: svgHtml }}
          />
        ) : (
          <div className="flex items-center gap-2.5 text-slate-400 text-xs py-4 animate-pulse">
            <GitFork className="w-4 h-4 animate-spin text-indigo-500" />
            <span>Generando organizador visual...</span>
          </div>
        )}
      </div>
    </div>
  )
}

export default MermaidViewer

