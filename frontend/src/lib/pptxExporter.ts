import PptxGenJS from 'pptxgenjs'
import { extractMarkdownTables } from './structuredExamRenderer'

export interface PptxExportOptions {
  title?: string
  subtitle?: string
  author?: string
  schoolName?: string
  filename?: string
}

interface SlideModel {
  title: string
  bullets: string[]
  tables: Array<{ headers: string[]; rows: string[][] }>
  callout?: string
  notes?: string
}

const THEME = {
  navy: '071739',
  blue: '1D4ED8',
  ice: 'EFF6FF',
  slate: '334155',
  muted: '64748B',
  border: 'CBD5E1',
  white: 'FFFFFF',
  rowAlt: 'F8FAFC',
} as const

function stripMdFormatting(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/`(.+?)`/g, '$1')
    .replace(/\[(.+?)\]\(.+?\)/g, '$1')
    .trim()
}

function parseMarkdownToSlides(markdown: string, fallbackTitle: string): SlideModel[] {
  const raw = (markdown || '').trim()
  if (!raw) {
    return [{ title: fallbackTitle, bullets: ['Contenido vacío'], tables: [] }]
  }

  // Dividir por separadores de diapositiva (---) o encabezados ## / Diapositiva N
  const hasExplicitBreaks = /\n---+\n/.test(raw) || /^#{1,2}\s+/m.test(raw) || /^Diapositiva\s+\d+/im.test(raw)
  const chunks = hasExplicitBreaks
    ? raw
        .split(/\n---+\n|(?=^#{1,2}\s+)|(?=^Diapositiva\s+\d+[:.\s-])/im)
        .map((c) => c.trim())
        .filter(Boolean)
    : [raw]

  const slides: SlideModel[] = []

  for (const chunk of chunks) {
    const { cleanText, tables } = extractMarkdownTables(chunk)
    const lines = cleanText.split(/\r?\n/)

    let title = ''
    const bullets: string[] = []
    const calloutLines: string[] = []
    const notesLines: string[] = []
    let inNotes = false

    for (const rawLine of lines) {
      const line = rawLine.trim()
      if (!line) continue

      if (/^(?:\*\*)?notas?\s*(?:del\s+docente)?\s*:/i.test(line)) {
        inNotes = true
        const rest = line.replace(/^(?:\*\*)?notas?\s*(?:del\s+docente)?\s*:\*?\*?\s*/i, '').trim()
        if (rest) notesLines.push(stripMdFormatting(rest))
        continue
      }

      if (inNotes) {
        notesLines.push(stripMdFormatting(line))
        continue
      }

      if (!title && (/^#{1,3}\s+/.test(line) || /^Diapositiva\s+\d+[:.\s-]*/i.test(line))) {
        title = stripMdFormatting(
          line
            .replace(/^#{1,3}\s+/, '')
            .replace(/^Diapositiva\s+\d+[:.\s-]*/i, '')
        )
        continue
      }

      if (line.startsWith('>')) {
        calloutLines.push(stripMdFormatting(line.replace(/^>\s*/, '')))
        continue
      }

      if (/^[-*•]\s+/.test(line) || /^\d+[.)]\s+/.test(line)) {
        bullets.push(stripMdFormatting(line.replace(/^[-*•]\s+/, '').replace(/^\d+[.)]\s+/, '')))
        continue
      }

      if (!title) {
        title = stripMdFormatting(line)
      } else {
        bullets.push(stripMdFormatting(line))
      }
    }

    const slideTitle = title || fallbackTitle
    // Paginar automáticamente si hay más de 6 bullets para evitar desbordamiento
    if (bullets.length > 6 && tables.length === 0) {
      for (let i = 0; i < bullets.length; i += 6) {
        slides.push({
          title: i === 0 ? slideTitle : `${slideTitle} (cont.)`,
          bullets: bullets.slice(i, i + 6),
          tables: [],
          callout: i === 0 && calloutLines.length > 0 ? calloutLines.join(' ') : undefined,
          notes: i === 0 && notesLines.length > 0 ? notesLines.join('\n') : undefined,
        })
      }
    } else {
      slides.push({
        title: slideTitle,
        bullets,
        tables,
        callout: calloutLines.length > 0 ? calloutLines.join(' ') : undefined,
        notes: notesLines.length > 0 ? notesLines.join('\n') : undefined,
      })
    }
  }

  return slides.length > 0 ? slides : [{ title: fallbackTitle, bullets: [], tables: [] }]
}

export async function exportMarkdownToPptx(markdown: string, options: PptxExportOptions = {}): Promise<void> {
  const pptx = new PptxGenJS()
  pptx.layout = 'LAYOUT_16x9'
  pptx.author = options.author || 'Docentia'
  pptx.company = options.schoolName || 'Docentia Perú'
  pptx.title = options.title || 'Presentación Docentia'

  const parsedSlides = parseMarkdownToSlides(markdown, options.title || 'Presentación de Clase')

  // 1. Portada profesional
  const cover = pptx.addSlide()
  cover.background = { color: THEME.navy }
  cover.addShape(pptx.ShapeType.rect, { x: 0.7, y: 1.5, w: 0.12, h: 2.3, fill: { color: THEME.blue } })
  cover.addText((options.title || parsedSlides[0]?.title || 'Presentación de Clase').toUpperCase(), {
    x: 1.05,
    y: 1.55,
    w: 8.3,
    h: 1.5,
    fontFace: 'Calibri',
    fontSize: 30,
    bold: true,
    color: THEME.white,
    valign: 'top',
  })
  const subParts = [options.subtitle, options.schoolName, 'Docentia · CNEB'].filter(Boolean)
  cover.addText(subParts.join('  |  '), {
    x: 1.05,
    y: 3.3,
    w: 8.3,
    h: 0.5,
    fontFace: 'Calibri',
    fontSize: 14,
    color: 'CBD5E1',
  })

  // 2. Diapositivas de contenido
  const totalContent = parsedSlides.length
  parsedSlides.forEach((s, idx) => {
    const slide = pptx.addSlide()
    slide.background = { color: THEME.white }

    // Barra superior
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 10, h: 0.1, fill: { color: THEME.blue } })

    // Título de diapositiva
    slide.addText(s.title, {
      x: 0.6,
      y: 0.3,
      w: 8.8,
      h: 0.65,
      fontFace: 'Calibri',
      fontSize: 22,
      bold: true,
      color: THEME.navy,
    })
    slide.addShape(pptx.ShapeType.line, {
      x: 0.6,
      y: 0.98,
      w: 8.8,
      h: 0,
      line: { color: THEME.border, width: 1 },
    })

    let cursorY = 1.15

    if (s.callout) {
      slide.addShape(pptx.ShapeType.rect, {
        x: 0.6,
        y: cursorY,
        w: 8.8,
        h: 0.75,
        fill: { color: THEME.ice },
        line: { color: THEME.blue, width: 1 },
      })
      slide.addText(s.callout, {
        x: 0.78,
        y: cursorY + 0.08,
        w: 8.45,
        h: 0.6,
        fontFace: 'Calibri',
        fontSize: 13,
        italic: true,
        color: THEME.navy,
        valign: 'middle',
      })
      cursorY += 0.9
    }

    if (s.bullets.length > 0) {
      const bulletItems = s.bullets.map((b) => ({
        text: b,
        options: { bullet: true, paraSpaceAfter: 8 },
      }))
      const bulletH = s.tables.length > 0 ? 1.8 : 3.7
      slide.addText(bulletItems, {
        x: 0.65,
        y: cursorY,
        w: 8.7,
        h: bulletH,
        fontFace: 'Calibri',
        fontSize: 15,
        color: THEME.slate,
        valign: 'top',
      })
      cursorY += bulletH + 0.15
    }

    if (s.tables.length > 0) {
      const tbl = s.tables[0]
      const rows = [
        tbl.headers.map((h) => ({
          text: h,
          options: { bold: true, color: THEME.white, fill: { color: THEME.navy }, align: 'left' as const },
        })),
        ...tbl.rows.map((r, rIdx) =>
          r.map((cell) => ({
            text: cell,
            options: {
              color: THEME.slate,
              fill: { color: rIdx % 2 === 1 ? THEME.rowAlt : THEME.white },
              align: 'left' as const,
            },
          }))
        ),
      ]
      slide.addTable(rows, {
        x: 0.6,
        y: cursorY,
        w: 8.8,
        fontFace: 'Calibri',
        fontSize: 12,
        border: { pt: 0.75, color: THEME.border },
        margin: [4, 6, 4, 6],
      })
    }

    if (s.notes) {
      slide.addNotes(s.notes)
    }

    // Pie de página
    slide.addText(`${options.schoolName || 'Docentia'} · ${options.title || 'Sesión de aprendizaje'}`, {
      x: 0.6,
      y: 5.25,
      w: 7.0,
      h: 0.25,
      fontFace: 'Calibri',
      fontSize: 9,
      color: THEME.muted,
    })
    slide.addText(`${idx + 1} / ${totalContent}`, {
      x: 8.2,
      y: 5.25,
      w: 1.2,
      h: 0.25,
      fontFace: 'Calibri',
      fontSize: 9,
      color: THEME.muted,
      align: 'right',
    })
  })

  const safeName = (options.filename || options.title || 'presentacion-docentia')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/gi, '-')
    .replace(/^-+|-+$/g, '')
  await pptx.writeFile({ fileName: `${safeName || 'presentacion-docentia'}.pptx` })
}
