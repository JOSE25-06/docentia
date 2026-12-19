import { DESIGN_TOKENS } from './designTokens'
import { cleanEditorialMarkdown, docKindLabel, EditorialMeta, EmbeddedFigureAsset, splitExamAndTeacherMaterial } from './docxTemplates'

export type ExamBlockIR =
  | { kind: 'reading'; title: string; paragraphs: string[] }
  | { kind: 'mc'; num: number; statement: string; options: string[]; twoColumns: boolean; pointsLabel?: string }
  | { kind: 'tf'; num: number; statement: string; justificationLines: number; pointsLabel?: string }
  | { kind: 'matching'; num?: number; consigna: string; rows: Array<{ left: string; right: string }>; pointsLabel?: string }
  | { kind: 'open'; num: number; statement: string; lineCount: number; pointsLabel?: string }
  | { kind: 'figure'; figNumber: number; title: string; source: string; asset: EmbeddedFigureAsset }
  | { kind: 'imageSlot'; label: string }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'paragraph'; text: string }

export interface ExamSectionIR {
  heading: string
  scoreLabel?: string
  blocks: ExamBlockIR[]
}

export interface ExamDocumentIR {
  title: string
  subtitle?: string
  meta: EditorialMeta
  instructions: string[]
  duration?: string
  maxScore: string
  sections: ExamSectionIR[]
  questionCount: number
}

export function stripMarkdownArtifacts(raw: string): string {
  return (raw || '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\*{2,}/g, '')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/`{3,}/g, '')
    .replace(/\u2610/g, DESIGN_TOKENS.symbols.checkbox)
    .trim()
}

function parseTable(lines: string[], startIdx: number): { headers: string[]; rows: string[][]; endIdx: number } {
  const parseRow = (line: string) =>
    line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => stripMarkdownArtifacts(c))

  const rawRows: string[][] = []
  let i = startIdx
  while (i < lines.length && lines[i].trim().startsWith('|')) {
    const trimmed = lines[i].trim()
    if (!/^\|[\s\-:|]+\|$/.test(trimmed)) {
      rawRows.push(parseRow(trimmed))
    }
    i++
  }
  return {
    headers: rawRows[0] || [],
    rows: rawRows.slice(1).filter((r) => r.some((c) => c.trim().length > 0)),
    endIdx: i - 1,
  }
}

function isStudentMetadataTable(headers: string[], rows: string[][]): boolean {
  const metaLabelRegex =
    /^(?:apellidos(?:\s+y\s+nombres)?|nombres?|estudiante|alumno(?:\/a)?|grado(?:\s*(?:y|\/)\s*secci[oó]n)?|secci[oó]n|fecha|nota|puntaje\s*total|duraci[oó]n|tiempo|docente(?:\s+responsable)?|instituci[oó]n\s+educativa|datos\s+informativos|detalle\s+institucional|[aá]rea(?:\s+curricular)?|bimestre|trimestre)\s*:?$/i

  if (headers.some((h) => /APELLIDOS\s+Y\s+NOMBRES|DATOS\s+INFORMATIVOS|DATOS\s+DEL\s+ESTUDIANTE/i.test(h))) {
    return true
  }
  const allFirstCol = [headers[0] || '', ...rows.map((r) => r[0] || '')]
  const metaHits = allFirstCol.filter((c) => metaLabelRegex.test(c.trim())).length
  return metaHits >= 2
}

export function parseExamToIR(
  rawContent: string,
  meta: EditorialMeta,
  docTitle?: string,
  figures: EmbeddedFigureAsset[] = []
): ExamDocumentIR {
  const cleaned = cleanEditorialMarkdown(rawContent)
  const { studentContent } = splitExamAndTeacherMaterial(cleaned)
  const lines = studentContent.split('\n')

  // Extraer Grado/Sección si venía en el texto y meta no lo traía
  let effectiveGrade = meta.gradeSection || meta.grade
  if (!effectiveGrade) {
    const gMatch = studentContent.match(/Grado(?:\s*\/\s*|\s+y\s+)Secci[oó]n\s*:\s*\*{0,2}([^\n|*]+)/i)
    if (gMatch && gMatch[1].trim() && !/^[_\s]+$/.test(gMatch[1])) {
      effectiveGrade = gMatch[1].replace(/_{2,}.*$/, '').trim()
    }
  }

  const rawTitle = docTitle || meta.title
  const isGenericTitle =
    !rawTitle ||
    /^(?:documento[_\s]+pedag[oó]gico(?:[_\s]+cneb)?|planificaci[oó]n\s+curricular)(?:[_\s]+\d+)?$/i.test(rawTitle.trim()) ||
    /MATRIZ\s+DE\s+ESPECIFICACIONES|CLAVE\s+Y\s+CRITERIOS/i.test(rawTitle)
  const headingMatch = studentContent.match(/^\s*(?:#{1,6}\s*)?((?:EXAMEN|EVALUACI[ÓO]N|PR[AÁ]CTICA|FICHA)[^\n]{3,90})/im)
  const title = !isGenericTitle
    ? stripMarkdownArtifacts(rawTitle!)
    : headingMatch
      ? stripMarkdownArtifacts(headingMatch[1])
      : docKindLabel('EXAMEN')

  const subtitle = meta.area
    ? `${stripMarkdownArtifacts(meta.area)}${effectiveGrade ? ` · ${stripMarkdownArtifacts(effectiveGrade)}` : ''}`
    : effectiveGrade
      ? stripMarkdownArtifacts(effectiveGrade)
      : undefined

  const sections: ExamSectionIR[] = []
  let currentSection: ExamSectionIR = { heading: '', blocks: [] }
  const pushSection = () => {
    if (currentSection.heading || currentSection.blocks.length > 0) {
      sections.push(currentSection)
    }
  }

  const instructions: string[] = []
  let duration = meta.duration
  let maxScore = meta.maxScore || '20 puntos'
  let inInstructions = false
  let inTrueFalseSection = false
  let inRelacionaSection = false
  let pendingMatchingPrompt: string | null = null
  let qCounter = 0
  let figCursor = 0

  const attachFigureIfRequested = (text: string) => {
    if (
      /observa\s+(?:el\s+siguiente|la\s+siguiente|el\s+gr[aá]fico|la\s+red\s*tr[oó]fica|la\s+imagen|la\s+figura|el\s+esquema)/i.test(
        text
      )
    ) {
      currentSection.blocks.push({
        kind: 'imageSlot',
        label: `Insertar aquí la imagen correspondiente (${stripMarkdownArtifacts(text).replace(/:$/, '')})`,
      })
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim()
    if (!trimmed) {
      if (inInstructions) inInstructions = false
      continue
    }

    const plain = stripMarkdownArtifacts(trimmed)
    if (!plain) continue

    // Saltar encabezados repetidos de estudiante o líneas sueltas de grado ("2.° de secundaria 'A'") antes de la primera pregunta
    if (
      qCounter === 0 &&
      sections.length <= 1 &&
      (/^(?:EXAMEN|EVALUACI[ÓO]N|FICHA\s+DE\s+TRABAJO|DATOS\s+DEL\s+ESTUDIANTE)\b/i.test(plain) ||
        /^\d{1,2}\.?\s*[°º]\s*(?:de\s+)?(?:primaria|secundaria|grado)\b/i.test(plain) ||
        /^(?:Apellidos(?:\s+y\s+Nombres)?|Nombre(?:\s+completo|\s+y\s+Apellidos?)?|Estudiante|Alumno(?:\/a)?|Grado(?:\s*\/\s*|\s+y\s+)Secci[oó]n|Grado|Secci[oó]n|Fecha|Nota|Puntaje\s+total)\s*:/i.test(plain) ||
        (/\b(?:Nombre|Apellidos|Grado|Secci[oó]n)\s*:/i.test(plain) && /(?:_{3,}|\/\s*\/)/.test(plain)))
    ) {
      continue
    }

    // Metadatos de duración/puntaje
    if (/^(?:Duraci[oó]n|Tiempo(?:\s+disponible)?)\s*:/i.test(plain) && i < 14) {
      const durMatch = plain.match(/(?:Duraci[oó]n|Tiempo(?:\s+disponible)?)\s*:\s*([^|]+)/i)
      const ptsMatch = plain.match(/Puntaje\s*(?:total|m[aá]ximo)\s*:\s*([^|]+)/i)
      if (durMatch) duration = durMatch[1].trim()
      if (ptsMatch) maxScore = ptsMatch[1].trim()
      if (instructions.length === 0) {
        instructions.push(
          'Lee atentamente cada pregunta antes de responder.',
          'Responde con letra clara y orden en los espacios asignados.'
        )
      }
      continue
    }

    if (/^INSTRUCCIONES\s*:?$/i.test(plain)) {
      inInstructions = true
      continue
    }
    if (inInstructions) {
      if (/^(?:[IVX]+\.\s+|#{1,6}\s+)/.test(trimmed)) {
        inInstructions = false
      } else {
        const cleanInst = plain.replace(/^(?:\d+[.)]|[-•])\s*/, '')
        if (cleanInst) instructions.push(cleanInst)
        continue
      }
    }

    // Bloques SVG -> no generar dibujo automático; dejar recuadro limpio para que el docente inserte su imagen
    if (/^```svg\b|^<svg\b/i.test(trimmed)) {
      while (i + 1 < lines.length && !/```|<\/svg>/i.test(lines[i])) i++
      currentSection.blocks.push({
        kind: 'imageSlot',
        label: 'Espacio para insertar la imagen o gráfico correspondiente a esta pregunta',
      })
      continue
    }

    // Secciones (I., II., ###, #### ...)
    if (/^#{1,6}\s+/.test(trimmed) || /^[IVXLCDM]+\.\s+[A-ZÁÉÍÓÚÑ]/.test(plain)) {
      pushSection()
      inTrueFalseSection = /VERDADERO\s+O\s+FALSO/i.test(plain)
      inRelacionaSection = /RELACIONA|EMPAREJA|CORRESPONDENCIA/i.test(plain)
      pendingMatchingPrompt = null
      const scoreMatch = plain.match(/\(([^)]*(?:punto|pto|pts)[^)]*)\)\s*$/i)
      const cleanSec = scoreMatch ? plain.replace(scoreMatch[0], '').trim() : plain
      currentSection = {
        heading: cleanSec,
        scoreLabel: scoreMatch ? scoreMatch[1] : undefined,
        blocks: [],
      }
      if (
        /(?:red\s*tr[oó]fica|cadena\s*alimentaria|ecosistema)/i.test(cleanSec) &&
        !lines.slice(i + 1, i + 6).some((l) => /```svg|<svg|observa/i.test(l))
      ) {
        currentSection.blocks.push({
          kind: 'imageSlot',
          label: `Insertar aquí la imagen correspondiente a la sección "${cleanSec}"`,
        })
      }
      continue
    }

    // Tablas Markdown
    if (trimmed.startsWith('|')) {
      const { headers, rows, endIdx } = parseTable(lines, i)
      i = endIdx
      if (headers.length > 0 && rows.length > 0) {
        const isMeta = isStudentMetadataTable(headers, rows)
        if (!isMeta) {
          if (inRelacionaSection && headers.length === 2) {
            const validRows = rows
              .filter((r) => (r[0] || '').trim().length > 0 && (r[1] || '').trim().length > 0)
              .map((r) => ({
                left: r[0].replace(/^(?:\d+[.)]\s*|[a-zA-Z][.)]\s*)+/, '').trim(),
                right: r[1].replace(/^(?:\d+[.)]\s*|[a-zA-Z][.)]\s*)+/, '').trim(),
              }))
            if (validRows.length > 0) {
              currentSection.blocks.push({
                kind: 'matching',
                consigna: pendingMatchingPrompt || 'Relaciona cada elemento con su correspondencia:',
                rows: validRows,
              })
            }
            pendingMatchingPrompt = null
          } else {
            currentSection.blocks.push({ kind: 'table', headers, rows })
          }
        }
      }
      continue
    }

    // Bloque de lectura
    if (/^(?:Lee\s+atentamente\s+el\s+siguiente\s+texto|Texto\s+(?:de\s+lectura|argumentativo|\d+)\s*:)/i.test(plain)) {
      const readingTitle = plain
      const readingParas: string[] = []
      let rj = i + 1
      while (rj < lines.length) {
        const rLine = lines[rj].trim()
        if (!rLine) {
          rj++
          continue
        }
        const rPlain = stripMarkdownArtifacts(rLine)
        if (/^(?:\d{1,2}[.)]\s+|#{1,6}\s+|[IVXLCDM]+\.\s+[A-ZÁÉÍÓÚÑ])/.test(rLine)) break
        if (rPlain) readingParas.push(rPlain)
        rj++
      }
      if (readingParas.length > 0) {
        currentSection.blocks.push({ kind: 'reading', title: readingTitle, paragraphs: readingParas })
        i = rj - 1
        continue
      }
    }

    // Pregunta numerada (numeración correlativa estricta 1..N; nunca confundir "2.° de secundaria")
    const qMatch = plain.match(/^(\d{1,2})[.)]\s+(?!°|º)(.+)$/)
    if (qMatch) {
      let statement = qMatch[2].trim()
      const collectedOptions: string[] = []
      let collectedRows: Array<{ left: string; right: string }> | null = null
      let j = i + 1
      let isTF =
        inTrueFalseSection ||
        /verdadero\s*(?:\(\s*v\s*\))?\s*o\s*falso/i.test(statement) ||
        /\(\s*\)\s*(?:Justificaci[oó]n\s*:.*)?$/i.test(statement)
      let openLines = /Justificaci[oó]n\s*:/i.test(statement) ? 1 : 0
      statement = statement
        .replace(/^\(\s*\)\s*/, '')
        .replace(/\(\s*\)\s*(?:Justificaci[oó]n\s*:[\s_.]*)?$/i, '')
        .replace(/\s*Justificaci[oó]n\s*:[\s_.]*$/i, '')
        .trim()

      while (j < lines.length) {
        const nxtRaw = lines[j].trim()
        if (!nxtRaw) {
          j++
          continue
        }
        if (/^#{1,6}\s+/.test(nxtRaw)) break
        const nxtPlain = stripMarkdownArtifacts(nxtRaw)
        if (!nxtPlain) {
          j++
          continue
        }
        if (nxtRaw.startsWith('|') && collectedOptions.length === 0) {
          const tbl = parseTable(lines, j)
          if (!isStudentMetadataTable(tbl.headers, tbl.rows)) {
            collectedRows = tbl.rows
              .filter((r) => (r[0] || '').trim().length > 0 && (r[1] || '').trim().length > 0)
              .map((r) => ({
                left: r[0].replace(/^(?:\d+[.)]\s*|[a-zA-Z][.)]\s*)+/, '').trim(),
                right: r[1].replace(/^(?:\d+[.)]\s*|[a-zA-Z][.)]\s*)+/, '').trim(),
              }))
          }
          j = tbl.endIdx + 1
          break
        }
        if (/^[a-eA-E][.)]\s+/.test(nxtPlain)) {
          collectedOptions.push(nxtPlain.replace(/^[a-eA-E][.)]\s*/, '').trim())
          j++
          continue
        }
        if (
          collectedOptions.length === 0 &&
          !collectedRows &&
          !isTF &&
          !/^(?:\d{1,2}[.)]\s+|#{1,6}\s+|[IVXLCDM]+\.\s+[A-ZÁÉÍÓÚÑ]|Justificaci[oó]n\s*:|Rpta\s*:|_{4,})/i.test(nxtPlain)
        ) {
          let look = j + 1
          while (look < lines.length && !lines[look].trim()) look++
          if (look < lines.length && /^[a-eA-E][.)]\s+/.test(stripMarkdownArtifacts(lines[look]))) {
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
          statement = `${statement} — ${nxtPlain.replace(/^\(\s*\)\s*/, '')}`.trim()
          j++
          break
        }
        if (
          isTF &&
          collectedOptions.length === 0 &&
          !collectedRows &&
          !/^(?:\d{1,2}[.)]\s+|#{1,6}\s+|[IVXLCDM]+\.\s+[A-ZÁÉÍÓÚÑ])/.test(nxtPlain)
        ) {
          statement = `${statement} — ${nxtPlain}`
          j++
          continue
        }
        break
      }
      i = j - 1

      if (collectedRows && collectedRows.length > 0) {
        qCounter++
        currentSection.blocks.push({ kind: 'matching', num: qCounter, consigna: statement, rows: collectedRows })
      } else if (collectedOptions.length >= 2) {
        qCounter++
        currentSection.blocks.push({
          kind: 'mc',
          num: qCounter,
          statement,
          options: collectedOptions,
          twoColumns: collectedOptions.every((o) => o.length < 25),
        })
      } else if (isTF) {
        qCounter++
        const cleanTfStatement = statement
          .replace(/\s*(?:[\[\(]\s*[VX]?\s*[\]\)]\s*){1,2}(?:[VF]\s*)?$/i, '')
          .trim()
        currentSection.blocks.push({
          kind: 'tf',
          num: qCounter,
          statement: cleanTfStatement || statement,
          justificationLines: Math.max(1, openLines),
        })
      } else {
        qCounter++
        const needsExtraSpace = /(?:explica|dos\s+consecuencias|prop[oó]n|redacta|desarrolla|argumenta|justifica|situaci[oó]n)/i.test(
          statement
        )
        currentSection.blocks.push({
          kind: 'open',
          num: qCounter,
          statement,
          lineCount: Math.max(needsExtraSpace ? 3 : 2, openLines),
        })
      }
      attachFigureIfRequested(statement)
      continue
    }

    // Consigna de Relaciona previa a una tabla Markdown
    if (
      inRelacionaSection &&
      i + 1 < lines.length &&
      (lines[i + 1].trim().startsWith('|') ||
        (i + 2 < lines.length && !lines[i + 1].trim() && lines[i + 2].trim().startsWith('|')))
    ) {
      pendingMatchingPrompt = plain
      continue
    }

    currentSection.blocks.push({ kind: 'paragraph', text: plain })
    attachFigureIfRequested(plain)
  }

  pushSection()

  return {
    title,
    subtitle,
    meta: { ...meta, gradeSection: effectiveGrade },
    instructions:
      instructions.length > 0
        ? instructions
        : ['Lee atentamente cada pregunta antes de responder.', 'Responde con letra clara y orden en los espacios asignados.'],
    duration,
    maxScore,
    sections,
    questionCount: qCounter,
  }
}
