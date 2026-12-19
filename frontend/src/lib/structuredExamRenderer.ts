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
  TabStopType,
  TextRun,
  VerticalAlignTable,
  WidthType,
} from 'docx'
import { jsPDF } from 'jspdf'
import { patchPdfSafeText } from './pdfSafeText'

export interface StructuredExamV2 {
  matriz_especificaciones: {
    titulo: string
    institucion?: string
    area: string
    grado_seccion: string
    duracion_minutos: number
    competencia_cneb: string
    enfoque_transversal?: string
    filas: Array<{
      id: string
      numero?: number
      capacidad: string
      desempeno_precisado: string
      indicador: string
      dificultad: string
      evidencia: string
      nivel_cognitivo?: string
      puntaje?: number
    }>
  }
  examen_estudiante: {
    titulo: string
    area: string
    grado_seccion: string
    duracion_minutos: number
    tipo_evaluacion: 'competencias' | 'vigesimal'
    puntaje_total?: number | null
    instrucciones: string[]
    secciones: Array<{
      titulo: string
      caso_lectura?: { titulo?: string | null; texto: string } | null
      tabla_datos?: { titulo?: string | null; columnas: string[]; filas: string[][] } | null
      placeholder_imagen?: string | null
      preguntas: Array<
        | { id: string; tipo: 'opcion_multiple'; enunciado: string; opciones: string[]; puntaje?: number; tabla_datos?: { titulo?: string | null; columnas: string[]; filas: string[][] } | null }
        | { id: string; tipo: 'verdadero_falso'; enunciado: string; lineas_justificacion?: number; puntaje?: number; tabla_datos?: { titulo?: string | null; columnas: string[]; filas: string[][] } | null }
        | { id: string; tipo: 'relacionar'; consigna: string; columna_izquierda: string[]; columna_derecha: string[]; puntaje?: number; tabla_datos?: { titulo?: string | null; columnas: string[]; filas: string[][] } | null }
        | { id: string; tipo: 'abierta'; enunciado: string; lineas_respuesta?: number; puntaje?: number; tabla_datos?: { titulo?: string | null; columnas: string[]; filas: string[][] } | null }
      >
    }>
  }
  clave_respuestas: Array<{
    id: string
    numero?: number
    respuesta_correcta: string
    fundamentacion_cientifica: string
    criterio_evaluacion: string
    puntaje?: number
    procedimiento?: string
    errores_frecuentes?: string
    criterios_puntaje?: string
  }>
  criterios_evaluacion: {
    norma_referencia: string
    descriptores_minedu: Array<{ nivel: 'AD' | 'A' | 'B' | 'C'; titulo?: string; descriptor: string }>
    rubrica: Array<{ criterio: string; AD: string; A: string; B: string; C: string }>
  }
}

const PALETTE = {
  navy: '1E3A5F',
  accentLight: 'EBF3FA',
  textDark: '334155',
  border: 'CBD5E1',
  readingBg: 'F1F5F9',
  placeholderBg: 'F8FAFC',
  placeholderBorder: '64748B',
  white: 'FFFFFF',
  black: '000000',
} as const


/** Sufijo de puntaje visible solo en evaluación vigesimal: " (2 pts)". */
function ptsSuffix(q: { puntaje?: number }, tipo: 'competencias' | 'vigesimal'): string {
  return tipo === 'vigesimal' && typeof q.puntaje === 'number' && q.puntaje > 0 ? `  (${q.puntaje} pts)` : ''
}

function formatPts(pts?: number | null): string {
  if (typeof pts !== 'number' || !Number.isFinite(pts) || pts <= 0) return '-'
  return pts === 1 ? '1 pt' : `${pts} pts`
}

function resolveQuestionScores(exam: StructuredExamV2): number[] {
  const flatQuestions = exam.examen_estudiante.secciones.flatMap((s) => s.preguntas || [])
  return exam.matriz_especificaciones.filas.map((f, idx) => {
    const q = flatQuestions[idx] as { puntaje?: number } | undefined
    const k = exam.clave_respuestas[idx] as { puntaje?: number } | undefined
    const raw = f.puntaje ?? q?.puntaje ?? k?.puntaje
    return typeof raw === 'number' && Number.isFinite(raw) ? raw : 0
  })
}

export interface ParsedMarkdownTable {
  headers: string[]
  rows: string[][]
}

/**
 * Extrae bloques de tablas Markdown (líneas consecutivas que empiezan y terminan con `|`,
 * tolerando separadores mal formados como `|:--:--:--|` o `|---|---|`) y devuelve el texto
 * limpio sin pipes crudos junto con las tablas parseadas.
 */
export function extractMarkdownTables(text: string): { cleanText: string; tables: ParsedMarkdownTable[] } {
  if (!text || !text.includes('|')) {
    return { cleanText: text, tables: [] }
  }
  const lines = text.split(/\r?\n/)
  const cleanLines: string[] = []
  const tables: ParsedMarkdownTable[] = []
  const isPipeRow = (line: string) => {
    const t = line.trim()
    return t.startsWith('|') && t.endsWith('|') && t.length >= 2
  }
  const isSeparatorRow = (line: string) => {
    const t = line.trim()
    return /^\|[\s:-]+(?:\|[\s:-]+)*\|$/.test(t) && t.includes('-')
  }
  const splitCells = (line: string) =>
    line
      .trim()
      .slice(1, -1)
      .split('|')
      .map((c) => c.trim())

  let i = 0
  while (i < lines.length) {
    if (isPipeRow(lines[i])) {
      const block: string[] = []
      while (i < lines.length && isPipeRow(lines[i])) {
        block.push(lines[i])
        i++
      }
      if (block.length >= 2) {
        const headers = splitCells(block[0])
        const rows: string[][] = []
        for (let r = 1; r < block.length; r++) {
          if (isSeparatorRow(block[r])) continue
          rows.push(splitCells(block[r]))
        }
        if (headers.length > 0 && rows.length > 0) {
          tables.push({ headers, rows })
          continue
        }
      }
      cleanLines.push(...block)
    } else {
      cleanLines.push(lines[i])
      i++
    }
  }

  return {
    cleanText: cleanLines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    tables,
  }
}

/** Texto enriquecido de la clave: fundamentación + procedimiento + errores frecuentes + criterios de puntaje. */
function keyDetail(k: StructuredExamV2['clave_respuestas'][number]): string {
  const parts = [k.fundamentacion_cientifica]
  if (k.procedimiento?.trim()) parts.push(`Procedimiento: ${k.procedimiento.trim()}`)
  if (k.errores_frecuentes?.trim()) parts.push(`Errores frecuentes: ${k.errores_frecuentes.trim()}`)
  if (k.criterios_puntaje?.trim()) parts.push(`Puntaje: ${k.criterios_puntaje.trim()}`)
  return parts.filter(Boolean).join('\n')
}

function levelLabel(f: { dificultad: string; nivel_cognitivo?: string }): string {
  return f.nivel_cognitivo ? `${f.dificultad} · ${f.nivel_cognitivo}` : f.dificultad
}

const FONT_NAME = 'Arial'
const USABLE_DXA = Math.floor(convertMillimetersToTwip(170)) // 210 - 20 - 20 = 170 mm

export function extractStructuredExamV2(rawText: string): StructuredExamV2 | null {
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
    if (obj?.matriz_especificaciones && obj?.examen_estudiante && Array.isArray(obj?.clave_respuestas) && obj?.criterios_evaluacion) {
      // Numeración programática 1..N e integridad de IDs
      const idToNum = new Map<string, number>()
      let qNum = 0
      for (const sec of obj.examen_estudiante.secciones || []) {
        for (const q of sec.preguntas || []) {
          qNum++
          q.id = String(q.id || `q${qNum}`)
          idToNum.set(q.id, qNum)
        }
      }
      for (const f of obj.matriz_especificaciones.filas || []) {
        if (idToNum.has(String(f.id))) f.numero = idToNum.get(String(f.id))
      }
      for (const k of obj.clave_respuestas || []) {
        if (idToNum.has(String(k.id))) k.numero = idToNum.get(String(k.id))
      }
      return obj as StructuredExamV2
    }
  } catch {
    return null
  }
  return null
}

function splitGradeAndSection(raw: string): { grade: string; section: string } {
  const s = (raw || '').trim()
  const secMatch = s.match(/["“']([A-Z])["”']|secci[oó]n\s*[:\-]?\s*([A-Z])/i)
  const section = secMatch ? (secMatch[1] || secMatch[2] || '').toUpperCase() : ''
  const grade = s
    .replace(/["“'][A-Z]["”']/gi, '')
    .replace(/\s*[-–—]\s*$/, '')
    .trim()
  return { grade: grade || s, section }
}

function makeDocxSectionTitle(text: string, pageBreakBefore = false): Paragraph {
  return new Paragraph({
    pageBreakBefore,
    keepNext: true,
    keepLines: true,
    spacing: { before: pageBreakBefore ? 0 : 240, after: 120 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: PALETTE.navy, space: 4 } },
    children: [
      new TextRun({
        text,
        font: FONT_NAME,
        size: 24, // 12 pt
        bold: true,
        color: PALETTE.navy,
      }),
    ],
  })
}

function makeDocxTable(headers: string[], rows: string[][], colPcts?: number[]): Table {
  const widths = colPcts
    ? colPcts.map((p, idx) =>
        idx === colPcts.length - 1
          ? USABLE_DXA - colPcts.slice(0, -1).reduce((a, b) => a + Math.floor((USABLE_DXA * b) / 100), 0)
          : Math.floor((USABLE_DXA * p) / 100)
      )
    : headers.map((_, idx) =>
        idx === headers.length - 1
          ? USABLE_DXA - Math.floor(USABLE_DXA / headers.length) * (headers.length - 1)
          : Math.floor(USABLE_DXA / headers.length)
      )

  const bdr = { style: BorderStyle.SINGLE, size: 4, color: PALETTE.border }
  const pad = { top: 80, bottom: 80, left: 100, right: 100 }

  return new Table({
    width: { size: USABLE_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: widths,
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: headers.map(
          (h, ci) =>
            new TableCell({
              width: { size: widths[ci], type: WidthType.DXA },
              shading: { fill: PALETTE.navy, type: ShadingType.CLEAR },
              margins: pad,
              borders: { top: bdr, bottom: bdr, left: bdr, right: bdr },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [new TextRun({ text: h, font: FONT_NAME, size: 20, bold: true, color: PALETTE.white })],
                }),
              ],
            })
        ),
      }),
      ...rows.map(
        (r, ri) =>
          new TableRow({
            cantSplit: true,
            children: headers.map(
              (_, ci) =>
                new TableCell({
                  width: { size: widths[ci], type: WidthType.DXA },
                  shading: ri % 2 === 1 ? { fill: PALETTE.placeholderBg, type: ShadingType.CLEAR } : undefined,
                  margins: pad,
                  borders: { top: bdr, bottom: bdr, left: bdr, right: bdr },
                  children: String(r[ci] || '')
                    .split('\n')
                    .map(
                      (ln) =>
                        new Paragraph({
                          spacing: { before: 0, after: 30, line: 276 },
                          children: [
                            new TextRun({
                              text: ln,
                              font: FONT_NAME,
                              size: 20,
                              color: PALETTE.black,
                            }),
                          ],
                        })
                    ),
                })
            ),
          })
      ),
    ],
  })
}

export function buildStructuredExamDocx(
  exam: StructuredExamV2,
  meta: { schoolName?: string; teacherName?: string; year?: string } = {}
): Document {
  const children: (Paragraph | Table)[] = []
  const school = meta.schoolName?.trim() || exam.matriz_especificaciones.institucion || ''
  const bdrThin = { style: BorderStyle.SINGLE, size: 4, color: PALETTE.border }

  // ── BLOQUE 1 (PÁGINA 1): MATRIZ DE ESPECIFICACIONES (USO DOCENTE) ───────────
  if (school) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { before: 0, after: 40 },
        children: [new TextRun({ text: `${school.toUpperCase()} · USO DOCENTE`, font: FONT_NAME, size: 18, color: PALETTE.placeholderBorder })],
      })
    )
  }
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 60 },
      children: [
        new TextRun({
          text: (exam.matriz_especificaciones.titulo || 'MATRIZ DE ESPECIFICACIONES').toUpperCase(),
          font: FONT_NAME,
          size: 28,
          bold: true,
          color: PALETTE.navy,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 140 },
      children: [
        new TextRun({
          text: `${exam.matriz_especificaciones.area} · ${exam.matriz_especificaciones.grado_seccion} · Duración: ${exam.matriz_especificaciones.duracion_minutos} min`,
          font: FONT_NAME,
          size: 20,
          italics: true,
          color: PALETTE.textDark,
        }),
      ],
    })
  )

  children.push(makeDocxSectionTitle('1. Alineación curricular CNEB'))
  children.push(
    makeDocxTable(
      ['Elemento curricular', 'Descripción'],
      [
        ['Competencia CNEB', exam.matriz_especificaciones.competencia_cneb],
        ['Enfoque transversal', exam.matriz_especificaciones.enfoque_transversal || 'Enfoque Ambiental / Búsqueda de la Excelencia'],
      ],
      [28, 72]
    )
  )

  children.push(makeDocxSectionTitle('2. Matriz de especificaciones'))
  children.push(
    makeDocxTable(
      ['N.°', 'Capacidad', 'Desempeño precisado', 'Indicador', 'Dificultad / Nivel', 'Evidencia'],
      exam.matriz_especificaciones.filas.map((f, idx) => [
        String(f.numero ?? idx + 1),
        f.capacidad,
        f.desempeno_precisado,
        f.indicador,
        levelLabel(f),
        f.evidencia,
      ]),
      [6, 16, 22, 22, 19, 15]
    )
  )

  // ── BLOQUE 2 (PÁGINA NUEVA): EXAMEN DEL ESTUDIANTE ──────────────────────────
  const ex = exam.examen_estudiante
  const { grade, section } = splitGradeAndSection(ex.grado_seccion)

  children.push(
    new Paragraph({
      pageBreakBefore: true,
      alignment: AlignmentType.CENTER,
      keepNext: true,
      spacing: { before: 0, after: 40 },
      children: [
        new TextRun({
          text: ex.titulo.toUpperCase(),
          font: FONT_NAME,
          size: 28,
          bold: true,
          color: PALETTE.navy,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      keepNext: true,
      spacing: { before: 0, after: 140 },
      children: [
        new TextRun({
          text: `${ex.area} · ${ex.grado_seccion}${school ? ` · ${school}` : ''}`,
          font: FONT_NAME,
          size: 20,
          italics: true,
          color: PALETTE.textDark,
        }),
      ],
    })
  )

  // Recuadro limpio de 2 columnas (SOLO aquí en el examen del estudiante)
  const colW = Math.floor(USABLE_DXA / 2)
  const infoCell = (label: string, val: string) =>
    new TableCell({
      width: { size: colW, type: WidthType.DXA },
      margins: { top: 70, bottom: 70, left: 100, right: 100 },
      borders: { top: bdrThin, bottom: bdrThin, left: bdrThin, right: bdrThin },
      children: [
        new Paragraph({
          spacing: { before: 0, after: 0 },
          children: [
            new TextRun({ text: `${label}: `, font: FONT_NAME, size: 20, bold: true, color: PALETTE.navy }),
            new TextRun({ text: val, font: FONT_NAME, size: 20, color: PALETTE.black }),
          ],
        }),
      ],
    })

  const studentRows = [
    new TableRow({
      cantSplit: true,
      children: [
        infoCell('Apellidos y nombres', '____________________________________'),
        infoCell('Fecha', '____ / ____ / 2026'),
      ],
    }),
    new TableRow({
      cantSplit: true,
      children: [
        infoCell('Grado', grade || '________'),
        infoCell('Sección', section || '________'),
      ],
    }),
    new TableRow({
      cantSplit: true,
      children: [
        infoCell('Área', ex.area),
        infoCell(
          'Duración',
          ex.tipo_evaluacion === 'vigesimal' && ex.puntaje_total
            ? `${ex.duracion_minutos} min  |  Puntaje: ${ex.puntaje_total} pts`
            : `${ex.duracion_minutos} minutos`
        ),
      ],
    }),
  ]

  children.push(
    new Table({
      width: { size: USABLE_DXA, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      columnWidths: [colW, USABLE_DXA - colW],
      rows: studentRows,
    }),
    new Paragraph({ spacing: { before: 0, after: 100 }, children: [] })
  )

  // Instrucciones breves
  if (ex.instrucciones.length > 0) {
    children.push(
      new Paragraph({
        spacing: { before: 40, after: 120, line: 276 },
        children: [
          new TextRun({ text: 'Instrucciones: ', font: FONT_NAME, size: 21, bold: true, color: PALETTE.navy }),
          new TextRun({ text: ex.instrucciones.join(' '), font: FONT_NAME, size: 21, italics: true, color: PALETTE.textDark }),
        ],
      })
    )
  }

  let qNum = 0
  const indent06Cm = Math.floor(convertMillimetersToTwip(6))

  for (const sec of ex.secciones) {
    children.push(makeDocxSectionTitle(sec.titulo))

    // Caso de lectura (borde izquierdo 3pt azul oscuro + fondo #F1F5F9)
    if (sec.caso_lectura?.texto) {
      children.push(
        new Table({
          width: { size: USABLE_DXA, type: WidthType.DXA },
          layout: TableLayoutType.FIXED,
          columnWidths: [USABLE_DXA],
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: USABLE_DXA, type: WidthType.DXA },
                  shading: { fill: PALETTE.readingBg, type: ShadingType.CLEAR },
                  margins: { top: 100, bottom: 100, left: 140, right: 140 },
                  borders: {
                    left: { style: BorderStyle.SINGLE, size: 24, color: PALETTE.navy }, // 3 pt
                    top: { style: BorderStyle.NONE, size: 0, color: PALETTE.white },
                    right: { style: BorderStyle.NONE, size: 0, color: PALETTE.white },
                    bottom: { style: BorderStyle.NONE, size: 0, color: PALETTE.white },
                  },
                  children: [
                    ...(sec.caso_lectura.titulo
                      ? [
                          new Paragraph({
                            spacing: { before: 0, after: 60 },
                            children: [
                              new TextRun({
                                text: sec.caso_lectura.titulo,
                                font: FONT_NAME,
                                size: 21,
                                bold: true,
                                color: PALETTE.navy,
                              }),
                            ],
                          }),
                        ]
                      : []),
                    new Paragraph({
                      alignment: AlignmentType.JUSTIFIED,
                      spacing: { before: 0, after: 0, line: 312 },
                      children: [
                        new TextRun({
                          text: sec.caso_lectura.texto,
                          font: FONT_NAME,
                          size: 21,
                          color: PALETTE.black,
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        new Paragraph({ spacing: { before: 0, after: 100 }, children: [] })
      )
    }

    // Placeholder de imagen (UN SOLO recuadro punteado #64748B, fondo #F8FAFC, ~6.5 cm)
    if (sec.placeholder_imagen && sec.placeholder_imagen.toLowerCase() !== 'null') {
      const dashed = { style: BorderStyle.DASHED, size: 8, color: PALETTE.placeholderBorder }
      children.push(
        new Table({
          width: { size: USABLE_DXA, type: WidthType.DXA },
          layout: TableLayoutType.FIXED,
          columnWidths: [USABLE_DXA],
          rows: [
            new TableRow({
              cantSplit: true,
              height: { value: convertMillimetersToTwip(64), rule: 'atLeast' as any },
              children: [
                new TableCell({
                  width: { size: USABLE_DXA, type: WidthType.DXA },
                  verticalAlign: VerticalAlignTable.CENTER,
                  shading: { fill: PALETTE.placeholderBg, type: ShadingType.CLEAR },
                  margins: { top: 120, bottom: 120, left: 160, right: 160 },
                  borders: { top: dashed, bottom: dashed, left: dashed, right: dashed },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      children: [
                        new TextRun({
                          text: `Espacio para insertar imagen: ${sec.placeholder_imagen}`,
                          font: FONT_NAME,
                          size: 20,
                          italics: true,
                          color: PALETTE.placeholderBorder,
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        new Paragraph({ spacing: { before: 0, after: 120 }, children: [] })
      )
    }

    for (const q of sec.preguntas) {
      qNum++

      if (q.tipo === 'opcion_multiple') {
        children.push(
          new Paragraph({
            keepNext: true,
            keepLines: true,
            spacing: { before: 160, after: 80, line: 300 },
            children: [
              new TextRun({ text: `${qNum}. ${q.enunciado}${ptsSuffix(q, ex.tipo_evaluacion)}`, font: FONT_NAME, size: 22, bold: true, color: PALETTE.black }),
            ],
          })
        )
        q.opciones.forEach((opt, oi) => {
          const isLast = oi === q.opciones.length - 1
          children.push(
            new Paragraph({
              keepNext: !isLast,
              keepLines: true,
              indent: { left: indent06Cm },
              spacing: { before: 0, after: isLast ? 140 : 60, line: 288 },
              children: [
                new TextRun({
                  text: `${String.fromCharCode(97 + oi)}) ${opt}`,
                  font: FONT_NAME,
                  size: 21,
                  color: PALETTE.black,
                }),
              ],
            })
          )
        })
      } else if (q.tipo === 'verdadero_falso') {
        const linesCount = Math.max(2, q.lineas_justificacion || 2)
        children.push(
          new Paragraph({
            keepNext: true,
            keepLines: true,
            tabStops: [{ type: TabStopType.RIGHT, position: USABLE_DXA }],
            spacing: { before: 160, after: 60, line: 300 },
            children: [
              new TextRun({ text: `${qNum}. ${q.enunciado}${ptsSuffix(q, ex.tipo_evaluacion)}`, font: FONT_NAME, size: 22, bold: true, color: PALETTE.black }),
              new TextRun({ text: '\t[  ] V   [  ] F', font: FONT_NAME, size: 21, bold: true, color: PALETTE.navy }),
            ],
          })
        )
        for (let li = 0; li < linesCount; li++) {
          children.push(
            new Paragraph({
              keepNext: li < linesCount - 1,
              indent: { left: indent06Cm },
              spacing: { before: 160, after: li === linesCount - 1 ? 140 : 40 },
              border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: PALETTE.border, space: 2 } },
              children:
                li === 0
                  ? [new TextRun({ text: 'Justificación: ', font: FONT_NAME, size: 20, italics: true, color: PALETTE.textDark })]
                  : [],
            })
          )
        }
      } else if (q.tipo === 'relacionar') {
        children.push(
          new Paragraph({
            keepNext: true,
            keepLines: true,
            spacing: { before: 160, after: 100, line: 300 },
            children: [
              new TextRun({ text: `${qNum}. ${q.consigna}${ptsSuffix(q, ex.tipo_evaluacion)}`, font: FONT_NAME, size: 22, bold: true, color: PALETTE.black }),
            ],
          })
        )
        const rows = q.columna_izquierda.map((left, idx) => [
          `${idx + 1}. ${left}`,
          '(     )',
          `${String.fromCharCode(65 + idx)}. ${q.columna_derecha[idx] || ''}`,
        ])
        children.push(
          makeDocxTable(['Columna A', 'Rpta.', 'Columna B'], rows, [42, 12, 46]),
          new Paragraph({ spacing: { before: 0, after: 140 }, children: [] })
        )
      } else {
        const linesCount = Math.min(6, Math.max(4, q.lineas_respuesta || 4))
        children.push(
          new Paragraph({
            keepNext: true,
            keepLines: true,
            spacing: { before: 160, after: 80, line: 300 },
            children: [
              new TextRun({ text: `${qNum}. ${q.enunciado}${ptsSuffix(q, ex.tipo_evaluacion)}`, font: FONT_NAME, size: 22, bold: true, color: PALETTE.black }),
            ],
          })
        )
        for (let li = 0; li < linesCount; li++) {
          children.push(
            new Paragraph({
              keepNext: li < linesCount - 1,
              indent: { left: indent06Cm },
              spacing: { before: 220, after: li === linesCount - 1 ? 140 : 40 },
              border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: PALETTE.border, space: 2 } },
              children: [],
            })
          )
        }
      }
    }
  }

  // ── BLOQUE 3 (PÁGINA NUEVA): CLAVE DE RESPUESTAS (USO DOCENTE) ──────────────
  children.push(makeDocxSectionTitle('CLAVE DE RESPUESTAS – USO DOCENTE', true))
  children.push(
    makeDocxTable(
      ['N.°', 'Respuesta correcta', 'Fundamentación y procedimiento', 'Criterio de evaluación'],
      exam.clave_respuestas.map((k, idx) => [
        String(k.numero ?? idx + 1),
        k.respuesta_correcta,
        keyDetail(k),
        k.criterio_evaluacion,
      ]),
      [8, 22, 40, 30]
    )
  )

  // ── BLOQUE 4 (PÁGINA NUEVA): CRITERIOS DE EVALUACIÓN Y RÚBRICA ──────────────
  children.push(makeDocxSectionTitle('CRITERIOS DE EVALUACIÓN Y RÚBRICA (USO DOCENTE)', true))
  children.push(
    new Paragraph({
      spacing: { before: 0, after: 120 },
      children: [
        new TextRun({
          text: `Referencia normativa: ${exam.criterios_evaluacion.norma_referencia}`,
          font: FONT_NAME,
          size: 20,
          italics: true,
          color: PALETTE.textDark,
        }),
      ],
    })
  )
  children.push(
    makeDocxTable(
      ['Nivel', 'Descriptor observable MINEDU'],
      exam.criterios_evaluacion.descriptores_minedu.map((d) => [
        d.titulo ? `${d.nivel} – ${d.titulo}` : d.nivel,
        d.descriptor,
      ]),
      [26, 74]
    ),
    new Paragraph({ spacing: { before: 160, after: 80 }, children: [] })
  )

  if (exam.criterios_evaluacion.rubrica.length > 0) {
    children.push(
      makeDocxTable(
        ['Criterio', 'AD (Destacado)', 'A (Esperado)', 'B (Proceso)', 'C (Inicio)'],
        exam.criterios_evaluacion.rubrica.map((r) => [r.criterio, r.AD, r.A, r.B, r.C]),
        [20, 20, 20, 20, 20]
      )
    )
  }

  return new Document({
    compatibility: { version: 15 },
    creator: school,
    lastModifiedBy: meta.teacherName || '',
    title: ex.titulo,
    sections: [
      {
        properties: {
          page: {
            size: { width: convertMillimetersToTwip(210), height: convertMillimetersToTwip(297) },
            margin: {
              top: convertMillimetersToTwip(20),
              bottom: convertMillimetersToTwip(20),
              left: convertMillimetersToTwip(20),
              right: convertMillimetersToTwip(20),
              footer: 560,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                tabStops: [{ type: TabStopType.RIGHT, position: USABLE_DXA }],
                border: { top: { style: BorderStyle.SINGLE, size: 4, color: PALETTE.border, space: 4 } },
                children: [
                  new TextRun({ text: `${ex.area} · ${meta.year || '2026'}\t`, font: FONT_NAME, size: 18, color: PALETTE.placeholderBorder }),
                  new TextRun({ text: 'Página ', font: FONT_NAME, size: 18, color: PALETTE.placeholderBorder }),
                  new TextRun({ children: [PageNumber.CURRENT], font: FONT_NAME, size: 18, color: PALETTE.placeholderBorder }),
                  new TextRun({ text: ' de ', font: FONT_NAME, size: 18, color: PALETTE.placeholderBorder }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT_NAME, size: 18, color: PALETTE.placeholderBorder }),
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

// ── RENDERIZADOR PDF (Capa 2) DESDE EL MISMO JSON ESTRUCTURADO ──────────────
const RGB = {
  navy: [30, 58, 95] as [number, number, number],
  textDark: [51, 65, 85] as [number, number, number],
  border: [203, 213, 225] as [number, number, number],
  readingBg: [241, 245, 249] as [number, number, number],
  placeholderBg: [248, 250, 252] as [number, number, number],
  placeholderBorder: [100, 116, 139] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  black: [0, 0, 0] as [number, number, number],
}

export function buildStructuredExamPdf(
  pdf: jsPDF,
  exam: StructuredExamV2,
  meta: { schoolName?: string; teacherName?: string; year?: string } = {}
): void {
  patchPdfSafeText(pdf)
  const margin = 20 // 2 cm en todos los lados
  const usableW = 170 // 210 - 20 - 20
  const maxY = 277 // 297 - 20
  const lh = (pt: number, f = 1.45) => pt * 0.352778 * f
  let y = margin

  const ensureSpace = (needMm: number) => {
    if (y + needMm > maxY) {
      pdf.addPage()
      y = margin
    }
  }
  const newPage = () => {
    pdf.addPage()
    y = margin
  }

  const drawSectionTitle = (title: string) => {
    ensureSpace(34)
    y += 3
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(12)
    pdf.setTextColor(...RGB.navy)
    pdf.text(title, margin, y + 4)
    pdf.setDrawColor(...RGB.navy)
    pdf.setLineWidth(0.35)
    pdf.line(margin, y + 6, margin + usableW, y + 6)
    y += 10
  }

  const drawTable = (headers: string[], rows: string[][], colPcts: number[]) => {
    const widths = colPcts.map((p) => (usableW * p) / 100)
    const tLh = lh(9.5, 1.25)
    ensureSpace(16)

    pdf.setFillColor(...RGB.navy)
    pdf.setDrawColor(...RGB.border)
    pdf.setLineWidth(0.25)
    const hdrWrapped = headers.map((h, i) => pdf.splitTextToSize(h, widths[i] - 4))
    const hdrH = Math.max(...hdrWrapped.map((a) => a.length)) * tLh + 4
    let cx = margin
    headers.forEach((_, i) => {
      pdf.rect(cx, y, widths[i], hdrH, 'FD')
      cx += widths[i]
    })
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(9.5)
    pdf.setTextColor(...RGB.white)
    cx = margin
    hdrWrapped.forEach((arr, i) => {
      pdf.text(arr, cx + 2, y + 4.5)
      cx += widths[i]
    })
    y += hdrH

    pdf.setFont('helvetica', 'normal')
    pdf.setTextColor(...RGB.black)
    rows.forEach((row, ri) => {
      const cells = headers.map((_, i) => pdf.splitTextToSize(row[i] || '', widths[i] - 4))
      const rH = Math.max(...cells.map((a) => a.length)) * tLh + 4
      ensureSpace(rH + 2)
      cx = margin
      headers.forEach((_, i) => {
        if (ri % 2 === 1) {
          pdf.setFillColor(...RGB.placeholderBg)
          pdf.rect(cx, y, widths[i], rH, 'FD')
        } else {
          pdf.rect(cx, y, widths[i], rH, 'S')
        }
        cx += widths[i]
      })
      cx = margin
      cells.forEach((arr, i) => {
        pdf.text(arr, cx + 2, y + 4.5)
        cx += widths[i]
      })
      y += rH
    })
    y += 4
  }

  // ── BLOQUE 1: MATRIZ DE ESPECIFICACIONES ──
  const school = meta.schoolName?.trim() || exam.matriz_especificaciones.institucion || ''
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(14)
  pdf.setTextColor(...RGB.navy)
  const matrizTitleLines = pdf.splitTextToSize(
    (exam.matriz_especificaciones.titulo || 'MATRIZ DE ESPECIFICACIONES').toUpperCase(),
    usableW
  )
  pdf.text(matrizTitleLines, margin + usableW / 2, y + 4, { align: 'center' })
  y += matrizTitleLines.length * lh(14, 1.2) + 2
  pdf.setFont('helvetica', 'italic')
  pdf.setFontSize(10)
  pdf.setTextColor(...RGB.textDark)
  pdf.text(
    `${exam.matriz_especificaciones.area} · ${exam.matriz_especificaciones.grado_seccion} · Duración: ${exam.matriz_especificaciones.duracion_minutos} min`,
    margin + usableW / 2,
    y + 3,
    { align: 'center' }
  )
  y += 8

  drawSectionTitle('1. Alineación curricular CNEB')
  drawTable(
    ['Elemento curricular', 'Descripción'],
    [
      ['Competencia CNEB', exam.matriz_especificaciones.competencia_cneb],
      ['Enfoque transversal', exam.matriz_especificaciones.enfoque_transversal || 'Enfoque Ambiental'],
    ],
    [28, 72]
  )

  drawSectionTitle('2. Matriz de especificaciones')
  const isVigesimal = exam.examen_estudiante.tipo_evaluacion === 'vigesimal'
  const resolvedScores = resolveQuestionScores(exam)
  if (isVigesimal) {
    drawTable(
      ['N.°', 'Capacidad', 'Desempeño precisado', 'Indicador', 'Dificultad / Nivel', 'Puntaje', 'Evidencia'],
      exam.matriz_especificaciones.filas.map((f, idx) => [
        String(f.numero ?? idx + 1),
        f.capacidad,
        f.desempeno_precisado,
        f.indicador,
        levelLabel(f),
        formatPts(resolvedScores[idx]),
        f.evidencia,
      ]),
      [5, 15, 21, 21, 16, 8, 14]
    )
  } else {
    drawTable(
      ['N.°', 'Capacidad', 'Desempeño precisado', 'Indicador', 'Dificultad / Nivel', 'Evidencia'],
      exam.matriz_especificaciones.filas.map((f, idx) => [
        String(f.numero ?? idx + 1),
        f.capacidad,
        f.desempeno_precisado,
        f.indicador,
        levelLabel(f),
        f.evidencia,
      ]),
      [6, 16, 22, 22, 19, 15]
    )
  }

  // ── BLOQUE 2: EXAMEN DEL ESTUDIANTE ──
  newPage()
  const ex = exam.examen_estudiante
  const { grade, section } = splitGradeAndSection(ex.grado_seccion)

  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(14)
  pdf.setTextColor(...RGB.navy)
  const titleLines = pdf.splitTextToSize(ex.titulo.toUpperCase(), usableW)
  pdf.text(titleLines, margin + usableW / 2, y + 4, { align: 'center' })
  y += titleLines.length * lh(14, 1.2) + 2

  pdf.setFont('helvetica', 'italic')
  pdf.setFontSize(10)
  pdf.setTextColor(...RGB.textDark)
  pdf.text(`${ex.area} · ${ex.grado_seccion}${school ? ` · ${school}` : ''}`, margin + usableW / 2, y + 2, { align: 'center' })
  y += 7

  // Tabla limpia de 2 columnas (SOLO aquí)
  const halfW = usableW / 2
  const rH = 8
  const infoPairs: Array<[string, string, string, string]> = [
    ['Apellidos y nombres:', '__________________________________', 'Fecha:', '____ / ____ / 2026'],
    ['Grado:', grade || '________', 'Sección:', section || '________'],
    [
      'Área:',
      ex.area,
      'Duración:',
      ex.tipo_evaluacion === 'vigesimal' && ex.puntaje_total ? `${ex.duracion_minutos} min | ${ex.puntaje_total} pts` : `${ex.duracion_minutos} minutos`,
    ],
  ]
  pdf.setDrawColor(...RGB.border)
  pdf.setLineWidth(0.25)
  for (const [l1, v1, l2, v2] of infoPairs) {
    pdf.rect(margin, y, halfW, rH, 'S')
    pdf.rect(margin + halfW, y, halfW, rH, 'S')
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(9.5)
    pdf.setTextColor(...RGB.navy)
    pdf.text(l1, margin + 2, y + 5.2)
    pdf.setFont('helvetica', 'normal')
    pdf.setTextColor(...RGB.black)
    pdf.text(v1, margin + 38, y + 5.2)

    pdf.setFont('helvetica', 'bold')
    pdf.setTextColor(...RGB.navy)
    pdf.text(l2, margin + halfW + 2, y + 5.2)
    pdf.setFont('helvetica', 'normal')
    pdf.setTextColor(...RGB.black)
    pdf.text(v2, margin + halfW + 22, y + 5.2)
    y += rH
  }
  y += 4

  if (ex.instrucciones.length > 0) {
    pdf.setFont('helvetica', 'italic')
    pdf.setFontSize(10)
    pdf.setTextColor(...RGB.textDark)
    const instLines = pdf.splitTextToSize(`Instrucciones: ${ex.instrucciones.join(' ')}`, usableW)
    pdf.text(instLines, margin, y + 4)
    y += instLines.length * lh(10, 1.35) + 4
  }

  let qNum = 0
  const lhQ = lh(10.5, 1.45)

  for (const sec of ex.secciones) {
    drawSectionTitle(sec.titulo)

    if (sec.caso_lectura?.texto) {
      const innerW = usableW - 8
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(10.5)
      const tLines = pdf.splitTextToSize(sec.caso_lectura.texto, innerW)
      const boxH = (sec.caso_lectura.titulo ? 7 : 0) + tLines.length * lhQ + 6
      ensureSpace(boxH)
      pdf.setFillColor(...RGB.readingBg)
      pdf.rect(margin, y, usableW, boxH, 'F')
      pdf.setDrawColor(...RGB.navy)
      pdf.setLineWidth(1.1)
      pdf.line(margin + 0.5, y, margin + 0.5, y + boxH)
      let ry = y + 5
      if (sec.caso_lectura.titulo) {
        pdf.setFont('helvetica', 'bold')
        pdf.setTextColor(...RGB.navy)
        pdf.text(sec.caso_lectura.titulo, margin + 4, ry)
        ry += 6
      }
      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(...RGB.black)
      pdf.text(tLines, margin + 4, ry)
      y += boxH + 5
    }

    const renderStimulusTable = (tabla?: { titulo?: string | null; columnas: string[]; filas: string[][] } | null) => {
      if (!tabla || !Array.isArray(tabla.columnas) || tabla.columnas.length === 0 || !Array.isArray(tabla.filas) || tabla.filas.length === 0) {
        return
      }
      if (tabla.titulo) {
        ensureSpace(14)
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(9.5)
        pdf.setTextColor(...RGB.navy)
        pdf.text(tabla.titulo, margin, y + 3.5)
        y += 5.5
      }
      const colCount = tabla.columnas.length
      const pct = Math.floor(100 / colCount)
      const colPcts = tabla.columnas.map((_, idx) => (idx === colCount - 1 ? 100 - pct * (colCount - 1) : pct))
      drawTable(tabla.columnas, tabla.filas, colPcts)
    }

    renderStimulusTable(sec.tabla_datos)

    if (sec.tabla_datos && Array.isArray(sec.tabla_datos.columnas) && sec.tabla_datos.columnas.length > 0 && Array.isArray(sec.tabla_datos.filas) && sec.tabla_datos.filas.length > 0) {
      if (sec.tabla_datos.titulo) {
        ensureSpace(14)
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(9.5)
        pdf.setTextColor(...RGB.navy)
        pdf.text(sec.tabla_datos.titulo, margin, y + 3.5)
        y += 5.5
      }
      const colCount = sec.tabla_datos.columnas.length
      const pct = Math.floor(100 / colCount)
      const colPcts = sec.tabla_datos.columnas.map((_, idx) => (idx === colCount - 1 ? 100 - pct * (colCount - 1) : pct))
      drawTable(sec.tabla_datos.columnas, sec.tabla_datos.filas, colPcts)
    }

    if (sec.placeholder_imagen && sec.placeholder_imagen.toLowerCase() !== 'null') {
      const boxH = 62 // ~6.2 cm
      ensureSpace(boxH + 6)
      pdf.setFillColor(...RGB.placeholderBg)
      pdf.setDrawColor(...RGB.placeholderBorder)
      pdf.setLineWidth(0.35)
      pdf.setLineDashPattern([2, 2], 0)
      pdf.rect(margin, y, usableW, boxH, 'FD')
      pdf.setLineDashPattern([], 0)
      pdf.setFont('helvetica', 'italic')
      pdf.setFontSize(10)
      pdf.setTextColor(...RGB.placeholderBorder)
      const pLines = pdf.splitTextToSize(`Espacio para insertar imagen: ${sec.placeholder_imagen}`, usableW - 16)
      pdf.text(pLines, margin + usableW / 2, y + boxH / 2 - (pLines.length * 4) / 2 + 3, { align: 'center' })
      y += boxH + 6
    }

    for (const q of sec.preguntas) {
      qNum++
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(10.5)
      pdf.setTextColor(...RGB.black)

      if (q.tipo === 'opcion_multiple') {
        const qLines = pdf.splitTextToSize(`${qNum}. ${q.enunciado}${ptsSuffix(q, ex.tipo_evaluacion)}`, usableW)
        const optLists = q.opciones.map((o, oi) => pdf.splitTextToSize(`${String.fromCharCode(97 + oi)}) ${o}`, usableW - 6))
        const totalH = qLines.length * lhQ + optLists.reduce((s, a) => s + a.length * lhQ + 1, 0) + 5
        ensureSpace(totalH)
        pdf.text(qLines, margin, y + 4)
        y += qLines.length * lhQ + 2
        pdf.setFont('helvetica', 'normal')
        for (const oArr of optLists) {
          pdf.text(oArr, margin + 6, y + 4)
          y += oArr.length * lhQ + 1
        }
        y += 3
      } else if (q.tipo === 'verdadero_falso') {
        const qLines = pdf.splitTextToSize(`${qNum}. ${q.enunciado}${ptsSuffix(q, ex.tipo_evaluacion)}`, usableW - 24)
        const lCount = Math.max(2, q.lineas_justificacion || 2)
        ensureSpace(qLines.length * lhQ + lCount * 7 + 5)
        pdf.text(qLines, margin, y + 4)
        pdf.setTextColor(...RGB.navy)
        pdf.text('[  ] V   [  ] F', margin + usableW, y + 4, { align: 'right' })
        y += qLines.length * lhQ + 2
        for (let li = 0; li < lCount; li++) {
          if (li === 0) {
            pdf.setFont('helvetica', 'italic')
            pdf.setFontSize(9.5)
            pdf.setTextColor(...RGB.textDark)
            pdf.text('Justificación:', margin + 6, y + 4.5)
          }
          pdf.setDrawColor(...RGB.border)
          pdf.setLineWidth(0.25)
          pdf.line(margin + 6 + (li === 0 ? 22 : 0), y + 5.2, margin + usableW, y + 5.2)
          y += 7
        }
        y += 3
      } else if (q.tipo === 'relacionar') {
        const qLines = pdf.splitTextToSize(`${qNum}. ${q.consigna}${ptsSuffix(q, ex.tipo_evaluacion)}`, usableW)
        ensureSpace(qLines.length * lhQ + 16 + q.columna_izquierda.length * 8)
        pdf.text(qLines, margin, y + 4)
        y += qLines.length * lhQ + 2
        const rows = q.columna_izquierda.map((left, idx) => [
          `${idx + 1}. ${left}`,
          '(     )',
          `${String.fromCharCode(65 + idx)}. ${q.columna_derecha[idx] || ''}`,
        ])
        drawTable(['Columna A', 'Rpta.', 'Columna B'], rows, [42, 12, 46])
      } else {
        const lCount = Math.min(6, Math.max(4, q.lineas_respuesta || 4))
        const { cleanText, tables: mdTables } = extractMarkdownTables(q.enunciado)
        const qLines = pdf.splitTextToSize(`${qNum}. ${cleanText}${ptsSuffix(q, ex.tipo_evaluacion)}`, usableW)
        ensureSpace(qLines.length * lhQ + lCount * 7.5 + 5)
        pdf.text(qLines, margin, y + 4)
        y += qLines.length * lhQ + 2
        if (q.tabla_datos) {
          const cols = q.tabla_datos.columnas || (q.tabla_datos as { encabezados?: string[] }).encabezados || []
          if (cols.length > 0 && Array.isArray(q.tabla_datos.filas) && q.tabla_datos.filas.length > 0) {
            if (q.tabla_datos.titulo) {
              ensureSpace(14)
              pdf.setFont('helvetica', 'bold')
              pdf.setFontSize(9.5)
              pdf.setTextColor(...RGB.navy)
              pdf.text(q.tabla_datos.titulo, margin, y + 3.5)
              y += 5.5
            }
            const colCount = cols.length
            const pct = Math.floor(100 / colCount)
            const colPcts = cols.map((_, idx) => (idx === colCount - 1 ? 100 - pct * (colCount - 1) : pct))
            drawTable(cols, q.tabla_datos.filas, colPcts)
          }
        }
        for (const tbl of mdTables) {
          const colCount = tbl.headers.length
          const pct = Math.floor(100 / colCount)
          const colPcts = tbl.headers.map((_, idx) => (idx === colCount - 1 ? 100 - pct * (colCount - 1) : pct))
          drawTable(tbl.headers, tbl.rows, colPcts)
        }
        pdf.setDrawColor(...RGB.border)
        pdf.setLineWidth(0.25)
        for (let li = 0; li < lCount; li++) {
          pdf.line(margin + 6, y + 5.5, margin + usableW, y + 5.5)
          y += 7.5
        }
        y += 3
      }
    }
  }

  // ── BLOQUE 3: CLAVE DE RESPUESTAS ──
  newPage()
  drawSectionTitle('CLAVE DE RESPUESTAS – USO DOCENTE')
  drawTable(
    ['N.°', 'Respuesta correcta', 'Fundamentación y procedimiento', 'Criterio de evaluación'],
    exam.clave_respuestas.map((k, idx) => [
      String(k.numero ?? idx + 1),
      k.respuesta_correcta,
      keyDetail(k),
      k.criterio_evaluacion,
    ]),
    [8, 22, 40, 30]
  )

  // ── BLOQUE 4: CRITERIOS DE EVALUACIÓN Y RÚBRICA ──
  newPage()
  drawSectionTitle('CRITERIOS DE EVALUACIÓN Y RÚBRICA (USO DOCENTE)')
  if (isVigesimal) {
    pdf.setFont('helvetica', 'italic')
    pdf.setFontSize(9.5)
    pdf.setTextColor(...RGB.textDark)
    pdf.text(`Sistema de calificación: Escala vigesimal (0 a ${ex.puntaje_total || 20} puntos)`, margin, y + 3)
    y += 7

    drawTable(
      ['Rango vigesimal', 'Nivel de logro', 'Descripción referencial'],
      [
        ['18 – 20', 'Logro destacado', 'Responde con precisión científica, interpreta datos y fundamenta sus respuestas de manera completa.'],
        ['14 – 17', 'Logro esperado', 'Identifica y explica los conceptos principales con argumentos pertinentes y sustento adecuado.'],
        ['11 – 13', 'En proceso', 'Muestra comprensión parcial; requiere mayor precisión o sustento en sus explicaciones.'],
        ['00 – 10', 'En inicio', 'Presenta dificultades en la comprensión de los conceptos y en la argumentación científica.'],
      ],
      [22, 24, 54]
    )

    const totalScore = resolvedScores.reduce((acc, s) => acc + s, 0) || ex.puntaje_total || 20
    drawTable(
      ['N.°', 'Criterio / Indicador de evaluación', 'Puntaje máx.'],
      [
        ...exam.matriz_especificaciones.filas.map((f, idx) => [
          String(f.numero ?? idx + 1),
          f.indicador || f.desempeno_precisado,
          formatPts(resolvedScores[idx]),
        ]),
        ['', 'TOTAL', formatPts(totalScore)],
      ],
      [10, 72, 18]
    )
  } else {
    pdf.setFont('helvetica', 'italic')
    pdf.setFontSize(9.5)
    pdf.setTextColor(...RGB.textDark)
    pdf.text(`Referencia normativa: ${exam.criterios_evaluacion.norma_referencia}`, margin, y + 3)
    y += 7

    drawTable(
      ['Nivel', 'Descriptor observable MINEDU'],
      exam.criterios_evaluacion.descriptores_minedu.map((d) => [
        d.titulo ? `${d.nivel} – ${d.titulo}` : d.nivel,
        d.descriptor,
      ]),
      [26, 74]
    )

    if (exam.criterios_evaluacion.rubrica.length > 0) {
      drawTable(
        ['Criterio', 'AD (Destacado)', 'A (Esperado)', 'B (Proceso)', 'C (Inicio)'],
        exam.criterios_evaluacion.rubrica.map((r) => [r.criterio, r.AD, r.A, r.B, r.C]),
        [20, 20, 20, 20, 20]
      )
    }
  }

  // Pie de página discreto en todas las páginas
  const totalPages = pdf.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p)
    pdf.setDrawColor(...RGB.border)
    pdf.setLineWidth(0.25)
    pdf.line(margin, 282, margin + usableW, 282)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(8.5)
    pdf.setTextColor(...RGB.placeholderBorder)
    pdf.text(`${ex.area} · ${meta.year || '2026'}`, margin, 287)
    pdf.text(`Página ${p} de ${totalPages}`, margin + usableW, 287, { align: 'right' })
  }
}

/**
 * Convierte un `StructuredExamV2` validado en Markdown editorial limpio para
 * la tarjeta de vista previa en Chat.tsx (evitando mostrar JSON crudo).
 */
export function structuredExamToPreviewMarkdown(exam: StructuredExamV2): string {
  const lines: string[] = []
  const m = exam.matriz_especificaciones
  const ex = exam.examen_estudiante

  lines.push(`# ${ex.titulo || m.titulo}`)
  lines.push(`**Área:** ${ex.area} · **Grado/Sección:** ${ex.grado_seccion} · **Duración:** ${ex.duracion_minutos} min`)
  if (m.competencia_cneb) {
    lines.push(`**Competencia CNEB:** ${m.competencia_cneb}`)
  }
  lines.push('')

  lines.push('---')
  lines.push('## 1. MATRIZ DE ESPECIFICACIONES (USO DOCENTE)')
  lines.push('| N.° | Capacidad | Desempeño precisado | Indicador | Dificultad / Nivel | Evidencia |')
  lines.push('|:---:|---|---|---|:---:|---|')
  m.filas.forEach((f, idx) => {
    const n = f.numero ?? idx + 1
    lines.push(
      `| ${n} | ${f.capacidad} | ${f.desempeno_precisado} | ${f.indicador} | ${levelLabel(f)} | ${f.evidencia} |`
    )
  })
  lines.push('')

  lines.push('---')
  lines.push('## 2. EXAMEN DEL ESTUDIANTE (LISTO PARA IMPRIMIR)')
  lines.push('| Campo | Datos del Estudiante |')
  lines.push('|---|---|')
  lines.push(`| **Apellidos y nombres** | _______________________________________ |`)
  lines.push(`| **Grado y sección** | ${ex.grado_seccion} |`)
  lines.push(`| **Área curricular** | ${ex.area} |`)
  lines.push(`| **Duración / Fecha** | ${ex.duracion_minutos} minutos · Fecha: ____ / ____ / 2026 |`)
  lines.push('')

  if (ex.instrucciones?.length) {
    lines.push('**Instrucciones:**')
    ex.instrucciones.forEach((inst) => lines.push(`- ${inst}`))
    lines.push('')
  }

  let qCounter = 0
  for (const sec of ex.secciones || []) {
    lines.push(`### ${sec.titulo}`)
    if (sec.caso_lectura?.texto) {
      if (sec.caso_lectura.titulo) lines.push(`> **${sec.caso_lectura.titulo}**`)
      lines.push(`> ${sec.caso_lectura.texto}`)
      lines.push('')
    }
    if (sec.placeholder_imagen) {
      lines.push(`> 🖼️ *Espacio para insertar imagen:* ${sec.placeholder_imagen}`)
      lines.push('')
    }
    for (const q of sec.preguntas || []) {
      qCounter++
      const pts = typeof q.puntaje === 'number' ? ` *(${q.puntaje} pts)*` : ''
      if (q.tipo === 'opcion_multiple') {
        lines.push(`**${qCounter}.** ${q.enunciado}${pts}`)
        const letters = ['a', 'b', 'c', 'd', 'e']
        q.opciones.forEach((opt, i) => {
          const cleanOpt = opt.replace(/^[a-eA-E][).]\s*/, '')
          lines.push(`   ${letters[i] || i + 1}) ${cleanOpt}`)
        })
        lines.push('')
      } else if (q.tipo === 'verdadero_falso') {
        lines.push(`**${qCounter}.** ${q.enunciado} **(  V  ) (  F  )**${pts}`)
        lines.push(`*Justificación:* ________________________________________________________`)
        lines.push('')
      } else if (q.tipo === 'relacionar') {
        lines.push(`**${qCounter}.** ${q.consigna}${pts}`)
        lines.push('| Columna A | Rpta | Columna B |')
        lines.push('|---|:---:|---|')
        const maxRows = Math.max(q.columna_izquierda.length, q.columna_derecha.length)
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
        for (let i = 0; i < maxRows; i++) {
          const left = q.columna_izquierda[i] ? `${i + 1}. ${q.columna_izquierda[i].replace(/^\d+[.)]\s*/, '')}` : ''
          const right = q.columna_derecha[i]
            ? `${letters[i] || i + 1}. ${q.columna_derecha[i].replace(/^[A-Za-z][.)]\s*/, '')}`
            : ''
          lines.push(`| ${left} | (   ) | ${right} |`)
        }
        lines.push('')
      } else {
        lines.push(`**${qCounter}.** ${q.enunciado}${pts}`)
        lines.push(`________________________________________________________________________`)
        lines.push('')
      }
    }
  }

  lines.push('---')
  lines.push('## 3. CLAVE DE RESPUESTAS (USO DOCENTE)')
  lines.push('| N.° | Respuesta | Fundamentación científica | Criterio de evaluación |')
  lines.push('|:---:|:---:|---|---|')
  exam.clave_respuestas.forEach((k, idx) => {
    const n = k.numero ?? idx + 1
    lines.push(`| ${n} | **${k.respuesta_correcta}** | ${keyDetail(k).replace(/\n/g, '<br>')} | ${k.criterio_evaluacion} |`)
  })
  lines.push('')

  lines.push('---')
  lines.push('## 4. CRITERIOS DE EVALUACIÓN Y RÚBRICA (USO DOCENTE)')
  if (exam.criterios_evaluacion.norma_referencia) {
    lines.push(`*Referencia normativa:* ${exam.criterios_evaluacion.norma_referencia}`)
    lines.push('')
  }
  lines.push('| Nivel | Descriptor observable MINEDU |')
  lines.push('|:---:|---|')
  exam.criterios_evaluacion.descriptores_minedu.forEach((d) => {
    lines.push(`| **${d.titulo ? `${d.nivel} – ${d.titulo}` : d.nivel}** | ${d.descriptor} |`)
  })
  if (exam.criterios_evaluacion.rubrica?.length) {
    lines.push('')
    lines.push('| Criterio | AD (Destacado) | A (Esperado) | B (Proceso) | C (Inicio) |')
    lines.push('|---|---|---|---|---|')
    exam.criterios_evaluacion.rubrica.forEach((r) => {
      lines.push(`| **${r.criterio}** | ${r.AD} | ${r.A} | ${r.B} | ${r.C} |`)
    })
  }

  return lines.join('\n')
}
