import { jsPDF } from 'jspdf'
import { DESIGN_TOKENS } from './designTokens'
import { docKindLabel, EditorialDocKind, EditorialMeta, EmbeddedFigureAsset, cleanEditorialMarkdown } from './docxTemplates'
import { parseExamToIR, stripMarkdownArtifacts } from './examDocumentIR'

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
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\*{2,}/g, '')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/`{3,}/g, '')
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

export function buildStudentExamPdf(
  pdf: jsPDF,
  rawContent: string,
  meta: EditorialMeta,
  docTitle?: string,
  figures: EmbeddedFigureAsset[] = []
): void {
  const ir = parseExamToIR(rawContent, meta, docTitle, figures)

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

  // 1. Título y subtítulo centrados (estándar escolar peruano) desde la IR única
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(16)
  pdf.setTextColor(...C_NAVY)
  const titleLines = pdf.splitTextToSize(cleanPdfText(ir.title).toUpperCase(), usableW)
  pdf.text(titleLines, marginLeft + usableW / 2, y + 4, { align: 'center' })
  y += titleLines.length * lineHeightMm(16, 1.15) + 1.5

  if (ir.subtitle) {
    pdf.setFont('helvetica', 'italic')
    pdf.setFontSize(11)
    pdf.setTextColor(...C_GRAY_MED)
    pdf.text(cleanPdfText(ir.subtitle), marginLeft + usableW / 2, y + 3, { align: 'center' })
    y += lineHeightMm(11, 1.15) + 2
  }

  // 2. Caja de datos del estudiante (idéntica a studentInfoBox en Word)
  const col1W = usableW * 0.52
  const col2W = usableW * 0.22
  const col3W = usableW - col1W - col2W
  const rowH = 8.5

  ensureSpace(rowH * 2 + 6)
  pdf.setDrawColor(...C_BORDER)
  pdf.setLineWidth(0.25)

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
  pdf.text(cleanPdfText(ir.meta.date || '   /   / 2026'), marginLeft + col1W + col2W + 15.5, y + 5.6)

  y += rowH
  pdf.setDrawColor(...C_BORDER)
  pdf.rect(marginLeft, y, col1W, rowH, 'S')
  pdf.rect(marginLeft + col1W, y, col2W + col3W, rowH, 'S')
  pdf.setFont('helvetica', 'bold')
  pdf.setTextColor(...C_NAVY)
  pdf.text('Grado y sección:', marginLeft + 2.5, y + 5.6)
  const gradeVal = ir.meta.gradeSection || ir.meta.grade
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

  // 3. Caja de instrucciones
  if (ir.instructions.length > 0) {
    const metaParts: string[] = []
    if (ir.duration) metaParts.push(`Tiempo: ${ir.duration}`)
    if (ir.maxScore) metaParts.push(`Puntaje total: ${ir.maxScore}`)
    const headerLine = metaParts.length > 0 ? `INSTRUCCIONES (${metaParts.join('  ·  ')}):` : 'INSTRUCCIONES:'

    const wrappedBullets = ir.instructions.map((it) => pdf.splitTextToSize(`•  ${cleanPdfText(it)}`, usableW - 8))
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

  const lhQ = lineHeightMm(11, 1.5)
  const qIndent = 8
  const optIndent = 14

  // 4. Secciones y bloques desde la IR única
  for (const sec of ir.sections) {
    if (sec.heading) {
      ensureSpace(16)
      y += 4
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(12)
      pdf.setTextColor(...C_NAVY)
      pdf.text(cleanPdfText(sec.heading), marginLeft, y + 4)

      if (sec.scoreLabel) {
        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(10)
        pdf.setTextColor(...C_GRAY_MED)
        pdf.text(`(${cleanPdfText(sec.scoreLabel)})`, marginLeft + usableW, y + 4, { align: 'right' })
      }

      pdf.setDrawColor(...C_NAVY)
      pdf.setLineWidth(0.35)
      pdf.line(marginLeft, y + 6, marginLeft + usableW, y + 6)
      y += 10
    }

    for (const blk of sec.blocks) {
      switch (blk.kind) {
        case 'reading': {
          const innerW = usableW - 8
          pdf.setFont('helvetica', 'normal')
          pdf.setFontSize(11)
          const wrappedParas = blk.paragraphs.map((p) => pdf.splitTextToSize(cleanPdfText(p), innerW))
          const totalLines = wrappedParas.reduce((s, arr) => s + arr.length, 0)
          const boxH = 6 + lhQ + totalLines * lhQ + Math.max(0, blk.paragraphs.length - 1) * 2.5 + 3

          ensureSpace(Math.min(boxH, maxBodyY - marginTop))
          pdf.setFillColor(...C_GRAY_LIGHT)
          pdf.setDrawColor(...C_BORDER)
          pdf.setLineWidth(0.25)
          pdf.rect(marginLeft, y, usableW, boxH, 'FD')

          pdf.setDrawColor(...C_NAVY)
          pdf.setLineWidth(1.2)
          pdf.line(marginLeft + 0.6, y, marginLeft + 0.6, y + boxH)

          let ry = y + 5.5
          pdf.setFont('helvetica', 'bold')
          pdf.setFontSize(11)
          pdf.setTextColor(...C_NAVY)
          pdf.text(cleanPdfText(blk.title), marginLeft + 4, ry)
          ry += lhQ

          pdf.setFont('helvetica', 'normal')
          pdf.setTextColor(...C_BLACK)
          for (const pLines of wrappedParas) {
            pdf.text(pLines, marginLeft + 4, ry)
            ry += pLines.length * lhQ + 2.5
          }
          y += boxH + 5
          break
        }

        case 'mc': {
          pdf.setFont('helvetica', 'bold')
          pdf.setFontSize(11)
          const qLines = pdf.splitTextToSize(cleanPdfText(`${blk.num}. ${blk.statement}`), usableW)
          const optLinesList = blk.twoColumns
            ? []
            : blk.options.map((o, idx) =>
                pdf.splitTextToSize(`${String.fromCharCode(97 + idx)}) ${cleanPdfText(o)}`, usableW - optIndent)
              )
          const optsH = blk.twoColumns
            ? Math.ceil(blk.options.length / 2) * (lhQ + 1.2)
            : optLinesList.reduce((s, arr) => s + arr.length * lhQ + 1.2, 0)

          ensureSpace(qLines.length * lhQ + 2.5 + optsH + 4)
          pdf.setTextColor(...C_BLACK)
          pdf.text(qLines, marginLeft, y + 4)
          y += qLines.length * lhQ + 2.5

          pdf.setFont('helvetica', 'normal')
          if (blk.twoColumns) {
            const halfW = (usableW - optIndent) / 2
            for (let oi = 0; oi < blk.options.length; oi += 2) {
              pdf.text(`${String.fromCharCode(97 + oi)}) ${cleanPdfText(blk.options[oi])}`, marginLeft + optIndent, y + 4)
              if (blk.options[oi + 1]) {
                pdf.text(
                  `${String.fromCharCode(97 + oi + 1)}) ${cleanPdfText(blk.options[oi + 1])}`,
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
          break
        }

        case 'tf': {
          pdf.setFont('helvetica', 'bold')
          pdf.setFontSize(11)
          const qLines = pdf.splitTextToSize(cleanPdfText(`${blk.num}. ${blk.statement}`), usableW - 26)
          ensureSpace(qLines.length * lhQ + blk.justificationLines * 7 + 5)

          pdf.setTextColor(...C_BLACK)
          pdf.text(qLines, marginLeft, y + 4)

          const rightX = marginLeft + usableW - 22
          drawCheckbox(rightX, y + 4)
          pdf.setTextColor(...C_NAVY)
          pdf.text('V', rightX + 4.2, y + 4)
          drawCheckbox(rightX + 11, y + 4)
          pdf.text('F', rightX + 15.2, y + 4)

          y += qLines.length * lhQ + 2.5
          for (let li = 0; li < blk.justificationLines; li++) {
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
          break
        }

        case 'matching': {
          const colLeftW = (usableW - optIndent) * 0.44
          const colRightW = usableW - optIndent - colLeftW
          const headerText = blk.num ? `${blk.num}. ${blk.consigna}` : blk.consigna
          const estH = 10 + blk.rows.length * (lhQ + 1.5) + 6
          ensureSpace(estH)

          pdf.setFont('helvetica', 'bold')
          pdf.setFontSize(11)
          pdf.setTextColor(...C_BLACK)
          const cLines = pdf.splitTextToSize(cleanPdfText(headerText), usableW)
          pdf.text(cLines, marginLeft, y + 4)
          y += cLines.length * lhQ + 2.5

          blk.rows.forEach((r, idx) => {
            const letter = String.fromCharCode(97 + idx)
            const leftLabel = `${letter}) ${cleanPdfText(r.left)}`
            const rightText = `(     )  ${cleanPdfText(r.right)}`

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
          break
        }

        case 'open': {
          pdf.setFont('helvetica', 'bold')
          pdf.setFontSize(11)
          const qLines = pdf.splitTextToSize(cleanPdfText(`${blk.num}. ${blk.statement}`), usableW)
          ensureSpace(qLines.length * lhQ + blk.lineCount * 7.5 + 5)

          pdf.setTextColor(...C_BLACK)
          pdf.text(qLines, marginLeft, y + 4)
          y += qLines.length * lhQ + 2.5

          pdf.setDrawColor(...C_BORDER)
          pdf.setLineWidth(0.25)
          for (let li = 0; li < blk.lineCount; li++) {
            pdf.line(marginLeft + qIndent, y + 5.2, marginLeft + usableW, y + 5.2)
            y += 7.5
          }
          y += 4
          break
        }

        case 'figure': {
          if (!blk.asset.dataUrl) break
          const drawW = 145
          const ratio = blk.asset.heightPx > 0 && blk.asset.widthPx > 0 ? blk.asset.heightPx / blk.asset.widthPx : 0.56
          const drawH = Math.min(115, drawW * ratio)
          ensureSpace(drawH + 16)
          const xPos = marginLeft + (usableW - drawW) / 2
          pdf.addImage(blk.asset.dataUrl, 'PNG', xPos, y, drawW, drawH)
          y += drawH + 3

          pdf.setFont('helvetica', 'italic')
          pdf.setFontSize(9)
          pdf.setTextColor(...C_GRAY_MED)
          const capLines = pdf.splitTextToSize(
            cleanPdfText(
              `Figura ${blk.figNumber}. ${blk.title.replace(/\.+$/, '')}. Fuente: ${blk.source.replace(/\.+$/, '')}.`
            ),
            usableW
          )
          pdf.text(capLines, marginLeft + usableW / 2, y + 3, { align: 'center' })
          y += capLines.length * lineHeightMm(9, 1.2) + 5
          break
        }

        case 'imageSlot': {
          pdf.setFont('helvetica', 'italic')
          pdf.setFontSize(10)
          pdf.setTextColor(...C_GRAY_MED)
          const slotLines = pdf.splitTextToSize(
            cleanPdfText(`[Nota para el docente: ${blk.label}]`),
            usableW
          )
          const blockH = slotLines.length * lineHeightMm(10, 1.4) + 12
          ensureSpace(blockH)
          pdf.text(slotLines, marginLeft, y + 4)
          y += blockH
          break
        }

        case 'table': {
          const colW = usableW / blk.headers.length
          const lh = lineHeightMm(10, 1.25)
          ensureSpace(14 + Math.min(blk.rows.length, 3) * 8)

          pdf.setFillColor(...C_NAVY)
          pdf.setDrawColor(...C_BORDER)
          pdf.setLineWidth(0.25)
          const hdrWrapped = blk.headers.map((h) => pdf.splitTextToSize(cleanPdfText(h), colW - 4))
          const hdrH = Math.max(...hdrWrapped.map((a) => a.length)) * lh + 4
          blk.headers.forEach((_, ci) => {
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
          for (const row of blk.rows) {
            const cellsWrapped = blk.headers.map((_, ci) => pdf.splitTextToSize(cleanPdfText(row[ci] || ''), colW - 4))
            const rowHCell = Math.max(...cellsWrapped.map((a) => a.length)) * lh + 4
            ensureSpace(rowHCell + 2)
            blk.headers.forEach((_, ci) => {
              pdf.setDrawColor(...C_BORDER)
              pdf.rect(marginLeft + ci * colW, y, colW, rowHCell, 'S')
            })
            cellsWrapped.forEach((linesArr, ci) => {
              pdf.text(linesArr, marginLeft + ci * colW + 2, y + 4.8)
            })
            y += rowHCell
          }
          y += 4
          break
        }

        case 'paragraph': {
          pdf.setFont('helvetica', 'normal')
          pdf.setFontSize(11)
          pdf.setTextColor(...C_BLACK)
          const pLines = pdf.splitTextToSize(cleanPdfText(blk.text), usableW)
          ensureSpace(pLines.length * lhQ + 2)
          pdf.text(pLines, marginLeft, y + 4)
          y += pLines.length * lhQ + 2
          break
        }
      }
    }
  }

  if (ir.questionCount > 0) {
    ensureSpace(12)
    y += 4
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10)
    pdf.setTextColor(...C_NAVY)
    pdf.text(
      `Revisa que hayas respondido las ${ir.questionCount} preguntas. ¡Éxitos!`,
      marginLeft + usableW / 2,
      y + 4,
      { align: 'center' }
    )
  }

  // 5. Encabezado y pie de página en todas las páginas
  const totalPages = pdf.getNumberOfPages()
  const schoolHeader = isGenericOrMissing(ir.meta.schoolName, ['institución educativa', 'i.e.', 'colegio'])
    ? 'I.E.'
    : cleanPdfText(ir.meta.schoolName!).toUpperCase()
  const rightHeader = [
    ir.meta.area && !isGenericOrMissing(ir.meta.area) ? cleanPdfText(ir.meta.area) : null,
    ir.meta.gradeSection || ir.meta.grade ? cleanPdfText(ir.meta.gradeSection || ir.meta.grade || '') : null,
    ir.meta.year || '2026',
  ]
    .filter(Boolean)
    .join(' · ')

  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p)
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

    pdf.setDrawColor(...C_BORDER)
    pdf.setLineWidth(0.25)
    pdf.line(marginLeft, pageHeight - 15, marginLeft + usableW, pageHeight - 15)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9)
    pdf.setTextColor(...C_GRAY_MED)
    pdf.text(`${docKindLabel('EXAMEN')} · ${ir.meta.year || '2026'}`, marginLeft, pageHeight - 10)
    pdf.text(`Página ${p} de ${totalPages}`, marginLeft + usableW, pageHeight - 10, { align: 'right' })
  }
}

/**
 * Renderizador editorial unificado en PDF para cualquier material docente:
 * Sesiones de Aprendizaje, Fichas de Trabajo, Listas de Cotejo / Rúbricas,
 * Lecturas de Análisis y Solucionarios Docentes.
 */
export function buildEditorialPdf(
  pdf: jsPDF,
  rawContent: string,
  meta: EditorialMeta,
  docTitle: string | undefined,
  kind: EditorialDocKind
): void {
  if (kind === 'EXAMEN') {
    buildStudentExamPdf(pdf, rawContent, meta, docTitle)
    return
  }

  const cleaned = cleanEditorialMarkdown(rawContent)
  const lines = cleaned.split('\n')

  const marginTop = DESIGN_TOKENS.page.marginTopCm * 10
  const marginBottom = DESIGN_TOKENS.page.marginBottomCm * 10
  const marginLeft = DESIGN_TOKENS.page.marginLeftCm * 10
  const marginRight = DESIGN_TOKENS.page.marginRightCm * 10
  const pageWidth = 210
  const pageHeight = 297
  const usableW = pageWidth - marginLeft - marginRight
  const maxBodyY = pageHeight - marginBottom
  const lh = lineHeightMm(11, 1.5)

  let y = marginTop
  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > maxBodyY) {
      pdf.addPage()
      y = marginTop
    }
  }

  const rawTitle = docTitle || meta.title
  const isGeneric =
    !rawTitle ||
    /^(?:documento[_\s]+pedag[oó]gico(?:[_\s]+cneb)?|planificaci[oó]n\s+curricular)(?:[_\s]+\d+)?$/i.test(rawTitle.trim())
  const hMatch = cleaned.match(/^\s*#{1,3}\s+([^\n]{3,90})/m)
  const effectiveTitle = !isGeneric ? cleanPdfText(rawTitle!) : hMatch ? cleanPdfText(hMatch[1]) : docKindLabel(kind)

  // Título centrado
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(16)
  pdf.setTextColor(...C_NAVY)
  const titleLines = pdf.splitTextToSize(effectiveTitle.toUpperCase(), usableW)
  pdf.text(titleLines, marginLeft + usableW / 2, y + 4, { align: 'center' })
  y += titleLines.length * lineHeightMm(16, 1.15) + 1.5

  const subtitle = [meta.area, meta.gradeSection || meta.grade].filter(Boolean).map((v) => cleanPdfText(v!)).join(' · ')
  if (subtitle) {
    pdf.setFont('helvetica', 'italic')
    pdf.setFontSize(11)
    pdf.setTextColor(...C_GRAY_MED)
    pdf.text(subtitle, marginLeft + usableW / 2, y + 3, { align: 'center' })
    y += lineHeightMm(11, 1.15) + 3
  }

  // Caja de estudiante en Fichas de Trabajo
  if (kind === 'FICHA_TRABAJO') {
    const col1W = usableW * 0.68
    const col2W = usableW - col1W
    const rowH = 8.5
    ensureSpace(rowH * 2 + 5)
    pdf.setDrawColor(...C_BORDER)
    pdf.setLineWidth(0.25)
    pdf.rect(marginLeft, y, col1W, rowH, 'S')
    pdf.rect(marginLeft + col1W, y, col2W, rowH, 'S')
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10)
    pdf.setTextColor(...C_NAVY)
    pdf.text('Apellidos y nombres:', marginLeft + 2.5, y + 5.6)
    pdf.text('Fecha:', marginLeft + col1W + 2.5, y + 5.6)
    pdf.setFont('helvetica', 'normal')
    pdf.setTextColor(...C_BLACK)
    pdf.text(cleanPdfText(meta.date || '   /   / 2026'), marginLeft + col1W + 15.5, y + 5.6)
    y += rowH
    pdf.setDrawColor(...C_BORDER)
    pdf.rect(marginLeft, y, usableW, rowH, 'S')
    pdf.setFont('helvetica', 'bold')
    pdf.setTextColor(...C_NAVY)
    pdf.text('Grado y sección:', marginLeft + 2.5, y + 5.6)
    if (meta.gradeSection || meta.grade) {
      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(...C_BLACK)
      pdf.text(cleanPdfText(meta.gradeSection || meta.grade || ''), marginLeft + 34, y + 5.6)
    }
    y += rowH + 5
  }

  const drawTable = (headers: string[], rows: string[][]) => {
    if (headers.length === 0) return
    const colW = usableW / headers.length
    const tLh = lineHeightMm(10, 1.25)
    ensureSpace(14 + Math.min(rows.length, 2) * 8)

    pdf.setFillColor(...C_NAVY)
    pdf.setDrawColor(...C_BORDER)
    pdf.setLineWidth(0.25)
    const hdrWrapped = headers.map((h) => pdf.splitTextToSize(cleanPdfText(h), colW - 4))
    const hdrH = Math.max(...hdrWrapped.map((a) => a.length)) * tLh + 4
    headers.forEach((_, ci) => pdf.rect(marginLeft + ci * colW, y, colW, hdrH, 'FD'))
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10)
    pdf.setTextColor(...C_WHITE)
    hdrWrapped.forEach((arr, ci) => pdf.text(arr, marginLeft + ci * colW + 2, y + 4.8))
    y += hdrH

    pdf.setFont('helvetica', 'normal')
    pdf.setTextColor(...C_BLACK)
    for (const row of rows) {
      const cells = headers.map((_, ci) => pdf.splitTextToSize(cleanPdfText(row[ci] || ''), colW - 4))
      const rH = Math.max(...cells.map((a) => a.length)) * tLh + 4
      ensureSpace(rH + 2)
      headers.forEach((_, ci) => {
        pdf.setDrawColor(...C_BORDER)
        pdf.rect(marginLeft + ci * colW, y, colW, rH, 'S')
      })
      cells.forEach((arr, ci) => {
        const rawCell = (row[ci] || '').trim()
        if (rawCell === DESIGN_TOKENS.symbols.checkbox || rawCell === '[ ]') {
          pdf.setDrawColor(...C_NAVY)
          pdf.rect(marginLeft + ci * colW + colW / 2 - 1.6, y + rH / 2 - 1.6, 3.2, 3.2, 'S')
        } else {
          pdf.text(arr, marginLeft + ci * colW + 2, y + 4.8)
        }
      })
      y += rH
    }
    y += 4
  }

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim()
    if (!trimmed) continue
    const plain = stripMarkdownArtifacts(trimmed)
    if (!plain) continue

    if (i < 4 && cleanPdfText(plain).toUpperCase() === effectiveTitle.toUpperCase()) continue

    // Tablas Markdown
    if (trimmed.startsWith('|')) {
      const rawRows: string[][] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const t = lines[i].trim()
        if (!/^\|[\s\-:|]+\|$/.test(t)) {
          rawRows.push(t.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim()))
        }
        i++
      }
      i--
      if (rawRows.length > 0) drawTable(rawRows[0], rawRows.slice(1))
      continue
    }

    // Encabezados de sección
    if (/^#{1,6}\s+/.test(trimmed) || /^[IVXLCDM]+\.\s+[A-ZÁÉÍÓÚÑ]/.test(plain)) {
      ensureSpace(14)
      y += 3
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(12)
      pdf.setTextColor(...C_NAVY)
      pdf.text(cleanPdfText(plain), marginLeft, y + 4)
      pdf.setDrawColor(...C_NAVY)
      pdf.setLineWidth(0.35)
      pdf.line(marginLeft, y + 6, marginLeft + usableW, y + 6)
      y += 10
      continue
    }

    // Viñetas o ítems numerados
    const isNumbered = /^\d{1,2}[.)]\s+/.test(plain)
    pdf.setFont('helvetica', isNumbered ? 'bold' : 'normal')
    pdf.setFontSize(11)
    pdf.setTextColor(...C_BLACK)
    const pLines = pdf.splitTextToSize(cleanPdfText(plain), usableW)
    ensureSpace(pLines.length * lh + 2)
    pdf.text(pLines, marginLeft, y + 4)
    y += pLines.length * lh + 2
  }

  // Firma en Lista de Cotejo
  if (kind === 'LISTA_COTEJO') {
    ensureSpace(22)
    y += 12
    const sigW = 60
    const sigX = marginLeft + (usableW - sigW) / 2
    pdf.setDrawColor(...C_BLACK)
    pdf.setLineWidth(0.3)
    pdf.line(sigX, y, sigX + sigW, y)
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10)
    pdf.setTextColor(...C_BLACK)
    const teacher =
      meta.teacherName && !isGenericOrMissing(meta.teacherName) ? cleanPdfText(meta.teacherName) : 'Firma del docente'
    pdf.text(teacher, marginLeft + usableW / 2, y + 5, { align: 'center' })
  }

  // Encabezado y pie en todas las páginas
  const totalPages = pdf.getNumberOfPages()
  const schoolHeader = isGenericOrMissing(meta.schoolName, ['institución educativa', 'i.e.', 'colegio'])
    ? 'I.E.'
    : cleanPdfText(meta.schoolName!).toUpperCase()
  const rightHeader = [meta.area, meta.gradeSection || meta.grade, meta.year || '2026']
    .filter((v) => v && !isGenericOrMissing(v))
    .map((v) => cleanPdfText(v!))
    .join(' · ')

  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p)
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
    pdf.setDrawColor(...C_BORDER)
    pdf.setLineWidth(0.25)
    pdf.line(marginLeft, pageHeight - 15, marginLeft + usableW, pageHeight - 15)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9)
    pdf.setTextColor(...C_GRAY_MED)
    pdf.text(`${docKindLabel(kind)} · ${meta.year || '2026'}`, marginLeft, pageHeight - 10)
    pdf.text(`Página ${p} de ${totalPages}`, marginLeft + usableW, pageHeight - 10, { align: 'right' })
  }
}
