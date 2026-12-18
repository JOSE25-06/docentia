import {
  AlignmentType,
  BorderStyle,
  convertMillimetersToTwip,
  IStylesOptions,
  LevelFormat,
  INumberingOptions,
} from 'docx'

/**
 * Sistema único de Tokens de Diseño Editorial para documentos Word (.docx)
 * Estándar: EBR / CNEB / MINEDU Perú — Formato A4 vertical sobrio e imprimible en B/N.
 */
export const DESIGN_TOKENS = {
  page: {
    widthMm: 210,
    heightMm: 297,
    marginTopCm: 2.2,
    marginBottomCm: 2.0,
    marginLeftCm: 2.0,
    marginRightCm: 2.0,
    headerEdgeCm: 1.0,
    footerEdgeCm: 1.0,
    usableWidthCm: 17.0,
    usableWidthDxa: Math.floor(convertMillimetersToTwip(170)), // 9638 twips
    figureMaxWidthCm: 15.0,
    figureMaxWidthPx: 425, // ~15 cm at 72pt/in
  },
  fonts: {
    primary: 'Calibri',
    language: 'es-PE',
  },
  sizesHalfPt: {
    title: 32, // 16 pt
    sectionHeading: 24, // 12 pt
    subtitle: 22, // 11 pt
    body: 22, // 11 pt
    question: 22, // 11 pt
    option: 22, // 11 pt
    instructions: 20, // 10 pt
    table: 20, // 10 pt
    caption: 18, // 9 pt (mínimo permitido)
    headerFooter: 18, // 9 pt (mínimo permitido)
    minAllowed: 18, // 9 pt absoluto
  },
  colors: {
    navy: '1F3864',
    black: '000000',
    grayMedium: '595959',
    grayLight: 'F2F2F2',
    border: 'BFBFBF',
    white: 'FFFFFF',
  },
  spacing: {
    line115: 276, // 1.15 * 240
    line130: 312, // 1.30 * 240 (lecturas largas)
    line150: 360, // 1.50 * 240
    afterBodyPt: 120, // 6 pt
    beforeSectionPt: 280, // 14 pt
    afterSectionPt: 120, // 6 pt
    betweenQuestionsPt: 280, // 14 pt antes de cada pregunta
    afterQuestionPt: 120, // 6 pt entre la pregunta y sus opciones (efecto Enter)
    betweenOptionsPt: 80, // 4 pt entre opciones
    afterLastOptionPt: 200, // 10 pt extra después de la última opción
    answerLineBeforePt: 200, // 10 pt
    answerLineAfterPt: 80, // 4 pt
  },
  indents: {
    questionHangingTwips: Math.floor(convertMillimetersToTwip(8)), // 0.8 cm
    optionLeftTwips: Math.floor(convertMillimetersToTwip(14)), // 1.4 cm
    cellPaddingTwips: Math.floor(convertMillimetersToTwip(1.5)), // 0.15 cm (~85 twips)
  },
  borders: {
    sectionBottomSize: 6, // 0.75 pt
    tableSize: 4, // 0.5 pt
    boxSize: 6, // 0.75 pt
    answerLineSize: 4, // 0.5 pt
  },
  symbols: {
    checkbox: '\u2610', // ☐
  },
} as const

export const DOCX_STYLE_IDS = {
  title: 'DocentiaTitle',
  heading1: 'DocentiaHeading1',
  heading2: 'DocentiaHeading2',
  bodyText: 'DocentiaBodyText',
  instructions: 'DocentiaInstructions',
  question: 'DocentiaQuestion',
  option: 'DocentiaOption',
  answerLine: 'DocentiaAnswerLine',
  caption: 'DocentiaCaption',
  tableText: 'DocentiaTableText',
} as const

export function buildDocxStyles(): IStylesOptions {
  const { fonts, sizesHalfPt, colors, spacing, borders, indents } = DESIGN_TOKENS

  return {
    default: {
      document: {
        run: {
          font: fonts.primary,
          size: sizesHalfPt.body,
          color: colors.black,
          language: { value: fonts.language },
        },
        paragraph: {
          spacing: { line: spacing.line150, after: spacing.afterBodyPt },
        },
      },
    },
    paragraphStyles: [
      {
        id: DOCX_STYLE_IDS.title,
        name: 'Title',
        basedOn: 'Normal',
        next: DOCX_STYLE_IDS.bodyText,
        quickFormat: true,
        run: {
          font: fonts.primary,
          size: sizesHalfPt.title,
          bold: true,
          color: colors.navy,
          allCaps: true,
        },
        paragraph: {
          alignment: AlignmentType.LEFT,
          spacing: { before: 40, after: 120, line: spacing.line115 },
          keepNext: true,
        },
      },
      {
        id: DOCX_STYLE_IDS.heading1,
        name: 'Heading 1',
        basedOn: 'Normal',
        next: DOCX_STYLE_IDS.bodyText,
        quickFormat: true,
        run: {
          font: fonts.primary,
          size: sizesHalfPt.sectionHeading,
          bold: true,
          color: colors.navy,
        },
        paragraph: {
          alignment: AlignmentType.LEFT,
          spacing: { before: spacing.beforeSectionPt, after: spacing.afterSectionPt, line: spacing.line115 },
          border: {
            bottom: {
              style: BorderStyle.SINGLE,
              size: borders.sectionBottomSize,
              color: colors.navy,
              space: 3,
            },
          },
          keepNext: true,
          keepLines: true,
        },
      },
      {
        id: DOCX_STYLE_IDS.heading2,
        name: 'Heading 2',
        basedOn: 'Normal',
        next: DOCX_STYLE_IDS.bodyText,
        quickFormat: true,
        run: {
          font: fonts.primary,
          size: sizesHalfPt.subtitle,
          bold: true,
          color: colors.black,
        },
        paragraph: {
          alignment: AlignmentType.LEFT,
          spacing: { before: 160, after: 80, line: spacing.line115 },
          keepNext: true,
          keepLines: true,
        },
      },
      {
        id: DOCX_STYLE_IDS.bodyText,
        name: 'Body Text',
        basedOn: 'Normal',
        quickFormat: true,
        run: {
          font: fonts.primary,
          size: sizesHalfPt.body,
          color: colors.black,
        },
        paragraph: {
          alignment: AlignmentType.LEFT,
          spacing: { before: 0, after: spacing.afterBodyPt, line: spacing.line150 },
        },
      },
      {
        id: DOCX_STYLE_IDS.instructions,
        name: 'Instructions',
        basedOn: 'Normal',
        quickFormat: true,
        run: {
          font: fonts.primary,
          size: sizesHalfPt.instructions,
          italics: true,
          color: colors.black,
        },
        paragraph: {
          alignment: AlignmentType.LEFT,
          spacing: { before: 20, after: 40, line: spacing.line115 },
        },
      },
      {
        id: DOCX_STYLE_IDS.question,
        name: 'Question',
        basedOn: 'Normal',
        next: DOCX_STYLE_IDS.option,
        quickFormat: true,
        run: {
          font: fonts.primary,
          size: sizesHalfPt.question,
          bold: true,
          color: colors.black,
        },
        paragraph: {
          alignment: AlignmentType.LEFT,
          indent: {
            left: indents.questionHangingTwips,
            hanging: indents.questionHangingTwips,
          },
          spacing: { before: spacing.betweenQuestionsPt, after: spacing.afterQuestionPt, line: spacing.line150 },
          keepNext: true,
          keepLines: true,
        },
      },
      {
        id: DOCX_STYLE_IDS.option,
        name: 'Option',
        basedOn: 'Normal',
        quickFormat: true,
        run: {
          font: fonts.primary,
          size: sizesHalfPt.option,
          color: colors.black,
        },
        paragraph: {
          alignment: AlignmentType.LEFT,
          indent: {
            left: indents.optionLeftTwips,
          },
          spacing: { before: 0, after: spacing.betweenOptionsPt, line: spacing.line150 },
          keepLines: true,
        },
      },
      {
        id: DOCX_STYLE_IDS.answerLine,
        name: 'Answer Line',
        basedOn: 'Normal',
        quickFormat: true,
        run: {
          font: fonts.primary,
          size: sizesHalfPt.body,
          color: colors.grayMedium,
        },
        paragraph: {
          alignment: AlignmentType.LEFT,
          spacing: { before: spacing.answerLineBeforePt, after: spacing.answerLineAfterPt, line: spacing.line115 },
          border: {
            bottom: {
              style: BorderStyle.SINGLE,
              size: borders.answerLineSize,
              color: colors.border,
              space: 1,
            },
          },
          keepLines: true,
        },
      },
      {
        id: DOCX_STYLE_IDS.caption,
        name: 'Caption',
        basedOn: 'Normal',
        quickFormat: true,
        run: {
          font: fonts.primary,
          size: sizesHalfPt.caption,
          italics: true,
          color: colors.grayMedium,
        },
        paragraph: {
          alignment: AlignmentType.CENTER,
          spacing: { before: 40, after: 140, line: spacing.line115 },
        },
      },
      {
        id: DOCX_STYLE_IDS.tableText,
        name: 'Table Text',
        basedOn: 'Normal',
        quickFormat: true,
        run: {
          font: fonts.primary,
          size: sizesHalfPt.table,
          color: colors.black,
        },
        paragraph: {
          alignment: AlignmentType.LEFT,
          spacing: { before: 20, after: 20, line: spacing.line115 },
        },
      },
    ],
  }
}

export const DOCX_NUMBERING_REFS = {
  questions: 'docentia-questions-num',
  options: 'docentia-options-num',
} as const

export function buildDocxNumbering(): INumberingOptions {
  const { fonts, sizesHalfPt, colors, indents } = DESIGN_TOKENS
  return {
    config: [
      {
        reference: DOCX_NUMBERING_REFS.questions,
        levels: [
          {
            level: 0,
            format: LevelFormat.DECIMAL,
            text: '%1.',
            alignment: AlignmentType.LEFT,
            style: {
              paragraph: {
                indent: {
                  left: indents.questionHangingTwips,
                  hanging: indents.questionHangingTwips,
                },
              },
              run: {
                font: fonts.primary,
                size: sizesHalfPt.question,
                bold: true,
                color: colors.navy,
              },
            },
          },
        ],
      },
      {
        reference: DOCX_NUMBERING_REFS.options,
        levels: [
          {
            level: 0,
            format: LevelFormat.LOWER_LETTER,
            text: '%1)',
            alignment: AlignmentType.LEFT,
            style: {
              paragraph: {
                indent: {
                  left: indents.optionLeftTwips,
                  hanging: Math.floor(convertMillimetersToTwip(5)),
                },
              },
              run: {
                font: fonts.primary,
                size: sizesHalfPt.option,
                bold: false,
                color: colors.black,
              },
            },
          },
        ],
      },
    ],
  }
}
