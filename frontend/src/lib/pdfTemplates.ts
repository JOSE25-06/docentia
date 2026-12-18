import { jsPDF } from 'jspdf'
import { DESIGN_TOKENS } from './designTokens'
import {
  cleanEditorialMarkdown,
  docKindLabel,
  EditorialMeta,
  EmbeddedFigureAsset,
  splitExamAndTeacherMaterial,
} from './docxTemplates'

const C_NAVY: [number, number, number] = [31, 56, 100]
const C_BLACK: [number, number, number] = [0, 0, 0]
const C_GRAY_MED: [number, number, number] = [89, 89, 89]
const C_GRAY_LIGHT: [number, number, number] = [242, 242, 242]
const C_BORDER: [number, number, number] = [191, 191, 191]
const C_WHITE: [number, number, number] = [255, 255, 255]

function ptToMm(pt: number): number {
  return pt * 0.352778
}

function lineHeightMm(pt: number, factor = 1.5): number {
  return ptToMm(pt) * factor
}

function cleanPdfText(raw: string): string {
  return (raw || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\u2192/g, ' -> ')
    .replace(/\u2190/g, ' <- ')
    .replace(/\u2194/g, ' <-> ')
    .replace(/\u2610/g, '[ ]')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013|\u2014/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, '')
    .trim()
}

function isGenericOrMissing(value?: string, extra: string[] = []): boolean {
  if (!value) return true
  const v = value.trim().toLowerCase()
  if (!v) return true
  const generics = ['administrador principal', 'docente', 'institución educativa', 'i.e.', 'sin especificar', ...extra]
  return generics.some((g) => v === g)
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
      .map((c) => cleanPdfText(c))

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
    rows: rawRows.slice(1),
    endIdx: i - 1,
  }
}

export function buildStudentExamPdf(
  pdf: jsPDF,
  rawContent: string,
  meta: EditorialMeta,
  docTitle?: string,
  figures: EmbeddedFigureAsset[] = []
): void {
  const { studentContent } = splitExamAndTeacherMaterial(cleanEditorialMarkdown(rawContent))
  const lines = studentContent.split('\n')

  const marginTop = DESIGN_TOKENS.page.marginTopCm * 10 // 22 mm
  const marginBottom = DESIGN_TOKENS.page.marginBottomCm * 10 // 20 mm
  const marginLeft = DESIGN_TOKENS.page.marginLeftCm * 10 // 20 mm
  const marginRight = DESIGN_TOKENS.page.marginRightCm * 10 // 20 mm
  const pageWidth = 210
  const pageHeight = 297
  const usableW = pageWidth - marginLeft - marginRight // 170 mm
  const maxBodyY = pageHeight - marginBottom

  let y = marginTop

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > maxBodyY) {
      pdf.addPage()
      y = marginTop
    }
  }

  const drawCheckbox = (x: number, baselineY: number) => {
    pdf.setDrawColor(...C_NAVY)
    pdf.setLineWidth(0.3)
    pdf.rect(x, baselineY - 3.0, 3.2, 3.2, 'S')
  }

  // 1. Título principal (16 pt bold navy) + subtítulo (11 pt grayMedium)
  const rawTitle = docTitle || meta.title
  const isGenericTitle =
    !rawTitle ||
    /^(?:documento[_\s]+pedag[oó]gico(?:[_\s]+cneb)?|planificaci[oó]n\s+curricular)(?:[_\s]+\d+)?$/i.test(
      rawTitle.trim()
    )
  const headingMatch = studentContent.match(/^\s*(?:#{1,3}\s*)?((?:EXAMEN|EVALUACI[ÓO]N|PR[AÁ]CTICA|FICHA)[^\n]{3,90})/im)
  const effectiveTitle = !isGenericTitle
    ? cleanPdfText(rawTitle!)
    : headingMatch
      ? cleanPdfText(headingMatch[1])
      : docKindLabel('EXAMEN')

  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(16)
  pdf.setTextColor(...C_NAVY)
  const titleLines = pdf.splitTextToSize(effectiveTitle.toUpperCase(), usableW)
  pdf.text(titleLines, marginLeft, y + 4)
  y += titleLines.length * lineHeightMm(16, 1.15) + 1.5

  const subtitleText = meta.area
    ? `${cleanPdfText(meta.area)}${meta.gradeSection || meta.grade ? ` · ${cleanPdfText(meta.gradeSection || meta.grade || '')}` : ''}`
    : ''
  if (subtitleText) {
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(11)
    pdf.setTextColor(...C_GRAY_MED)
    pdf.text(subtitleText, marginLeft, y + 3)
    y += lineHeightMm(11, 1.15) + 2
  }

  // 2. Caja de datos del estudiante (Apellidos, Fecha, Grado y sección, Nota)
  const col1W = usableW * 0.52
  const col2W = usableW * 0.22
  const col3W = usableW - col1W - col2W
  const rowH = 8.5

  ensureSpace(rowH * 2 + 6)
  pdf.setDrawColor(...C_BORDER)
  pdf.setLineWidth(0.25)

  // Fila 1
  pdf.rect(marginLeft, y, col1W + col2W, rowH, 'S')
  pdf.rect(marginLeft + col1W + col2W, y, col3W, rowH, 'S')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(10)
  pdf.setTextColor(...C_NAVY)
  pdf.text('Apellidos y nombres:', marginLeft + 2.5, y + 5.6)
  pdf.setDrawColor(...C_BLACK)
  pdf.line(marginLeft + 39, y + 6.0, marginLeft + col1W + col2W - 3, y + 6.0)

  pdf.setTextColor(...C_NAVY)
  pdf.text('Fecha:', marginLeft + col1W + col2W + 2.5, y + 5.6)
  pdf.setFont('helvetica', 'normal')
  pdf.setTextColor(...C_BLACK)
  pdf.text(cleanPdfText(meta.date || '   /   / 2026'), marginLeft + col1W + col2W + 15.5, y + 5.6)

  y += rowH
  // Fila 2
  pdf.setDrawColor(...C_BORDER)
  pdf.rect(marginLeft, y, col1W, rowH, 'S')
  pdf.rect(marginLeft + col1W, y, col2W + col3W, rowH, 'S')
  pdf.setFont('helvetica', 'bold')
  pdf.setTextColor(...C_NAVY)
  pdf.text('Grado y sección:', marginLeft + 2.5, y + 5.6)
  const gradeVal =
    meta.gradeSection || meta.grade
  if (gradeVal && !isGenericOrMissing(gradeVal, ['educación básica regular', 'ebr'])) {
    pdf.setFont('helvetica', 'normal')
    pdf.setTextColor(...C_BLACK)
    pdf.text(cleanPdfText(gradeVal), marginLeft + 33, y + 5.6)
  } else {
    pdf.setDrawColor(...C_BLACK)
    pdf.line(marginLeft + 33, y + 6.0, marginLeft + col1W - 4, y + 6.0)
  }

  pdf.setFont('helvetica', 'bold')
  pdf.setTextColor(...C_NAVY)
  pdf.text('Nota:', marginLeft + col1W + 2.5, y + 5.6)
  pdf.setDrawColor(...C_BLACK)
  pdf.line(marginLeft + col1W + 14, y + 6.0, marginLeft + col1W + 30, y + 6.0)
  pdf.setFont('helvetica', 'normal')
  pdf.setTextColor(...C_BLACK)
  pdf.text('/ 20', marginLeft + col1W + 31.5, y + 5.6)

  y += rowH + 5

  // Helpers de bloques
  const renderInstructionsBox = (items: string[], duration?: string, maxScore?: string) => {
    const metaParts: string[] = []
    if (duration) metaParts.push(`Tiempo: ${duration}`)
    if (maxScore) metaParts.push(`Puntaje total: ${maxScore}`)
    const headerLine = metaParts.length > 0 ? `INSTRUCCIONES (${metaParts.join('  ·  ')}):` : 'INSTRUCCIONES:'

    const wrappedBullets = items.map((it) => pdf.splitTextToSize(`•  ${cleanPdfText(it)}`, usableW - 8))
    const totalLines = 1 + wrappedBullets.reduce((s, arr) => s + arr.length, 0)
    const boxH = totalLines * lineHeightMm(10, 1.25) + 5

    ensureSpace(boxH + 4)
    pdf.setFillColor(...C_GRAY_LIGHT)
    pdf.setDrawColor(...C_BORDER)
    pdf.setLineWidth(0.3)
    pdf.rect(marginLeft, y, usableW, boxH, 'FD')

    let iy = y + 5.2
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10)
    pdf.setTextColor(...C_NAVY)
    pdf.text(headerLine, marginLeft + 4, iy)
    iy += lineHeightMm(10, 1.25)

    pdf.setFont('helvetica', 'italic')
    pdf.setTextColor(...C_BLACK)
    for (const linesArr of wrappedBullets) {
      pdf.text(linesArr, marginLeft + 4, iy)
      iy += linesArr.length * lineHeightMm(10, 1.25)
    }

    y += boxH + 5
  }

  const renderSectionHeader = (title: string, scoreLabel?: string) => {
    ensureSpace(16)
    y += 4
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(12)
    pdf.setTextColor(...C_NAVY)
    const cleanTitle = cleanPdfText(title)
    pdf.text(cleanTitle, marginLeft, y + 4)

    if (scoreLabel) {
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(10)
      pdf.setTextColor(...C_GRAY_MED)
      pdf.text(`(${cleanPdfText(scoreLabel)})`, marginLeft + usableW, y + 4, { align: 'right' })
    }

    pdf.setDrawColor(...C_NAVY)
    pdf.setLineWidth(0.35)
    pdf.line(marginLeft, y + 6, marginLeft + usableW, y + 6)
    y += 10
  }

  const renderReadingBox = (title: string, paras: string[]) => {
    const innerW = usableW - 8
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(11)
    const wrappedParas = paras.map((p) => pdf.splitTextToSize(cleanPdfText(p), innerW))
    const totalLines = wrappedParas.reduce((s, arr) => s + arr.length, 0)
    const lh = lineHeightMm(11, 1.5)
    const boxH = 6 + lh + totalLines * lh + Math.max(0, paras.length - 1) * 2.5 + 3

    ensureSpace(Math.min(boxH, maxBodyY - marginTop))
    pdf.setFillColor(...C_GRAY_LIGHT)
    pdf.setDrawColor(...C_BORDER)
    pdf.setLineWidth(0.25)
    pdf.rect(marginLeft, y, usableW, boxH, 'FD')

    // Borde izquierdo azul marino grueso
    pdf.setDrawColor(...C_NAVY)
    pdf.setLineWidth(1.2)
    pdf.line(marginLeft + 0.6, y, marginLeft + 0.6, y + boxH)

    let ry = y + 5.5
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(11)
    pdf.setTextColor(...C_NAVY)
    pdf.text(cleanPdfText(title), marginLeft + 4, ry)
    ry += lh

    pdf.setFont('helvetica', 'normal')
    pdf.setTextColor(...C_BLACK)
    for (const pLines of wrappedParas) {
      pdf.text(pLines, marginLeft + 4, ry)
      ry += pLines.length * lh + 2.5
    }

    y += boxH + 5
  }

  let qNum = 0
  let figCursor = 0
  let inInstructions = false
  const instructionBuffer: string[] = []
  let inTrueFalseSection = false
  let inRelacionaSection = false
  let pendingMatchingPrompt: string | null = null

  const renderFigureAsset = (fig: EmbeddedFigureAsset) => {
    if (!fig.dataUrl) return
    const maxW = 145 // ~14.5 cm centrada
    const ratio = fig.heightPx > 0 && fig.widthPx > 0 ? fig.heightPx / fig.widthPx : 0.56
    const drawW = maxW
    const drawH = Math.min(115, drawW * ratio)
    ensureSpace(drawH + 16)
    const xPos = marginLeft + (usableW - drawW) / 2
    pdf.addImage(fig.dataUrl, 'PNG', xPos, y, drawW, drawH)
    y += drawH + 3
    pdf.setFont('helvetica', 'italic')
    pdf.setFontSize(9)
    pdf.setTextColor(...C_GRAY_MED)
    const capLines = pdf.splitTextToSize(
      cleanPdfText(`Figura ${figCursor}. ${fig.title.replace(/\.+$/, '')}. Fuente: ${fig.source.replace(/\.+$/, '')}.`),
      usableW
    )
    pdf.text(capLines, marginLeft + usableW / 2, y + 3, { align: 'center' })
    y += capLines.length * lineHeightMm(9, 1.2) + 5
  }

  const renderMatchingRows = (consigna: string | null, rows: string[][]) => {
    const lh = lineHeightMm(11, 1.5)
    const optIndent = 14
    const colLeftW = (usableW - optIndent) * 0.44
    const colRightW = usableW - optIndent - colLeftW
    const estH = (consigna ? 8 : 0) + rows.length * (lh + 1.5) + 6
    ensureSpace(estH)

    if (consigna) {
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(11)
      pdf.setTextColor(...C_BLACK)
      const cLines = pdf.splitTextToSize(cleanPdfText(consigna), usableW)
      pdf.text(cLines, marginLeft, y + 4)
      y += cLines.length * lh + 2.5
    }

    rows.forEach((r, idx) => {
      const leftRaw = (r[0] || '').trim()
      const rightRaw = (r[1] || '').trim()
      const leftLabel = /^\d+[.)]\s+/.test(leftRaw) ? leftRaw : `${idx + 1}. ${leftRaw}`
      const letter = String.fromCharCode(97 + idx)
      const rightText = /^[a-zA-Z][.)]\s+/.test(rightRaw) ? `(     )  ${rightRaw}` : `(     )  ${letter}) ${rightRaw}`

      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(11)
      const lLines = pdf.splitTextToSize(leftLabel, colLeftW - 3)
      pdf.setFont('helvetica', 'normal')
      const rLines = pdf.splitTextToSize(rightText, colRightW)
      const rowLines = Math.max(lLines.length, rLines.length)

      pdf.setFont('helvetica', 'bold')
      pdf.text(lLines, marginLeft + optIndent, y + 4)
      pdf.setFont('helvetica', 'normal')
      pdf.text(rLines, marginLeft + optIndent + colLeftW, y + 4)
      y += rowLines * lh + 1.5
    })
    y += 4
  }

  const renderGenericPdfTable = (headers: string[], rows: string[][]) => {
    if (headers.length === 0) return
    const colW = usableW / headers.length
    const lh = lineHeightMm(10, 1.25)
    ensureSpace(14 + Math.min(rows.length, 3) * 8)

    // Header azul marino
    pdf.setFillColor(...C_NAVY)
    pdf.setDrawColor(...C_BORDER)
    pdf.setLineWidth(0.25)
    const hdrWrapped = headers.map((h) => pdf.splitTextToSize(h, colW - 4))
    const hdrH = Math.max(...hdrWrapped.map((a) => a.length)) * lh + 4
    headers.forEach((_, ci) => {
      pdf.rect(marginLeft + ci * colW, y, colW, hdrH, 'FD')
    })
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10)
    pdf.setTextColor(...C_WHITE)
    hdrWrapped.forEach((linesArr, ci) => {
      pdf.text(linesArr, marginLeft + ci * colW + 2, y + 4.8)
    })
    y += hdrH

    pdf.setFont('helvetica', 'normal')
    pdf.setTextColor(...C_BLACK)
    for (const row of rows) {
      const cellsWrapped = headers.map((_, ci) => pdf.splitTextToSize(row[ci] || '', colW - 4))
      const rowHCell = Math.max(...cellsWrapped.map((a) => a.length)) * lh + 4
      ensureSpace(rowHCell + 2)
      headers.forEach((_, ci) => {
        pdf.setDrawColor(...C_BORDER)
        pdf.rect(marginLeft + ci * colW, y, colW, rowHCell, 'S')
      })
      cellsWrapped.forEach((linesArr, ci) => {
        pdf.text(linesArr, marginLeft + ci * colW + 2, y + 4.8)
      })
      y += rowHCell
    }
    y += 4
  }

  const flushInstructions = () => {
    if (instructionBuffer.length > 0) {
      renderInstructionsBox(instructionBuffer, meta.duration, meta.maxScore || '20 puntos')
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

    const plain = cleanPdfText(trimmed.replace(/^#{1,6}\s*/, ''))

    // Saltar encabezados repetidos al inicio (incluye Nombre:, Grado/Sección:, Fecha:, Nota:)
    if (
      i < 16 &&
      (/^(?:EXAMEN|EVALUACI[ÓO]N|FICHA\s+DE\s+TRABAJO|DATOS\s+DEL\s+ESTUDIANTE)\b/i.test(plain) ||
        /^(?:Apellidos\s+y\s+Nombres|Nombre(?:\s+y\s+Apellidos?)?|Estudiante|Alumno(?:\/a)?|Grado(?:\s*\/\s*|\s+y\s+)Secci[oó]n|Fecha|Nota)\s*:/i.test(plain))
    ) {
      continue
    }

    // Metadatos de duración/puntaje -> caja de instrucciones
    if (/^(?:Duraci[oó]n|Tiempo(?:\s+disponible)?)\s*:/i.test(plain) && i < 12) {
      const durMatch = plain.match(/(?:Duraci[oó]n|Tiempo(?:\s+disponible)?)\s*:\s*([^|]+)/i)
      const ptsMatch = plain.match(/Puntaje\s*(?:total|m[aá]ximo)\s*:\s*([^|]+)/i)
      renderInstructionsBox(
        [
          'Lee atentamente cada pregunta antes de responder.',
          'Responde con letra clara y orden en los espacios asignados.',
        ],
        durMatch ? durMatch[1].trim() : meta.duration,
        ptsMatch ? ptsMatch[1].trim() : meta.maxScore || '20 puntos'
      )
      continue
    }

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

    // Tablas Markdown en PDF (nunca imprimir pipes | crudos)
    if (trimmed.startsWith('|')) {
      const { headers, rows, endIdx } = parseMarkdownTable(lines, i)
      i = endIdx
      if (headers.length > 0) {
        const isStudentMetaTable =
          headers.some((h) => /APELLIDOS\s+Y\s+NOMBRES|ESTUDIANTE|DATOS\s+INFORMATIVOS/i.test(h)) && rows.length <= 10
        if (!isStudentMetaTable) {
          if (inRelacionaSection && headers.length === 2) {
            const pText = pendingMatchingPrompt
            pendingMatchingPrompt = null
            renderMatchingRows(pText, rows)
          } else {
            renderGenericPdfTable(headers, rows)
          }
        }
      }
      continue
    }

    // Bloques SVG -> insertar PNG generado
    if (/^```svg\b|^<svg\b/i.test(trimmed)) {
      while (i + 1 < lines.length && !/```|<\/svg>/i.test(lines[i])) i++
      const fig = figures[figCursor]
      if (fig) {
        figCursor++
        renderFigureAsset(fig)
      }
      continue
    }

    // Secciones (I., II., ###, #### ...)
    if (/^#{1,6}\s+/.test(trimmed) || /^[IVXLCDM]+\.\s+[A-ZÁÉÍÓÚÑ]/.test(plain)) {
      inTrueFalseSection = /VERDADERO\s+O\s+FALSO/i.test(plain)
      inRelacionaSection = /RELACIONA|EMPAREJA|CORRESPONDENCIA/i.test(plain)
      pendingMatchingPrompt = null
      const scoreMatch = plain.match(/\(([^)]*(?:punto|pto|pts)[^)]*)\)\s*$/i)
      const cleanSec = scoreMatch ? plain.replace(scoreMatch[0], '').trim() : plain
      renderSectionHeader(cleanSec, scoreMatch ? scoreMatch[1] : undefined)
      if (
        figCursor < figures.length &&
        /(?:red\s*tr[oó]fica|cadena\s*alimentaria|ecosistema)/i.test(cleanSec) &&
        !lines.slice(i + 1, i + 6).some((l) => /```svg|<svg|observa/i.test(l))
      ) {
        const fig = figures[figCursor++]
        renderFigureAsset(fig)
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
        const rPlain = cleanPdfText(rLine.replace(/^#{1,6}\s*/, ''))
        if (/^(?:\d{1,2}[.)]\s+|#{1,6}\s+|[IVXLCDM]+\.\s+[A-ZÁÉÍÓÚÑ])/.test(rPlain)) break
        readingParas.push(rLine)
        rj++
      }
      if (readingParas.length > 0) {
        renderReadingBox(readingTitle, readingParas)
        i = rj - 1
        continue
      }
    }

    // Pregunta numerada
    const qMatch = plain.match(/^(\d{1,2})[.)]\s*(.+)$/)
    if (qMatch) {
      qNum++
      let statement = qMatch[2].trim()
      const collectedOptions: string[] = []
      let collectedTable: { headers: string[]; rows: string[][] } | null = null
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
        const nxt = lines[j].trim()
        if (!nxt) {
          j++
          continue
        }
        const nxtPlain = cleanPdfText(nxt)
        if (nxt.startsWith('|') && collectedOptions.length === 0) {
          const tbl = parseMarkdownTable(lines, j)
          collectedTable = { headers: tbl.headers, rows: tbl.rows }
          j = tbl.endIdx + 1
          break
        }
        if (/^[a-eA-E][.)]\s+/.test(nxtPlain)) {
          collectedOptions.push(nxtPlain)
          j++
          continue
        }
        // Absorber línea intermedia (ej. "Algas -> camarones -> pejerrey -> nutria") antes de "a) ..."
        if (
          collectedOptions.length === 0 &&
          !collectedTable &&
          !isTF &&
          !/^(?:\d{1,2}[.)]\s+|#{1,6}\s+|[IVXLCDM]+\.\s+[A-ZÁÉÍÓÚÑ]|Justificaci[oó]n\s*:|Rpta\s*:|_{4,})/i.test(nxtPlain)
        ) {
          let look = j + 1
          while (look < lines.length && !lines[look].trim()) look++
          if (look < lines.length && /^[a-eA-E][.)]\s+/.test(cleanPdfText(lines[look]))) {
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
          !collectedTable &&
          !/^(?:\d{1,2}[.)]\s+|#{1,6}\s+|[IVXLCDM]+\.\s+[A-ZÁÉÍÓÚÑ])/.test(nxtPlain)
        ) {
          statement = `${statement} — ${nxtPlain}`
          j++
          continue
        }
        break
      }
      i = j - 1

      const lhQ = lineHeightMm(11, 1.5)
      const qIndent = 8 // 0.8 cm
      const optIndent = 14 // 1.4 cm
      const qText = `${qNum}. ${statement}`

      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(11)
      const qLines = pdf.splitTextToSize(qText, usableW - (isTF ? 26 : 0))

      if (collectedTable && collectedTable.rows.length > 0) {
        const estH = qLines.length * lhQ + 3 + collectedTable.rows.length * lhQ + 6
        ensureSpace(estH)
        pdf.setTextColor(...C_BLACK)
        pdf.text(qLines, marginLeft, y + 4)
        y += qLines.length * lhQ + 2.5

        const colLeftW = (usableW - optIndent) * 0.44
        const colRightW = usableW - optIndent - colLeftW
        collectedTable.rows.forEach((r, idx) => {
          const leftRaw = (r[0] || '').trim()
          const rightRaw = (r[1] || '').trim()
          const leftLabel = /^\d+[.)]\s+/.test(leftRaw) ? leftRaw : `${idx + 1}. ${leftRaw}`
          const letter = String.fromCharCode(97 + idx)
          const rightText = `(     )  ${letter}) ${rightRaw}`

          pdf.setFont('helvetica', 'bold')
          pdf.setFontSize(11)
          const lLines = pdf.splitTextToSize(leftLabel, colLeftW - 3)
          pdf.setFont('helvetica', 'normal')
          const rLines = pdf.splitTextToSize(rightText, colRightW)
          const rowLines = Math.max(lLines.length, rLines.length)

          pdf.setFont('helvetica', 'bold')
          pdf.text(lLines, marginLeft + optIndent, y + 4)
          pdf.setFont('helvetica', 'normal')
          pdf.text(rLines, marginLeft + optIndent + colLeftW, y + 4)
          y += rowLines * lhQ + 1.5
        })
        y += 4
      } else if (collectedOptions.length >= 2) {
        const cleanOpts = collectedOptions.map((o) => o.replace(/^[a-eA-E][.)]\s*/, '').trim())
        const allShort = cleanOpts.every((o) => o.length < 25)
        const optLinesList = allShort
          ? []
          : cleanOpts.map((o, idx) => pdf.splitTextToSize(`${String.fromCharCode(97 + idx)}) ${o}`, usableW - optIndent))
        const optsH = allShort
          ? Math.ceil(cleanOpts.length / 2) * (lhQ + 1.2)
          : optLinesList.reduce((s, arr) => s + arr.length * lhQ + 1.2, 0)

        ensureSpace(qLines.length * lhQ + 2.5 + optsH + 4)
        pdf.setFont('helvetica', 'bold')
        pdf.setTextColor(...C_BLACK)
        pdf.text(qLines, marginLeft, y + 4)
        y += qLines.length * lhQ + 2.5

        pdf.setFont('helvetica', 'normal')
        if (allShort) {
          const halfW = (usableW - optIndent) / 2
          for (let oi = 0; oi < cleanOpts.length; oi += 2) {
            pdf.text(`${String.fromCharCode(97 + oi)}) ${cleanOpts[oi]}`, marginLeft + optIndent, y + 4)
            if (cleanOpts[oi + 1]) {
              pdf.text(
                `${String.fromCharCode(97 + oi + 1)}) ${cleanOpts[oi + 1]}`,
                marginLeft + optIndent + halfW,
                y + 4
              )
            }
            y += lhQ + 1.2
          }
        } else {
          for (const oLines of optLinesList) {
            pdf.text(oLines, marginLeft + optIndent, y + 4)
            y += oLines.length * lhQ + 1.2
          }
        }
        y += 4
      } else if (isTF) {
        const linesNeeded = Math.max(0, openLines)
        ensureSpace(qLines.length * lhQ + linesNeeded * 7 + 5)
        pdf.setFont('helvetica', 'bold')
        pdf.setTextColor(...C_BLACK)
        pdf.text(qLines, marginLeft, y + 4)

        // Casillas ☐ V  ☐ F alineadas a la derecha
        const rightX = marginLeft + usableW - 22
        drawCheckbox(rightX, y + 4)
        pdf.setTextColor(...C_NAVY)
        pdf.text('V', rightX + 4.2, y + 4)
        drawCheckbox(rightX + 11, y + 4)
        pdf.text('F', rightX + 15.2, y + 4)

        y += qLines.length * lhQ + 2.5
        for (let li = 0; li < linesNeeded; li++) {
          if (li === 0) {
            pdf.setFont('helvetica', 'italic')
            pdf.setFontSize(10)
            pdf.setTextColor(...C_GRAY_MED)
            pdf.text('Justificación:', marginLeft + qIndent, y + 4.5)
          }
          pdf.setDrawColor(...C_BORDER)
          pdf.setLineWidth(0.25)
          pdf.line(marginLeft + qIndent + (li === 0 ? 23 : 0), y + 5.2, marginLeft + usableW, y + 5.2)
          y += 7
        }
        y += 3.5
      } else {
        const linesNeeded = Math.max(2, openLines)
        ensureSpace(qLines.length * lhQ + linesNeeded * 7 + 5)
        pdf.setFont('helvetica', 'bold')
        pdf.setTextColor(...C_BLACK)
        pdf.text(qLines, marginLeft, y + 4)
        y += qLines.length * lhQ + 2.5

        pdf.setDrawColor(...C_BORDER)
        pdf.setLineWidth(0.25)
        for (let li = 0; li < linesNeeded; li++) {
          pdf.line(marginLeft + qIndent, y + 5.2, marginLeft + usableW, y + 5.2)
          y += 7
        }
        y += 3.5
      }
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

    // Párrafo normal
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(11)
    pdf.setTextColor(...C_BLACK)
    const pLines = pdf.splitTextToSize(plain, usableW)
    const lh = lineHeightMm(11, 1.5)
    ensureSpace(pLines.length * lh + 2)
    pdf.text(pLines, marginLeft, y + 4)
    y += pLines.length * lh + 2
    if (
      figCursor < figures.length &&
      /observa\s+(?:el\s+siguiente|la\s+siguiente|el\s+gr[aá]fico|la\s+red\s*tr[oó]fica|la\s+figura|el\s+esquema)/i.test(plain)
    ) {
      const fig = figures[figCursor++]
      renderFigureAsset(fig)
    }
  }

  if (inInstructions) flushInstructions()

  // Encabezado y pie de página en todas las páginas (idéntico al Word)
  const totalPages = pdf.getNumberOfPages()
  const schoolHeader = isGenericOrMissing(meta.schoolName, ['institución educativa', 'i.e.', 'colegio'])
    ? 'I.E.'
    : cleanPdfText(meta.schoolName!).toUpperCase()
  const rightHeader = [
    meta.area && !isGenericOrMissing(meta.area) ? cleanPdfText(meta.area) : null,
    meta.gradeSection || meta.grade ? cleanPdfText(meta.gradeSection || meta.grade || '') : null,
    meta.year || '2026',
  ]
    .filter(Boolean)
    .join(' · ')

  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p)
    // Header (a 1.0 cm del borde superior)
    if (p > 1 || schoolHeader !== 'I.E.') {
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(9)
      pdf.setTextColor(...C_GRAY_MED)
      pdf.text(schoolHeader, marginLeft, 12)
      pdf.setFont('helvetica', 'normal')
      pdf.text(rightHeader, marginLeft + usableW, 12, { align: 'right' })
      pdf.setDrawColor(...C_BORDER)
      pdf.setLineWidth(0.25)
      pdf.line(marginLeft, 14, marginLeft + usableW, 14)
    }

    // Footer (a 1.0 cm del borde inferior)
    pdf.setDrawColor(...C_BORDER)
    pdf.setLineWidth(0.25)
    pdf.line(marginLeft, pageHeight - 15, marginLeft + usableW, pageHeight - 15)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9)
    pdf.setTextColor(...C_GRAY_MED)
    pdf.text(`${docKindLabel('EXAMEN')} · ${meta.year || '2026'}`, marginLeft, pageHeight - 10)
    pdf.text(`Página ${p} de ${totalPages}`, marginLeft + usableW, pageHeight - 10, { align: 'right' })
  }
}
