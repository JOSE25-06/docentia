import {
  AlignmentType,
  BorderStyle,
  convertMillimetersToTwip,
  Document,
  Footer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
} from 'docx'
import { jsPDF } from 'jspdf'
import { patchPdfSafeText } from './pdfSafeText'

/* ───────────────────────────── Tipos (V2 compatible + V3 enriquecido) ───────────────────────────── */

export interface SessionPasoV3 {
  titulo: string
  minutos: number
  docente: string
  estudiantes: string
  preguntas_guia?: string[]
  producto?: string
}

export interface SessionMomentoV2 {
  duracion_min: number
  procesos_pedagogicos: string[]
  actividades_docente_estudiante: string[]
  recursos?: string[]
  pasos?: SessionPasoV3[]
}

export interface FichaActividadV3 {
  titulo: string
  tipo?: string
  consigna: string
  items?: string[]
  clave_docente?: string[]
  lineas_respuesta?: number
}

export interface FichaEstudianteV3 {
  titulo: string
  proposito?: string
  lectura?: { titulo?: string; texto: string } | null
  marco_conceptual?: string
  ejemplo_resuelto?: string
  actividades: FichaActividadV3[]
  autoevaluacion?: string[]
}

export interface StructuredSessionV2 {
  nivel: 'Inicial' | 'Primaria' | 'Secundaria'
  datos_informativos: {
    titulo: string
    institucion?: string
    docente?: string
    area: string
    grado_seccion: string
    fecha?: string
    duracion_total_min: number
  }
  proposito_aprendizaje: {
    competencia_cneb: string
    capacidades: string[]
    desempeno_oficial_cneb: string
    desempeno_precisado: string
    criterios_evaluacion: string[]
    evidencia_aprendizaje: string
    enfoque_transversal: string
    valor_actitud?: string
    campo_tematico?: string
    instrumento_evaluacion?: string
  }
  situacion_significativa?: string
  preguntas_retadoras?: string[]
  competencias_transversales?: Array<{ competencia: string; capacidad?: string; criterio?: string }>
  materiales?: { estudiante?: string[]; docente?: string[] }
  secuencia_didactica: {
    inicio: SessionMomentoV2
    desarrollo: SessionMomentoV2
    cierre: SessionMomentoV2
  }
  ficha_estudiante?: FichaEstudianteV3 | null
  lista_cotejo: Array<{
    criterio: string
    inicio_b?: string
    proceso_a?: string
    logrado?: string
  }>
  rubrica?: Array<{ criterio: string; AD: string; A: string; B: string; C: string }>
  atencion_diversidad?: { dua?: string[]; apoyo?: string; extension?: string }
  retroalimentacion?: string[]
  tarea_extension?: string
  reflexion_docente?: string[]
  observaciones_docente?: string
}

/* ───────────────────────────── Temas por nivel ───────────────────────────── */

const LEVEL_THEMES = {
  Inicial: { primary: 'D97706', light: 'FEF3C7', rgb: [217, 119, 6] as [number, number, number], lightRgb: [254, 243, 199] as [number, number, number] },
  Primaria: { primary: '0F766E', light: 'CCFBF1', rgb: [15, 118, 110] as [number, number, number], lightRgb: [204, 251, 241] as [number, number, number] },
  Secundaria: { primary: '1E3A5F', light: 'EBF3FA', rgb: [30, 58, 95] as [number, number, number], lightRgb: [235, 243, 250] as [number, number, number] },
} as const

const FONT_NAME = 'Arial'
const USABLE_DXA = Math.floor(convertMillimetersToTwip(170))
const BORDER_COLOR = 'CBD5E1'

const MOMENT_LABELS: Array<['inicio' | 'desarrollo' | 'cierre', string]> = [
  ['inicio', 'INICIO'],
  ['desarrollo', 'DESARROLLO'],
  ['cierre', 'CIERRE'],
]

export function extractStructuredSessionV2(rawText: string): StructuredSessionV2 | null {
  if (!rawText || typeof rawText !== 'string') return null
  const cleaned = rawText
    .replace(/^```(?:document|json)?\s*/gim, '')
    .replace(/```\s*$/gim, '')
    .trim()
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const obj = JSON.parse(cleaned.slice(start, end + 1))
    if (
      obj?.datos_informativos &&
      obj?.proposito_aprendizaje &&
      obj?.secuencia_didactica?.inicio &&
      obj?.secuencia_didactica?.desarrollo &&
      obj?.secuencia_didactica?.cierre
    ) {
      return obj as StructuredSessionV2
    }
    return null
  } catch {
    return null
  }
}

const hasText = (s?: string | null) => Boolean(s && s.trim())
const list = (a?: string[] | null) => (Array.isArray(a) ? a.filter((x) => hasText(x)) : [])

/** Filas de pasos; si el documento es V2 (sin pasos) se sintetiza una fila por actividad. */
function momentRows(m: SessionMomentoV2): Array<{ titulo: string; minutos?: number; docente: string; estudiantes: string; preguntas: string[]; producto?: string }> {
  if (m.pasos && m.pasos.length > 0) {
    return m.pasos.map((p) => ({
      titulo: p.titulo,
      minutos: p.minutos,
      docente: p.docente,
      estudiantes: p.estudiantes,
      preguntas: list(p.preguntas_guia),
      producto: p.producto,
    }))
  }
  return list(m.actividades_docente_estudiante).map((a) => ({ titulo: '', docente: a, estudiantes: '', preguntas: [] }))
}

/* ───────────────────────────── Vista previa Markdown (chat) ───────────────────────────── */

export function structuredSessionToPreviewMarkdown(s: StructuredSessionV2): string {
  const d = s.datos_informativos
  const p = s.proposito_aprendizaje
  const seq = s.secuencia_didactica
  const L: string[] = []
  const esc = (t: string) => String(t || '').replace(/\|/g, '/').replace(/\r?\n/g, ' ')

  L.push(`# SESIÓN DE APRENDIZAJE: ${d.titulo}`)
  L.push(`**Nivel:** ${s.nivel} · **Área:** ${d.area} · **Grado/Sección:** ${d.grado_seccion} · **Duración:** ${d.duracion_total_min} min`)
  L.push('')
  L.push('## I. DATOS INFORMATIVOS')
  L.push('| Campo | Detalle |')
  L.push('|---|---|')
  if (d.institucion) L.push(`| **Institución Educativa** | ${esc(d.institucion)} |`)
  if (d.docente) L.push(`| **Docente** | ${esc(d.docente)} |`)
  L.push(`| **Área Curricular** | ${esc(d.area)} |`)
  L.push(`| **Grado y Sección** | ${esc(d.grado_seccion)} |`)
  L.push(`| **Duración Total** | ${d.duracion_total_min} minutos |`)
  L.push('')
  L.push('## II. PROPÓSITO DE APRENDIZAJE (CNEB)')
  L.push(`- **Competencia CNEB:** ${p.competencia_cneb}`)
  if (p.capacidades?.length) L.push(`- **Capacidades:** ${p.capacidades.join('; ')}`)
  if (p.desempeno_oficial_cneb) L.push(`- **Desempeño oficial (CNEB):** ${p.desempeno_oficial_cneb}`)
  if (p.desempeno_precisado) L.push(`- **Desempeño precisado:** ${p.desempeno_precisado}`)
  if (list(p.criterios_evaluacion).length) L.push(`- **Criterios de evaluación:** ${list(p.criterios_evaluacion).join('; ')}`)
  if (p.evidencia_aprendizaje) L.push(`- **Evidencia:** ${p.evidencia_aprendizaje}`)
  if (p.enfoque_transversal) L.push(`- **Enfoque transversal:** ${p.enfoque_transversal}`)
  L.push('')
  if (s.situacion_significativa) {
    L.push('## III. SITUACIÓN SIGNIFICATIVA')
    L.push(`> ${s.situacion_significativa}`)
    if (list(s.preguntas_retadoras).length) {
      L.push('')
      L.push('**Preguntas retadoras:**')
      list(s.preguntas_retadoras).forEach((q, i) => L.push(`${i + 1}. ${q}`))
    }
    L.push('')
  }
  L.push('## IV. SECUENCIA DIDÁCTICA')
  for (const [key, label] of MOMENT_LABELS) {
    const m = seq[key]
    L.push('')
    L.push(`### ${label} (${m.duracion_min} min)`)
    if (list(m.procesos_pedagogicos).length) L.push(`*Procesos pedagógicos:* ${list(m.procesos_pedagogicos).join(' → ')}`)
    L.push('')
    const rows = momentRows(m)
    if (m.pasos && m.pasos.length > 0) {
      L.push('| Min | Paso | Docente | Estudiantes |')
      L.push('|:---:|---|---|---|')
      for (const r of rows) {
        const q = r.preguntas.length ? `<br>*Preguntas:* ${r.preguntas.map(esc).join(' · ')}` : ''
        L.push(`| ${r.minutos ?? ''} | **${esc(r.titulo)}** | ${esc(r.docente)}${q} | ${esc(r.estudiantes)}${r.producto ? `<br>*Producto:* ${esc(r.producto)}` : ''} |`)
      }
    } else {
      rows.forEach((r) => L.push(`- ${r.docente}`))
    }
  }

  const mats = s.materiales
  if (list(mats?.estudiante).length || list(mats?.docente).length) {
    L.push('')
    L.push('## V. MATERIALES Y RECURSOS')
    if (list(mats?.docente).length) L.push(`- **Docente:** ${list(mats?.docente).join('; ')}`)
    if (list(mats?.estudiante).length) L.push(`- **Estudiante:** ${list(mats?.estudiante).join('; ')}`)
  }

  const dua = s.atencion_diversidad
  if (dua && (list(dua.dua).length || dua.apoyo || dua.extension)) {
    L.push('')
    L.push('## VI. ATENCIÓN A LA DIVERSIDAD (DUA)')
    list(dua.dua).forEach((x) => L.push(`- ${x}`))
    if (dua.apoyo) L.push(`- **Apoyo:** ${dua.apoyo}`)
    if (dua.extension) L.push(`- **Extensión:** ${dua.extension}`)
  }
  if (hasText(s.tarea_extension)) {
    L.push('')
    L.push(`**Tarea / extensión:** ${s.tarea_extension}`)
  }

  const f = s.ficha_estudiante
  if (f && f.actividades?.length) {
    L.push('')
    L.push('---')
    L.push(`## ANEXO 1: FICHA DEL ESTUDIANTE — ${f.titulo}`)
    if (f.proposito) L.push(`**Propósito:** ${f.proposito}`)
    if (f.lectura?.texto) {
      L.push('')
      L.push(`> **${f.lectura.titulo || 'Lectura'}**`)
      L.push(`> ${f.lectura.texto.replace(/\n+/g, '\n> ')}`)
    }
    if (f.marco_conceptual) L.push(`\n**Aprendo algo nuevo:** ${f.marco_conceptual}`)
    if (f.ejemplo_resuelto) L.push(`\n**Ejemplo resuelto:** ${f.ejemplo_resuelto}`)
    f.actividades.forEach((a, i) => {
      L.push('')
      L.push(`### ${a.titulo || `Actividad ${i + 1}`}`)
      if (a.consigna) L.push(a.consigna)
      list(a.items).forEach((it, k) => L.push(`${k + 1}. ${it}`))
    })
    const withKey = f.actividades.filter((a) => list(a.clave_docente).length)
    if (withKey.length) {
      L.push('')
      L.push('### Clave docente (respuestas esperadas)')
      withKey.forEach((a) => L.push(`- **${a.titulo}:** ${list(a.clave_docente).map((c, k) => `${k + 1}) ${c}`).join(' · ')}`))
    }
  }

  if (s.lista_cotejo?.length || s.rubrica?.length) {
    L.push('')
    L.push('---')
    L.push('## ANEXO 2: INSTRUMENTO DE EVALUACIÓN (R.V.M. N.° 094-2020-MINEDU)')
    if (s.lista_cotejo?.length) {
      L.push('| N.° | Criterio de evaluación | En inicio | En proceso | Logrado |')
      L.push('|:---:|---|:---:|:---:|:---:|')
      s.lista_cotejo.forEach((c, i) => L.push(`| ${i + 1} | ${esc(c.criterio)} | ☐ | ☐ | ☐ |`))
    }
    if (s.rubrica?.length) {
      L.push('')
      L.push('| Criterio | AD | A | B | C |')
      L.push('|---|---|---|---|---|')
      s.rubrica.forEach((r) => L.push(`| ${esc(r.criterio)} | ${esc(r.AD)} | ${esc(r.A)} | ${esc(r.B)} | ${esc(r.C)} |`))
    }
  }
  return L.join('\n')
}

/* ───────────────────────────── DOCX ───────────────────────────── */

export function buildStructuredSessionDocx(
  s: StructuredSessionV2,
  meta: { schoolName?: string; teacherName?: string; year?: string }
): Document {
  const theme = LEVEL_THEMES[s.nivel] || LEVEL_THEMES.Secundaria
  const d = s.datos_informativos
  const p = s.proposito_aprendizaje
  const seq = s.secuencia_didactica
  const year = meta.year || '2026'

  const border = { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR }
  const borders = { top: border, bottom: border, left: border, right: border }

  const run = (text: string, o: { bold?: boolean; italics?: boolean; color?: string; size?: number } = {}) =>
    new TextRun({ text, font: FONT_NAME, size: o.size ?? 20, bold: o.bold, italics: o.italics, color: o.color ?? '1E293B' })

  const para = (text: string, o: { bold?: boolean; italics?: boolean; color?: string; size?: number; after?: number; before?: number; bullet?: boolean; keepNext?: boolean; align?: (typeof AlignmentType)[keyof typeof AlignmentType] } = {}) =>
    new Paragraph({
      keepNext: o.keepNext,
      alignment: o.align,
      spacing: { before: o.before ?? 0, after: o.after ?? 60, line: 264 },
      indent: o.bullet ? { left: 220, hanging: 160 } : undefined,
      children: [run(o.bullet ? `• ${text}` : text, o)],
    })

  /** Celda con varios párrafos. Cada string es un párrafo; prefijo "• " = viñeta; "**x**" inicial = negrita. */
  const cell = (
    content: string | string[],
    pct: number,
    o: { bold?: boolean; bg?: string; color?: string; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; size?: number } = {}
  ) => {
    const lines = Array.isArray(content) ? content : String(content ?? '').split(/\n/)
    const children = (lines.length ? lines : ['']).map((ln) => {
      const bullet = ln.startsWith('• ')
      const label = ln.match(/^\*\*(.+?)\*\*\s?(.*)$/)
      if (label) {
        return new Paragraph({
          spacing: { before: 0, after: 40, line: 264 },
          alignment: o.align,
          children: [run(label[1] + ' ', { bold: true, color: o.color, size: o.size }), run(label[2], { color: o.color, size: o.size })],
        })
      }
      return new Paragraph({
        spacing: { before: 0, after: 40, line: 264 },
        alignment: o.align,
        indent: bullet ? { left: 200, hanging: 160 } : undefined,
        children: [run(ln, { bold: o.bold, color: o.color, size: o.size })],
      })
    })
    return new TableCell({
      width: { size: Math.floor((USABLE_DXA * pct) / 100), type: WidthType.DXA },
      shading: o.bg ? { type: ShadingType.CLEAR, fill: o.bg, color: 'auto' } : undefined,
      borders,
      margins: { top: 70, bottom: 50, left: 100, right: 100 },
      children,
    })
  }

  const head = (text: string, pct: number) => cell(text, pct, { bold: true, bg: theme.primary, color: 'FFFFFF', size: 19 })
  const label = (text: string, pct: number) => cell(text, pct, { bold: true, bg: theme.light })

  const table = (rows: TableRow[]) =>
    new Table({ width: { size: USABLE_DXA, type: WidthType.DXA }, layout: TableLayoutType.FIXED, rows })

  const section = (title: string, pageBreak = false) =>
    new Paragraph({
      keepNext: true,
      pageBreakBefore: pageBreak,
      spacing: { before: pageBreak ? 0 : 240, after: 100 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: theme.primary, space: 2 } },
      children: [run(title, { bold: true, size: 24, color: theme.primary })],
    })

  const spacer = (after = 80) => new Paragraph({ spacing: { before: 0, after }, children: [] })

  const answerLines = (n: number) =>
    Array.from({ length: n }, () =>
      new Paragraph({
        spacing: { before: 200, after: 0 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8', space: 1 } },
        children: [],
      })
    )

  const children: Array<Paragraph | Table> = []

  /* Portada compacta */
  children.push(
    table([
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: USABLE_DXA, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: theme.primary, color: 'auto' },
            borders: { top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } },
            margins: { top: 160, bottom: 160, left: 220, right: 220 },
            children: [
              new Paragraph({ spacing: { after: 40 }, children: [run('SESIÓN DE APRENDIZAJE', { bold: true, size: 18, color: 'E2E8F0' })] }),
              new Paragraph({ spacing: { after: 60 }, children: [run(d.titulo, { bold: true, size: 32, color: 'FFFFFF' })] }),
              new Paragraph({
                spacing: { after: 0 },
                children: [run(`${s.nivel}  ·  ${d.area}  ·  ${d.grado_seccion}  ·  ${d.duracion_total_min} minutos`, { size: 19, color: 'E2E8F0' })],
              }),
            ],
          }),
        ],
      }),
    ]),
    spacer(120)
  )

  /* I. Datos informativos */
  children.push(
    section('I. DATOS INFORMATIVOS'),
    table([
      new TableRow({ cantSplit: true, children: [label('Institución Educativa', 20), cell(d.institucion || meta.schoolName || '________________________', 30), label('Docente', 15), cell(d.docente || meta.teacherName || '________________________', 35)] }),
      new TableRow({ cantSplit: true, children: [label('Área curricular', 20), cell(d.area, 30), label('Grado y sección', 15), cell(d.grado_seccion, 35)] }),
      new TableRow({ cantSplit: true, children: [label('Fecha', 20), cell(d.fecha || '____ / ____ / ' + year, 30), label('Duración', 15), cell(`${d.duracion_total_min} minutos`, 35)] }),
    ])
  )

  /* II. Propósitos */
  const propRows: TableRow[] = [
    new TableRow({ cantSplit: true, children: [cell('Competencia', 24, { bold: true, bg: theme.primary, color: 'FFFFFF' }), cell(p.competencia_cneb, 76, { bold: true })] }),
    new TableRow({ cantSplit: true, children: [label('Capacidades', 24), cell(list(p.capacidades).map((c) => `• ${c}`), 76)] }),
    new TableRow({ cantSplit: true, children: [label('Desempeño oficial (CNEB)', 24), cell(p.desempeno_oficial_cneb, 76)] }),
    new TableRow({ cantSplit: true, children: [label('Desempeño precisado', 24), cell(p.desempeno_precisado, 76)] }),
  ]
  if (hasText(p.campo_tematico)) propRows.push(new TableRow({ cantSplit: true, children: [label('Campo temático', 24), cell(p.campo_tematico!, 76)] }))
  propRows.push(
    new TableRow({ cantSplit: true, children: [label('Criterios de evaluación', 24), cell(list(p.criterios_evaluacion).map((c) => `• ${c}`), 76)] }),
    new TableRow({ cantSplit: true, children: [label('Evidencia de aprendizaje', 24), cell(p.evidencia_aprendizaje, 76)] }),
    new TableRow({ cantSplit: true, children: [label('Instrumento de evaluación', 24), cell(p.instrumento_evaluacion || 'Lista de cotejo', 76)] }),
    new TableRow({ cantSplit: true, children: [label('Enfoque transversal', 24), cell([p.enfoque_transversal, ...(p.valor_actitud ? [`**Valor / actitud:** ${p.valor_actitud}`] : [])], 76)] })
  )
  children.push(section('II. PROPÓSITO DE APRENDIZAJE Y EVALUACIÓN'), table(propRows))

  const ct = (s.competencias_transversales || []).filter((c) => hasText(c.competencia))
  if (ct.length) {
    children.push(
      spacer(100),
      table([
        new TableRow({ tableHeader: true, children: [head('Competencia transversal', 36), head('Capacidad', 32), head('Criterio', 32)] }),
        ...ct.map((c) => new TableRow({ cantSplit: true, children: [cell(c.competencia, 36), cell(c.capacidad || '', 32), cell(c.criterio || '', 32)] })),
      ])
    )
  }

  /* III. Situación significativa */
  if (hasText(s.situacion_significativa)) {
    children.push(
      section('III. SITUACIÓN SIGNIFICATIVA'),
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        shading: { type: ShadingType.CLEAR, fill: 'F8FAFC', color: 'auto' },
        border: { left: { style: BorderStyle.SINGLE, size: 24, color: theme.primary, space: 6 } },
        indent: { left: 200 },
        spacing: { before: 60, after: 120, line: 288 },
        children: [run(s.situacion_significativa!, { size: 21 })],
      })
    )
    const qs = list(s.preguntas_retadoras)
    if (qs.length) {
      children.push(para('Preguntas retadoras', { bold: true, color: theme.primary, keepNext: true, after: 40 }))
      qs.forEach((q, i) => children.push(para(`${i + 1}. ${q}`, { after: 40 })))
    }
  }

  /* IV. Secuencia didáctica */
  children.push(section('IV. SECUENCIA DIDÁCTICA'))
  for (const [key, labelText] of MOMENT_LABELS) {
    const m = seq[key]
    const rows = momentRows(m)
    const procesos = list(m.procesos_pedagogicos)
    const hasPasos = Boolean(m.pasos && m.pasos.length)

    children.push(
      table([
        new TableRow({
          cantSplit: true,
          children: [
            cell(`${labelText}`, 18, { bold: true, bg: theme.primary, color: 'FFFFFF' }),
            cell(`${m.duracion_min} min`, 12, { bold: true, bg: theme.primary, color: 'FFFFFF', align: AlignmentType.CENTER }),
            cell(procesos.length ? `Procesos: ${procesos.join(' → ')}` : '', 70, { bg: theme.light, bold: true }),
          ],
        }),
      ])
    )

    if (hasPasos) {
      children.push(
        table([
          new TableRow({ tableHeader: true, children: [head('Min', 8), head('Paso', 17), head('Qué hace y dice el docente', 41), head('Qué hacen los estudiantes', 34)] }),
          ...rows.map(
            (r) =>
              new TableRow({
                cantSplit: true,
                children: [
                  cell(String(r.minutos ?? ''), 8, { bold: true, align: AlignmentType.CENTER }),
                  cell(r.titulo, 17, { bold: true }),
                  cell([r.docente, ...(r.preguntas.length ? ['**Preguntas:** ' + r.preguntas.map((q) => `«${q}»`).join(' ')] : [])], 41),
                  cell([r.estudiantes, ...(r.producto ? [`**Producto:** ${r.producto}`] : [])], 34),
                ],
              })
          ),
        ])
      )
    } else if (rows.length) {
      children.push(table(rows.map((r) => new TableRow({ cantSplit: true, children: [cell(`• ${r.docente}`, 100)] }))))
    }
    const rec = list(m.recursos)
    if (rec.length) children.push(para(`Recursos: ${rec.join('; ')}`, { italics: true, color: '475569', before: 40, size: 18 }))
    children.push(spacer(100))
  }

  /* V. Materiales */
  const mats = s.materiales
  if (list(mats?.docente).length || list(mats?.estudiante).length) {
    children.push(
      section('V. MATERIALES Y RECURSOS EDUCATIVOS'),
      table([
        new TableRow({ tableHeader: true, children: [head('Para el docente', 50), head('Para el estudiante', 50)] }),
        new TableRow({ cantSplit: true, children: [cell(list(mats?.docente).map((x) => `• ${x}`), 50), cell(list(mats?.estudiante).map((x) => `• ${x}`), 50)] }),
      ])
    )
  }

  /* VI. Diversidad */
  const dua = s.atencion_diversidad
  if (dua && (list(dua.dua).length || hasText(dua.apoyo) || hasText(dua.extension))) {
    const rows: TableRow[] = []
    if (list(dua.dua).length) rows.push(new TableRow({ cantSplit: true, children: [label('Ajustes DUA', 24), cell(list(dua.dua).map((x) => `• ${x}`), 76)] }))
    if (hasText(dua.apoyo)) rows.push(new TableRow({ cantSplit: true, children: [label('Apoyo a quienes lo necesitan', 24), cell(dua.apoyo!, 76)] }))
    if (hasText(dua.extension)) rows.push(new TableRow({ cantSplit: true, children: [label('Extensión para quienes terminan antes', 24), cell(dua.extension!, 76)] }))
    children.push(section('VI. ATENCIÓN A LA DIVERSIDAD (DUA)'), table(rows))
  }

  const retro = list(s.retroalimentacion)
  if (retro.length || hasText(s.tarea_extension)) {
    children.push(section('VII. RETROALIMENTACIÓN Y TAREA'))
    retro.forEach((r) => children.push(para(r, { bullet: true })))
    if (hasText(s.tarea_extension)) children.push(para(`Tarea / extensión: ${s.tarea_extension}`, { before: 60, bold: false }))
  }

  /* ANEXO 1: Ficha del estudiante */
  const f = s.ficha_estudiante
  if (f && f.actividades?.length) {
    children.push(
      section(`ANEXO 1 — FICHA DEL ESTUDIANTE: ${f.titulo}`.toUpperCase(), true),
      table([
        new TableRow({
          cantSplit: true,
          children: [
            cell('Estudiante: ____________________________', 52, { bg: theme.light }),
            cell(`Grado y sección: ${d.grado_seccion}`, 28, { bg: theme.light }),
            cell('Fecha: ___/___/' + year.slice(-2), 20, { bg: theme.light }),
          ],
        }),
      ]),
      spacer(80)
    )
    if (hasText(f.proposito)) children.push(para(`Hoy lograré: ${f.proposito}`, { bold: true, color: theme.primary, after: 100 }))
    if (f.lectura && hasText(f.lectura.texto)) {
      children.push(
        table([
          new TableRow({
            cantSplit: false,
            children: [
              new TableCell({
                width: { size: USABLE_DXA, type: WidthType.DXA },
                shading: { type: ShadingType.CLEAR, fill: 'F1F5F9', color: 'auto' },
                borders,
                margins: { top: 100, bottom: 100, left: 160, right: 160 },
                children: [
                  ...(hasText(f.lectura.titulo) ? [para(f.lectura.titulo!, { bold: true, color: theme.primary, after: 60, size: 22 })] : []),
                  ...f.lectura.texto.split(/\n{1,}/).map((t) => para(t, { align: AlignmentType.JUSTIFIED, size: 21, after: 80 })),
                ],
              }),
            ],
          }),
        ]),
        spacer(100)
      )
    }
    if (hasText(f.marco_conceptual)) {
      children.push(para('Aprendo algo nuevo', { bold: true, color: theme.primary, keepNext: true, size: 22 }), para(f.marco_conceptual!, { after: 100, align: AlignmentType.JUSTIFIED }))
    }
    if (hasText(f.ejemplo_resuelto)) {
      children.push(
        table([
          new TableRow({
            children: [
              new TableCell({
                width: { size: USABLE_DXA, type: WidthType.DXA },
                shading: { type: ShadingType.CLEAR, fill: theme.light, color: 'auto' },
                borders,
                margins: { top: 90, bottom: 90, left: 160, right: 160 },
                children: [para('Ejemplo resuelto', { bold: true, color: theme.primary, after: 40 }), ...f.ejemplo_resuelto!.split(/\n+/).map((t) => para(t, { after: 40 }))],
              }),
            ],
          }),
        ]),
        spacer(100)
      )
    }
    f.actividades.forEach((a, i) => {
      children.push(para(`${a.titulo || `Actividad ${i + 1}`}`, { bold: true, color: theme.primary, keepNext: true, before: 100, size: 22 }))
      if (hasText(a.consigna)) children.push(para(a.consigna, { keepNext: true, after: 80 }))
      list(a.items).forEach((it, k) => {
        children.push(para(`${k + 1}. ${it}`, { after: 40, keepNext: Boolean(a.lineas_respuesta) }))
        if (a.lineas_respuesta) children.push(...answerLines(Math.min(4, a.lineas_respuesta)))
      })
      if (!list(a.items).length && a.lineas_respuesta) children.push(...answerLines(a.lineas_respuesta))
    })
    const auto = list(f.autoevaluacion)
    if (auto.length) {
      children.push(
        para('Mi autoevaluación', { bold: true, color: theme.primary, keepNext: true, before: 160, size: 22 }),
        table([
          new TableRow({ tableHeader: true, children: [head('Criterios', 52), head('Lo logré', 16), head('En proceso', 16), head('Necesito ayuda', 16)] }),
          ...auto.map((c) => new TableRow({ cantSplit: true, children: [cell(c, 52), cell('☐', 16, { align: AlignmentType.CENTER }), cell('☐', 16, { align: AlignmentType.CENTER }), cell('☐', 16, { align: AlignmentType.CENTER })] })),
        ])
      )
    }

    /* Clave docente */
    const withKey = f.actividades.filter((a) => list(a.clave_docente).length)
    if (withKey.length) {
      children.push(
        section('ANEXO 2 — CLAVE DE RESPUESTAS (USO DOCENTE)', true),
        table([
          new TableRow({ tableHeader: true, children: [head('Actividad', 30), head('Respuestas esperadas', 70)] }),
          ...withKey.map((a) => new TableRow({ cantSplit: true, children: [cell(a.titulo, 30, { bold: true }), cell(list(a.clave_docente).map((c, k) => `${k + 1}) ${c}`), 70)] })),
        ])
      )
    }
  }

  /* ANEXO: Instrumento */
  if (s.lista_cotejo?.length || s.rubrica?.length) {
    const hasKeyPage = Boolean(f && f.actividades?.some((a) => list(a.clave_docente).length))
    children.push(
      section(`ANEXO ${f ? (hasKeyPage ? 3 : 2) : 1} — INSTRUMENTO DE EVALUACIÓN FORMATIVA (R.V.M. N.° 094-2020-MINEDU)`, true),
      para(`Competencia evaluada: ${p.competencia_cneb}`, { bold: true, after: 20 }),
      para(`Evidencia: ${p.evidencia_aprendizaje}`, { after: 100 })
    )
    if (s.rubrica?.length) {
      children.push(
        table([
          new TableRow({ tableHeader: true, children: [head('Criterio', 20), head('AD · Destacado', 20), head('A · Esperado', 20), head('B · En proceso', 20), head('C · En inicio', 20)] }),
          ...s.rubrica.map((r) => new TableRow({ cantSplit: true, children: [cell(r.criterio, 20, { bold: true }), cell(r.AD, 20), cell(r.A, 20), cell(r.B, 20), cell(r.C, 20)] })),
        ]),
        spacer(140)
      )
    }
    if (s.lista_cotejo?.length) {
      const crit = s.lista_cotejo.slice(0, 5)
      const critPct = Math.floor(48 / crit.length)
      children.push(
        para('Lista de cotejo (marca ✓ si el estudiante logra el criterio)', { bold: true, color: theme.primary, keepNext: true, after: 60 }),
        table([
          new TableRow({
            tableHeader: true,
            children: [head('N.°', 6), head('Apellidos y nombres', 30), ...crit.map((c, i) => head(`C${i + 1}`, critPct)), head('Nivel', 8), head('Obs.', 100 - 6 - 30 - critPct * crit.length - 8)],
          }),
          ...Array.from({ length: 12 }, (_, i) =>
            new TableRow({
              cantSplit: true,
              height: { value: 380, rule: 'atLeast' as any },
              children: [cell(String(i + 1), 6, { align: AlignmentType.CENTER }), cell('', 30), ...crit.map(() => cell('', critPct)), cell('', 8), cell('', 100 - 6 - 30 - critPct * crit.length - 8)],
            })
          ),
        ]),
        spacer(80),
        ...crit.map((c, i) => para(`C${i + 1}: ${c.criterio}`, { size: 18, color: '475569', after: 20 }))
      )
    }
    children.push(
      spacer(300),
      table([
        new TableRow({
          children: [
            cell(['', '_______________________________', 'DOCENTE DEL ÁREA'], 50, { align: AlignmentType.CENTER, bold: true }),
            cell(['', '_______________________________', 'DIRECCIÓN / COORDINACIÓN'], 50, { align: AlignmentType.CENTER, bold: true }),
          ],
        }),
      ])
    )
  }

  const refl = list(s.reflexion_docente)
  if (refl.length) {
    children.push(section('REFLEXIÓN DEL DOCENTE SOBRE LA SESIÓN'))
    refl.forEach((r) => {
      children.push(para(r, { bullet: true, after: 20 }), ...answerLines(1))
    })
  }

  return new Document({
    creator: 'Docentia',
    title: `Sesión de Aprendizaje: ${d.titulo}`,
    styles: { default: { document: { run: { font: FONT_NAME, size: 20 } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: convertMillimetersToTwip(210), height: convertMillimetersToTwip(297) },
            margin: {
              top: convertMillimetersToTwip(18),
              right: convertMillimetersToTwip(20),
              bottom: convertMillimetersToTwip(18),
              left: convertMillimetersToTwip(20),
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: `Sesión de Aprendizaje · ${d.area} · ${d.grado_seccion} · ${year}   |   Página `, font: FONT_NAME, size: 16, color: '64748B' }),
                  new TextRun({ children: [PageNumber.CURRENT], font: FONT_NAME, size: 16, color: '64748B' }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  })
}

/* ───────────────────────────── PDF ───────────────────────────── */

export function buildStructuredSessionPdf(
  pdf: jsPDF,
  s: StructuredSessionV2,
  meta: { schoolName?: string; teacherName?: string; year?: string }
): void {
  patchPdfSafeText(pdf)
  const theme = LEVEL_THEMES[s.nivel] || LEVEL_THEMES.Secundaria
  const d = s.datos_informativos
  const p = s.proposito_aprendizaje
  const seq = s.secuencia_didactica
  const year = meta.year || '2026'
  const margin = 18
  const usableW = 174
  const bottom = 280
  let y = 18

  const setText = (rgb: [number, number, number] = [30, 41, 59]) => pdf.setTextColor(rgb[0], rgb[1], rgb[2])
  const newPage = () => {
    pdf.addPage()
    y = 18
  }
  const ensure = (h: number) => {
    if (y + h > bottom) newPage()
  }
  const wrap = (text: string, w: number, size: number, style: 'normal' | 'bold' | 'italic' = 'normal'): string[] => {
    pdf.setFont('helvetica', style)
    pdf.setFontSize(size)
    return pdf.splitTextToSize(String(text ?? ''), w) as string[]
  }

  const paragraph = (text: string, o: { size?: number; style?: 'normal' | 'bold' | 'italic'; color?: [number, number, number]; indent?: number; gap?: number } = {}) => {
    const size = o.size ?? 9.5
    const lh = size * 0.48
    const lines = wrap(text, usableW - (o.indent ?? 0), size, o.style ?? 'normal')
    pdf.setFont('helvetica', o.style ?? 'normal')
    pdf.setFontSize(size)
    setText(o.color)
    for (const ln of lines) {
      ensure(lh + 0.5)
      pdf.text(ln, margin + (o.indent ?? 0), y)
      y += lh
    }
    y += o.gap ?? 1.8
  }

  const section = (title: string, forceNewPage = false) => {
    if (forceNewPage) newPage()
    else ensure(16)
    y += 3
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(11.5)
    pdf.setTextColor(theme.rgb[0], theme.rgb[1], theme.rgb[2])
    pdf.text(title, margin, y)
    pdf.setDrawColor(theme.rgb[0], theme.rgb[1], theme.rgb[2])
    pdf.setLineWidth(0.5)
    pdf.line(margin, y + 1.6, margin + usableW, y + 1.6)
    y += 7
  }

  /** Tabla con filas de altura variable y repetición de cabecera al saltar de página. */
  const drawTable = (
    headers: string[],
    rows: string[][],
    widths: number[],
    o: { size?: number; boldFirst?: boolean; headerFill?: boolean; minRowH?: number } = {}
  ) => {
    const size = o.size ?? 8.5
    const lh = size * 0.45
    const pad = 1.8
    const total = widths.reduce((a, b) => a + b, 0)
    const w = widths.map((x) => (x / total) * usableW)

    const drawHeader = () => {
      if (!headers.length) return
      const hLines = headers.map((h, i) => wrap(h, w[i] - pad * 2, size, 'bold'))
      const hh = Math.max(...hLines.map((l) => l.length)) * lh + pad * 2
      ensure(hh + 6)
      let x = margin
      pdf.setFillColor(theme.rgb[0], theme.rgb[1], theme.rgb[2])
      pdf.rect(margin, y, usableW, hh, 'F')
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(size)
      pdf.setTextColor(255, 255, 255)
      hLines.forEach((ls, i) => {
        ls.forEach((ln, k) => pdf.text(ln, x + pad, y + pad + lh * (k + 0.8)))
        x += w[i]
      })
      y += hh
    }
    drawHeader()

    for (const row of rows) {
      const cellLines = row.map((c, i) => wrap(c, w[i] - pad * 2, size, o.boldFirst && i === 0 ? 'bold' : 'normal'))
      const rh = Math.max(o.minRowH ?? 0, Math.max(...cellLines.map((l) => l.length)) * lh + pad * 2)
      if (y + rh > bottom) {
        newPage()
        drawHeader()
      }
      let x = margin
      cellLines.forEach((ls, i) => {
        pdf.setDrawColor(203, 213, 225)
        pdf.setLineWidth(0.2)
        if (o.boldFirst && i === 0) {
          pdf.setFillColor(theme.lightRgb[0], theme.lightRgb[1], theme.lightRgb[2])
          pdf.rect(x, y, w[i], rh, 'FD')
        } else {
          pdf.rect(x, y, w[i], rh)
        }
        pdf.setFont('helvetica', o.boldFirst && i === 0 ? 'bold' : 'normal')
        pdf.setFontSize(size)
        pdf.setTextColor(30, 41, 59)
        ls.forEach((ln, k) => pdf.text(ln, x + pad, y + pad + lh * (k + 0.8)))
        x += w[i]
      })
      y += rh
    }
    y += 3
  }

  /* Portada */
  const titleLines = wrap(d.titulo, usableW - 10, 16, 'bold')
  const bannerH = 14 + titleLines.length * 7.2
  pdf.setFillColor(theme.rgb[0], theme.rgb[1], theme.rgb[2])
  pdf.rect(margin, y, usableW, bannerH, 'F')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(8.5)
  pdf.setTextColor(226, 232, 240)
  pdf.text('SESIÓN DE APRENDIZAJE', margin + 5, y + 6)
  pdf.setFontSize(16)
  pdf.setTextColor(255, 255, 255)
  titleLines.forEach((ln, i) => pdf.text(ln, margin + 5, y + 13 + i * 7.2))
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9)
  pdf.setTextColor(226, 232, 240)
  pdf.text(`${s.nivel}  ·  ${d.area}  ·  ${d.grado_seccion}  ·  ${d.duracion_total_min} min`, margin + 5, y + bannerH - 3)
  y += bannerH + 4

  section('I. DATOS INFORMATIVOS')
  drawTable(
    [],
    [
      ['Institución', d.institucion || meta.schoolName || '____________________', 'Docente', d.docente || meta.teacherName || '____________________'],
      ['Área', d.area, 'Grado y sección', d.grado_seccion],
      ['Fecha', d.fecha || `___/___/${year}`, 'Duración', `${d.duracion_total_min} minutos`],
    ],
    [16, 34, 16, 34],
    { boldFirst: true }
  )

  section('II. PROPÓSITO DE APRENDIZAJE Y EVALUACIÓN')
  const prop: string[][] = [
    ['Competencia', p.competencia_cneb],
    ['Capacidades', list(p.capacidades).map((c) => `• ${c}`).join('\n')],
    ['Desempeño oficial', p.desempeno_oficial_cneb],
    ['Desempeño precisado', p.desempeno_precisado],
    ...(hasText(p.campo_tematico) ? [['Campo temático', p.campo_tematico!]] : []),
    ['Criterios', list(p.criterios_evaluacion).map((c) => `• ${c}`).join('\n')],
    ['Evidencia', p.evidencia_aprendizaje],
    ['Instrumento', p.instrumento_evaluacion || 'Lista de cotejo'],
    ['Enfoque transversal', [p.enfoque_transversal, p.valor_actitud ? `Valor/actitud: ${p.valor_actitud}` : ''].filter(Boolean).join('\n')],
  ]
  drawTable([], prop, [22, 78], { boldFirst: true })

  if (hasText(s.situacion_significativa)) {
    section('III. SITUACIÓN SIGNIFICATIVA')
    paragraph(s.situacion_significativa!, { size: 9.5, gap: 2.5 })
    const qs = list(s.preguntas_retadoras)
    if (qs.length) {
      paragraph('Preguntas retadoras', { style: 'bold', color: theme.rgb, size: 9.5, gap: 1 })
      qs.forEach((q, i) => paragraph(`${i + 1}. ${q}`, { indent: 3, gap: 1 }))
    }
  }

  section('IV. SECUENCIA DIDÁCTICA')
  for (const [key, labelText] of MOMENT_LABELS) {
    const m = seq[key]
    ensure(22)
    pdf.setFillColor(theme.lightRgb[0], theme.lightRgb[1], theme.lightRgb[2])
    pdf.rect(margin, y, usableW, 7, 'F')
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10)
    pdf.setTextColor(theme.rgb[0], theme.rgb[1], theme.rgb[2])
    pdf.text(`${labelText}  ·  ${m.duracion_min} min`, margin + 2, y + 4.8)
    const proc = list(m.procesos_pedagogicos).join(' → ')
    if (proc) {
      pdf.setFont('helvetica', 'italic')
      pdf.setFontSize(8)
      setText([71, 85, 105])
      let pl = wrap(proc, 9999, 8, 'italic')[0]
      const maxW = usableW - 48
      while (pl.length > 4 && pdf.getTextWidth(pl) > maxW) pl = pl.slice(0, -2)
      if (pl.length < proc.length) pl = pl.replace(/\s+\S*$/, '') + '...'
      pdf.text(pl, margin + usableW - 2, y + 4.8, { align: 'right' })
    }
    y += 8.5
    if (m.pasos && m.pasos.length) {
      drawTable(
        ['Min', 'Paso', 'Qué hace y dice el docente', 'Qué hacen los estudiantes'],
        m.pasos.map((r) => [
          String(r.minutos),
          r.titulo,
          [r.docente, ...(list(r.preguntas_guia).length ? [`Preguntas: ${list(r.preguntas_guia).map((q) => `«${q}»`).join(' ')}`] : [])].join('\n'),
          [r.estudiantes, ...(r.producto ? [`Producto: ${r.producto}`] : [])].join('\n'),
        ]),
        [6, 15, 44, 35],
        { size: 8 }
      )
    } else {
      list(m.actividades_docente_estudiante).forEach((a) => paragraph(`• ${a}`, { indent: 2, gap: 1 }))
      y += 2
    }
    const rec = list(m.recursos)
    if (rec.length) paragraph(`Recursos: ${rec.join('; ')}`, { style: 'italic', size: 8.5, color: [71, 85, 105] })
  }

  const mats = s.materiales
  if (list(mats?.docente).length || list(mats?.estudiante).length) {
    section('V. MATERIALES Y RECURSOS')
    drawTable(['Para el docente', 'Para el estudiante'], [[list(mats?.docente).map((x) => `• ${x}`).join('\n'), list(mats?.estudiante).map((x) => `• ${x}`).join('\n')]], [50, 50])
  }

  const dua = s.atencion_diversidad
  if (dua && (list(dua.dua).length || hasText(dua.apoyo) || hasText(dua.extension))) {
    section('VI. ATENCIÓN A LA DIVERSIDAD (DUA)')
    const rows: string[][] = []
    if (list(dua.dua).length) rows.push(['Ajustes DUA', list(dua.dua).map((x) => `• ${x}`).join('\n')])
    if (hasText(dua.apoyo)) rows.push(['Apoyo', dua.apoyo!])
    if (hasText(dua.extension)) rows.push(['Extensión', dua.extension!])
    drawTable([], rows, [22, 78], { boldFirst: true })
  }

  if (list(s.retroalimentacion).length || hasText(s.tarea_extension)) {
    section('VII. RETROALIMENTACIÓN Y TAREA')
    list(s.retroalimentacion).forEach((r) => paragraph(`• ${r}`, { indent: 2, gap: 1 }))
    if (hasText(s.tarea_extension)) paragraph(`Tarea / extensión: ${s.tarea_extension}`, { gap: 2 })
  }

  /* Ficha */
  const f = s.ficha_estudiante
  const hasKey = Boolean(f && f.actividades?.some((a) => list(a.clave_docente).length))
  if (f && f.actividades?.length) {
    section(`ANEXO 1 — FICHA DEL ESTUDIANTE: ${f.titulo}`.toUpperCase(), true)
    drawTable([], [[`Estudiante: ${'_'.repeat(26)}`, `Grado y sección: ${d.grado_seccion}`, `Fecha: ___/___/${year.slice(-2)}`]], [50, 30, 20], {})
    if (hasText(f.proposito)) paragraph(`Hoy lograré: ${f.proposito}`, { style: 'bold', color: theme.rgb, gap: 3 })
    if (f.lectura && hasText(f.lectura.texto)) {
      if (hasText(f.lectura.titulo)) paragraph(f.lectura.titulo!, { style: 'bold', size: 10.5, color: theme.rgb, gap: 1 })
      f.lectura.texto.split(/\n+/).forEach((t) => paragraph(t, { size: 10, gap: 2 }))
      y += 1
    }
    if (hasText(f.marco_conceptual)) {
      paragraph('Aprendo algo nuevo', { style: 'bold', color: theme.rgb, size: 10.5, gap: 1 })
      paragraph(f.marco_conceptual!, { gap: 3 })
    }
    if (hasText(f.ejemplo_resuelto)) {
      paragraph('Ejemplo resuelto', { style: 'bold', color: theme.rgb, size: 10.5, gap: 1 })
      f.ejemplo_resuelto!.split(/\n+/).forEach((t) => paragraph(t, { indent: 3, gap: 1 }))
      y += 2
    }
    f.actividades.forEach((a, i) => {
      ensure(18)
      paragraph(a.titulo || `Actividad ${i + 1}`, { style: 'bold', color: theme.rgb, size: 10.5, gap: 1 })
      if (hasText(a.consigna)) paragraph(a.consigna, { gap: 1.5 })
      list(a.items).forEach((it, k) => {
        paragraph(`${k + 1}. ${it}`, { indent: 3, gap: 1 })
        const n = Math.min(3, a.lineas_respuesta || 0)
        for (let li = 0; li < n; li++) {
          ensure(7)
          pdf.setDrawColor(148, 163, 184)
          pdf.setLineWidth(0.2)
          pdf.line(margin + 3, y + 4, margin + usableW, y + 4)
          y += 7
        }
      })
      y += 2
    })
    const auto = list(f.autoevaluacion)
    if (auto.length) {
      ensure(24)
      paragraph('Mi autoevaluación', { style: 'bold', color: theme.rgb, size: 10.5, gap: 1 })
      drawTable(['Criterios', 'Lo logré', 'En proceso', 'Necesito ayuda'], auto.map((c) => [c, '☐', '☐', '☐']), [55, 15, 15, 15])
    }

    if (hasKey) {
      section('ANEXO 2 — CLAVE DE RESPUESTAS (USO DOCENTE)', true)
      drawTable(
        ['Actividad', 'Respuestas esperadas'],
        f.actividades.filter((a) => list(a.clave_docente).length).map((a) => [a.titulo, list(a.clave_docente).map((c, k) => `${k + 1}) ${c}`).join('\n')]),
        [28, 72]
      )
    }
  }

  if (s.lista_cotejo?.length || s.rubrica?.length) {
    section(`ANEXO ${f ? (hasKey ? 3 : 2) : 1} — INSTRUMENTO DE EVALUACIÓN (R.V.M. N.° 094-2020-MINEDU)`, true)
    paragraph(`Competencia evaluada: ${p.competencia_cneb}`, { style: 'bold', gap: 1 })
    paragraph(`Evidencia: ${p.evidencia_aprendizaje}`, { gap: 3 })
    if (s.rubrica?.length) {
      drawTable(
        ['Criterio', 'AD · Destacado', 'A · Esperado', 'B · En proceso', 'C · En inicio'],
        s.rubrica.map((r) => [r.criterio, r.AD, r.A, r.B, r.C]),
        [20, 20, 20, 20, 20],
        { size: 8, boldFirst: true }
      )
    }
    if (s.lista_cotejo?.length) {
      const crit = s.lista_cotejo.slice(0, 5)
      paragraph('Lista de cotejo', { style: 'bold', color: theme.rgb, size: 10.5, gap: 1 })
      const cw = Math.floor(46 / crit.length)
      drawTable(
        ['N.°', 'Apellidos y nombres', ...crit.map((_, i) => `C${i + 1}`), 'Nivel'],
        Array.from({ length: 12 }, (_, i) => [String(i + 1), '', ...crit.map(() => ''), '']),
        [6, 100 - 6 - cw * crit.length - 8, ...crit.map(() => cw), 8],
        { minRowH: 7 }
      )
      crit.forEach((c, i) => paragraph(`C${i + 1}: ${c.criterio}`, { size: 8, color: [71, 85, 105], gap: 0.5 }))
    }
  }

  const refl = list(s.reflexion_docente)
  if (refl.length) {
    section('REFLEXIÓN DEL DOCENTE SOBRE LA SESIÓN')
    refl.forEach((r) => {
      paragraph(`• ${r}`, { gap: 1 })
      ensure(7)
      pdf.setDrawColor(148, 163, 184)
      pdf.line(margin, y + 3, margin + usableW, y + 3)
      y += 7
    })
  }

  /* Pie de página con numeración */
  const pages = pdf.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(8)
    pdf.setTextColor(100, 116, 139)
    pdf.text(`Sesión de Aprendizaje · ${d.area} · ${d.grado_seccion} · ${year}`, margin, 290)
    pdf.text(`Página ${i} de ${pages}`, margin + usableW, 290, { align: 'right' })
  }
}
