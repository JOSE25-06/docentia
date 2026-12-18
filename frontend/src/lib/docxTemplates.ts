import {
  AlignmentType,
  convertMillimetersToTwip,
  Document,
  Paragraph,
  Table,
  TextRun,
} from 'docx'
import {
  buildDocxNumbering,
  buildDocxStyles,
  DESIGN_TOKENS,
  DOCX_STYLE_IDS,
} from './designTokens'
import {
  buildRuns,
  dataTable,
  figure,
  footer,
  header,
  imagePlaceholderBox,
  instructionsBox,
  matchingTable,
  mcQuestion,
  openQuestion,
  readingBox,
  rubricTable,
  sectionHeader,
  signatureBlock,
  studentInfoBox,
  titleBlock,
  trueFalseQuestion,
} from './docxComponents'
import { parseExamToIR } from './examDocumentIR'

export type EditorialDocKind =
  | 'EXAMEN'
  | 'SOLUCIONARIO'
  | 'FICHA_TRABAJO'
  | 'SESION_APRENDIZAJE'
  | 'LISTA_COTEJO'
  | 'LECTURA'

export interface EditorialMeta {
  title?: string
  schoolName?: string
  grade?: string
  gradeSection?: string
  teacherName?: string
  area?: string
  year?: string
  date?: string
  duration?: string
  maxScore?: string
}

export interface EmbeddedFigureAsset {
  bytes: Uint8Array
  dataUrl?: string
  type: 'png' | 'jpg' | 'gif' | 'bmp'
  widthPx: number
  heightPx: number
  title: string
  source: string
}

export function cleanEditorialMarkdown(raw: string): string {
  if (!raw) return ''
  let text = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  // 1. Eliminar bloques de chat / fugas de IA / atribuciones falsas
  const leakLinePatterns = [
    /^\s*¿Necesitas\s+ajustar\b.*$/gim,
    /^\s*Versi[oó]n\s+imprimible\s+optimizada\b.*$/gim,
    /^\s*[-•*]\s*(?:Dise[ñn]o\s+a\s+\d+\s+columna|Espacios\s+amplios\s+para\s+respuestas|Tipograf[ií]a\s+Arial|Instrucciones\s+claras\s+con\s+iconos).*$/gim,
    /^\s*Nota:\s*Texto\s+argumentativo\s+completo\s+incluido\s+al\s+dorso.*$/gim,
    /^\s*Material\s+desarrollado\s+bajo\s+licencia\s+Creative\s+Commons.*$/gim,
    /^\s*Gr[aá]fico\s+Pedag[oó]gico\s*$/gim,
    /^\s*\[Contin[uú]a\s+con\s+\d+\s+preguntas.*\]\s*$/gim,
    /^\s*\[Texto\s+de\s+\d+\s+palabras[^\]]*\]\s*$/gim,
    /^\s*\[Agregar\s+m[aá]s\s+preguntas[^\]]*\]\s*$/gim,
    /^\s*\[Completar\s+posteriormente[^\]]*\]\s*$/gim,
  ]
  for (const pat of leakLinePatterns) {
    text = text.replace(pat, '')
  }

  // 2. Corregir erratas y artefactos conocidos
  text = text
    .replace(/\bVERDERO\s+O\s+FALSO\b/gi, 'VERDADERO O FALSO')
    .replace(/\bTIPO\s*\(\s*\)/g, 'TIPO')
    .replace(/\bAdministrador\s+Principal\b/gi, '____________________')
    .replace(/\bDIRECTORA\s+DOCENTE\s+DEL\s+[AÁ]REA\b/gi, 'DOCENTE DEL ÁREA')
    .replace(/\[\s*\]/g, DESIGN_TOKENS.symbols.checkbox)
    .replace(/^\s*(?:--|---|___+)\s*$/gm, '')
    .replace(/\|\s*(?=[\r\n]|$)/g, (m, offset, full) => {
      // Solo eliminar pipe suelto al final de una línea que NO es una tabla (no empieza con |)
      const lineStart = full.lastIndexOf('\n', offset) + 1
      const linePrefix = full.slice(lineStart, offset)
      return linePrefix.trimStart().startsWith('|') ? m : ''
    })
    .replace(/\[\s*Texto\s+de\s+\d+\s+palabras[^\]]*\]/gi, '')
    .replace(/^\s*`{3,}\s*$/gm, '')
    .replace(/^(\s*\d{1,2}[.)]\s*)\(\s*\)\s*/gm, '$1')
    .replace(/[\u4E00-\u9FFF\u3400-\u4DBF]/g, '')
    .replace(/\n{3,}/g, '\n\n')

  return text.trim()
}

export function detectEditorialDocKind(content: string, title?: string): EditorialDocKind {
  const head = `${title || ''}\n${(content || '').slice(0, 3000)}`.toUpperCase()
  if (/^\s*(?:SOLUCIONARIO|CLAVE\s+DE\s+RESPUESTAS\s+Y\s+MATRIZ)\b/.test(head)) return 'SOLUCIONARIO'
  if (
    /EXAMEN|EVALUACI[ÓO]N\s+(?:BIMESTRAL|TRIMESTRAL|DIAGN[ÓO]STICA|ESCRITA|SUMATIVA|DE\s+UNIDAD)|PRUEBA\s+(?:ESCRITA|OBJETIVA)|MATRIZ\s+DE\s+ESPECIFICACIONES/.test(
      head
    )
  ) {
    return 'EXAMEN'
  }
  if (/SESI[ÓO]N\s+DE\s+APRENDIZAJE/.test(head)) return 'SESION_APRENDIZAJE'
  if (/LISTA\s+DE\s+COTEJO|R[ÚU]BRICA/.test(head)) return 'LISTA_COTEJO'
  if (/FICHA\s+DE\s+(?:TRABAJO|APLICACI[ÓO]N|ACTIVIDAD)|PR[ÁA]CTICA\s+DIRIGIDA/.test(head)) return 'FICHA_TRABAJO'
  if (/LECTURA|TEXTO\s+DE\s+AN[ÁA]LISIS/.test(head)) return 'LECTURA'
  if (/DATOS\s+INFORMATIVOS/.test(head)) return 'SESION_APRENDIZAJE'
  return 'FICHA_TRABAJO'
}

export function docKindLabel(kind: EditorialDocKind): string {
  switch (kind) {
    case 'EXAMEN':
      return 'EXAMEN DEL ESTUDIANTE'
    case 'SOLUCIONARIO':
      return 'SOLUCIONARIO Y MATRIZ DOCENTE'
    case 'FICHA_TRABAJO':
      return 'FICHA DE TRABAJO'
    case 'SESION_APRENDIZAJE':
      return 'SESIÓN DE APRENDIZAJE'
    case 'LISTA_COTEJO':
      return 'LISTA DE COTEJO / RÚBRICA'
    case 'LECTURA':
      return 'LECTURA DE ANÁLISIS'
  }
}

export function splitExamAndTeacherMaterial(rawContent: string): {
  studentContent: string
  teacherContent: string
} {
  const cleaned = cleanEditorialMarkdown(rawContent)
  const lines = cleaned.split('\n')

  const studentLines: string[] = []
  const teacherLines: string[] = []

  let mode: 'student' | 'teacher_matrix' | 'teacher_end' = 'student'
  let inSpecTable = false

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const upper = line.replace(/[*#_`]/g, '').trim().toUpperCase()

    // Detectar inicio de bloque docente previo (Datos informativos / Matriz de especificaciones)
    if (
      mode === 'student' &&
      /^\|?\s*(?:MATRIZ\s+DE\s+ESPECIFICACIONES|DATOS\s+INFORMATIVOS)\b/.test(upper)
    ) {
      mode = 'teacher_matrix'
      inSpecTable = false
      teacherLines.push(line)
      continue
    }

    // Salir de bloque docente previo cuando empieza el examen del estudiante
    if (
      mode === 'teacher_matrix' &&
      /^(?:EXAMEN\b|EVALUACI[ÓO]N\b|I\.\s+\S|INSTRUCCIONES\b|TEXTO\s+DE\s+LECTURA\b|LEE\s+ATENTAMENTE\b)/.test(upper)
    ) {
      mode = 'student'
      studentLines.push(line)
      continue
    }

    // Detectar inicio de Solucionario / Clave al final del examen
    if (
      /^(?:CLAVE\s+DE\s+RESPUESTAS\b|SOLUCIONARIO\b|CRITERIOS\s+DE\s+EVALUACI[ÓO]N\b|AN[ÁA]LISIS\s+DE\s+RESULTADOS\b)/.test(
        upper
      )
    ) {
      mode = 'teacher_end'
      teacherLines.push(line)
      continue
    }

    if (mode === 'teacher_matrix') {
      if (line.trim().startsWith('|')) {
        inSpecTable = true
        teacherLines.push(line)
        continue
      }
      if (inSpecTable && !line.trim()) {
        inSpecTable = false
        teacherLines.push(line)
        continue
      }
      teacherLines.push(line)
      continue
    }

    if (mode === 'teacher_end') {
      teacherLines.push(line)
      continue
    }

    studentLines.push(line)
  }

  return {
    studentContent: studentLines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    teacherContent: teacherLines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
  }
}

function parseMarkdownTable(lines: string[], startIdx: number): {
  headers: string[]
  rows: string[][]
  endIdx: number
} {
  const parseRow = (line: string) =>
    line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim())

  const rawRows: string[][] = []
  let i = startIdx
  while (i < lines.length && lines[i].trim().startsWith('|')) {
    const trimmed = lines[i].trim()
    if (!/^\|[\s\-:|]+\|$/.test(trimmed)) {
      rawRows.push(parseRow(trimmed))
    }
    i++
  }

  const headers = rawRows.length > 0 ? rawRows[0] : []
  const rows = rawRows.length > 1 ? rawRows.slice(1) : []
  return { headers, rows, endIdx: i - 1 }
}

function buildDocxDocument(
  children: (Paragraph | Table)[],
  kind: EditorialDocKind,
  meta: EditorialMeta,
  docTitle: string
): Document {
  const { page, fonts } = DESIGN_TOKENS
  const cleanTeacher =
    meta.teacherName && !/administrador\s+principal|profesor\(a\)\s+de\s+aula/i.test(meta.teacherName)
      ? meta.teacherName
      : ''

  return new Document({
    compatibility: { version: 15 },
    styles: buildDocxStyles(),
    numbering: buildDocxNumbering(),
    creator: cleanTeacher,
    title: docTitle || docKindLabel(kind),
    description: `${docKindLabel(kind)} — ${meta.area || ''}`.trim(),
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(page.widthMm),
              height: convertMillimetersToTwip(page.heightMm),
            },
            margin: {
              top: convertMillimetersToTwip(page.marginTopCm * 10),
              bottom: convertMillimetersToTwip(page.marginBottomCm * 10),
              left: convertMillimetersToTwip(page.marginLeftCm * 10),
              right: convertMillimetersToTwip(page.marginRightCm * 10),
              header: convertMillimetersToTwip(page.headerEdgeCm * 10),
              footer: convertMillimetersToTwip(page.footerEdgeCm * 10),
            },
          },
        },
        headers: {
          default: header({
            schoolName: meta.schoolName,
            area: meta.area,
            gradeSection: meta.gradeSection,
            teacherName: cleanTeacher,
            year: meta.year || '2026',
            docTypeLabel: docKindLabel(kind),
          }),
        },
        footers: {
          default: footer(docKindLabel(kind)),
        },
        children:
          children.length > 0
            ? children
            : [new Paragraph({ style: DOCX_STYLE_IDS.bodyText, children: [new TextRun({ text: '', font: fonts.primary })] })],
      },
    ],
  })
}

export function buildEditorialDocx(
  rawContent: string,
  meta: EditorialMeta,
  docTitle?: string,
  forcedKind?: EditorialDocKind,
  figures: EmbeddedFigureAsset[] = []
): Document {
  const cleaned = cleanEditorialMarkdown(rawContent)
  const kind = forcedKind || detectEditorialDocKind(cleaned, docTitle)
  const content =
    kind === 'EXAMEN' ? splitExamAndTeacherMaterial(cleaned).studentContent : cleaned

  const lines = content.split('\n')
  const children: (Paragraph | Table)[] = []

  const rawTitle = docTitle || meta.title
  const isGenericTitle =
    !rawTitle ||
    /^(?:documento[_\s]+pedag[oó]gico(?:[_\s]+cneb)?|planificaci[oó]n\s+curricular)(?:[_\s]+\d+)?$/i.test(
      rawTitle.trim()
    )
  const headingMatch = content.match(/^\s*(?:#{1,3}\s*)?((?:EXAMEN|EVALUACI[ÓO]N|PR[AÁ]CTICA|FICHA)[^\n]{3,90})/im)
  const effectiveTitle = !isGenericTitle
    ? rawTitle!
    : headingMatch
      ? headingMatch[1].replace(/\*{1,3}/g, '').trim()
      : docKindLabel(kind)

  children.push(...titleBlock(effectiveTitle, meta.area ? `${meta.area}${meta.gradeSection || meta.grade ? ` · ${meta.gradeSection || meta.grade}` : ''}` : undefined))

  if (kind === 'EXAMEN' || kind === 'FICHA_TRABAJO') {
    children.push(
      studentInfoBox({
        gradeSection: meta.gradeSection || meta.grade,
        date: meta.date,
        showScore: kind === 'EXAMEN',
      })
    )
    children.push(new Paragraph({ style: DOCX_STYLE_IDS.bodyText, spacing: { before: 0, after: 80 }, children: [] }))
  }

  let figCursor = 0
  let inInstructions = false
  const instructionBuffer: string[] = []
  let inTrueFalseSection = false
  let inReadingBlock = false
  let inRelacionaSection = false
  let pendingMatchingPrompt: string | null = null

  const flushInstructions = () => {
    if (instructionBuffer.length > 0) {
      children.push(instructionsBox(instructionBuffer, meta.duration, meta.maxScore || (kind === 'EXAMEN' ? '20 puntos' : undefined)))
      children.push(new Paragraph({ style: DOCX_STYLE_IDS.bodyText, spacing: { before: 0, after: 80 }, children: [] }))
      instructionBuffer.length = 0
    }
    inInstructions = false
  }

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i]
    const trimmed = rawLine.trim()

    if (!trimmed) {
      if (inInstructions) flushInstructions()
      continue
    }

    const plain = trimmed.replace(/^#{1,6}\s*/, '').replace(/\*{1,3}/g, '').trim()

    // Evitar duplicar título o tabla/líneas de datos del estudiante que ya renderizó studentInfoBox
    if (
      i < 16 &&
      (/^(?:EXAMEN|EVALUACI[ÓO]N|FICHA\s+DE\s+TRABAJO|SESI[ÓO]N\s+DE\s+APRENDIZAJE|LISTA\s+DE\s+COTEJO|R[ÚU]BRICA|DATOS\s+DEL\s+ESTUDIANTE)\b/i.test(plain) ||
        /^(?:Apellidos\s+y\s+Nombres|Nombre(?:\s+y\s+Apellidos?)?|Estudiante|Alumno(?:\/a)?|Grado(?:\s*\/\s*|\s+y\s+)Secci[oó]n|Fecha|Nota)\s*:/i.test(plain))
    ) {
      continue
    }

    // Línea de metadatos de duración / puntaje -> caja de instrucciones
    if (/^(?:Duraci[oó]n|Tiempo(?:\s+disponible)?)\s*:/i.test(plain) && i < 12) {
      const durMatch = plain.match(/(?:Duraci[oó]n|Tiempo(?:\s+disponible)?)\s*:\s*([^|]+)/i)
      const ptsMatch = plain.match(/Puntaje\s*(?:total|m[aá]ximo)\s*:\s*([^|]+)/i)
      children.push(
        instructionsBox(
          [
            'Lee atentamente cada pregunta antes de responder.',
            'Responde con letra clara y orden en los espacios asignados.',
          ],
          durMatch ? durMatch[1].trim() : meta.duration,
          ptsMatch ? ptsMatch[1].trim() : meta.maxScore || (kind === 'EXAMEN' ? '20 puntos' : undefined)
        )
      )
      children.push(new Paragraph({ style: DOCX_STYLE_IDS.bodyText, spacing: { before: 0, after: 80 }, children: [] }))
      continue
    }

    // Bloque de instrucciones
    if (/^INSTRUCCIONES\s*:?$/i.test(plain)) {
      inInstructions = true
      continue
    }
    if (inInstructions) {
      if (/^(?:[IVX]+\.\s+|#{1,6}\s+)/.test(trimmed)) {
        flushInstructions()
      } else {
        instructionBuffer.push(plain.replace(/^(?:\d+[.)]|[-•])\s*/, ''))
        continue
      }
    }

    // Tablas Markdown
    if (trimmed.startsWith('|')) {
      const { headers, rows, endIdx } = parseMarkdownTable(lines, i)
      i = endIdx
      if (headers.length > 0) {
        const isStudentMetaTable =
          headers.some((h) => /APELLIDOS\s+Y\s+NOMBRES|ESTUDIANTE|DATOS\s+INFORMATIVOS/i.test(h)) && rows.length <= 10
        if (!isStudentMetaTable) {
          if (inRelacionaSection && headers.length === 2) {
            const promptText = pendingMatchingPrompt || 'Relaciona cada elemento con su correspondencia:'
            pendingMatchingPrompt = null
            children.push(...matchingTable(promptText, headers, rows, undefined, false, kind === 'EXAMEN' || kind === 'FICHA_TRABAJO'))
          } else {
            const isRubric =
              headers.some((h) => /Criterio|Indicador|S[ÍI]|LO\s+LOGR[ÉE]/i.test(h)) ||
              kind === 'LISTA_COTEJO'
            children.push(isRubric ? rubricTable(headers, rows) : dataTable(headers, rows))
            children.push(new Paragraph({ style: DOCX_STYLE_IDS.bodyText, spacing: { before: 0, after: 80 }, children: [] }))
          }
        }
      }
      continue
    }

    // Bloques SVG o marcador de figura -> insertar figura renderizada
    if (/^```svg\b|^<svg\b/i.test(trimmed)) {
      while (i + 1 < lines.length && !/```|<\/svg>/i.test(lines[i])) {
        i++
      }
      const fig = figures[figCursor]
      if (fig) {
        children.push(...figure(fig.bytes, fig.type, fig.widthPx, fig.heightPx, figCursor + 1, fig.title, fig.source))
        figCursor++
      }
      continue
    }

    // Encabezados de sección (I., II., ###, #### ...)
    if (/^#{1,6}\s+/.test(trimmed) || /^[IVXLCDM]+\.\s+[A-ZÁÉÍÓÚÑ]/.test(plain)) {
      inTrueFalseSection = /VERDADERO\s+O\s+FALSO/i.test(plain)
      inReadingBlock = /LECTURA|TEXTO\s+\d+|COMPRENSI[ÓO]N\s+LECTORA/i.test(plain)
      inRelacionaSection = /RELACIONA|EMPAREJA|CORRESPONDENCIA/i.test(plain)
      pendingMatchingPrompt = null
      const scoreMatch = plain.match(/\(([^)]*(?:punto|pto|pts)[^)]*)\)\s*$/i)
      const cleanSec = scoreMatch ? plain.replace(scoreMatch[0], '').trim() : plain
      children.push(sectionHeader(cleanSec, scoreMatch ? scoreMatch[1] : undefined))
      if (
        figCursor < figures.length &&
        /(?:red\s*tr[oó]fica|cadena\s*alimentaria|ecosistema)/i.test(cleanSec) &&
        !lines.slice(i + 1, i + 6).some((l) => /```svg|<svg|observa/i.test(l))
      ) {
        const fig = figures[figCursor++]
        children.push(...figure(fig.bytes, fig.type, fig.widthPx, fig.heightPx, figCursor, fig.title, fig.source))
      }
      continue
    }

    // Pregunta numerada (automática y continua)
    const qMatch = plain.match(/^(\d{1,2})[.)]\s*(.+)$/)
    if (qMatch && (kind === 'EXAMEN' || kind === 'FICHA_TRABAJO')) {
      let statement = qMatch[2].trim()
      const collectedOptions: string[] = []
      let j = i + 1
      let isTF =
        inTrueFalseSection ||
        /verdadero\s*(?:\(\s*v\s*\))?\s*o\s*falso/i.test(statement) ||
        /\(\s*\)\s*(?:Justificaci[oó]n\s*:.*)?$/i.test(statement)
      let openLines = /Justificaci[oó]n\s*:/i.test(statement) ? 1 : 0
      statement = statement
        .replace(/\(\s*\)\s*(?:Justificaci[oó]n\s*:[\s_.]*)?$/i, '')
        .replace(/\s*Justificaci[oó]n\s*:[\s_.]*$/i, '')
        .trim()

      let collectedTable: { headers: string[]; rows: string[][] } | null = null

      while (j < lines.length) {
        const nxt = lines[j].trim()
        if (!nxt) {
          j++
          continue
        }
        const nxtPlain = nxt.replace(/\*{1,3}/g, '').trim()
        if (nxt.startsWith('|') && collectedOptions.length === 0) {
          const parsedTbl = parseMarkdownTable(lines, j)
          collectedTable = { headers: parsedTbl.headers, rows: parsedTbl.rows }
          j = parsedTbl.endIdx + 1
          break
        }
        if (/^[a-eA-E][.)]\s+/.test(nxtPlain)) {
          collectedOptions.push(nxtPlain)
          j++
          continue
        }
        // Si hay una línea intermedia (ej. "Algas -> camarones -> pejerrey -> nutria") antes de "a) ...", absorberla al enunciado
        if (
          collectedOptions.length === 0 &&
          !collectedTable &&
          !isTF &&
          !/^(?:\d{1,2}[.)]\s+|#{1,6}\s+|[IVXLCDM]+\.\s+[A-ZÁÉÍÓÚÑ]|Justificaci[oó]n\s*:|Rpta\s*:|_{4,})/i.test(nxtPlain)
        ) {
          let look = j + 1
          while (look < lines.length && !lines[look].trim()) look++
          if (look < lines.length && /^[a-eA-E][.)]\s+/.test(lines[look].replace(/\*{1,3}/g, '').trim())) {
            statement = `${statement}\n${nxtPlain}`
            j++
            continue
          }
        }
        if (/^(?:Justificaci[oó]n\s*:|Rpta\s*:|_{4,}|\.{5,})/i.test(nxtPlain)) {
          openLines++
          j++
          continue
        }
        if (/^\(\s*\)\s+/.test(nxtPlain)) {
          isTF = true
          // Enunciado V/F venía en la línea siguiente al número
          const combined = `${statement} ${nxtPlain.replace(/^\(\s*\)\s*/, '')}`.trim()
          children.push(...trueFalseQuestion(null, combined, openLines, undefined, true))
          i = j
          break
        }
        if (
          isTF &&
          collectedOptions.length === 0 &&
          !collectedTable &&
          !/^(?:\d{1,2}[.)]\s+|#{1,6}\s+|[IVXLCDM]+\.\s+[A-ZÁÉÍÓÚÑ])/.test(nxtPlain)
        ) {
          statement = `${statement} — ${nxtPlain}`
          j++
          continue
        }
        break
      }

      if (i !== j) {
        i = j - 1
        if (collectedTable && collectedTable.headers.length > 0) {
          children.push(
            ...matchingTable(
              statement,
              collectedTable.headers,
              collectedTable.rows,
              undefined,
              true,
              kind === 'EXAMEN' || kind === 'FICHA_TRABAJO'
            )
          )
        } else if (collectedOptions.length >= 2) {
          children.push(...mcQuestion(null, statement, collectedOptions, undefined, true))
        } else if (isTF) {
          children.push(...trueFalseQuestion(null, statement.replace(/\(\s*\)\s*$/, ''), openLines, undefined, true))
        } else {
          children.push(...openQuestion(null, statement, Math.max(2, openLines), undefined, true))
        }
        if (figCursor < figures.length && /observa\s+(?:el\s+siguiente|la\s+siguiente|el\s+gr[aá]fico|la\s+red\s*tr[oó]fica|la\s+figura|el\s+esquema)/i.test(statement)) {
          const fig = figures[figCursor++]
          children.push(...figure(fig.bytes, fig.type, fig.widthPx, fig.heightPx, figCursor, fig.title, fig.source))
        }
      }
      continue
    }

    // Líneas sueltas de firma explícita
    if (/^FIRMA\s+DEL\s+DOCENTE\b/i.test(plain)) {
      children.push(signatureBlock('Firma del docente'))
      continue
    }

    // Bloque de lectura destacado (ej. "Lee atentamente el siguiente texto..." o "Texto de lectura:")
    if (
      (kind === 'EXAMEN' || kind === 'FICHA_TRABAJO' || kind === 'LECTURA') &&
      /^(?:Lee\s+atentamente\s+el\s+siguiente\s+texto|Texto\s+(?:de\s+lectura|argumentativo|\d+)\s*:)/i.test(plain)
    ) {
      const readingTitle = plain
      const readingParas: string[] = []
      let rj = i + 1
      while (rj < lines.length) {
        const rLine = lines[rj].trim()
        if (!rLine) {
          rj++
          continue
        }
        const rPlain = rLine.replace(/\*{1,3}/g, '').trim()
        if (/^(?:\d{1,2}[.)]\s+|#{1,6}\s+|[IVXLCDM]+\.\s+[A-ZÁÉÍÓÚÑ])/.test(rPlain)) {
          break
        }
        readingParas.push(rLine)
        rj++
      }
      if (readingParas.length > 0) {
        children.push(readingBox(readingTitle, readingParas))
        children.push(new Paragraph({ style: DOCX_STYLE_IDS.bodyText, spacing: { before: 0, after: 120 }, children: [] }))
        i = rj - 1
        continue
      }
    }

    // Consigna de Relaciona previa a una tabla Markdown
    if (inRelacionaSection && i + 1 < lines.length && (lines[i + 1].trim().startsWith('|') || (i + 2 < lines.length && !lines[i + 1].trim() && lines[i + 2].trim().startsWith('|')))) {
      pendingMatchingPrompt = plain
      continue
    }

    // Párrafo normal de lectura, cuerpo o clave de solucionario
    const isLongReading = inReadingBlock && plain.length > 180
    const isSolutionKeyLine = kind === 'SOLUCIONARIO' && /^\d{1,2}[.)]\s+/.test(plain)
    children.push(
      new Paragraph({
        style: DOCX_STYLE_IDS.bodyText,
        alignment: isLongReading ? AlignmentType.JUSTIFIED : AlignmentType.LEFT,
        spacing: {
          before: isSolutionKeyLine ? 60 : 0,
          after: isSolutionKeyLine ? DESIGN_TOKENS.spacing.afterQuestionPt : DESIGN_TOKENS.spacing.afterBodyPt,
          line: isLongReading ? DESIGN_TOKENS.spacing.line130 : DESIGN_TOKENS.spacing.line150,
        },
        children: buildRuns(trimmed),
      })
    )
    if (
      figCursor < figures.length &&
      /observa\s+(?:el\s+siguiente|la\s+siguiente|el\s+gr[aá]fico|la\s+red\s*tr[oó]fica|la\s+figura|el\s+esquema)/i.test(plain)
    ) {
      const fig = figures[figCursor++]
      children.push(...figure(fig.bytes, fig.type, fig.widthPx, fig.heightPx, figCursor, fig.title, fig.source))
    }
  }

  if (inInstructions) flushInstructions()

  if (kind === 'LISTA_COTEJO') {
    children.push(signatureBlock(meta.teacherName && !/administrador\s+principal/i.test(meta.teacherName) ? meta.teacherName : 'Firma del docente'))
  }

  return buildDocxDocument(children, kind, meta, effectiveTitle)
}

export function buildStudentExamDocx(
  rawContent: string,
  meta: EditorialMeta,
  docTitle?: string,
  figures: EmbeddedFigureAsset[] = []
): Document {
  const ir = parseExamToIR(rawContent, meta, docTitle, figures)
  const children: (Paragraph | Table)[] = []

  children.push(...titleBlock(ir.title, ir.subtitle))
  children.push(
    studentInfoBox({
      gradeSection: ir.meta.gradeSection,
      date: ir.meta.date,
      showScore: true,
    })
  )
  children.push(new Paragraph({ style: DOCX_STYLE_IDS.bodyText, spacing: { before: 0, after: 80 }, children: [] }))

  if (ir.instructions.length > 0) {
    children.push(instructionsBox(ir.instructions, ir.duration, ir.maxScore))
    children.push(new Paragraph({ style: DOCX_STYLE_IDS.bodyText, spacing: { before: 0, after: 80 }, children: [] }))
  }

  for (const sec of ir.sections) {
    if (sec.heading) {
      children.push(sectionHeader(sec.heading, sec.scoreLabel))
    }
    for (const blk of sec.blocks) {
      switch (blk.kind) {
        case 'reading':
          children.push(readingBox(blk.title, blk.paragraphs))
          children.push(new Paragraph({ style: DOCX_STYLE_IDS.bodyText, spacing: { before: 0, after: 120 }, children: [] }))
          break
        case 'mc':
          children.push(...mcQuestion(blk.num, blk.statement, blk.options, blk.pointsLabel, false))
          break
        case 'tf':
          children.push(...trueFalseQuestion(blk.num, blk.statement, blk.justificationLines, blk.pointsLabel, false))
          break
        case 'matching':
          children.push(
            ...matchingTable(
              blk.consigna,
              ['Columna A', 'Columna B'],
              blk.rows.map((r) => [r.left, r.right]),
              blk.pointsLabel,
              false,
              true
            )
          )
          break
        case 'open':
          children.push(...openQuestion(blk.num, blk.statement, blk.lineCount, blk.pointsLabel, false))
          break
        case 'figure':
          children.push(
            ...figure(
              blk.asset.bytes,
              blk.asset.type,
              blk.asset.widthPx,
              blk.asset.heightPx,
              blk.figNumber,
              blk.title,
              blk.source
            )
          )
          break
        case 'imageSlot':
          children.push(imagePlaceholderBox(blk.label))
          children.push(new Paragraph({ style: DOCX_STYLE_IDS.bodyText, spacing: { before: 0, after: 120 }, children: [] }))
          break
        case 'table':
          children.push(dataTable(blk.headers, blk.rows))
          children.push(new Paragraph({ style: DOCX_STYLE_IDS.bodyText, spacing: { before: 0, after: 80 }, children: [] }))
          break
        case 'paragraph':
          children.push(
            new Paragraph({
              style: DOCX_STYLE_IDS.bodyText,
              spacing: { before: 0, after: DESIGN_TOKENS.spacing.afterBodyPt, line: DESIGN_TOKENS.spacing.line150 },
              children: buildRuns(blk.text),
            })
          )
          break
      }
    }
  }

  if (ir.questionCount > 0) {
    children.push(
      new Paragraph({
        style: DOCX_STYLE_IDS.bodyText,
        alignment: AlignmentType.CENTER,
        spacing: { before: 200, after: 80 },
        children: [
          new TextRun({
            text: `Revisa que hayas respondido las ${ir.questionCount} preguntas. ¡Éxitos!`,
            font: DESIGN_TOKENS.fonts.primary,
            size: DESIGN_TOKENS.sizesHalfPt.instructions,
            bold: true,
            color: DESIGN_TOKENS.colors.navy,
          }),
        ],
      })
    )
  }

  return buildDocxDocument(children, 'EXAMEN', ir.meta, ir.title)
}

export function buildTeacherSolutionDocx(
  rawContent: string,
  meta: EditorialMeta,
  docTitle?: string
): Document {
  const { teacherContent } = splitExamAndTeacherMaterial(rawContent)
  const effectiveTeacherContent =
    teacherContent ||
    'No se incluyó una sección de clave de respuestas o matriz de especificaciones en el documento original.'
  return buildEditorialDocx(
    effectiveTeacherContent,
    meta,
    docTitle ? `Solucionario — ${docTitle}` : 'Solucionario y Matriz de Especificaciones',
    'SOLUCIONARIO'
  )
}
