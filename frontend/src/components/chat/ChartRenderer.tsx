import React, { useMemo, useRef, useState } from 'react'
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts'
import { BarChart3, Copy, Check, Download, AlertCircle } from 'lucide-react'

interface ChartPayload {
  type?: 'bar' | 'pie' | 'line'
  title?: string
  xAxis?: string
  yAxis?: string
  data: Array<{ label: string; value: number; [key: string]: any }>
}

interface ChartRendererProps {
  jsonContent: string
  title?: string
  className?: string
}

const PALETTE = ['#1E3A8A', '#0284C7', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16']

export const ChartRenderer: React.FC<ChartRendererProps> = ({
  jsonContent,
  title: initialTitle,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const [copied, setCopied] = useState(false)
  const [downloading, setDownloading] = useState(false)

  // Parsear el JSON seguro
  const parsedData = useMemo<ChartPayload | null>(() => {
    if (!jsonContent) return null
    let str = jsonContent.trim()
    if (str.startsWith('```')) {
      str = str.replace(/^```[a-z]*\n?/i, '').replace(/```$/g, '').trim()
    }
    try {
      const obj = JSON.parse(str)
      if (obj && Array.isArray(obj.data) && obj.data.length > 0) {
        return obj as ChartPayload
      }
    } catch {
      // Puede ser un JSON incompleto mientras se transmite por streaming
    }
    return null
  }, [jsonContent])

  const chartTitle = parsedData?.title || initialTitle || 'Gráfico Estadístico'
  const chartType = parsedData?.type || 'bar'

  const handleCopyData = async () => {
    if (!parsedData) return
    try {
      await navigator.clipboard.writeText(JSON.stringify(parsedData, null, 2))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (e) {
      console.warn('Error al copiar datos:', e)
    }
  }

  const handleDownloadPng = async () => {
    if (!containerRef.current || downloading) return
    setDownloading(true)
    try {
      // Capturar el elemento <svg> generado por Recharts en el DOM
      const svgNode = containerRef.current.querySelector('svg')
      if (!svgNode) {
        setDownloading(false)
        return
      }

      const serializer = new XMLSerializer()
      let svgString = serializer.serializeToString(svgNode)
      if (!svgString.match(/^<svg[^>]+xmlns="http\:\/\/www\.w3\.org\/2000\/svg"/)) {
        svgString = svgString.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"')
      }

      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const img = new Image()

      img.onload = () => {
        const canvas = document.createElement('canvas')
        const scale = 2
        canvas.width = (img.width || 800) * scale
        canvas.height = (img.height || 500) * scale
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          const pngUrl = canvas.toDataURL('image/png', 1.0)
          const a = document.createElement('a')
          a.href = pngUrl
          a.download = `${chartTitle.toLowerCase().replace(/\s+/g, '_')}_estadistica.png`
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
        }
        URL.revokeObjectURL(url)
        setDownloading(false)
      }

      img.onerror = () => {
        URL.revokeObjectURL(url)
        setDownloading(false)
      }

      img.src = url
    } catch (err) {
      console.error('Error al exportar gráfico a PNG:', err)
      setDownloading(false)
    }
  }

  if (!parsedData) {
    return (
      <div className="my-4 p-4 rounded-xl border border-blue-200 bg-blue-50/50 flex items-center gap-3 animate-pulse text-blue-900 text-xs sm:text-sm font-medium">
        <BarChart3 className="w-5 h-5 text-blue-600 animate-spin" />
        <span>Estructurando tabla de datos estadísticos...</span>
      </div>
    )
  }

  return (
    <div className={`my-4 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs transition-all hover:border-emerald-300 ${className}`}>
      {/* Barra de herramientas superior */}
      <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-1 rounded bg-emerald-100 text-emerald-800">
            <BarChart3 className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs font-bold text-slate-800 truncate tracking-tight">{chartTitle}</span>
          <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
            Estadística CNEB
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            onClick={handleCopyData}
            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 rounded-md transition-colors text-[11px] flex items-center gap-1"
            title="Copiar datos JSON"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{copied ? 'Copiado' : 'Datos'}</span>
          </button>

          <button
            onClick={handleDownloadPng}
            disabled={downloading}
            className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors text-[11px] flex items-center gap-1"
            title="Descargar imagen PNG"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" />
            <span className="hidden md:inline">{downloading ? 'Descargando...' : 'PNG'}</span>
          </button>
        </div>
      </div>

      {/* Contenedor del Gráfico Interactivo de Recharts */}
      <div ref={containerRef} className="p-4 sm:p-6 bg-white min-h-[300px] flex items-center justify-center">
        <div className="w-full h-64 sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'pie' ? (
              <PieChart>
                <Pie
                  data={parsedData.data}
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  innerRadius={30}
                  paddingAngle={3}
                  dataKey="value"
                  nameKey="label"
                  label={({ name, percent }: any) => `${name || ''} (${((percent || 0) * 100).toFixed(0)}%)`}
                >
                  {parsedData.data.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={PALETTE[index % PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: any) => [`${val} estudiantes / casos`, 'Frecuencia']}
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
              </PieChart>
            ) : chartType === 'line' ? (
              <LineChart data={parsedData.data} margin={{ top: 10, right: 20, left: -10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} interval={0} angle={-15} textAnchor="end" />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }} />
                <Line type="monotone" dataKey="value" stroke="#1E3A8A" strokeWidth={2.5} dot={{ r: 4, fill: '#0284C7' }} />
              </LineChart>
            ) : (
              <BarChart data={parsedData.data} margin={{ top: 10, right: 20, left: -10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} interval={0} angle={-15} textAnchor="end" />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }} />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {parsedData.data.map((_, index) => (
                    <Cell key={`bar-${index}`} fill={PALETTE[index % PALETTE.length]} />
                  ))}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}

export default ChartRenderer
