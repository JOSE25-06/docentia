import {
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

export interface SessionMomentoV2 {
  duracion_min: number
  procesos_pedagogicos: string[]
  actividades_docente_estudiante: string[]
  recursos?: string[]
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
  }
  situacion_significativa?: string
  secuencia_didactica: {
    inicio: SessionMomentoV2
    desarrollo: SessionMomentoV2
    cierre: SessionMomentoV2
  }
  lista_cotejo: Array<{
    criterio: string
    inicio_b?: string
    proceso_a?: string
    logrado?: string
  }>
  observaciones_docente?: string
}

const LEVEL_THEMES = {
  Inicial: { primary: 'D97706', light: 'FEF3C7', rgb: [217, 119, 6] as [number, number, number], lightRgb: [254, 243, 199] as [number, number, number] },
  Primaria: { primary: '0F766E', light: 'CCFBF1', rgb: [15, 118, 110] as [number, number, number], lightRgb: [204, 251, 241] as [number, number, number] },
  Secundaria: { primary: '1E3A5F', light: 'EBF3FA', rgb: [30, 58, 95] as [number, number, number], lightRgb: [235, 243, 250] as [number, number, number] },
} as const

const FONT_NAME = 'Arial'
const USABLE_DXA = Math.floor(convertMillimetersToTwip(170))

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

export function structuredSessionToPreviewMarkdown(s: StructuredSessionV2): string {
  const d = s.datos_informativos
  const p = s.proposito_aprendizaje
  const seq = s.secuencia_didactica
  const lines: string[] = []

  lines.push(`# SESIÓN DE APRENDIZAJE: ${d.titulo}`)
  lines.push(`**Nivel:** ${s.nivel} · **Área:** ${d.area} · **Grado/Sección:** ${d.grado_seccion} · **Duración:** ${d.duracion_total_min} min`)
  lines.push('')
  lines.push('## I. DATOS INFORMATIVOS')
  lines.push('| Campo | Detalle |')
  lines.push('|---|---|')
  if (d.institucion) lines.push(`| **Institución Educativa** | ${d.institucion} |`)
  if (d.docente) lines.push(`| **Docente** | ${d.docente} |`)
  lines.push(`| **Área Curricular** | ${d.area} |`)
  lines.push(`| **Grado y Sección** | ${d.grado_seccion} |`)
  lines.push(`| **Duración Total** | ${d.duracion_total_min} minutos |`)
  lines.push('')
  lines.push('## II. PROPÓSITO DE APRENDIZAJE (CNEB)')
  lines.push(`- **Competencia CNEB:** ${p.competencia_cneb}`)
  if (p.capacidades?.length) lines.push(`- **Capacidades:** ${p.capacidades.join('; ')}`)
  if (p.desempeno_oficial_cneb) lines.push(`- **Desempeño oficial (CNEB):** ${p.desempeno_oficial_cneb}`)
  if (p.desempeno_precisado) lines.push(`- **Desempeño precisado:** ${p.desempeno_precisado}`)
  if (p.evidencia_aprendizaje) lines.push(`- **Evidencia:** ${p.evidencia_aprendizaje}`)
  if (p.enfoque_transversal) lines.push(`- **Enfoque transversal:** ${p.enfoque_transversal}`)
  lines.push('')
  if (s.situacion_significativa) {
    lines.push('## III. SITUACIÓN SIGNIFICATIVA')
    lines.push(`> ${s.situacion_significativa}`)
    lines.push('')
  }
  lines.push('## IV. SECUENCIA DIDÁCTICA')
  lines.push('| Momento | Tiempo | Procesos pedagógicos | Actividades docente / estudiante |')
  lines.push('|---|:---:|---|---|')
  for (const [label, m] of [
    ['Inicio', seq.inicio],
    ['Desarrollo', seq.desarrollo],
    ['Cierre', seq.cierre],
  ] as Array<[string, SessionMomentoV2]>) {
    lines.push(
      `| **${label}** | ${m.duracion_min} min | ${(m.procesos_pedagogicos || []).join(', ')} | ${(m.actividades_docente_estudiante || []).join(' • ')} |`
    )
  }
  if (s.lista_cotejo?.length) {
    lines.push('')
    lines.push('## V. LISTA DE COTEJO (R.V.M. N.° 094-2020-MINEDU)')
    lines.push('| N.° | Criterio de evaluación | En inicio | En proceso | Logrado |')
    lines.push('|:---:|---|:---:|:---:|:---:|')
    s.lista_cotejo.forEach((c, i) => {
      lines.push(`| ${i + 1} | ${c.criterio} | [ ] | [ ] | [ ] |`)
    })
  }
  return lines.join('\n')
}

export function buildStructuredSessionDocx(
  s: StructuredSessionV2,
  meta: { schoolName?: string; teacherName?: string; year?: string }
): Document {
  const theme = LEVEL_THEMES[s.nivel] || LEVEL_THEMES.Secundaria
  const d = s.datos_informativos
  const p = s.proposito_aprendizaje
  const seq = s.secuencia_didactica

  const makeCell = (text: string, bold = false, bg?: string, pct = 25) =>
    new TableCell({
      width: { size: Math.floor((USABLE_DXA * pct) / 100), type: WidthType.DXA },
      shading: bg ? { type: ShadingType.CLEAR, fill: bg } : undefined,
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
        left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
        right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      },
      margins: { top: 80, bottom: 80, left: 100, right: 100 },
      children: [
        new Paragraph({
          spacing: { before: 0, after: 0, line: 276 },
          children: [
            new TextRun({
              text,
              font: FONT_NAME,
              size: 20,
              bold,
              color: bg === theme.primary ? 'FFFFFF' : '000000',
            }),
          ],
        }),
      ],
    })

  const makeSection = (title: string) =>
    new Paragraph({
      keepNext: true,
      spacing: { before: 200, after: 80 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: theme.primary } },
      children: [new TextRun({ text: title, font: FONT_NAME, size: 24, bold: true, color: theme.primary })],
    })

  const children: Array<Paragraph | Table> = [
    new Paragraph({
      keepNext: true,
      spacing: { before: 0, after: 60 },
      children: [
        new TextRun({
          text: `SESIÓN DE APRENDIZAJE: ${d.titulo}`,
          font: FONT_NAME,
          size: 28,
          bold: true,
          color: theme.primary,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 140 },
      children: [
        new TextRun({
          text: `${s.nivel} · ${d.area} · ${d.grado_seccion} · Duración: ${d.duracion_total_min} minutos`,
          font: FONT_NAME,
          size: 20,
          color: '475569',
        }),
      ],
    }),
    makeSection('I. DATOS INFORMATIVOS'),
    new Table({
      width: { size: USABLE_DXA, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            makeCell(`I.E.: ${d.institucion || meta.schoolName || '________________________'}`, true, theme.light, 50),
            makeCell(`Docente: ${d.docente || meta.teacherName || '________________________'}`, true, theme.light, 50),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            makeCell(`Área: ${d.area}`, false, undefined, 50),
            makeCell(`Grado y Sección: ${d.grado_seccion}`, false, undefined, 50),
          ],
        }),
      ],
    }),
    makeSection('II. PROPÓSITO DE APRENDIZAJE (CNEB)'),
    new Table({
      width: { size: USABLE_DXA, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({ cantSplit: true, children: [makeCell('Competencia CNEB', true, theme.primary, 30), makeCell(p.competencia_cneb, false, undefined, 70)] }),
        new TableRow({ cantSplit: true, children: [makeCell('Capacidades', true, theme.light, 30), makeCell((p.capacidades || []).join('; '), false, undefined, 70)] }),
        new TableRow({ cantSplit: true, children: [makeCell('Desempeño oficial (CNEB)', true, theme.light, 30), makeCell(p.desempeno_oficial_cneb, false, undefined, 70)] }),
        new TableRow({ cantSplit: true, children: [makeCell('Desempeño precisado', true, theme.light, 30), makeCell(p.desempeno_precisado, false, undefined, 70)] }),
        new TableRow({ cantSplit: true, children: [makeCell('Evidencia de aprendizaje', true, theme.light, 30), makeCell(p.evidencia_aprendizaje, false, undefined, 70)] }),
        new TableRow({ cantSplit: true, children: [makeCell('Enfoque transversal', true, theme.light, 30), makeCell(p.enfoque_transversal, false, undefined, 70)] }),
      ],
    }),
  ]

  if (s.situacion_significativa) {
    children.push(
      makeSection('III. SITUACIÓN SIGNIFICATIVA'),
      new Paragraph({
        shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' },
        border: { left: { style: BorderStyle.SINGLE, size: 18, color: theme.primary } },
        indent: { left: 160 },
        spacing: { before: 60, after: 120, line: 276 },
        children: [new TextRun({ text: s.situacion_significativa, font: FONT_NAME, size: 21 })],
      })
    )
  }

  children.push(
    makeSection('IV. SECUENCIA DIDÁCTICA'),
    new Table({
      width: { size: USABLE_DXA, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            makeCell('Momento', true, theme.primary, 16),
            makeCell('Tiempo', true, theme.primary, 12),
            makeCell('Procesos pedagógicos', true, theme.primary, 26),
            makeCell('Actividades docente / estudiante', true, theme.primary, 46),
          ],
        }),
        ...([
          ['Inicio', seq.inicio],
          ['Desarrollo', seq.desarrollo],
          ['Cierre', seq.cierre],
        ] as Array<[string, SessionMomentoV2]>).map(
          ([label, m]) =>
            new TableRow({
              cantSplit: true,
              children: [
                makeCell(label, true, theme.light, 16),
                makeCell(`${m.duracion_min} min`, true, undefined, 12),
                makeCell((m.procesos_pedagogicos || []).join('\n'), false, undefined, 26),
                makeCell((m.actividades_docente_estudiante || []).map((a) => `• ${a}`).join('\n'), false, undefined, 46),
              ],
            })
        ),
      ],
    })
  )

  if (s.lista_cotejo?.length) {
    children.push(
      makeSection('V. LISTA DE COTEJO (R.V.M. N.° 094-2020-MINEDU)'),
      new Table({
        width: { size: USABLE_DXA, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              makeCell('N.°', true, theme.primary, 8),
              makeCell('Criterio de evaluación', true, theme.primary, 56),
              makeCell('Inicio', true, theme.primary, 12),
              makeCell('Proceso', true, theme.primary, 12),
              makeCell('Logrado', true, theme.primary, 12),
            ],
          }),
          ...s.lista_cotejo.map(
            (c, i) =>
              new TableRow({
                cantSplit: true,
                children: [
                  makeCell(String(i + 1), true, undefined, 8),
                  makeCell(c.criterio, false, undefined, 56),
                  makeCell('☐', false, undefined, 12),
                  makeCell('☐', false, undefined, 12),
                  makeCell('☐', false, undefined, 12),
                ],
              })
          ),
        ],
      })
    )
  }

  return new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: convertMillimetersToTwip(210), height: convertMillimetersToTwip(297) },
            margin: {
              top: convertMillimetersToTwip(20),
              right: convertMillimetersToTwip(20),
              bottom: convertMillimetersToTwip(20),
              left: convertMillimetersToTwip(20),
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: `Sesión de Aprendizaje · ${d.area} · ${meta.year || '2026'}   |   Página `, font: FONT_NAME, size: 18, color: '64748B' }),
                  new TextRun({ children: [PageNumber.CURRENT], font: FONT_NAME, size: 18, color: '64748B' }),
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

export function buildStructuredSessionPdf(
  pdf: jsPDF,
  s: StructuredSessionV2,
  meta: { schoolName?: string; year?: string }
): void {
  const theme = LEVEL_THEMES[s.nivel] || LEVEL_THEMES.Secundaria
  const d = s.datos_informativos
  const p = s.proposito_aprendizaje
  const seq = s.secuencia_didactica
  const margin = 20
  const usableW = 170
  let y = 22

  const ensureSpace = (needed: number) => {
    if (y + needed > 275) {
      pdf.addPage()
      y = 22
    }
  }

  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(14)
  pdf.setTextColor(...theme.rgb)
  const titleLines = pdf.splitTextToSize(`SESIÓN DE APRENDIZAJE: ${d.titulo}`, usableW)
  pdf.text(titleLines, margin, y)
  y += titleLines.length * 6 + 2

  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9.5)
  pdf.setTextColor(71, 85, 105)
  pdf.text(`${s.nivel} · ${d.area} · ${d.grado_seccion} · ${d.duracion_total_min} min · ${d.institucion || meta.schoolName || ''}`, margin, y)
  y += 8

  const drawSec = (title: string) => {
    ensureSpace(14)
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(11.5)
    pdf.setTextColor(...theme.rgb)
    pdf.text(title, margin, y)
    pdf.setDrawColor(...theme.rgb)
    pdf.setLineWidth(0.4)
    pdf.line(margin, y + 1.5, margin + usableW, y + 1.5)
    y += 7
  }

  drawSec('I. PROPÓSITO DE APRENDIZAJE (CNEB)')
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9.5)
  pdf.setTextColor(0, 0, 0)
  for (const line of [
    `Competencia: ${p.competencia_cneb}`,
    `Desempeño oficial: ${p.desempeno_oficial_cneb}`,
    `Desempeño precisado: ${p.desempeno_precisado}`,
    `Evidencia: ${p.evidencia_aprendizaje}`,
  ]) {
    const wrapped = pdf.splitTextToSize(line, usableW)
    ensureSpace(wrapped.length * 4.5 + 2)
    pdf.text(wrapped, margin, y)
    y += wrapped.length * 4.5 + 2
  }

  drawSec('II. SECUENCIA DIDÁCTICA')
  for (const [label, m] of [
    ['INICIO', seq.inicio],
    ['DESARROLLO', seq.desarrollo],
    ['CIERRE', seq.cierre],
  ] as Array<[string, SessionMomentoV2]>) {
    ensureSpace(14)
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10)
    pdf.setTextColor(...theme.rgb)
    pdf.text(`${label} (${m.duracion_min} min)`, margin, y)
    y += 5
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9.5)
    pdf.setTextColor(0, 0, 0)
    const body = pdf.splitTextToSize((m.actividades_docente_estudiante || []).map((a) => `• ${a}`).join('\n'), usableW - 4)
    ensureSpace(body.length * 4.5 + 3)
    pdf.text(body, margin + 4, y)
    y += body.length * 4.5 + 3
  }
}
