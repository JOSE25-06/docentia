import {
  AlignmentType,
  BorderStyle,
  convertMillimetersToTwip,
  Footer,
  Header,
  ImageRun,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TabStopType,
  TextRun,
  UnderlineType,
  VerticalAlignTable,
  WidthType,
} from 'docx'
import {
  DESIGN_TOKENS,
  DOCX_NUMBERING_REFS,
  DOCX_STYLE_IDS,
} from './designTokens'

export interface DocxHeaderMeta {
  schoolName?: string
  area?: string
  gradeSection?: string
  teacherName?: string
  year?: string
  docTypeLabel: string
}

const NONE_BORDER = { style: BorderStyle.NONE, size: 0, color: 'auto' } as const
const NO_CELL_BORDERS = {
  top: NONE_BORDER,
  bottom: NONE_BORDER,
  left: NONE_BORDER,
  right: NONE_BORDER,
} as const
const NO_TABLE_BORDERS = {
  ...NO_CELL_BORDERS,
  insideHorizontal: NONE_BORDER,
  insideVertical: NONE_BORDER,
} as const

function isGenericOrMissing(val?: string, generics: string[] = []): boolean {
  const s = (val || '').trim()
  if (!s) return true
  const lower = s.toLowerCase()
  return generics.some((g) => lower === g.toLowerCase())
}

function cleanInlineText(raw: string): string {
  return (raw || '')
    .replace(/\r?\n/g, ' ')
    .replace(/\*{1,3}([^*]+)\*{1,3}/g, '$1')
    .replace(/\[\s*\]/g, DESIGN_TOKENS.symbols.checkbox)
    .replace(/\s{2,}/g, ' ')
    .trim()
}

export function buildRuns(
  rawText: string,
  overrides: { bold?: boolean; italics?: boolean; color?: string; size?: number } = {}
): TextRun[] {
  const { fonts, sizesHalfPt, colors } = DESIGN_TOKENS
  const normalized = (rawText || '').replace(/\[\s*\]/g, DESIGN_TOKENS.symbols.checkbox)
  const segments = normalized.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean)

  if (segments.length === 0) {
    return [
      new TextRun({
        text: '',
        font: fonts.primary,
        size: overrides.size ?? sizesHalfPt.body,
        color: overrides.color ?? colors.black,
        bold: overrides.bold,
        italics: overrides.italics,
      }),
    ]
  }

  return segments.map((seg) => {
    let text = seg
    let bold = overrides.bold ?? false
    let italics = overrides.italics ?? false
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      text = seg.slice(2, -2)
      bold = true
    } else if (seg.startsWith('*') && seg.endsWith('*') && seg.length > 2) {
      text = seg.slice(1, -1)
      italics = true
    }
    return new TextRun({
      text,
      font: fonts.primary,
      size: overrides.size ?? sizesHalfPt.body,
      color: overrides.color ?? colors.black,
      bold,
      italics,
    })
  })
}

export function titleBlock(title: string, subtitle?: string): Paragraph[] {
  const { fonts, sizesHalfPt, colors } = DESIGN_TOKENS
  const paragraphs: Paragraph[] = [
    new Paragraph({
      style: DOCX_STYLE_IDS.title,
      children: [
        new TextRun({
          text: cleanInlineText(title).toUpperCase(),
          font: fonts.primary,
          size: sizesHalfPt.title,
          bold: true,
          color: colors.navy,
        }),
      ],
    }),
  ]
  if (subtitle && subtitle.trim()) {
    paragraphs.push(
      new Paragraph({
        style: DOCX_STYLE_IDS.heading2,
        children: [
          new TextRun({
            text: cleanInlineText(subtitle),
            font: fonts.primary,
            size: sizesHalfPt.subtitle,
            bold: true,
            color: colors.grayMedium,
          }),
        ],
      })
    )
  }
  return paragraphs
}

export function studentInfoBox(meta: {
  gradeSection?: string
  date?: string
  showGrade?: boolean
  showScore?: boolean
}): Table {
  const { page, colors, borders, indents, fonts, sizesHalfPt } = DESIGN_TOKENS
  const totalW = page.usableWidthDxa
  const col1 = Math.floor(totalW * 0.52)
  const col2 = Math.floor(totalW * 0.22)
  const col3 = totalW - col1 - col2

  const borderDef = { style: BorderStyle.SINGLE, size: borders.tableSize, color: colors.border }
  const pad = {
    top: indents.cellPaddingTwips,
    bottom: indents.cellPaddingTwips,
    left: indents.cellPaddingTwips,
    right: indents.cellPaddingTwips,
  }

  const gradeText =
    meta.showGrade !== false && meta.gradeSection && !isGenericOrMissing(meta.gradeSection, ['educación básica regular', 'ebr'])
      ? meta.gradeSection
      : null

  const makeCell = (label: string, value: string | null, blankSpaces: number, width: number, span = 1, suffix = '') =>
    new TableCell({
      columnSpan: span,
      width: { size: width, type: WidthType.DXA },
      margins: pad,
      borders: { top: borderDef, bottom: borderDef, left: borderDef, right: borderDef },
      children: [
        new Paragraph({
          style: DOCX_STYLE_IDS.tableText,
          children: [
            new TextRun({ text: `${label}: `, font: fonts.primary, size: sizesHalfPt.table, bold: true, color: colors.navy }),
            value
              ? new TextRun({ text: value, font: fonts.primary, size: sizesHalfPt.table, color: colors.black })
              : new TextRun({
                text: '\u00A0'.repeat(blankSpaces),
                font: fonts.primary,
                size: sizesHalfPt.table,
                color: colors.black,
                underline: { type: UnderlineType.SINGLE },
              }),
            ...(suffix
              ? [new TextRun({ text: suffix, font: fonts.primary, size: sizesHalfPt.table, color: colors.black })]
              : []),
          ],
        }),
      ],
    })

  return new Table({
    width: { size: totalW, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [col1, col2, col3],
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          makeCell('Apellidos y nombres', null, 42, col1 + col2, 2),
          makeCell('Fecha', meta.date || '\u00A0\u00A0/\u00A0\u00A0/\u00A02026', 10, col3),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell('Grado y sección', gradeText, 18, col1),
          makeCell('Nota', null, 10, col2 + col3, 2, meta.showScore === false ? '' : ' / 20'),
        ],
      }),
    ],
  })
}

export function instructionsBox(
  items: string[],
  timeLabel?: string,
  maxScoreLabel?: string
): Table {
  const { page, colors, borders, indents, fonts, sizesHalfPt } = DESIGN_TOKENS
  const totalW = page.usableWidthDxa
  const borderDef = { style: BorderStyle.SINGLE, size: borders.boxSize, color: colors.border }

  const metaLineParts: string[] = []
  if (timeLabel) metaLineParts.push(`Tiempo: ${timeLabel}`)
  if (maxScoreLabel) metaLineParts.push(`Puntaje total: ${maxScoreLabel}`)

  const paragraphs: Paragraph[] = [
    new Paragraph({
      style: DOCX_STYLE_IDS.instructions,
      children: [
        new TextRun({
          text: metaLineParts.length > 0 ? `INSTRUCCIONES (${metaLineParts.join('  ·  ')}):` : 'INSTRUCCIONES:',
          font: fonts.primary,
          size: sizesHalfPt.instructions,
          bold: true,
          italics: false,
          color: colors.navy,
        }),
      ],
    }),
    ...items.map(
      (item) =>
        new Paragraph({
          style: DOCX_STYLE_IDS.instructions,
          indent: { left: convertMillimetersToTwip(4), hanging: convertMillimetersToTwip(4) },
          children: [
            new TextRun({
              text: `•  ${cleanInlineText(item)}`,
              font: fonts.primary,
              size: sizesHalfPt.instructions,
              italics: true,
              color: colors.black,
            }),
          ],
        })
    ),
  ]

  return new Table({
    width: { size: totalW, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [totalW],
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: totalW, type: WidthType.DXA },
            shading: { fill: colors.grayLight, type: ShadingType.CLEAR },
            margins: {
              top: indents.cellPaddingTwips,
              bottom: indents.cellPaddingTwips,
              left: indents.cellPaddingTwips * 2,
              right: indents.cellPaddingTwips * 2,
            },
            borders: { top: borderDef, bottom: borderDef, left: borderDef, right: borderDef },
            children: paragraphs,
          }),
        ],
      }),
    ],
  })
}

export function sectionHeader(text: string, scoreLabel?: string): Paragraph {
  const { fonts, sizesHalfPt, colors, page } = DESIGN_TOKENS
  const children: TextRun[] = [
    new TextRun({
      text: cleanInlineText(text),
      font: fonts.primary,
      size: sizesHalfPt.sectionHeading,
      bold: true,
      color: colors.navy,
    }),
  ]
  if (scoreLabel) {
    children.push(
      new TextRun({
        text: `\t(${scoreLabel})`,
        font: fonts.primary,
        size: sizesHalfPt.instructions,
        bold: false,
        color: colors.grayMedium,
      })
    )
  }
  return new Paragraph({
    style: DOCX_STYLE_IDS.heading1,
    tabStops: scoreLabel ? [{ type: TabStopType.RIGHT, position: page.usableWidthDxa }] : undefined,
    children,
  })
}

export function mcQuestion(
  num: number | null,
  statement: string,
  options: string[],
  pointsLabel?: string,
  useAutoNumbering = true
): (Paragraph | Table)[] {
  const { fonts, sizesHalfPt, colors, page, spacing, indents } = DESIGN_TOKENS
  const elements: (Paragraph | Table)[] = []

  const cleanOptions = options
    .map((o) => o.replace(/^[a-eA-E][.)]\s*/, '').trim())
    .filter(Boolean)

  const stmtRuns = buildRuns(cleanInlineText(statement), { size: sizesHalfPt.question, bold: true })
  if (pointsLabel) {
    stmtRuns.push(
      new TextRun({
        text: `\t(${pointsLabel})`,
        font: fonts.primary,
        size: sizesHalfPt.instructions,
        color: colors.grayMedium,
      })
    )
  }

  elements.push(
    new Paragraph({
      style: DOCX_STYLE_IDS.question,
      numbering: useAutoNumbering
        ? { reference: DOCX_NUMBERING_REFS.questions, level: 0 }
        : undefined,
      tabStops: pointsLabel ? [{ type: TabStopType.RIGHT, position: page.usableWidthDxa }] : undefined,
      keepNext: cleanOptions.length > 0,
      keepLines: true,
      children: useAutoNumbering || num === null
        ? stmtRuns
        : [
          new TextRun({
            text: `${num}. `,
            font: fonts.primary,
            size: sizesHalfPt.question,
            bold: true,
            color: colors.navy,
          }),
          ...stmtRuns,
        ],
    })
  )

  const allShort = cleanOptions.length >= 2 && cleanOptions.every((o) => o.length < 25)
  if (allShort) {
    const leftW = Math.floor((page.usableWidthDxa - indents.optionLeftTwips) / 2)
    const rightW = page.usableWidthDxa - indents.optionLeftTwips - leftW
    const rows: TableRow[] = []
    for (let i = 0; i < cleanOptions.length; i += 2) {
      const optLeft = `${String.fromCharCode(97 + i)}) ${cleanOptions[i]}`
      const optRight = cleanOptions[i + 1] ? `${String.fromCharCode(97 + i + 1)}) ${cleanOptions[i + 1]}` : ''
      rows.push(
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: indents.optionLeftTwips, type: WidthType.DXA },
              borders: NO_CELL_BORDERS,
              children: [new Paragraph({ spacing: { before: 0, after: 0 }, children: [] })],
            }),
            new TableCell({
              width: { size: leftW, type: WidthType.DXA },
              borders: NO_CELL_BORDERS,
              children: [
                new Paragraph({
                  style: DOCX_STYLE_IDS.bodyText,
                  spacing: { before: 0, after: spacing.betweenOptionsPt, line: spacing.line150 },
                  children: buildRuns(optLeft, { size: sizesHalfPt.option }),
                }),
              ],
            }),
            new TableCell({
              width: { size: rightW, type: WidthType.DXA },
              borders: NO_CELL_BORDERS,
              children: [
                new Paragraph({
                  style: DOCX_STYLE_IDS.bodyText,
                  spacing: { before: 0, after: spacing.betweenOptionsPt, line: spacing.line150 },
                  children: optRight ? buildRuns(optRight, { size: sizesHalfPt.option }) : [],
                }),
              ],
            }),
          ],
        })
      )
    }
    elements.push(
      new Table({
        width: { size: page.usableWidthDxa, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        columnWidths: [indents.optionLeftTwips, leftW, rightW],
        borders: NO_TABLE_BORDERS,
        rows,
      })
    )
  } else {
    cleanOptions.forEach((opt, idx) => {
      const isLast = idx === cleanOptions.length - 1
      const letter = String.fromCharCode(97 + idx)
      elements.push(
        new Paragraph({
          style: DOCX_STYLE_IDS.option,
          spacing: isLast
            ? { before: 0, after: spacing.afterLastOptionPt, line: spacing.line150 }
            : undefined,
          keepNext: !isLast,
          keepLines: true,
          children: [
            new TextRun({
              text: `${letter}) `,
              font: fonts.primary,
              size: sizesHalfPt.option,
              bold: false,
              color: colors.black,
            }),
            ...buildRuns(opt, { size: sizesHalfPt.option }),
          ],
        })
      )
    })
  }

  return elements
}

export function trueFalseQuestion(
  num: number | null,
  statement: string,
  justificationLines = 0,
  pointsLabel?: string,
  useAutoNumbering = true
): Paragraph[] {
  const { fonts, sizesHalfPt, colors, page, symbols } = DESIGN_TOKENS
  const rightMarker = pointsLabel
    ? `\t${symbols.checkbox} V   ${symbols.checkbox} F   (${pointsLabel})`
    : `\t${symbols.checkbox} V   ${symbols.checkbox} F`

  const runs = buildRuns(cleanInlineText(statement), { size: sizesHalfPt.question, bold: true })
  runs.push(
    new TextRun({
      text: rightMarker,
      font: fonts.primary,
      size: sizesHalfPt.question,
      bold: true,
      color: colors.navy,
    })
  )

  const out: Paragraph[] = [
    new Paragraph({
      style: DOCX_STYLE_IDS.question,
      numbering: useAutoNumbering ? { reference: DOCX_NUMBERING_REFS.questions, level: 0 } : undefined,
      tabStops: [{ type: TabStopType.RIGHT, position: page.usableWidthDxa }],
      keepNext: justificationLines > 0,
      keepLines: true,
      children:
        useAutoNumbering || num === null
          ? runs
          : [
            new TextRun({
              text: `${num}. `,
              font: fonts.primary,
              size: sizesHalfPt.question,
              bold: true,
              color: colors.navy,
            }),
            ...runs,
          ],
    }),
  ]

  for (let i = 0; i < justificationLines; i++) {
    out.push(
      new Paragraph({
        style: DOCX_STYLE_IDS.answerLine,
        indent: { left: DESIGN_TOKENS.indents.questionHangingTwips },
        keepNext: i < justificationLines - 1,
        children:
          i === 0
            ? [
                new TextRun({
                  text: 'Justificación: ',
                  font: fonts.primary,
                  size: sizesHalfPt.instructions,
                  italics: true,
                  color: colors.grayMedium,
                }),
              ]
            : [],
      })
    )
  }

  return out
}

export function openQuestion(
  num: number | null,
  statement: string,
  lineCount = 2,
  pointsLabel?: string,
  useAutoNumbering = true
): Paragraph[] {
  const { fonts, sizesHalfPt, colors, page } = DESIGN_TOKENS
  const runs = buildRuns(cleanInlineText(statement), { size: sizesHalfPt.question, bold: true })
  if (pointsLabel) {
    runs.push(
      new TextRun({
        text: `\t(${pointsLabel})`,
        font: fonts.primary,
        size: sizesHalfPt.instructions,
        color: colors.grayMedium,
      })
    )
  }

  const out: Paragraph[] = [
    new Paragraph({
      style: DOCX_STYLE_IDS.question,
      numbering: useAutoNumbering ? { reference: DOCX_NUMBERING_REFS.questions, level: 0 } : undefined,
      tabStops: pointsLabel ? [{ type: TabStopType.RIGHT, position: page.usableWidthDxa }] : undefined,
      keepNext: lineCount > 0,
      keepLines: true,
      children:
        useAutoNumbering || num === null
          ? runs
          : [
            new TextRun({
              text: `${num}. `,
              font: fonts.primary,
              size: sizesHalfPt.question,
              bold: true,
              color: colors.navy,
            }),
            ...runs,
          ],
    }),
  ]

  for (let i = 0; i < lineCount; i++) {
    out.push(
      new Paragraph({
        style: DOCX_STYLE_IDS.answerLine,
        indent: { left: DESIGN_TOKENS.indents.questionHangingTwips },
        keepNext: i < lineCount - 1,
        children: [],
      })
    )
  }
  return out
}

export function readingBox(title: string | null, paragraphsText: string[]): Table {
  const { page, colors, borders, indents, fonts, sizesHalfPt, spacing } = DESIGN_TOKENS
  const totalW = page.usableWidthDxa
  const borderLeft = { style: BorderStyle.SINGLE, size: 18, color: colors.navy }
  const borderThin = { style: BorderStyle.SINGLE, size: borders.tableSize, color: colors.border }

  const children: Paragraph[] = []
  if (title) {
    children.push(
      new Paragraph({
        spacing: { before: 0, after: 80, line: spacing.line150 },
        keepNext: true,
        children: [
          new TextRun({
            text: cleanInlineText(title),
            font: fonts.primary,
            size: sizesHalfPt.body,
            bold: true,
            color: colors.navy,
          }),
        ],
      })
    )
  }

  paragraphsText.forEach((pText, idx) => {
    const isLast = idx === paragraphsText.length - 1
    children.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { before: 0, after: isLast ? 0 : 120, line: spacing.line150 },
        children: buildRuns(pText, { size: sizesHalfPt.body }),
      })
    )
  })

  return new Table({
    width: { size: totalW, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [totalW],
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: totalW, type: WidthType.DXA },
            shading: { fill: colors.grayLight, type: ShadingType.CLEAR },
            margins: {
              top: indents.cellPaddingTwips * 1.5,
              bottom: indents.cellPaddingTwips * 1.5,
              left: indents.cellPaddingTwips * 2,
              right: indents.cellPaddingTwips * 2,
            },
            borders: {
              left: borderLeft,
              top: borderThin,
              right: borderThin,
              bottom: borderThin,
            },
            children,
          }),
        ],
      }),
    ],
  })
}

export function matchingTable(
  consigna: string,
  headers: string[],
  rows: string[][],
  pointsLabel?: string,
  useAutoNumbering = true,
  addAnswerColumn = true
): (Paragraph | Table)[] {
  const { fonts, sizesHalfPt, colors, page, spacing, indents } = DESIGN_TOKENS
  const p = new Paragraph({
    style: DOCX_STYLE_IDS.question,
    numbering: useAutoNumbering ? { reference: DOCX_NUMBERING_REFS.questions, level: 0 } : undefined,
    spacing: { before: spacing.betweenQuestionsPt, after: spacing.afterQuestionPt, line: spacing.line150 },
    keepNext: true,
    keepLines: true,
    tabStops: pointsLabel ? [{ type: TabStopType.RIGHT, position: page.usableWidthDxa }] : undefined,
    children: [
      ...buildRuns(cleanInlineText(consigna), { bold: true, size: sizesHalfPt.question }),
      ...(pointsLabel
        ? [
          new TextRun({
            text: `\t(${pointsLabel})`,
            font: fonts.primary,
            size: sizesHalfPt.instructions,
            color: colors.grayMedium,
          }),
        ]
        : []),
    ],
  })

  // Disposición escolar limpia sin bordes de tabla (2 columnas con espacio (   ) para relacionar)
  const indentW = indents.optionLeftTwips
  const colLeftW = Math.floor((page.usableWidthDxa - indentW) * 0.44)
  const colRightW = page.usableWidthDxa - indentW - colLeftW

  const borderlessRows: TableRow[] = rows.map((r, idx) => {
    const leftClean = (r[0] || '').replace(/^(?:\d+[.)]\s*|[a-zA-Z][.)]\s*)+/, '').trim()
    const rightClean = (r[1] || '').replace(/^(?:\d+[.)]\s*|[a-zA-Z][.)]\s*)+/, '').trim()
    const letter = String.fromCharCode(97 + idx)
    const leftLabel = `${letter}) ${leftClean}`
    const rightText = addAnswerColumn ? `(     )  ${rightClean}` : rightClean

    return new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          width: { size: indentW, type: WidthType.DXA },
          borders: NO_CELL_BORDERS,
          children: [new Paragraph({ spacing: { before: 0, after: 0 }, children: [] })],
        }),
        new TableCell({
          width: { size: colLeftW, type: WidthType.DXA },
          borders: NO_CELL_BORDERS,
          margins: { top: 40, bottom: 40, left: 0, right: 80 },
          children: [
            new Paragraph({
              style: DOCX_STYLE_IDS.bodyText,
              spacing: { before: 0, after: spacing.betweenOptionsPt, line: spacing.line150 },
              children: buildRuns(leftLabel, { size: sizesHalfPt.option, bold: true }),
            }),
          ],
        }),
        new TableCell({
          width: { size: colRightW, type: WidthType.DXA },
          borders: NO_CELL_BORDERS,
          margins: { top: 40, bottom: 40, left: 80, right: 0 },
          children: [
            new Paragraph({
              style: DOCX_STYLE_IDS.bodyText,
              spacing: { before: 0, after: spacing.betweenOptionsPt, line: spacing.line150 },
              children: buildRuns(rightText, { size: sizesHalfPt.option }),
            }),
          ],
        }),
      ],
    })
  })

  const layoutTable = new Table({
    width: { size: page.usableWidthDxa, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [indentW, colLeftW, colRightW],
    borders: NO_TABLE_BORDERS,
    rows: borderlessRows,
  })

  return [
    p,
    layoutTable,
    new Paragraph({
      style: DOCX_STYLE_IDS.bodyText,
      spacing: { before: 0, after: spacing.afterLastOptionPt },
      children: [],
    }),
  ]
}

export function imagePlaceholderBox(label: string): Table {
  const { page, colors, borders, fonts, sizesHalfPt, indents } = DESIGN_TOKENS
  const totalW = page.usableWidthDxa
  const dashedBorder = { style: BorderStyle.DASHED, size: borders.boxSize, color: colors.border }

  return new Table({
    width: { size: totalW, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [totalW],
    rows: [
      new TableRow({
        cantSplit: true,
        height: { value: convertMillimetersToTwip(48), rule: 'atLeast' as any },
        children: [
          new TableCell({
            width: { size: totalW, type: WidthType.DXA },
            verticalAlign: VerticalAlignTable.CENTER,
            shading: { fill: colors.grayLight, type: ShadingType.CLEAR },
            margins: {
              top: indents.cellPaddingTwips * 2,
              bottom: indents.cellPaddingTwips * 2,
              left: indents.cellPaddingTwips * 2,
              right: indents.cellPaddingTwips * 2,
            },
            borders: {
              top: dashedBorder,
              bottom: dashedBorder,
              left: dashedBorder,
              right: dashedBorder,
            },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 80, after: 80 },
                children: [
                  new TextRun({
                    text: `[ ${cleanInlineText(label)} ]`,
                    font: fonts.primary,
                    size: sizesHalfPt.instructions,
                    italics: true,
                    color: colors.grayMedium,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  })
}

export function figure(
  imgBytes: Uint8Array,
  imageType: 'png' | 'jpg' | 'gif' | 'bmp',
  widthPx: number,
  heightPx: number,
  figNumber: number,
  title: string,
  source = 'Elaboración propia'
): Paragraph[] {
  const { page, fonts, sizesHalfPt, colors } = DESIGN_TOKENS
  const maxW = page.figureMaxWidthPx
  const scale = widthPx > maxW ? maxW / widthPx : 1
  const targetW = Math.max(120, Math.round(widthPx * scale))
  const targetH = Math.max(80, Math.round(heightPx * scale))

  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 120, after: 40 },
      keepNext: true,
      children: [
        new ImageRun({
          type: imageType,
          data: imgBytes as any,
          transformation: { width: targetW, height: targetH },
        } as any),
      ],
    }),
    new Paragraph({
      style: DOCX_STYLE_IDS.caption,
      children: [
        new TextRun({
          text: `Figura ${figNumber}. `,
          font: fonts.primary,
          size: sizesHalfPt.caption,
          bold: true,
          italics: true,
          color: colors.grayMedium,
        }),
        new TextRun({
          text: `${cleanInlineText(title).replace(/\.+$/, '')}. Fuente: ${cleanInlineText(source).replace(/\.+$/, '')}.`,
          font: fonts.primary,
          size: sizesHalfPt.caption,
          italics: true,
          color: colors.grayMedium,
        }),
      ],
    }),
  ]
}

export function dataTable(
  headers: string[],
  rows: string[][],
  colRatios?: number[]
): Table {
  const { page, colors, borders, indents, fonts, sizesHalfPt } = DESIGN_TOKENS
  const numCols = Math.max(headers.length, ...rows.map((r) => r.length), 1)
  const totalW = page.usableWidthDxa

  const ratios =
    colRatios && colRatios.length === numCols
      ? colRatios
      : Array.from({ length: numCols }, () => 1 / numCols)

  const colWidths = ratios.map((_, idx) => {
    if (idx < ratios.length - 1) return Math.floor(totalW * ratios[idx])
    const used = ratios.slice(0, -1).reduce((s, r) => s + Math.floor(totalW * r), 0)
    return Math.max(500, totalW - used)
  })

  const borderDef = { style: BorderStyle.SINGLE, size: borders.tableSize, color: colors.border }
  const pad = {
    top: indents.cellPaddingTwips,
    bottom: indents.cellPaddingTwips,
    left: indents.cellPaddingTwips,
    right: indents.cellPaddingTwips,
  }

  const tableRows: TableRow[] = []

  if (headers.length > 0) {
    tableRows.push(
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: Array.from({ length: numCols }, (_, cIdx) => {
          const text = cleanInlineText(headers[cIdx] || '')
          return new TableCell({
            width: { size: colWidths[cIdx], type: WidthType.DXA },
            verticalAlign: VerticalAlignTable.CENTER,
            shading: { fill: colors.navy, type: ShadingType.CLEAR },
            margins: pad,
            borders: { top: borderDef, bottom: borderDef, left: borderDef, right: borderDef },
            children: [
              new Paragraph({
                style: DOCX_STYLE_IDS.tableText,
                children: [
                  new TextRun({
                    text,
                    font: fonts.primary,
                    size: sizesHalfPt.table,
                    bold: true,
                    color: colors.white,
                  }),
                ],
              }),
            ],
          })
        }),
      })
    )
  }

  for (const rawRow of rows) {
    const normalizedRow = Array.from({ length: numCols }, (_, cIdx) => rawRow[cIdx] || '')
    const maxLines = Math.max(1, ...normalizedRow.map((c) => c.split(/<br\s*\/?>|\r?\n/i).length))
    tableRows.push(
      new TableRow({
        cantSplit: maxLines <= 22,
        children: normalizedRow.map((cell, cIdx) => {
          const lines = cell
            .split(/<br\s*\/?>|\r?\n/gi)
            .map((l) => l.replace(/\[\s*\]/g, DESIGN_TOKENS.symbols.checkbox).trim())
            .filter(Boolean)

          return new TableCell({
            width: { size: colWidths[cIdx], type: WidthType.DXA },
            margins: pad,
            borders: { top: borderDef, bottom: borderDef, left: borderDef, right: borderDef },
            children: (lines.length > 0 ? lines : ['']).map(
              (line) =>
                new Paragraph({
                  style: DOCX_STYLE_IDS.tableText,
                  children: buildRuns(line, { size: sizesHalfPt.table }),
                })
            ),
          })
        }),
      })
    )
  }

  return new Table({
    width: { size: totalW, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: colWidths,
    rows: tableRows,
  })
}

export function rubricTable(headers: string[], rows: string[][]): Table {
  const numCols = Math.max(headers.length, ...rows.map((r) => r.length), 1)
  const ratios =
    numCols === 4
      ? [0.46, 0.14, 0.14, 0.26]
      : numCols === 5
        ? [0.08, 0.44, 0.12, 0.12, 0.24]
        : undefined
  return dataTable(headers, rows, ratios)
}

export function signatureBlock(leftLabel: string, rightLabel?: string): Table {
  const { page, fonts, sizesHalfPt, colors } = DESIGN_TOKENS
  const totalW = page.usableWidthDxa

  const makeSigCell = (label: string, width: number) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders: NO_CELL_BORDERS,
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 360, after: 40 },
          children: [
            new TextRun({
              text: '\u00A0'.repeat(34),
              font: fonts.primary,
              size: sizesHalfPt.body,
              color: colors.black,
              underline: { type: UnderlineType.SINGLE },
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 40 },
          children: [
            new TextRun({
              text: cleanInlineText(label),
              font: fonts.primary,
              size: sizesHalfPt.table,
              bold: true,
              color: colors.black,
            }),
          ],
        }),
      ],
    })

  if (!rightLabel) {
    return new Table({
      width: { size: totalW, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      columnWidths: [totalW],
      borders: NO_TABLE_BORDERS,
      rows: [new TableRow({ cantSplit: true, children: [makeSigCell(leftLabel, totalW)] })],
    })
  }

  const half = Math.floor(totalW / 2)
  return new Table({
    width: { size: totalW, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [half, totalW - half],
    borders: NO_TABLE_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [makeSigCell(leftLabel, half), makeSigCell(rightLabel, totalW - half)],
      }),
    ],
  })
}

export function header(meta: DocxHeaderMeta): Header {
  const { page, fonts, sizesHalfPt, colors, borders } = DESIGN_TOKENS
  const school = isGenericOrMissing(meta.schoolName, ['institución educativa', 'i.e.', 'colegio'])
    ? 'I.E. __________________________'
    : cleanInlineText(meta.schoolName!).toUpperCase()

  const rightParts = [
    meta.area && !isGenericOrMissing(meta.area) ? cleanInlineText(meta.area) : null,
    meta.gradeSection && !isGenericOrMissing(meta.gradeSection, ['educación básica regular', 'ebr'])
      ? cleanInlineText(meta.gradeSection)
      : null,
    meta.year || '2026',
  ].filter(Boolean)

  return new Header({
    children: [
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { before: 0, after: 40 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: borders.tableSize, color: colors.border, space: 3 },
        },
        tabStops: [{ type: TabStopType.RIGHT, position: page.usableWidthDxa }],
        children: [
          new TextRun({
            text: `${school}\t`,
            font: fonts.primary,
            size: sizesHalfPt.headerFooter,
            bold: true,
            color: colors.grayMedium,
          }),
          new TextRun({
            text: rightParts.join(' · '),
            font: fonts.primary,
            size: sizesHalfPt.headerFooter,
            color: colors.grayMedium,
          }),
        ],
      }),
    ],
  })
}

export function footer(docTypeLabel: string): Footer {
  const { page, fonts, sizesHalfPt, colors, borders } = DESIGN_TOKENS
  return new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { before: 40, after: 0 },
        border: {
          top: { style: BorderStyle.SINGLE, size: borders.tableSize, color: colors.border, space: 3 },
        },
        tabStops: [{ type: TabStopType.RIGHT, position: page.usableWidthDxa }],
        children: [
          new TextRun({
            text: `${cleanInlineText(docTypeLabel)}\t`,
            font: fonts.primary,
            size: sizesHalfPt.headerFooter,
            color: colors.grayMedium,
          }),
          new TextRun({
            text: 'Página ',
            font: fonts.primary,
            size: sizesHalfPt.headerFooter,
            color: colors.grayMedium,
          }),
          new TextRun({
            children: [PageNumber.CURRENT],
            font: fonts.primary,
            size: sizesHalfPt.headerFooter,
            color: colors.grayMedium,
          }),
          new TextRun({
            text: ' de ',
            font: fonts.primary,
            size: sizesHalfPt.headerFooter,
            color: colors.grayMedium,
          }),
          new TextRun({
            children: [PageNumber.TOTAL_PAGES],
            font: fonts.primary,
            size: sizesHalfPt.headerFooter,
            color: colors.grayMedium,
          }),
        ],
      }),
    ],
  })
}
