/**
 * ══════════════════════════════════════════════════════════════════════════════
 * SKULL IA — Motor Oficial de Exportación Pedagógica y Curricular
 * ══════════════════════════════════════════════════════════════════════════════
 * Estándares aplicados:
 *  - MINEDU / CNEB Perú: R.M. N° 281-2016-MINEDU / R.V.M. N° 094-2020-MINEDU
 *  - Educación Básica Regular: Inicial, Primaria y Secundaria
 *  - Formato A4 oficial escolar | Tipografía Arial / Segoe UI | Interlineado 1.15 - 1.5
 *  - Márgenes editoriales escolares: Sup 2.0cm · Izq 2.0cm · Der 2.0cm · Inf 2.0cm
 *  - Soporte de Fichas de Aplicación a 1 y 2 Columnas, Sesiones CNEB y Rúbricas
 *  - CERO asteriscos, markdown roto ni caracteres extraños en el documento final
 * ══════════════════════════════════════════════════════════════════════════════
 */

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  convertMillimetersToTwip,
  Header,
  Footer,
  PageNumber,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  SectionType,
  ShadingType,
  ImageRun,
  TableLayoutType,
  TabStopType,
  VerticalAlignTable,
} from 'docx'
import { jsPDF } from 'jspdf'
import { resolveAssetUrl } from './api'
import {
  buildDocxNumbering,
  buildDocxStyles,
  DESIGN_TOKENS,
  DOCX_STYLE_IDS,
} from './designTokens'
import {
  buildEditorialDocx,
  buildStudentExamDocx,
  buildTeacherSolutionDocx,
  cleanEditorialMarkdown,
  detectEditorialDocKind,
  docKindLabel,
  EditorialMeta,
  EmbeddedFigureAsset,
} from './docxTemplates'
import { buildEditorialPdf, buildStudentExamPdf } from './pdfTemplates'
import {
  buildStructuredExamDocx,
  buildStructuredExamPdf,
  extractStructuredExamV2,
} from './structuredExamRenderer'
import {
  buildStructuredSessionDocx,
  buildStructuredSessionPdf,
  extractStructuredSessionV2,
} from './structuredSessionRenderer'

export interface DocFormatOptions {
  fontFamilyCss?: string
  fontSizePt?: number
  lineHeight?: number
  marginTopCm?: number
  marginRightCm?: number
  marginBottomCm?: number
  marginLeftCm?: number
  ecoMode?: boolean
  areaOverride?: string
}

export const DEFAULT_LEGAL_FORMAT: DocFormatOptions = {
  fontFamilyCss: `${DESIGN_TOKENS.fonts.primary}, Arial, sans-serif`,
  fontSizePt: DESIGN_TOKENS.sizesHalfPt.body / 2,
  lineHeight: 1.15,
  marginTopCm: DESIGN_TOKENS.page.marginTopCm,
  marginRightCm: DESIGN_TOKENS.page.marginRightCm,
  marginBottomCm: DESIGN_TOKENS.page.marginBottomCm,
  marginLeftCm: DESIGN_TOKENS.page.marginLeftCm,
}

export function detectImageRunType(bytes: Uint8Array): 'png' | 'jpg' | 'gif' | 'bmp' {
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'png'
  }
  if (bytes.length >= 3 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    return 'gif'
  }
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'bmp'
  }
  return 'jpg'
}

export function base64ToUint8Array(base64Str: string): Uint8Array | null {
  try {
    const clean = base64Str.includes(',') ? base64Str.split(',')[1] : base64Str
    const binary = atob(clean)
    const len = binary.length
    const bytes = new Uint8Array(len)
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    return bytes
  } catch {
    return null
  }
}

export function extractBalancedJson(text: string, startIdx = 0): { json: string; endIdx: number } | null {
  const firstBrace = text.indexOf('{', startIdx)
  if (firstBrace === -1) return null
  let depth = 0
  let inString = false
  let escape = false
  for (let i = firstBrace; i < text.length; i++) {
    const char = text[i]
    if (escape) {
      escape = false
      continue
    }
    if (char === '\\') {
      escape = true
      continue
    }
    if (char === '"') {
      inString = !inString
      continue
    }
    if (!inString) {
      if (char === '{') {
        depth++
      } else if (char === '}') {
        depth--
        if (depth === 0) {
          return { json: text.slice(firstBrace, i + 1), endIdx: i + 1 }
        }
      }
    }
  }
  return null
}

export function cleanAllResidualCodeFences(text: string): string {
  if (!text) return ''
  return text
    .replace(/```(?:chart|svg|mermaid|code|json)?[\s\S]*?```/gi, '')
    .replace(/(?:```chart\b|\bchart\s*\{)[\s\S]*?\}\s*(?:```)?/gi, '')
    .replace(/\{\s*"type"\s*:\s*"(?:line|bar|pie)"[\s\S]*?\}/gi, '')
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, '')
    .replace(/`{3,}[a-z]*/gi, '')
    .trim()
}

export function buildSafeDownloadFilename(
  rawName: string | undefined,
  ext: 'docx' | 'pdf',
  fallback = 'Documento_Pedagogico'
): string {
  const cleaned = (rawName || fallback)
    .trim()
    .replace(new RegExp(`\\.${ext}$`, 'i'), '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_\-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    // Strip previous timestamp suffix (e.g. _1603 or _160345) to avoid suffix buildup or reusing stale timestamp
    .replace(/_\d{4,8}$/, '')
    .slice(0, 75)
  const base = cleaned || fallback
  const now = new Date()
  const timeSuffix = `${now.getHours().toString().padStart(2, '0')}${now.getMinutes().toString().padStart(2, '0')}${now.getSeconds().toString().padStart(2, '0')}`
  const finalName = `${base}_${timeSuffix}`
  return `${finalName}.${ext}`
}

// Etiquetas HTML conocidas producidas por LLMs (preserva notación matemática tipo <x, y> o desigualdades)
const KNOWN_HTML_TAG_REGEX =
  /<\/?(?:a|abbr|b|blockquote|br|center|code|del|div|em|font|h[1-6]|hr|i|ins|kbd|li|mark|ol|p|pre|q|s|small|span|strong|sub|sup|table|tbody|td|tfoot|th|thead|tr|u|ul)\b[^<>]*>/gi

// Símbolos decorativos/ASCII-box (preserva geometría escolar △ □ ○ ▽ ◇)
const TERMINAL_DECOR_SYMBOLS_REGEX =
  /[\u2500-\u259F\u25A0\u25A2-\u25B2\u25B4-\u25BC\u25BE-\u25C6\u25C8-\u25CA\u25CC-\u25FF]/g

const DOCX_SUBSCRIPT_CHAR_MAP: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  a: 'ₐ', e: 'ₑ', i: 'ᵢ', o: 'ₒ', u: 'ᵤ',
  x: 'ₓ', y: 'ᵧ', h: 'ₕ', k: 'ₖ', l: 'ₗ', m: 'ₘ',
  n: 'ₙ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ', v: 'ᵥ', j: 'ⱼ',
}

export function stripResidualHtmlTags(text: string, brReplacement = ' '): string {
  if (!text) return ''
  return text
    .replace(/<br\s*\/?>/gi, brReplacement)
    .replace(KNOWN_HTML_TAG_REGEX, '')
    .replace(/<\/?(?:b|strong|i|em|u|span|p|div)>\*+/gi, '')
    .replace(/\*+<\/?(?:b|strong|i|em|u|span|p|div)>/gi, '')
}

function stripInlineEmphasisUnderscores(text: string): string {
  return text.replace(
    /(?<![\w\\])_{1,2}(?!_|\s)([A-Za-z0-9áéíóúÁÉÍÓÚñÑ.,;:!?¿¡()'\-\s]+?)(?<!\s)_{1,2}(?!_|\w)/g,
    '$1'
  )
}

function computePedagogicalTableRatios(numCols: number, headers: string[], rows: string[][]): number[] {
  if (numCols === 2) {
    const h0 = (headers[0] || '').trim()
    if (/^(?:N°|#|HORA|TIEMPO|MIN)$/i.test(h0)) return [0.18, 0.82]
    return [0.32, 0.68]
  }
  if (numCols === 3) {
    const hasEnfoque = headers.some(h => /ENFOQUE|VALOR/i.test(h))
    if (hasEnfoque) return [0.28, 0.28, 0.44]
    if (/MOMENTO|SECUENCIA|FASE/i.test(headers[0] || '')) return [0.17, 0.57, 0.26]
    if (/TIEMPO|MIN|DURACI[OÓ]N/i.test(headers[2] || '')) return [0.24, 0.61, 0.15]
    return [0.28, 0.36, 0.36]
  }
  if (numCols === 4) {
    const hasMomento = headers.some(h => /MOMENTO|SECUENCIA/i.test(h))
    if (hasMomento) return [0.16, 0.48, 0.23, 0.13]
    const is4ColKeyValue =
      rows.length > 0 &&
      rows.some(r => r.length === 4 && r[0].trim().length > 0 && r[0].trim().length <= 30 && r[2].trim().length > 0 && r[2].trim().length <= 30) &&
      rows.every(r => r.length !== 4 || (r[0].trim().length <= 34 && r[2].trim().length <= 34))
    if (is4ColKeyValue) return [0.18, 0.32, 0.18, 0.32]
    return [0.22, 0.26, 0.28, 0.24]
  }
  if (numCols === 5) return [0.18, 0.20, 0.22, 0.21, 0.19]
  if (numCols === 6) return [0.15, 0.16, 0.21, 0.18, 0.15, 0.15]
  return Array(numCols).fill(1 / numCols)
}

function normalizeTableRow(row: string[], numCols: number): string[] {
  if (row.length === numCols) return row
  if (row.length > numCols) return row.slice(0, numCols)
  return [...row, ...Array(numCols - row.length).fill('')]
}

function isBannerTableRow(row: string[], numCols: number): boolean {
  return row.length === 1 && numCols >= 2 && row[0].trim().length > 0 && row[0].trim().length < 110
}

function toDocxUnicodeSubscript(sub: string): string {
  const trimmed = sub.trim()
  if (/^[0-9aeiouxynhklmprstvj]+$/.test(trimmed)) {
    return trimmed
      .split('')
      .map((ch) => DOCX_SUBSCRIPT_CHAR_MAP[ch] || ch)
      .join('')
  }
  return `_${trimmed}`
}

function convertMathBody(expr: string, mode: 'docx' | 'pdf'): string {
  let s = expr.trim()
  // Matrices \begin{pmatrix} a & b \\ c & d \end{pmatrix}
  s = s.replace(/\\begin\{[a-z]*matrix\}([\s\S]*?)\\end\{[a-z]*matrix\}/gi, (_, inner) => {
    const rows = String(inner)
      .split(/\\\\/)
      .map((r) => r.replace(/&/g, ', ').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
    return `[${rows.join(' ; ')}]`
  })
  s = s.replace(/\\\\/g, ' ; ')
  // Fracciones (iterativo para llaves anidadas simples)
  for (let pass = 0; pass < 3; pass++) {
    s = s.replace(/\\d?t?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, num, den) => {
      const n = num.trim()
      const d = den.trim()
      const safeN = /^[a-zA-Z0-9]+$/.test(n) ? n : `(${n})`
      const safeD = /^[a-zA-Z0-9]+$/.test(d) ? d : `(${d})`
      return `${safeN}/${safeD}`
    })
  }
  // Vectores y acentos matemáticos (\vec{A}, \overrightarrow{AB}, \hat{u})
  s = s
    .replace(/\\(?:over)?(?:right)?arrow\{([^{}]+)\}/g, 'vec($1)')
    .replace(/\\vec\{([^{}]+)\}/g, 'vec($1)')
    .replace(/\\vec\s+([A-Za-z0-9]+)/g, 'vec($1)')
    .replace(/\\hat\{u\}/g, mode === 'docx' ? 'û' : 'u')
    .replace(/\\hat\{([^{}]+)\}/g, '$1')
  // Raíces
  s = s.replace(/\\sqrt\[([^\]]+)\]\{([^{}]+)\}/g, (_, deg, inner) =>
    mode === 'docx' ? `${deg}√(${inner})` : `root(${deg}, ${inner})`
  )
  s = s.replace(/\\sqrt\{([^{}]+)\}/g, (_, inner) =>
    mode === 'docx' ? `√(${inner})` : `sqrt(${inner})`
  )
  // Símbolos comunes CNEB
  s = s
    .replace(/\\left\s*([(\[{|])/g, '$1')
    .replace(/\\right\s*([)\]}|])/g, '$1')
    .replace(/\\times/g, ' × ')
    .replace(/\\cdot/g, ' · ')
    .replace(/\\div/g, ' ÷ ')
    .replace(/\\pm/g, ' ± ')
    .replace(/\\circ|\\degree/g, '°')
    .replace(/\\rightarrow|\\to/g, mode === 'docx' ? ' → ' : ' -> ')
    .replace(/\\leftarrow/g, mode === 'docx' ? ' ← ' : ' <- ')
    .replace(/\\Rightarrow/g, mode === 'docx' ? ' ⇒ ' : ' => ')
    .replace(/\\leftrightarrow/g, mode === 'docx' ? ' ↔ ' : ' <-> ')
    .replace(/\\leq?/g, mode === 'docx' ? ' ≤ ' : ' <= ')
    .replace(/\\geq?/g, mode === 'docx' ? ' ≥ ' : ' >= ')
    .replace(/\\neq/g, mode === 'docx' ? ' ≠ ' : ' != ')
    .replace(/\\approx/g, mode === 'docx' ? ' ≈ ' : ' ~= ')
    .replace(/\\infty/g, mode === 'docx' ? '∞' : 'inf')
    .replace(/\\pi\b/g, mode === 'docx' ? 'π' : 'pi')
    .replace(/\\alpha\b/g, mode === 'docx' ? 'α' : 'alpha')
    .replace(/\\beta\b/g, mode === 'docx' ? 'β' : 'beta')
    .replace(/\\gamma\b/g, mode === 'docx' ? 'γ' : 'gamma')
    .replace(/\\delta\b/g, mode === 'docx' ? 'δ' : 'delta')
    .replace(/\\theta\b/g, mode === 'docx' ? 'θ' : 'theta')
    .replace(/\\lambda\b/g, mode === 'docx' ? 'λ' : 'lambda')
    .replace(/\\mu\b/g, mode === 'docx' ? 'μ' : 'mu')
    .replace(/\\sigma\b/g, mode === 'docx' ? 'σ' : 'sigma')
    .replace(/\\phi\b/g, mode === 'docx' ? 'φ' : 'phi')
    .replace(/\\omega\b/g, mode === 'docx' ? 'ω' : 'omega')
    .replace(/\\Delta\b/g, mode === 'docx' ? 'Δ' : 'Delta')
    .replace(/\\Sigma\b|\\sum\b/g, mode === 'docx' ? 'Σ' : 'Sum')
    .replace(/\\sin\b\s*(?=[a-zA-Z0-9πθαβγδλμσφωΔΣ])/g, 'sen ')
    .replace(/\\cos\b\s*(?=[a-zA-Z0-9πθαβγδλμσφωΔΣ])/g, 'cos ')
    .replace(/\\tan\b\s*(?=[a-zA-Z0-9πθαβγδλμσφωΔΣ])/g, 'tan ')
    .replace(/\\sin\b/g, 'sen')
    .replace(/\\cos\b/g, 'cos')
    .replace(/\\tan\b/g, 'tan')
    .replace(/\^\{2\}|\^2\b/g, '²')
    .replace(/\^\{3\}|\^3\b/g, '³')
    .replace(/\^\{([^}]+)\}/g, '^($1)')
    .replace(/_\{([^}]+)\}/g, (_, sub) => (mode === 'docx' ? toDocxUnicodeSubscript(sub) : `_${sub}`))
    .replace(/([A-Za-z])_([0-9aeiouxyn])\b/g, (_, base, sub) =>
      mode === 'docx' ? `${base}${toDocxUnicodeSubscript(sub)}` : `${base}_${sub}`
    )
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\mathrm\{([^}]+)\}/g, '$1')
    .replace(/\\[,;:!]/g, ' ')
    .replace(/\\+/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
  return s
}

function convertStandaloneLatexTokens(text: string, mode: 'docx' | 'pdf'): string {
  return text
    .replace(/\\d?t?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, n, d) => `${n.trim()}/${d.trim()}`)
    .replace(/\\sqrt\[([^\]]+)\]\{([^{}]+)\}/g, (_, deg, inner) =>
      mode === 'docx' ? `${deg}√(${inner})` : `root(${deg}, ${inner})`
    )
    .replace(/\\sqrt\{([^{}]+)\}/g, (_, inner) => (mode === 'docx' ? `√(${inner})` : `sqrt(${inner})`))
    .replace(/\\(?:over)?(?:right)?arrow\{([^{}]+)\}|\\vec\{([^{}]+)\}/g, (_, a, b) => `vec(${a || b})`)
    .replace(/\\hat\{u\}/g, mode === 'docx' ? 'û' : 'u')
    .replace(/\\hat\{([^{}]+)\}/g, '$1')
    .replace(/\\text\{([^{}]+)\}|\\mathrm\{([^{}]+)\}/g, (_, a, b) => a || b)
    .replace(/\\times\b/g, ' × ')
    .replace(/\\cdot\b/g, ' · ')
    .replace(/\\div\b/g, ' ÷ ')
    .replace(/\\pm\b/g, ' ± ')
    .replace(/\\(?:circ|degree)\b/g, '°')
    .replace(/\\(?:rightarrow|to)\b/g, mode === 'docx' ? ' → ' : ' -> ')
    .replace(/\\leftarrow\b/g, mode === 'docx' ? ' ← ' : ' <- ')
    .replace(/\\Rightarrow\b/g, mode === 'docx' ? ' ⇒ ' : ' => ')
    .replace(/\\leftrightarrow\b/g, mode === 'docx' ? ' ↔ ' : ' <-> ')
    .replace(/\\leq?\b/g, mode === 'docx' ? ' ≤ ' : ' <= ')
    .replace(/\\geq?\b/g, mode === 'docx' ? ' ≥ ' : ' >= ')
    .replace(/\\neq\b/g, mode === 'docx' ? ' ≠ ' : ' != ')
    .replace(/\\approx\b/g, mode === 'docx' ? ' ≈ ' : ' ~= ')
    .replace(/\\infty\b/g, mode === 'docx' ? '∞' : 'inf')
    .replace(/\\pi\b/g, mode === 'docx' ? 'π' : 'pi')
    .replace(/\\alpha\b/g, mode === 'docx' ? 'α' : 'alpha')
    .replace(/\\beta\b/g, mode === 'docx' ? 'β' : 'beta')
    .replace(/\\gamma\b/g, mode === 'docx' ? 'γ' : 'gamma')
    .replace(/\\delta\b/g, mode === 'docx' ? 'δ' : 'delta')
    .replace(/\\theta\b/g, mode === 'docx' ? 'θ' : 'theta')
    .replace(/\\Delta\b/g, mode === 'docx' ? 'Δ' : 'Delta')
    .replace(/\^\{2\}/g, '²')
    .replace(/\^\{3\}/g, '³')
    .replace(/([A-Za-z])_\{([^{}]+)\}/g, (_, base, sub) =>
      mode === 'docx' ? `${base}${toDocxUnicodeSubscript(sub)}` : `${base}_${sub}`
    )
}

export function formatMathForPlainExport(raw: string, mode: 'docx' | 'pdf' = 'docx'): string {
  if (!raw) return ''
  // $$...$$ primero, luego $...$ (preservando moneda como S/. 50 o $50 seguida de espacio)
  let out = raw
  if (out.includes('$')) {
    out = out
      .replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) => convertMathBody(expr, mode))
      .replace(/(?<!\\)\$(?!\s)([^$\n]+?)(?<!\s)\$/g, (_, expr) => convertMathBody(expr, mode))
  }
  // Limpiar comandos LaTeX residuales si el modelo los emitió sin delimitadores $...$
  if (/\\[a-zA-Z]+|[\^_]\{/.test(out)) {
    out = convertStandaloneLatexTokens(out, mode)
  }
  return out
}

// ─── LIMPIEZA TOTAL DE MARKDOWN ───────────────────────────────────────────────
export function stripAllMarkdown(raw: string): string {
  if (!raw) return ''
  return stripResidualHtmlTags(formatMathForPlainExport(raw, 'docx'), ' ')
    // Convertir secuencias de barras o guiones escapados a líneas de respuesta limpias
    .replace(/(?:\\_){2,}/g, '____________________')
    .replace(/\\{2,}/g, '____________________')
    .replace(/\/{4,}/g, '____________________')
    .replace(/([a-eA-E]\)\s*)\\+\s*/g, '$1_____ ')
    .replace(/\\+/g, '')
    .replace(/\(marca\s+con\s*[✓✔☑✅xX]?\s*\)/gi, '(marca con un check ✓)')
    .replace(/\(marca\s+con\s*[:\s]*\)/gi, '(marca con un check ✓):')
    .replace(/marca\s+con\s+[✓✔☑✅]/gi, 'marca con un check ✓')
    .replace(/\*{3}([^*]+)\*{3}/g, '$1')
    .replace(/\*{2}([^*]+)\*{2}/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/(?<![\w\\])_{1,2}(?!_|\s)([A-Za-z0-9áéíóúÁÉÍÓÚñÑ\s]+?)(?<!\s)_{1,2}(?!\w)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s*/gm, '')
    .replace(/^[-*_]{3,}\s*$/gm, '')
    .replace(/^[-•·]\s+/gm, '• ')
    .replace(/\*+/g, '')
    .replace(/  +/g, ' ')
    .trim()
}

// ─── PARSER INLINE MARKDOWN → DOCX TextRuns ───────────────────────────────────
export interface StyledTextPart {
  text: string
  bold: boolean
  italics: boolean
}

function tokenizeInlineMarkdown(
  cleanInput: string,
  baseStyle: { bold?: boolean; italics?: boolean } = {}
): StyledTextPart[] {
  const parts: StyledTextPart[] = []
  // Protege subíndices (A_x) y espacios en blanco (______) contra falsos pares de cursiva
  const regex =
    /(\*{3}[^*]+\*{3}|(?<![\w\\])_{3}(?!_|\s)[^_\n]*?(?<!\s|\\)_{3}(?!\w)|\*{2}[^*]+\*{2}|(?<![\w\\])_{2}(?!_|\s)[^_\n]*?(?<!\s|\\)_{2}(?!\w)|\*[^*]+\*|(?<![\w\\])_(?!_|\s)[^_\n]*?(?<!\s|\\)_(?!\w))/g
  let lastIdx = 0
  let m: RegExpExecArray | null

  while ((m = regex.exec(cleanInput)) !== null) {
    if (m.index > lastIdx) {
      const plain = cleanInput.slice(lastIdx, m.index).replace(/[*`#]/g, '')
      if (plain) {
        parts.push({
          text: plain,
          bold: baseStyle.bold || false,
          italics: baseStyle.italics || false,
        })
      }
    }
    const token = m[0]
    let text = ''
    let bold = baseStyle.bold || false
    let italics = baseStyle.italics || false

    if (token.startsWith('***') || token.startsWith('___')) {
      text = token.slice(3, -3); bold = true; italics = true
    } else if (token.startsWith('**') || token.startsWith('__')) {
      text = token.slice(2, -2); bold = true
    } else {
      text = token.slice(1, -1); italics = true
    }
    text = text.replace(/[*`#]/g, '')
    if (text) parts.push({ text, bold, italics })
    lastIdx = regex.lastIndex
  }

  if (lastIdx < cleanInput.length) {
    const trailing = cleanInput.slice(lastIdx).replace(/[*`#]/g, '')
    if (trailing) {
      parts.push({
        text: trailing,
        bold: baseStyle.bold || false,
        italics: baseStyle.italics || false,
      })
    }
  }

  if (parts.length === 0) {
    const fallbackClean = cleanInput.replace(/[*`#]/g, '')
    return [{ text: fallbackClean, bold: baseStyle.bold || false, italics: baseStyle.italics || false }]
  }

  return parts.filter((p) => p.text.length > 0)
}

function wrapStyledPdfText(
  pdf: jsPDF,
  rawText: string,
  maxWidthMm: number,
  fontSizePt: number,
  baseStyle: { bold?: boolean; italics?: boolean } = {}
): StyledTextPart[][] {
  if (!rawText) return [[{ text: '', bold: baseStyle.bold || false, italics: baseStyle.italics || false }]]
  const safeMaxW = Math.max(8, maxWidthMm)
  const paragraphs = stripResidualHtmlTags(formatMathForPlainExport(rawText, 'pdf'), '\n').split(/\r?\n/)
  const visualLines: StyledTextPart[][] = []

  const getFontStyleName = (b: boolean, i: boolean): string =>
    b && i ? 'bolditalic' : b ? 'bold' : i ? 'italic' : 'normal'

  const measureSeg = (text: string, b: boolean, i: boolean): number => {
    pdf.setFont('helvetica', getFontStyleName(b, i))
    pdf.setFontSize(fontSizePt)
    return pdf.getTextWidth(text)
  }

  for (const para of paragraphs) {
    if (!para.trim()) continue
    const styledParts = tokenizeInlineMarkdown(para, baseStyle)
      .map((p) => ({
        text: sanitizeForPdfTextNoStarStrip(p.text),
        bold: p.bold,
        italics: p.italics,
      }))
      .filter((p) => p.text.length > 0)

    if (styledParts.length === 0) continue

    // Tokenizar en palabras y espacios manteniendo estilos
    const tokens: StyledTextPart[] = []
    for (const part of styledParts) {
      const pieces = part.text.split(/(\s+)/)
      for (const piece of pieces) {
        if (piece) tokens.push({ text: piece, bold: part.bold, italics: part.italics })
      }
    }

    let currentLine: StyledTextPart[] = []
    let currentLineW = 0

    const pushLine = () => {
      // Recortar espacio al final de la línea visual
      while (currentLine.length > 0 && /^\s+$/.test(currentLine[currentLine.length - 1].text)) {
        currentLine.pop()
      }
      if (currentLine.length > 0) {
        // Fusionar segmentos adyacentes con mismo estilo
        const merged: StyledTextPart[] = []
        for (const seg of currentLine) {
          const prev = merged[merged.length - 1]
          if (prev && prev.bold === seg.bold && prev.italics === seg.italics) {
            prev.text += seg.text
          } else {
            merged.push({ ...seg })
          }
        }
        visualLines.push(merged)
      }
      currentLine = []
      currentLineW = 0
    }

    for (const tok of tokens) {
      const isSpace = /^\s+$/.test(tok.text)
      if (isSpace && currentLine.length === 0) continue

      const tokW = measureSeg(tok.text, tok.bold, tok.italics)
      if (!isSpace && tokW > safeMaxW) {
        // Palabra suelta más ancha que la columna: partir limpiamente con jsPDF
        if (currentLine.length > 0) pushLine()
        pdf.setFont('helvetica', getFontStyleName(tok.bold, tok.italics))
        pdf.setFontSize(fontSizePt)
        const broken = pdf.splitTextToSize(tok.text, safeMaxW)
        broken.forEach((bLine: string, idx: number) => {
          currentLine.push({ text: bLine, bold: tok.bold, italics: tok.italics })
          currentLineW = measureSeg(bLine, tok.bold, tok.italics)
          if (idx < broken.length - 1) pushLine()
        })
        continue
      }

      if (currentLineW + tokW > safeMaxW && currentLine.length > 0) {
        pushLine()
        if (isSpace) continue
      }

      currentLine.push(tok)
      currentLineW += tokW
    }

    if (currentLine.length > 0) pushLine()
  }

  return visualLines.length > 0
    ? visualLines
    : [[{ text: '', bold: baseStyle.bold || false, italics: baseStyle.italics || false }]]
}

function drawPdfStyledLine(
  pdf: jsPDF,
  segments: StyledTextPart[],
  startX: number,
  y: number,
  fontSizePt: number
): void {
  let curX = startX
  for (const seg of segments) {
    const style = seg.bold && seg.italics ? 'bolditalic' : seg.bold ? 'bold' : seg.italics ? 'italic' : 'normal'
    pdf.setFont('helvetica', style)
    pdf.setFontSize(fontSizePt)
    pdf.text(seg.text, curX, y)
    curX += pdf.getTextWidth(seg.text)
  }
}

function computePdfTableHeaderLayout(
  pdf: jsPDF,
  headers: string[],
  colWidths: number[],
  numCols: number
): { fontSizePt: number; linesPerCol: string[][]; lineHeightMm: number } {
  const startPt = numCols >= 6 ? 7.8 : numCols === 5 ? 8.2 : 8.8
  let fontSizePt = startPt

  const cleanHeaders = headers.map((h) => sanitizeForPdfText(cleanHeading(h)).toUpperCase())
  while (fontSizePt > 6.8) {
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(fontSizePt)
    let anyWordSplit = false
    for (let i = 0; i < cleanHeaders.length; i++) {
      const avail = Math.max(8, (colWidths[i] || colWidths[0]) - 3.6)
      const words = cleanHeaders[i].split(/\s+/).filter(Boolean)
      for (const w of words) {
        if (pdf.getTextWidth(w) > avail) {
          anyWordSplit = true
          break
        }
      }
      if (anyWordSplit) break
    }
    if (!anyWordSplit) break
    fontSizePt = Number((fontSizePt - 0.4).toFixed(1))
  }

  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(fontSizePt)
  const linesPerCol = cleanHeaders.map((h, i) =>
    pdf.splitTextToSize(h, Math.max(8, (colWidths[i] || colWidths[0]) - 3.6))
  )
  const lineHeightMm = fontSizePt <= 7.6 ? 3.3 : 3.6
  return { fontSizePt, linesPerCol, lineHeightMm }
}

function parseInlineMarkdownToDocx(
  rawText: string,
  baseStyle: { font?: string; size?: number; bold?: boolean; italics?: boolean } = {}
): TextRun[] {
  const font = baseStyle.font || 'Arial'
  const size = baseStyle.size || 24 // 24 half-points = 12pt

  if (!rawText) return [new TextRun({ text: '', font, size })]

  // Sanitizar LaTeX, HTML residual, barras invertidas y artefactos (<br>, <b>, etc.)
  const cleanInput = stripResidualHtmlTags(formatMathForPlainExport(rawText, 'docx'), ' ')
    .replace(/(?:\\_){2,}/g, '____________________')
    .replace(/\\{2,}/g, '____________________')
    .replace(/\/{4,}/g, '____________________')
    .replace(/([a-eA-E]\)\s*)\\+\s*/g, '$1_____ ')
    .replace(/\\+/g, '')
    .replace(/\(marca\s+con\s*[✓✔☑✅xX]?\s*\)/gi, '(marca con un check ✓)')
    .replace(/\(marca\s+con\s*[:\s]*\)/gi, '(marca con un check ✓):')
    .replace(/marca\s+con\s+[✓✔☑✅]/gi, 'marca con un check ✓')

  const parts = tokenizeInlineMarkdown(cleanInput, baseStyle)

  return parts
    .filter((p) => p.text)
    .map((p) => new TextRun({ text: p.text, font, size, bold: p.bold, italics: p.italics }))
}

// ─── PARSER INLINE MARKDOWN → HTML LIMPIO ─────────────────────────────────────
export function parseInlineMarkdownToHtml(rawText: string): string {
  if (!rawText) return ''
  let s = stripResidualHtmlTags(rawText, '__BR_TAG__')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/__BR_TAG__/g, '<br/>')
    .replace(/\r?\n/g, '<br/>')
  s = s.replace(/\*{3}([^*]+)\*{3}/g, '<strong><em>$1</em></strong>')
  s = s.replace(/(?<![\w\\])_{3}(?!_|\s)([^_\n]*?)(?<!\s|\\)_{3}(?!\w)/g, '<strong><em>$1</em></strong>')
  s = s.replace(/\*{2}([^*]+)\*{2}/g, '<strong>$1</strong>')
  s = s.replace(/(?<![\w\\])_{2}(?!_|\s)([^_\n]*?)(?<!\s|\\)_{2}(?!\w)/g, '<strong>$1</strong>')
  s = s.replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
  s = s.replace(/(?<![\w\\])_(?!_|\s)([^_\n]*?)(?<!\s|\\)_(?!\w)/g, '<em>$1</em>')
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>')
  s = s.replace(/[*`#]/g, '')
  return s
}

// ─── LIMPIEZA DE CARACTERES TERMINALES Y DIBUJO DE CAJAS (ASCII ART / BOX DRAWING) ───
export function sanitizeTerminalBoxChars(raw: string): string {
  if (!raw) return ''
  const preCleaned = cleanEditorialMarkdown(raw)
  return stripResidualHtmlTags(preCleaned, '<br>')
    // Flechas tipográficas a flechas ASCII limpias (evita corrupción en PDF/Word)
    .replace(/[→➔➜➡]/g, ' -> ')
    .replace(/[←⬅]/g, ' <- ')
    .replace(/[↔]/g, ' <-> ')
    .replace(/[⇒]/g, ' => ')
    // Comillas curvas y guiones largos a estándar
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    // Caracteres Unicode de dibujo de cajas y bloques decorativos (conserva △ □ ○ ▽ ◇ ☐)
    .replace(TERMINAL_DECOR_SYMBOLS_REGEX, ' ')
    // Dobles barras o marcos repetitivos
    .replace(/[═=]{3,}/g, '')
    // Caracteres CJK / Kanjis alucinados por modelos multilingües
    .replace(/[\u4E00-\u9FFF\u3400-\u4DBF]/g, '')
    // Eliminar indicaciones visuales de diseño generadas por IA (no [FIGURA: ...])
    .replace(/^\s*\[(?:Fondo|Color\s+de\s+fondo|Imagen\s+(?:de\s+fondo|decorativa)|Banner\s+visual|Dise[ñn]o\s+visual)[^\]]{1,100}\]\s*$/gim, '')
    // Eliminar líneas que quedaron solo con espacios o barras de caja vacías
    .replace(/^[ \t|│┆┊]+\r?\n/gm, '')
    // Múltiples espacios a uno solo
    .replace(/[ \t]{2,}/g, ' ')
}

// ─── LIMPIEZA ESTRICTA PARA RENDERIZADO PDF (jsPDF WINANSI COMPLIANT) ─────────
function sanitizeForPdfTextBase(text: string, stripMarkdownStars: boolean, doTrim: boolean): string {
  if (!text) return ''
  const normalized = text
    .normalize('NFC')
    // Vectores y acentos combinados sobre letras (ej. A⃗ -> vec(A)) antes del mapeo WinAnsi
    .replace(/([A-Za-z0-9])\u20D7/g, 'vec($1)')
    .replace(/[\u0300-\u036F\u20D0-\u20FF]/g, '')
    // Letras matemáticas estilizadas Unicode (Plano Suplementario U+1D400-U+1D7FF) -> ASCII
    .replace(/[\u{1D400}-\u{1D7FF}]/gu, (ch) => ch.normalize('NFKC'))

  let s = formatMathForPlainExport(normalized, 'pdf')
    // Convertir comandos LaTeX residuales si llegaron sin delimitadores $...$
    .replace(/\\vec\{([^{}]+)\}/g, 'vec($1)')
    .replace(/\\hat\{([^{}]+)\}/g, '$1')
    .replace(/\\sqrt\{([^{}]+)\}/g, 'sqrt($1)')
    // Convertir secuencias de barras o guiones escapados a líneas de respuesta limpias
    .replace(/(?:\\_){2,}/g, '____________________')
    .replace(/\\{2,}/g, '____________________')
    .replace(/\/{4,}/g, '____________________')
    .replace(/([a-eA-E]\)\s*)\\+\s*/g, '$1_____ ')
    .replace(/\\+/g, '')
    .replace(/\(marca\s+con\s*[✓✔☑✅xX]?\s*\)/gi, '(marca con un check ✓)')
    .replace(/\(marca\s+con\s*[:\s]*\)/gi, '(marca con un check ✓):')
    .replace(/marca\s+con\s+[✓✔☑✅]/gi, 'marca con un check ✓')
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    .replace(/[\u200B-\u200F\uFEFF]/g, '')
    // Normalizar símbolos matemáticos Unicode directos fuera de $...$ para evitar modo UTF-16BE de jsPDF
    .replace(/∛\s*\(/g, 'root(3, ')
    .replace(/∜\s*\(/g, 'root(4, ')
    .replace(/∛\s*([A-Za-z0-9]+)/g, 'root(3,$1)')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√\s*([A-Za-z0-9]+)/g, 'sqrt($1)')
    .replace(/√/g, 'sqrt')
    .replace(/∛/g, 'root(3)')
    .replace(/∜/g, 'root(4)')
    // Subíndices Unicode -> dígitos/letras estándar
    .replace(/₀/g, '0').replace(/₁/g, '1').replace(/₂/g, '2').replace(/₃/g, '3').replace(/₄/g, '4')
    .replace(/₅/g, '5').replace(/₆/g, '6').replace(/₇/g, '7').replace(/₈/g, '8').replace(/₉/g, '9')
    .replace(/₊/g, '+').replace(/₋/g, '-').replace(/₌/g, '=').replace(/₍/g, '(').replace(/₎/g, ')')
    .replace(/ₐ/g, 'a').replace(/ₑ/g, 'e').replace(/ᵢ/g, 'i').replace(/ₒ/g, 'o').replace(/ᵤ/g, 'u')
    .replace(/ₓ/g, 'x').replace(/ᵧ/g, 'y').replace(/ₕ/g, 'h').replace(/ₖ/g, 'k').replace(/ₗ/g, 'l')
    .replace(/ₘ/g, 'm').replace(/ₙ/g, 'n').replace(/ₚ/g, 'p').replace(/ᵣ/g, 'r').replace(/ₛ/g, 's')
    .replace(/ₜ/g, 't').replace(/ᵥ/g, 'v').replace(/ⱼ/g, 'j')
    // Superíndices fuera de Latin-1 (² ³ ¹ ° son nativos WinAnsi)
    .replace(/⁰/g, '^0').replace(/⁴/g, '^4').replace(/⁵/g, '^5').replace(/⁶/g, '^6')
    .replace(/⁷/g, '^7').replace(/⁸/g, '^8').replace(/⁹/g, '^9')
    .replace(/⁺/g, '^+').replace(/⁻/g, '^-').replace(/⁼/g, '^=').replace(/ⁿ/g, '^n').replace(/ⁱ/g, '^i')
    // Letras griegas comunes en Física, Química y Matemática
    .replace(/α/g, 'alpha').replace(/β/g, 'beta').replace(/γ/g, 'gamma').replace(/δ/g, 'delta')
    .replace(/ε/g, 'epsilon').replace(/ζ/g, 'zeta').replace(/η/g, 'eta').replace(/θ/g, 'theta')
    .replace(/ι/g, 'iota').replace(/κ/g, 'kappa').replace(/λ/g, 'lambda').replace(/μ/g, 'mu')
    .replace(/ν/g, 'nu').replace(/ξ/g, 'xi').replace(/π/g, 'pi').replace(/ρ/g, 'rho')
    .replace(/σ/g, 'sigma').replace(/τ/g, 'tau').replace(/υ/g, 'upsilon').replace(/[φϕ]/g, 'phi')
    .replace(/χ/g, 'chi').replace(/ψ/g, 'psi').replace(/ω/g, 'omega')
    .replace(/Γ/g, 'Gamma').replace(/Δ/g, 'Delta').replace(/Θ/g, 'Theta').replace(/Λ/g, 'Lambda')
    .replace(/Π/g, 'Pi').replace(/Σ/g, 'Sum').replace(/Φ/g, 'Phi').replace(/Ψ/g, 'Psi').replace(/Ω/g, 'Omega')
    // Operadores, relaciones, conjuntos y geometría fuera de Latin-1
    .replace(/[−‐‑‒–—]/g, '-')
    .replace(/[∗]/g, '*')
    .replace(/[∙⋅]/g, '·')
    .replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/≠/g, '!=')
    .replace(/[≈≅]/g, '~=').replace(/≡/g, '=').replace(/∞/g, 'inf').replace(/∝/g, 'prop.')
    .replace(/∈/g, ' en ').replace(/∉/g, ' no en ').replace(/⊂/g, ' C ').replace(/⊆/g, ' C= ')
    .replace(/∪/g, ' U ').replace(/∩/g, ' inter ').replace(/∅/g, '{}')
    .replace(/∀/g, 'para todo ').replace(/∃/g, 'existe ').replace(/∂/g, 'd')
    .replace(/∫/g, 'Int ').replace(/∑/g, 'Sum ').replace(/∏/g, 'Prod ')
    .replace(/∠/g, 'ang. ').replace(/△/g, 'Triang. ').replace(/⊥/g, ' perp ').replace(/∥/g, '||')
    .replace(/∴/g, 'por tanto ').replace(/∵/g, 'porque ')
    .replace(/⅓/g, '1/3').replace(/⅔/g, '2/3').replace(/⅕/g, '1/5').replace(/⅖/g, '2/5')
    .replace(/⅗/g, '3/5').replace(/⅘/g, '4/5').replace(/⅙/g, '1/6').replace(/⅚/g, '5/6')
    .replace(/⅛/g, '1/8').replace(/⅜/g, '3/8').replace(/⅝/g, '5/8').replace(/⅞/g, '7/8')
    .replace(/[ℝℕℤℚℂℓ]/g, (ch) => ({ 'ℝ': 'R', 'ℕ': 'N', 'ℤ': 'Z', 'ℚ': 'Q', 'ℂ': 'C', 'ℓ': 'l' }[ch] || ch))
    .replace(/[′]/g, "'").replace(/[″]/g, '"').replace(/‰/g, ' o/oo')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFE00-\uFE0F\uFEFF\uFFFD]/g, '')
    .replace(/\(marca\s+con\s*[✓✔☑✅xX]?\s*\)/gi, '(marca con un check [X])')
    .replace(/\(marca\s+con\s*[:\s]*\)/gi, '(marca con un check [X]):')
    .replace(/marca\s+con\s+[✓✔☑✅]/gi, 'marca con un check [X]')
    .replace(/^\s*[✓✔☑✅]\s+/gm, '• ')
    .replace(/[✓✔☑✅]/g, '[x]').replace(/[✗✘]/g, 'X').replace(/[☐]/g, '[ ]')
    .replace(/[▪▫▸►◦‣⁃➤➢]/g, '- ')
    .replace(/[→➔➜➡]/g, ' -> ')
    .replace(/[←⬅]/g, ' <- ')
    .replace(/[↔]/g, ' <-> ')
    .replace(/[⇒]/g, ' => ')
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, '...')
    // Eliminar emojis y pictogramas suplementarios que corrompen fuentes PDF nativas
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')
    .replace(/[\u2300-\u23FF\u2600-\u27BF]/g, '')
    .replace(/[\u2500-\u257F\u2580-\u25FF]/g, '')

  if (stripMarkdownStars) {
    s = s
      .replace(/\*{3}([^*]+)\*{3}/g, '$1')
      .replace(/\*{2}([^*]+)\*{2}/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/\*+/g, '')
  }

  s = s
    // Limpieza segura de guiones sueltos por emojis eliminados sin borrar signos negativos como (-4, -3)
    .replace(/\(\s+-\s+(?![\dA-Za-z(])/g, '(')
    .replace(/,\s+-\s+(?![\dA-Za-z(])/g, ', ')
    .replace(/^\|\s*/, '')
    .replace(/\s*\|$/, '')
    // Barrera final estricta WinAnsi: evita que jsPDF cambie a UTF-16BE (\x00 por carácter) y rompa anchos/bordes
    .replace(/[^\t\n\r\x20-\x7E\xA1-\xAC\xAE-\xFF\u2022]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')

  if (doTrim) s = s.trim()
  return stripInlineEmphasisUnderscores(s)
}

export function sanitizeForPdfText(text: string): string {
  return sanitizeForPdfTextBase(text, true, true)
}

function sanitizeForPdfTextNoStarStrip(text: string): string {
  return sanitizeForPdfTextBase(text, false, false).replace(/[*`#]/g, '')
}

function preserveMarkdownCellText(text: string): string {
  if (!text) return ''
  return stripResidualHtmlTags(text, '\n')
    .replace(/(?:\\_){2,}/g, '____________________')
    .replace(/\\{2,}/g, '____________________')
    .replace(/\/{4,}/g, '____________________')
    .replace(/([a-eA-E]\)\s*)\\+\s*/g, '$1_____ ')
    .replace(/\\+/g, '')
    .replace(/\(marca\s+con\s*[✓✔☑✅xX]?\s*\)/gi, '(marca con un check ✓)')
    .replace(/\(marca\s+con\s*[:\s]*\)/gi, '(marca con un check ✓):')
    .replace(/marca\s+con\s+[✓✔☑✅]/gi, 'marca con un check ✓')
    .replace(/[→➔➜➡]/g, ' -> ')
    .replace(/[←⬅]/g, ' <- ')
    .replace(/[↔]/g, ' <-> ')
    .replace(/[–—]/g, '-')
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(TERMINAL_DECOR_SYMBOLS_REGEX, '')
    .replace(/[\u4E00-\u9FFF\u3400-\u4DBF]/g, '')
    .replace(/(?:```chart\b|\bchart\s*\{)[\s\S]*?\}\s*(?:```)?/gi, '')
    .replace(/\{\s*"type"\s*:\s*"(?:line|bar|pie)"[\s\S]*?\}/gi, '')
    .trim()
}

// ─── LIMPIA TEXTO DE CELDAS DE TABLAS (conserva viñetas y formato) ─────────────
export function cleanCellText(text: string): string {
  if (!text) return ''
  const cleaned = stripResidualHtmlTags(formatMathForPlainExport(text, 'docx'), ' ')
    // Convertir secuencias de barras o guiones escapados a líneas de respuesta limpias
    .replace(/(?:\\_){2,}/g, '____________________')
    .replace(/\\{2,}/g, '____________________')
    .replace(/\/{4,}/g, '____________________')
    .replace(/([a-eA-E]\)\s*)\\+\s*/g, '$1_____ ')
    .replace(/\\+/g, '')
    .replace(/\(marca\s+con\s*[✓✔☑✅xX]?\s*\)/gi, '(marca con un check ✓)')
    .replace(/\(marca\s+con\s*[:\s]*\)/gi, '(marca con un check ✓):')
    .replace(/marca\s+con\s+[✓✔☑✅]/gi, 'marca con un check ✓')
    .replace(/[→➔➜➡]/g, ' -> ')
    .replace(/[←⬅]/g, ' <- ')
    .replace(/[↔]/g, ' <-> ')
    .replace(/[–—]/g, '-')
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(TERMINAL_DECOR_SYMBOLS_REGEX, '')
    .replace(/[\u4E00-\u9FFF\u3400-\u4DBF]/g, '')
    .replace(/(?:```chart\b|\bchart\s*\{)[\s\S]*?\}\s*(?:```)?/gi, '')
    .replace(/\{\s*"type"\s*:\s*"(?:line|bar|pie)"[\s\S]*?\}/gi, '')
    // Eliminar asteriscos feos en celdas (**Institución Educativa:** -> Institución Educativa:)
    .replace(/\*{3}([^*]+)\*{3}/g, '$1')
    .replace(/\*{2}([^*]+)\*{2}/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\*+/g, '')
    .trim()
  return stripInlineEmphasisUnderscores(cleaned)
}

// ─── LIMPIA ENCABEZADOS (heading #) → texto plano ─────────────────────────────
export function cleanHeading(text: string): string {
  if (!text) return ''
  const cleaned = stripResidualHtmlTags(formatMathForPlainExport(text, 'docx'), ' ')
    .replace(/^#{1,6}\s*/, '')
    .replace(/^[•\-\*·✓✔☑✅]\s*/, '')
    .replace(/^\|\s*/, '')
    .replace(/\s*\|$/, '')
    // Convertir secuencias de barras o guiones escapados a líneas de respuesta limpias
    .replace(/(?:\\_){2,}/g, '____________________')
    .replace(/\\{2,}/g, '____________________')
    .replace(/\/{4,}/g, '____________________')
    .replace(/([a-eA-E]\)\s*)\\+\s*/g, '$1_____ ')
    .replace(/\\+/g, '')
    .replace(/\(marca\s+con\s*[✓✔☑✅xX]?\s*\)/gi, '(marca con un check ✓)')
    .replace(/\(marca\s+con\s*[:\s]*\)/gi, '(marca con un check ✓):')
    .replace(/marca\s+con\s+[✓✔☑✅]/gi, 'marca con un check ✓')
    .replace(/[→➔➜➡]/g, ' -> ')
    .replace(/[←⬅]/g, ' <- ')
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/\(marca\s+con\s*[✓✔☑✅xX]?\s*\)/gi, '(marca con un check [X])')
    .replace(/\(marca\s+con\s*[:\s]*\)/gi, '(marca con un check [X]):')
    .replace(/marca\s+con\s+[✓✔☑✅]/gi, 'marca con un check [X]')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(TERMINAL_DECOR_SYMBOLS_REGEX, '')
    .replace(/[\u4E00-\u9FFF\u3400-\u4DBF]/g, '')
    .replace(/\*{3}([^*]+)\*{3}/g, '$1')
    .replace(/\*{2}([^*]+)\*{2}/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\*+/g, '')
    .replace(/[`#]/g, '')
    .trim()
  return stripInlineEmphasisUnderscores(cleaned)
}

// ─── IDENTIFICADOR DE CLÁUSULA CONTRACTUAL PERUANA ───────────────────────────
export function isClauseHeading(text: string): boolean {
  if (!text) return false
  const p = cleanHeading(text).toUpperCase()
  return /^(CL[ÁA]USULA\s+)?(PRIMER[OA]|SEGUND[OA]|TERCER[OA]|CUART[OA]|QUINT[OA]|SEXT[OA]|S[ÉE]PTIM[OA]|OCTAV[OA]|NOVEN[OA]|D[ÉE]CIM[OA](\s+(PRIMER[OA]|SEGUND[OA]|TERCER[OA]|CUART[OA]|QUINT[OA]|SEXT[OA]|S[ÉE]PTIM[OA]|OCTAV[OA]|NOVEN[OA]))?|VIG[ÉE]SIM[OA](\s+\w+)?)\s*(\.-|\.|\:|\-)/i.test(p)
}

// ─── IDENTIFICADOR UNIVERSAL DE TIPO DE LÍNEA ─────────────────────────────────
export type LineKind =
  | 'MAIN_TITLE'
  | 'AUTHORITY'
  | 'SUMILLA'
  | 'CLAUSE'
  | 'SECTION_ROMAN'
  | 'SECTION_TEXT'
  | 'SECTION_NUM'
  | 'NUMBERED_ITEM'
  | 'HEADING_MD'
  | 'BULLET'
  | 'CHECKBOX'
  | 'RULE'
  | 'SEPARATOR'
  | 'SIGNATURE_LABEL'
  | 'FIELD'
  | 'TABLE_ROW'
  | 'IMAGE_MD'
  | 'PLAIN'

export function classifyLine(line: string): LineKind {
  const t = line.trim()
  const plain = cleanHeading(t)

  if (!t) return 'PLAIN'

  // Imagen Markdown o directiva visual: ![alt](url) o [IMAGEN: url] (soporta URLs absolutas, /assets/knowledge/... y data:image/...)
  if (/^!\[.*?\]\((?:https?:\/\/|\/assets\/|data:image\/)[^\s)]+\)$/.test(t) || /^\[(?:IMAGEN|DIBUJO|ILUSTRACI[OÓ]N):\s*(?:https?:\/\/|\/assets\/|data:image\/)[^\s\]]+\]$/i.test(t)) return 'IMAGE_MD'

  // Fila de tabla markdown (| Col 1 | Col 2 | o | Col 1 | Col 2 o |---|---|)
  if (t.startsWith('|') && t.includes('|', 1)) return 'TABLE_ROW'

  // Línea divisoria horizontal Markdown / Unicode
  if (/^(?:[-–—]{3,}|[━─=]{3,}|\*{3,})\s*$/.test(t)) return 'RULE'

  // Separador de firma únicamente
  if (/^_{4,}[-–—_\s]*$/.test(t)) return 'SEPARATOR'

  // Cláusulas de contratos (PRIMERA.-, SEGUNDA.-, DÉCIMO PRIMERA.-, etc.)
  if (isClauseHeading(t)) return 'CLAUSE'

  // Sumilla, expediente, cuaderno, escrito, carpeta fiscal, carátula judicial / fiscal (MÁXIMA PRIORIDAD PARA ENCABEZADOS)
  if (/^(SUMILLA\s*:|EXPEDIENTE(\s+JUDICIAL)?\s*(?:N?°|Nº|NRO\.?|#)?\s*:|EXP\.?\s*(NOTARIAL|JUDICIAL)?\s*(?:N?°|Nº|NRO\.?|#)?\s*:|CARPETA\s+FISCAL\s*(?:N?°|Nº|NRO\.?|#)?\s*:|FISCAL(\s+RESPONSABLE|\s+RESP\.?)?\s*:|CUADERNO(\s+INCIDENTAL|\s+CAUTELAR|\s+PRINCIPAL)?\s*:|ESCRITO\s*(?:N?°|Nº|NRO\.?|#)?\s*[:\d]|SECRETARIO(\s+JUDICIAL)?\s*:|ESPECIALISTA(\s+LEGAL)?\s*:|CASILLA\s*(SINOE|ELECTR[OÓ]NICA|F[IÍ]SICA)?\s*(?:N?°|Nº|NRO\.?|#)?\s*:|KARDEX(\s+NOTARIAL)?\s*(?:N?°|Nº|NRO\.?|#)?\s*:)/i.test(plain)) return 'SUMILLA'

  // Título principal del documento pedagógico o formal
  if (/^(?:ANEXO\s*(?:N?°|Nº|NRO\.?)?\s*\d*[:\-.]?\s*|PRESENTACI[OÓ]N(?:\s+DID[AÁ]CTICA)?|SESI[OÓ]N\s+DE\s+APRENDIZAJE|PLAN\s+DE\s+CLASE|UNIDAD\s+DE\s+APRENDIZAJE|UNIDAD\s+DID[AÁ]CTICA|EXPERIENCIA\s+DE\s+APRENDIZAJE|PROYECTO\s+DE\s+APRENDIZAJE|FICHA\s+DE\s+TRABAJO|FICHA\s+PEDAG[OÓ]GICA|FICHA\s+DE\s+ACTIVIDADES|FICHA\s+DE\s+APRENDIZAJE|PR[AÁ]CTICA\s+DIRIGIDA|PR[AÁ]CTICA\s+CALIFICADA|R[UÚ]BRICA\s+DE\s+EVALUACI[OÓ]N|R[UÚ]BRICA\s+FORMATIVA|R[UÚ]BRICA\s+ANAL[IÍ]TICA|EVALUACI[OÓ]N\s+DIAGN[OÓ]STICA|LISTA\s+DE\s+COTEJO|GU[IÍ]A\s+DE\s+APRENDIZAJE|CONTRATO DE ARRENDAMIENTO|CONTRATO DE|CONTRATO|CARTA NOTARIAL|DENUNCIA PENAL|DENUNCIA|DEMANDA DE|DEMANDA|RECURSO DE APELACI[OÓ]N|RECURSO DE RECLAMACI[OÓ]N|RECURSO DE QUEJA|MEDIDA CAUTELAR|SOLICITUD DE|SOLICITUD|ESCRITO DE DESCARGO|ESCRITO DE APERSONAMIENTO|ESCRITO JUDICIAL|INFORME|DICTAMEN|PODER SIMPLE|PODER ESPECIAL)/i.test(plain) && !/^(ESCRITO|EXPEDIENTE|CUADERNO|SUMILLA)\s*[:\d]/i.test(plain)) return 'MAIN_TITLE'

  // Autoridad destinataria
  if (/^(SE[ÑN]OR[A]?\s+(DIRECTOR[A]?|JUEZ|FISCAL|PRESIDENTE|NOTARIO|SECRETARIO|ESPECIALISTA)|AL\s+(JUZGADO|SEÑOR|SE[ÑN]OR|DESPACHO|DIRECTOR|MINISTERIO)|A\s+LA\s+(DIRECCI[OÓ]N|UGEL|DRE|FISCALÍA|JUNTA|AUTORIDAD|CORTE|SALA|INSTITUCI[OÓ]N))/i.test(plain)) return 'AUTHORITY'

  // Encabezados markdown # ## ### #### ##### ######
  if (/^#{1,6}\s/.test(t)) return 'HEADING_MD'

  // Diálogos narrativos en lecturas o cuentos (ej. "—Mi abuela me envió...", "—dijo Ana con alegría.")
  // ⛔ NUNCA deben clasificarse como encabezados de sección ni convertirse a mayúsculas sostenidas
  if (/^[—–-]\s*[A-ZÁÉÍÓÚÑ]/.test(t) && /(?:dijo|respondi[oó]|exclam[oó]|pregunt[oó]|susurr[oó]|coment[oó]|narr[oó]|agreg[oó]|pens[oó]|grit[oó]|repuso)\b/i.test(t)) {
    return 'PLAIN'
  }

  // Secciones y subsecciones romanas formales: I. II. III. IV. o III.1. III.2.
  // ⛔ REQUIERE punto o separador formal para no confundir palabras comunes en español como "MI", "VI", "DI" con números romanos.
  if (/^(?:[IVXLCDM]+(?:\.\d+)+\.?|[IVXLCDM]+\.|\([IVXLCDM]+\)|[IVXLCDM]+[-–—])\s+[A-ZÁÉÍÓÚÑ]/.test(plain)) return 'SECTION_ROMAN'
  if (/^(?:I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)\s+[A-ZÁÉÍÓÚÑ\s]{4,}$/.test(plain) && plain.length < 50 && !/^(?:MI|DI|VI)\b/i.test(plain)) return 'SECTION_ROMAN'

  // Secciones texto pedagógicas y formales
  if (/^(DATOS\s+INFORMATIVOS|PROP[OÓ]SITOS\s+(?:Y\s+EVIDENCIAS\s+)?DE\s+APRENDIZAJE|SECUENCIA\s+DID[AÁ]CTICA|MOMENTOS\s+PEDAG[OÓ]GICOS|ENFOQUES\s+TRANSVERSALES|DESARROLLO\s+DE\s+LA\s+SESI[OÓ]N|CRITERIOS\s+DE\s+EVALUACI[OÓ]N|INSTRUMENTOS?\s+DE\s+EVALUACI[OÓ]N|RECURSOS\s+Y\s+MATERIALES|ORIENTACIONES\s+PEDAG[OÓ]GICAS|ACTIVIDADES\s+DE\s+EXTENSI[OÓ]N|EVALUACI[OÓ]N\s+FORMATIVA|ANEXOS?|PETITORIO|FUNDAMENTOS?(\s+DE)?\s+(HECHO|DERECHO)|MEDIOS?\s+PROBATORIOS?|POR\s+LO\s+EXPUESTO|POR\s+TANTO)\s*:?\s*$/i.test(plain) || /^((PRIMER|SEGUNDO|TERCER|CUARTO|QUINTO|SEXTO)\s+)?OTROS[IÍ](\s+DIGO)?(\.-|\s*:|\s*-)/i.test(plain) || /^(PRIMERO|SEGUNDO|TERCERO|CUARTO|QUINTO|SEXTO|S[EÉ]PTIMO|OCTAVO|NOVENO|D[EÉ]CIMO)\s*:?\s*$/i.test(plain)) return 'SECTION_TEXT'

  // Numeración de sección principal en mayúsculas (ej. 1. OBJETO DEL CONTRATO)
  if (/^\d{1,2}\.\s+[A-ZÁÉÍÓÚÑ\s]{4,}$/.test(plain) && plain.length < 60) return 'SECTION_NUM'

  // Casillas de verificación para marcar / autoevaluación / listas de cotejo: [ ] [x] [X] [✓] ( ) etc.
  if (/^(?:[-*•]\s+)?(?:\[\s*\]|\(\s*\)|\[[xX✓✔☑✅]\]|\([xX✓✔☑✅]\))\s+/.test(t)) return 'CHECKBOX'

  // Ítems numerados de hechos, pretensiones, pruebas, incisos o consignas (ej. 1. Hecho..., a) Opción...)
  if (/^(?:\d{1,2}\.|\d{1,2}-[A-Z]\.?|\d{1,2}\)|[a-eA-E]\))\s+/i.test(t)) return 'NUMBERED_ITEM'
  // Subítems con guion (solo si no es diálogo narrativo de lectura)
  if (/^[–—\-]\s+/.test(t) && !/(?:dijo|respondi[oó]|exclam[oó]|pregunt[oó]|susurr[oó]|coment[oó]|narr[oó]|agreg[oó]|pens[oó]|grit[oó]|repuso)\b/i.test(t)) {
    return 'NUMBERED_ITEM'
  }

  // Etiqueta de firma (Docente, Coordinador Pedagógico, Director, etc.)
  if (/^(FIRMA|DNI\s*N?°|RUC\s*N?°|DOCENTE\s*:|DOCENTE\s+RESPONSABLE|PROFESOR[A]?\b|COORDINADOR[A]?\s+PEDAG[OÓ]GIC[OA]|DIRECTOR[A]?\b|SUBDIRECTOR[A]?\b|FIRMA\s+DEL\s+DOCENTE|FIRMA\s+DE\s+DIRECCI[OÓ]N|ESPECIALISTA\s+UGEL|CAL\s*N?°|CIP\s*N?°|REG\.?\s*C\.?A\.?L\.?|ABOGADO\s*:|ABOGAD[OA]\b|DEMANDANTE\b|LUGAR\s+Y\s+FECHA|FECHA\s*:)\b/i.test(plain)) return 'SIGNATURE_LABEL'

  // Campo de datos: Nombre: / Domicilio: / DNI:
  if (/^(NOMBRE\s*:|DNI\s*(?:N°)?\s*:|DOMICILIO\s*(REAL|PROCESAL|ELECTRÓNICO)?\s*:|DIRECCIÓN\s*:|CORREO\s*:|TELÉFONO\s*:|REPRESENTANTE\s*:|ESTADO CIVIL\s*:|OCUPACIÓN\s*:|CASILLA\s*(JUDICIAL|ELECTRÓNICA)?\s*:|RUC\s*(?:N°)?\s*:)/i.test(plain)) return 'FIELD'

  // Viñetas / listas
  if (/^[•\*·✓✔☑✅]\s+/.test(t)) return 'BULLET'

  return 'PLAIN'
}

// ─── ESTRUCTURA DE FIRMA Y BLOQUES DE DOCUMENTO ──────────────────────────────
export interface SignatureCol {
  line?: string
  role?: string
  name?: string
  docId?: string
  extra?: string
}

export interface DoubleSignatureData {
  left: SignatureCol
  right: SignatureCol
}

export type DocBlock =
  | { kind: 'MAIN_TITLE'; text: string }
  | { kind: 'AUTHORITY'; lines: string[] }
  | { kind: 'SUMILLA'; lines: string[] }
  | { kind: 'CLAUSE'; text: string }
  | { kind: 'SECTION'; text: string; sublines: string[] }
  | { kind: 'NUMBERED_ITEM'; text: string }
  | { kind: 'BULLET'; items: string[] }
  | { kind: 'CHECKBOX_LIST'; items: string[] }
  | { kind: 'FIELD'; lines: string[] }
  | { kind: 'RULE' }
  | { kind: 'SEPARATOR'; text: string }
  | { kind: 'SIGNATURE_LABEL'; lines: string[] }
  | { kind: 'DOUBLE_SIGNATURE'; data: DoubleSignatureData }
  | { kind: 'TABLE'; headers: string[]; rows: string[][] }
  | { kind: 'IMAGE'; alt: string; url: string }
  | { kind: 'SVG_GRAPHIC'; svg: string; title?: string }
  | { kind: 'PLAIN'; text: string }

const escapeXml = (str: string): string =>
  str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

// ─── GENERADOR VECTORIAL DETERMINISTA DE GRÁFICOS ESTADÍSTICOS (RECHARTS/JSON) ─────
export function chartJsonToSvg(jsonString: string): string | null {
  try {
    let clean = jsonString.trim()
    if (clean.startsWith('```')) {
      clean = clean.replace(/^```[a-z]*\n?/i, '').replace(/```$/g, '').trim()
    }
    const parsed = JSON.parse(clean)
    if (!parsed || !Array.isArray(parsed.data) || parsed.data.length === 0) return null

    const type = String(parsed.type || 'bar').toLowerCase()
    const title = escapeXml(String(parsed.title || 'Gráfico Estadístico CNEB'))
    const data = parsed.data
    const width = 500
    const height = 300
    const colors = ['#1E3A8A', '#0284C7', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4']

    if (type === 'pie') {
      const total = data.reduce((acc: number, d: any) => acc + Math.max(0, Number(d.value) || 0), 0) || 1
      const cx = 145
      const cy = 165
      const r = 92
      let angleAcc = -Math.PI / 2
      let pathsSvg = ''
      let legendSvg = ''

      data.forEach((d: any, idx: number) => {
        const val = Math.max(0, Number(d.value) || 0)
        const sliceAngle = (val / total) * Math.PI * 2
        const c = colors[idx % colors.length]
        const label = escapeXml(String(d.label || `Item ${idx + 1}`).slice(0, 18))
        const pct = Math.round((val / total) * 100)

        if (sliceAngle > 0.001) {
          if (val >= total * 0.9999) {
            pathsSvg += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}" stroke="#FFFFFF" stroke-width="1.5" />`
          } else {
            const x1 = cx + r * Math.cos(angleAcc)
            const y1 = cy + r * Math.sin(angleAcc)
            const endAngle = angleAcc + sliceAngle
            const x2 = cx + r * Math.cos(endAngle)
            const y2 = cy + r * Math.sin(endAngle)
            const largeArc = sliceAngle > Math.PI ? 1 : 0
            pathsSvg += `<path d="M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z" fill="${c}" stroke="#FFFFFF" stroke-width="1.5" />`
          }
          angleAcc += sliceAngle
        }

        const ly = 72 + idx * 24
        if (ly < height - 20) {
          legendSvg += `
            <rect x="275" y="${ly - 9}" width="12" height="12" rx="2" fill="${c}" />
            <text x="294" y="${ly + 1}" font-family="Arial, sans-serif" font-size="11" fill="#1E293B">${label}: <tspan font-weight="bold">${val} (${pct}%)</tspan></text>
          `
        }
      })

      return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="background:#FFFFFF; font-family:Arial,sans-serif;">
        <text x="${width / 2}" y="32" font-size="13" font-weight="bold" fill="#1E3A8A" text-anchor="middle">${title.toUpperCase()}</text>
        ${pathsSvg}
        ${legendSvg}
      </svg>`
    }

    if (type === 'bar' || type === 'line') {
      const maxVal = Math.max(...data.map((d: any) => Number(d.value) || 0), 1)
      const barCount = data.length
      const chartLeft = 50
      const chartTop = 55
      const chartWidth = 410
      const chartHeight = 180
      const slot = chartWidth / barCount
      const barWidth = Math.max(16, slot * 0.55)

      let itemsSvg = ''
      let prevX = 0
      let prevY = 0

      data.forEach((d: any, idx: number) => {
        const val = Number(d.value) || 0
        const h = Math.round((val / maxVal) * (chartHeight - 30))
        const x = Math.round(chartLeft + idx * slot + (slot - barWidth) / 2)
        const y = chartTop + chartHeight - h
        const c = colors[idx % colors.length]
        const label = escapeXml(String(d.label || '').slice(0, 12))

        if (type === 'bar') {
          itemsSvg += `
            <rect x="${x}" y="${y}" width="${barWidth}" height="${h}" rx="3" fill="${c}" />
            <text x="${x + barWidth / 2}" y="${y - 6}" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="#1E293B" text-anchor="middle">${val}</text>
            <text x="${x + barWidth / 2}" y="${chartTop + chartHeight + 18}" font-family="Arial, sans-serif" font-size="10" fill="#475569" text-anchor="middle">${label}</text>
          `
        } else {
          // Line chart
          const cx = Math.round(chartLeft + idx * slot + slot / 2)
          const cy = y
          if (idx > 0) {
            itemsSvg += `<line x1="${prevX}" y1="${prevY}" x2="${cx}" y2="${cy}" stroke="#1E3A8A" stroke-width="2.5" />`
          }
          itemsSvg += `
            <circle cx="${cx}" cy="${cy}" r="4" fill="#0284C7" stroke="#FFFFFF" stroke-width="1.5" />
            <text x="${cx}" y="${cy - 8}" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="#1E293B" text-anchor="middle">${val}</text>
            <text x="${cx}" y="${chartTop + chartHeight + 18}" font-family="Arial, sans-serif" font-size="10" fill="#475569" text-anchor="middle">${label}</text>
          `
          prevX = cx
          prevY = cy
        }
      })

      return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="background:#FFFFFF; font-family:Arial,sans-serif;">
        <text x="${width / 2}" y="32" font-size="13" font-weight="bold" fill="#1E3A8A" text-anchor="middle">${title.toUpperCase()}</text>
        <line x1="${chartLeft}" y1="${chartTop + chartHeight}" x2="${chartLeft + chartWidth}" y2="${chartTop + chartHeight}" stroke="#CBD5E1" stroke-width="1.5" />
        <line x1="${chartLeft}" y1="${chartTop}" x2="${chartLeft}" y2="${chartTop + chartHeight}" stroke="#CBD5E1" stroke-width="1.5" />
        ${itemsSvg}
      </svg>`
    }

    return null
  } catch {
    return null
  }
}

// ─── RASTERIZADOR OFFSCREEN DE ALTA RESOLUCIÓN (300 DPI) PARA WORD Y PDF ─────
export async function svgToHighResPngBuffer(
  svgString: string,
  targetWidth = 1000,
  targetHeight = 650
): Promise<{ buffer: Uint8Array; dataUrl: string; widthPx: number; heightPx: number } | null> {
  if (!svgString || typeof window === 'undefined') return null

  return new Promise((resolve) => {
    try {
      let cleanSvg = svgString.trim()
      if (cleanSvg.startsWith('```')) {
        cleanSvg = cleanSvg.replace(/^```[a-z]*\n?/i, '').replace(/```$/g, '').trim()
      }
      const svgMatch = cleanSvg.match(/<svg[\s\S]*<\/svg>/i)
      if (svgMatch) cleanSvg = svgMatch[0]

      if (!cleanSvg.includes('xmlns=')) {
        cleanSvg = cleanSvg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
      }

      const blob = new Blob([cleanSvg], { type: 'image/svg+xml;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const img = new Image()

      img.onload = () => {
        try {
          const canvas = document.createElement('canvas')
          const viewBoxMatch = cleanSvg.match(/viewBox=["']\s*([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)\s*["']/)
          let w = targetWidth
          let h = targetHeight

          if (viewBoxMatch) {
            const vbW = parseFloat(viewBoxMatch[3])
            const vbH = parseFloat(viewBoxMatch[4])
            if (vbW > 0 && vbH > 0) {
              const ratio = vbH / vbW
              w = targetWidth
              h = Math.round(targetWidth * ratio)
            }
          }

          canvas.width = w
          canvas.height = h
          const ctx = canvas.getContext('2d')
          if (!ctx) {
            URL.revokeObjectURL(url)
            resolve(null)
            return
          }

          // Fondo blanco nítido para impresión editorial
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(0, 0, w, h)
          ctx.drawImage(img, 0, 0, w, h)
          URL.revokeObjectURL(url)

          const dataUrl = canvas.toDataURL('image/png', 1.0)
          const base64 = dataUrl.split(',')[1]
          const binaryString = atob(base64)
          const len = binaryString.length
          const bytes = new Uint8Array(len)
          for (let i = 0; i < len; i++) {
            bytes[i] = binaryString.charCodeAt(i)
          }

          resolve({ buffer: bytes, dataUrl, widthPx: w, heightPx: h })
        } catch (e) {
          console.warn('[ExportDoc] Error al procesar canvas offscreen de SVG:', e)
          URL.revokeObjectURL(url)
          resolve(null)
        }
      }

      img.onerror = (e) => {
        console.warn('[ExportDoc] Error al cargar SVG en elemento Image:', e)
        URL.revokeObjectURL(url)
        resolve(null)
      }

      img.src = url
    } catch (err) {
      console.warn('[ExportDoc] Fallo general en rasterización SVG:', err)
      resolve(null)
    }
  })
}

// ─── REMOVEDOR DE MARCAS DE AGUA EXTERNAS EN IMÁGENES EDUCATIVAS ────────────
// Aplica un recorte inferior limpio (~24-28px) donde los proveedores externos renderizan marcas de agua.
// ⛔ CERO rectángulos opacos, parches grises ni alteraciones destructivas sobre la ilustración escolar.
async function removeWatermarkFromImageBytes(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return bytes
  try {
    const isPng = bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    const mime = isPng ? 'image/png' : 'image/jpeg'
    const blob = new Blob([bytes as any], { type: mime })
    const imgBitmap = await createImageBitmap(blob)

    // Recorte limpio únicamente de la franja inferior (24-28px o máx 5% de la altura)
    const cropBottom = Math.min(28, Math.max(18, Math.round(imgBitmap.height * 0.05)))
    const targetHeight = Math.max(10, imgBitmap.height - cropBottom)
    const targetWidth = imgBitmap.width

    const canvas = document.createElement('canvas')
    canvas.width = targetWidth
    canvas.height = targetHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return bytes

    // Dibuja la imagen original recortando únicamente la delgada franja del borde inferior
    ctx.drawImage(imgBitmap, 0, 0, targetWidth, targetHeight, 0, 0, targetWidth, targetHeight)

    const cleanedBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, 0.95))
    if (!cleanedBlob) return bytes
    const cleanedBuf = await cleanedBlob.arrayBuffer()
    return new Uint8Array(cleanedBuf) as any
  } catch (err) {
    console.warn('[ExportDoc] No se pudo recortar marca de agua de imagen:', err)
    return bytes
  }
}

// ─── EXTRACTOR DE DIMENSIONES Y ASPECT RATIO DE IMÁGENES ────────────────────
export async function getImageDimensions(bytes: Uint8Array): Promise<{ width: number; height: number } | null> {
  if (typeof window === 'undefined') return null
  try {
    const isPng = bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    const mime = isPng ? 'image/png' : 'image/jpeg'
    const blob = new Blob([bytes as any], { type: mime })
    const imgBitmap = await createImageBitmap(blob)
    return { width: imgBitmap.width, height: imgBitmap.height }
  } catch {
    return null
  }
}

// ─── CARGADOR ASÍNCRONO DE IMÁGENES EDUCATIVAS ───────────────────────────────
export async function fetchImageAsUint8Array(url: string): Promise<Uint8Array | null> {
  try {
    if (url.startsWith('data:image/svg+xml')) {
      const commaIdx = url.indexOf(',')
      if (commaIdx === -1) return null
      const meta = url.slice(0, commaIdx)
      const payload = url.slice(commaIdx + 1)
      const svgText = meta.includes(';base64')
        ? atob(payload)
        : decodeURIComponent(payload)
      const pngRes = await svgToHighResPngBuffer(svgText, 1000, 650)
      return pngRes ? pngRes.buffer : null
    }
    if (url.startsWith('data:image/')) {
      const commaIdx = url.indexOf(',')
      if (commaIdx === -1) return null
      const meta = url.slice(0, commaIdx)
      const payload = url.slice(commaIdx + 1)
      if (!meta.includes(';base64')) return null
      const binary = atob(payload)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i)
      }
      return bytes
    }

    const resolvedUrl = resolveAssetUrl(url)
    const res = await fetch(resolvedUrl)
    if (!res.ok) return null
    const contentType = res.headers.get('content-type') || ''
    if (contentType.includes('svg') || resolvedUrl.toLowerCase().endsWith('.svg')) {
      const svgText = await res.text()
      const pngRes = await svgToHighResPngBuffer(svgText, 1000, 650)
      return pngRes ? pngRes.buffer : null
    }
    const buf = await res.arrayBuffer()
    let bytes: any = new Uint8Array(buf)
    if (url.includes('pollinations.ai') || url.includes('pollinations')) {
      bytes = await removeWatermarkFromImageBytes(bytes)
    }
    return bytes
  } catch (err) {
    console.warn('[ExportDoc] Error al descargar imagen educativa:', url, err)
    return null
  }
}

// ─── UTILITARIOS DE ANEXOS Y MEMBRETES ESCOLARES ─────────────────────────────
export function isAnexoHeading(text: string): boolean {
  if (!text) return false
  const clean = text.replace(/^[#*\s–—\-]+/, '').trim()
  return (
    /^(?:ANEXO\s*(?:N?°|Nº|NRO\.?)?\s*\d*[:\-.]?\s*|ANEXOS?\b)/i.test(clean) ||
    /^(?:FICHA\s+DE\s+(?:TRABAJO|APRENDIZAJE|ACTIVIDAD(?:ES)?|APLICACI[OÓ]N|EJERCICIOS)|PR[AÁ]CTICA\s+DIRIGIDA|PR[AÁ]CTICA\s+CALIFICADA)\b/i.test(clean) ||
    /^(?:LISTA\s+DE\s+COTEJO|R[UÚ]BRICA(?:\s+DE\s+EVALUACI[OÓ]N|\s+ANAL[IÍ]TICA|\s+FORMATIVA)?|GU[IÍ]A\s+DE\s+OBSERVACI[OÓ]N|ESCALA\s+DE\s+VALORACI[OÓ]N|INSTRUMENTO\s+DE\s+EVALUACI[OÓ]N)\b/i.test(clean)
  )
}

export function isStudentHeaderLine(text: string): boolean {
  if (!text) return false
  const clean = text.replace(/[*_~`#]/g, '').trim()
  return (
    /^(?:NOMBRE|ESTUDIANTE|ALUMNO|NOMBRES?\s+Y\s+APELLIDOS?)\s*[:_]/i.test(clean) &&
    /(?:FECHA|GRADO|SECCI[OÓ]N|AULA|NIVEL)/i.test(clean)
  )
}

export function convertStudentHeaderToTable(line: string): string {
  const clean = line.replace(/[*_~`#]/g, '').trim()
  const gradeMatch = clean.match(/(?:GRADO|SECCI[OÓ]N)\s*[:_]?\s*([^|\n_]{2,20})/i)
  const dateMatch = clean.match(/FECHA\s*[:_]?\s*([^|\n_]{2,20})/i)
  const gradeVal = gradeMatch ? gradeMatch[1].trim() : '_________ Grado y Sección'
  const dateVal = dateMatch ? dateMatch[1].trim() : '___ / ___ / 2026'

  return `| Estudiante: _________________________________________________ | Grado y Sección: ${gradeVal} | Fecha: ${dateVal} |\n| :--- | :--- | :--- |`
}

// ─── REORDENADOR DETERMINISTA DE SECCIONES CNEB (MINEDU) ──────────────────────
export function reorderPedagogicalSections(text: string): string {
  if (!text || text.length < 200) return text

  // Detecta si es una sesión de aprendizaje o pack curricular
  if (!/(?:SESI[ÓO]N\s+DE\s+APRENDIZAJE|DATOS\s+INFORMATIVOS|MOMENTOS\s+DE\s+LA\s+SESI[ÓO]N|SECUENCIA\s+DID[AÁ]CTICA)/i.test(text)) {
    return text
  }

  // Divisor para secciones de materiales, recursos y anexos
  const sectionDelimiter = /(?=(?:^|\n)(?:#{1,3}\s*)?(?:ANEXO\s+[12]|ANEXOS?\b|LISTA\s+DE\s+COTEJO|R[UÚ]BRICA|MATERIALES\s+Y\s*(?:\/?O\s*)?RECURSOS|RECURSOS\s+Y\s+MATERIALES|FICHA\s+DE\s+TRABAJO|FICHA\s+DE\s+ACTIVIDAD))/i

  const match = text.search(sectionDelimiter)
  if (match === -1) return text

  const mainBody = text.slice(0, match).trim()
  const tail = text.slice(match)

  const rawChunks = tail.split(/(?=(?:^|\n)(?:#{1,3}\s*)?(?:ANEXO\s+[12]|ANEXOS?\b|LISTA\s+DE\s+COTEJO|R[UÚ]BRICA|MATERIALES\s+Y\s*(?:\/?O\s*)?RECURSOS|RECURSOS\s+Y\s+MATERIALES|FICHA\s+DE\s+TRABAJO|FICHA\s+DE\s+ACTIVIDAD))/i)

  const chunks = rawChunks.map(c => c.trim()).filter(Boolean)
  if (chunks.length <= 1) return text

  const materialesChunks: string[] = []
  const fichaChunks: string[] = []
  const instrumentoChunks: string[] = []
  const otherChunks: string[] = []

  for (const chunk of chunks) {
    const firstLine = chunk.split('\n')[0].toUpperCase()
    if (/MATERIALES|RECURSOS/i.test(firstLine)) {
      materialesChunks.push(chunk)
    } else if (/ANEXO\s*1|FICHA\s+DE\s+(?:TRABAJO|ACTIVIDAD|APRENDIZAJE)/i.test(firstLine)) {
      fichaChunks.push(chunk)
    } else if (/ANEXO\s*2|LISTA\s+DE\s+COTEJO|R[UÚ]BRICA|INSTRUMENTO/i.test(firstLine)) {
      instrumentoChunks.push(chunk)
    } else {
      otherChunks.push(chunk)
    }
  }

  // Normaliza el Anexo 1 (Ficha de Trabajo) para que el Título vaya primero,
  // seguido por la tabla del membrete del estudiante y luego las consignas.
  const normalizeFichaChunk = (chunk: string): string => {
    const lines = chunk.split('\n').map(l => l.trim()).filter(Boolean)
    if (lines.length >= 3) {
      const line0 = lines[0]
      const line1 = lines[1]
      const line2 = lines[2]

      if (isStudentHeaderLine(line1) && line2 && !line2.startsWith('|') && !line2.startsWith('#') && !/^\d+\./.test(line2) && !/^[-*•]/.test(line2) && !/^instrucc/i.test(line2)) {
        // line2 es el tema didáctico de la ficha (ej. ¡ACCIONAMOS CON VERBOS!)
        const titleSep = (line0.includes('—') || line0.includes('-') || line0.includes(':')) ? ' ' : ' — '
        const combinedTitle = `${line0}${titleSep}${line2.replace(/^[#*\s–—\-]+/, '')}`
        const studentTable = convertStudentHeaderToTable(line1)
        return [combinedTitle, studentTable, ...lines.slice(3)].filter(Boolean).join('\n\n')
      } else if (isStudentHeaderLine(line1)) {
        const studentTable = convertStudentHeaderToTable(line1)
        return [line0, studentTable, ...lines.slice(2)].filter(Boolean).join('\n\n')
      }
    }
    return chunk
  }

  const cleanedFichaChunks = fichaChunks.map(normalizeFichaChunk)

  const ordered: string[] = [mainBody]
  if (materialesChunks.length > 0) ordered.push(...materialesChunks)
  if (otherChunks.length > 0) ordered.push(...otherChunks)
  if (cleanedFichaChunks.length > 0) ordered.push(...cleanedFichaChunks)
  if (instrumentoChunks.length > 0) ordered.push(...instrumentoChunks)

  return ordered.filter(Boolean).join('\n\n---\n\n')
}

// ─── NORMALIZADOR Y SANITIZADOR DE DIRECTIVAS VISUALES PEDAGÓGICAS ────────────
export function sanitizePedagogicalVisualDirectives(content: string): string {
  if (!content) return ''
  let res = content

  // 1. Limpieza de directivas descriptivas de dibujo entre corchetes con códigos hex
  // Ej: [Recuadro ilustrativo para colorear: Niña y niño cruzando la calle frente a un semáforo en verde. Fondo blanco FFFFFF]
  res = res.replace(/\[(?:Recuadro\s+ilustrativo(?:(?:\s+para)?\s+colorear)?|Espacio\s+para\s+dibujar|Ilustraci[oó]n\s+para\s+colorear|Cuadro\s+de\s+dibujo)\s*:\s*([^\]]+)\]/gi, (_m, rawDesc) => {
    const cleanDesc = rawDesc
      .replace(/(?:,\s*)?(?:con\s+)?fondo\s+blanco(?:\s+puro)?\s*(?:#?[0-9a-fA-F]{3,6})?/gi, '')
      .replace(/(?:,\s*)?sin\s+sombreado/gi, '')
      .replace(/(?:,\s*)?en\s+blanco\s+y\s+negro/gi, '')
      .trim()
    return `\n\n| 🎨 ESPACIO PARA DIBUJAR: ${cleanDesc} |\n| :--- |\n| *(Dibuja y colorea en este espacio)*<br/><br/><br/><br/> |\n\n`
  })

  // 2. Esquemas visuales descriptivos: [Esquema visual: Burbujas conectadas con flechas]
  res = res.replace(/\[Esquema\s+visual\s*:\s*([^\]]+)\]/gi, (_m, rawDesc) => {
    const cleanDesc = rawDesc.trim()
    return `\n\n| 📌 ORGANIZADOR VISUAL: ${cleanDesc} |\n| :--- |\n| *(Completa el esquema en este recuadro)*<br/><br/><br/> |\n\n`
  })

  // 3. Miniaturas o dibujos de relación en consignas: Emisor -> [Dibujo: mochila]
  res = res.replace(/(?:->|→|—|-)\s*\[Dibujo\s*:\s*([^\]]+)\]/gi, '─── 📦 ( $1 )')
  res = res.replace(/\[Dibujo\s*:\s*([^\]]+)\]/gi, '📦 [ $1 ]')

  // 4. Normalizar frases de casillas con símbolo ausente o truncado: (marca con ) -> (marca con un check [X])
  res = res
    .replace(/\(marca\s+con\s*\)/gi, '(marca con un check [X])')
    .replace(/\(marca\s+con\s*:\s*\)/gi, '(marca con un check [X]):')
    .replace(/\(marca\s+con\s+[✓✔☑✅xX]?\s*:\s*\)/gi, '(marca con un check [X]):')
    .replace(/\(marca\s+con\s+[✓✔☑✅xX]?\s*\)/gi, '(marca con un check [X])')

  // 5. Separación limpia de casillas [ ] o ( ) pegadas o inline en una misma línea
  res = res
    .replace(/:\s+(?=(?:[-*•]\s+)?(?:\[\s*\]|\(\s*\)|\[[xX✓✔☑✅]\]|\([xX✓✔☑✅]\))\s+)/g, ':\n')
    .replace(/(\S)\s{2,}(?=(?:[-*•]\s+)?(?:\[\s*\]|\(\s*\)|\[[xX✓✔☑✅]\]|\([xX✓✔☑✅]\))\s+)/g, '$1\n')
    .replace(/(\S)\s+(?=(?:[-*•]\s+)?(?:\[\s*\]|\(\s*\)|\[[xX✓✔☑✅]\]|\([xX✓✔☑✅]\))\s+[A-Za-zÁÉÍÓÚáéíóú0-9])/g, '$1\n')
    .replace(/(\])\s+(?=\[\s*\]|\[[xX✓✔☑✅]\])/g, '$1\n')

  // 6. Separación limpia de incisos múltiples inline (ej: "a) ... b) ... c) ...")
  res = res.replace(/([^\n])\s{2,}(?=[a-eA-E]\)\s+[A-Za-zÁÉÍÓÚáéíóú0-9])/g, '$1\n')
  res = res.replace(/([a-eA-E]\)\s*[^.\n]+?\.)\s+(?=[b-eB-E]\)\s+[A-Za-zÁÉÍÓÚáéíóú0-9])/g, '$1\n')

  return res
}

// ─── PARSER INTELIGENTE DE BLOQUES LEGALES Y PEDAGÓGICOS ─────────────────────
export function parseDocumentBlocks(content: string): DocBlock[] {
  const sanitizedVisual = sanitizePedagogicalVisualDirectives(content)
  const normalizedContent = reorderPedagogicalSections(sanitizedVisual)
  const preprocessed = sanitizePedagogicalVisualDirectives(normalizedContent)

  const initialLines = preprocessed
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')

  const rawLines: string[] = []
  for (const l of initialLines) {
    const tr = l.trim()
    if (isStudentHeaderLine(tr) && !tr.startsWith('|')) {
      rawLines.push(...convertStudentHeaderToTable(tr).split('\n'))
    } else {
      rawLines.push(l)
    }
  }

  const blocks: DocBlock[] = []
  let i = 0

  while (i < rawLines.length) {
    const line = rawLines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i++
      continue
    }

    // 0. Detección de bloque gráfico determinista SVG / Chart (fenced o inline)
    const inlineChartIdx = trimmed.search(/(?:```chart\b|\bchart\s*\{)/i)
    if (trimmed.startsWith('```svg') || trimmed.startsWith('<svg') || inlineChartIdx !== -1) {
      const isChart = inlineChartIdx !== -1 || trimmed.startsWith('```chart')
      const isFenced = trimmed.startsWith('```')
      const closesSameLine = isFenced
        ? trimmed.slice(3).includes('```')
        : (isChart ? trimmed.includes('}') : trimmed.toLowerCase().includes('</svg>'))
      let blockRaw = trimmed
      i++
      if (!closesSameLine) {
        while (i < rawLines.length) {
          const next = rawLines[i]
          blockRaw += '\n' + next
          i++
          if (next.trim().startsWith('```') || (!isChart && next.toLowerCase().includes('</svg>')) || (isChart && next.includes('}'))) {
            break
          }
        }
      }

      if (isChart) {
        const cIdx = blockRaw.search(/(?:```chart\b|\bchart\s*\{)/i)
        const textBefore = cIdx > 0 ? blockRaw.slice(0, cIdx).trim() : ''
        const chartPart = cIdx >= 0 ? blockRaw.slice(cIdx) : blockRaw
        const balanced = extractBalancedJson(chartPart)
        const rawJsonToUse = balanced ? balanced.json : chartPart.replace(/^```chart\s*/i, '').replace(/```$/g, '').trim()
        const svgFromChart = chartJsonToSvg(rawJsonToUse)

        if (textBefore) {
          const isNum = /^(?:\d{1,2}\.|\d{1,2}-[A-Z]\.?|\d{1,2}\)|[–—\-])\s+/i.test(textBefore)
          if (isNum) {
            blocks.push({ kind: 'NUMBERED_ITEM', text: cleanAllResidualCodeFences(textBefore) })
          } else {
            blocks.push({ kind: 'PLAIN', text: cleanAllResidualCodeFences(textBefore) })
          }
        }

        if (svgFromChart) {
          blocks.push({ kind: 'SVG_GRAPHIC', svg: svgFromChart, title: 'Gráfico Estadístico' })
        }
      } else {
        const svgMatch = blockRaw.match(/<svg[\s\S]*<\/svg>/i)
        const svgContent = svgMatch ? svgMatch[0] : blockRaw.replace(/^```[a-z]*\n?/i, '').replace(/```$/g, '').trim()
        blocks.push({ kind: 'SVG_GRAPHIC', svg: svgContent, title: 'Gráfico Pedagógico' })
      }
      continue
    }

    // 1. Detección de bloque de firmas dobles en una misma línea (ej. "_____          _____")
    if (/^_{4,}\s{3,}_{4,}/.test(trimmed)) {
      const leftCol: SignatureCol = { line: '_________________________________' }
      const rightCol: SignatureCol = { line: '_________________________________' }
      i++

      const sigLines: string[] = []
      while (i < rawLines.length && sigLines.length < 5) {
        const next = rawLines[i].trim()
        if (!next) {
          i++
          if (i < rawLines.length && rawLines[i].trim()) continue
          break
        }
        if (/^_{5,}/.test(next) || isClauseHeading(next) || classifyLine(next) === 'MAIN_TITLE') {
          break
        }
        sigLines.push(next)
        i++
      }

      for (const sl of sigLines) {
        const parts = sl.split(/\s{3,}|\t+/).map(p => p.trim()).filter(Boolean)
        if (parts.length >= 2) {
          const pLeft = parts[0]
          const pRight = parts[1]

          if (!leftCol.name && (/^(?:NOMBRE|\[\s*NOMBRE)/i.test(pLeft) || /^(?:NOMBRE|\[\s*NOMBRE)/i.test(pRight))) {
            leftCol.name = pLeft
            rightCol.name = pRight
            continue
          }

          if (!leftCol.role && (/^(EL\s+DOCENTE|LA\s+DOCENTE|DOCENTE\s+DEL\s+ÁREA|DOCENTE|PROFESOR|PROFESORA|EL\s+DIRECTOR|LA\s+DIRECTORA|DIRECTOR|DIRECTORA|SUBDIRECTOR|SUBDIRECTORA|COORDINADOR\s+PEDAGÓGICO|COORDINADORA\s+PEDAGÓGICA|EL\s+ARRENDADOR|EL\s+DEMANDANTE|PARTE\s+A|REP\.?\s*LEGAL|REPRESENTANTE)\b/i.test(pLeft) || /^(EL\s+DOCENTE|LA\s+DOCENTE|DOCENTE|PROFESOR|PROFESORA|EL\s+DIRECTOR|DIRECTOR|DIRECTORA|SUBDIRECTOR|COORDINADOR\s+PEDAGÓGICO|PARTE\s+B)\b/i.test(pRight)) && !/^(?:NOMBRE|\[\s*NOMBRE)/i.test(pLeft) && !/^(?:NOMBRE|\[\s*NOMBRE)/i.test(pRight)) {
            leftCol.role = pLeft
            rightCol.role = pRight
            continue
          }

          if (!leftCol.name && !/^(DNI|RUC|CAL|CIP|LEGALIZACI[OÓ]N|REG\.?)/i.test(pLeft)) {
            leftCol.name = pLeft
            rightCol.name = pRight
            continue
          }

          if (/^(DNI|RUC|CAL|CIP|DOCUMENTO|REG\.?)/i.test(pLeft) || /^(DNI|RUC|CAL|CIP|DOCUMENTO|REG\.?)/i.test(pRight) || !leftCol.docId) {
            leftCol.docId = pLeft
            rightCol.docId = pRight
            continue
          }

          if (!leftCol.role) {
            leftCol.role = pLeft
            rightCol.role = pRight
            continue
          }

          if (!leftCol.extra) {
            leftCol.extra = pLeft
            rightCol.extra = pRight
          }
        }
      }

      blocks.push({
        kind: 'DOUBLE_SIGNATURE',
        data: { left: leftCol, right: rightCol },
      })
      continue
    }

    // 2. Detección de dos bloques de firmas consecutivos (ej. contratos extraídos donde cada parte tiene su propio bloque)
    if (/^_{4,}/.test(trimmed)) {
      let lookAheadIdx = i + 1
      const firstBlockLines: string[] = []
      while (lookAheadIdx < rawLines.length && firstBlockLines.length < 5) {
        const la = rawLines[lookAheadIdx].trim()
        if (!la) {
          lookAheadIdx++
          continue
        }
        if (/^_{4,}/.test(la)) {
          break
        }
        if (isClauseHeading(la) || classifyLine(la) === 'MAIN_TITLE') {
          break
        }
        firstBlockLines.push(la)
        lookAheadIdx++
      }

      const hasRealSignatureLabel = (arr: string[]) =>
        arr.some((item) =>
          /^(?:DIRECTORA?|SUBDIRECTOR(?:A)?|DOCENTE(?:\s+DEL\s+[ÁA]REA)?|PROFESOR(?:A)?|FIRMA(?:\s+DEL\s+DOCENTE)?|EL\s+ARRENDADOR|EL\s+ARRENDATARIO|EL\s+DEMANDANTE|EL\s+DEMANDADO|ABOGAD[OA]|REP\.?\s*LEGAL|REPRESENTANTE|DNI|CAL)\b/i.test(
            item.replace(/[*#_]/g, '').trim()
          )
        )

      // Si inmediatamente o tras líneas vacías sigue otro separador de firma Y hay etiquetas reales de firma
      if (
        lookAheadIdx < rawLines.length &&
        /^_{4,}/.test(rawLines[lookAheadIdx].trim()) &&
        hasRealSignatureLabel(firstBlockLines)
      ) {
        const secondBlockLines: string[] = []
        lookAheadIdx++ // salta el segundo separador
        while (lookAheadIdx < rawLines.length && secondBlockLines.length < 5) {
          const la = rawLines[lookAheadIdx].trim()
          if (!la) {
            lookAheadIdx++
            continue
          }
          if (/^_{4,}/.test(la) || isClauseHeading(la) || classifyLine(la) === 'MAIN_TITLE') {
            break
          }
          secondBlockLines.push(la)
          lookAheadIdx++
        }

        const parseSigLines = (arr: string[]): SignatureCol => {
          const col: SignatureCol = { line: '_________________________________' }
          for (const item of arr) {
            if (/^(EL\s+ARRENDADOR|EL\s+ARRENDATARIO|EL\s+DEMANDANTE|EL\s+DEMANDADO|EL\s+PRESTAMISTA|EL\s+PRESTATARIO|EL\s+MUTUANTE|EL\s+MUTUARIO|EL\s+OTORGANTE|EL\s+APODERADO|EL\s+VENDEDOR|EL\s+COMPRADOR|EL\s+LOCADOR|ABOGADO|ABOGADA|PROPIETARIO|INQUILINO|FIRMA|SOLICITANTE|EJECUTANTE|EJECUTADO|REP\.?\s*LEGAL|REPRESENTANTE)/i.test(item)) {
              col.role = item
            } else if (/^(DNI|RUC|CAL|CIP|DOCUMENTO)/i.test(item)) {
              col.docId = item
            } else if (!col.name) {
              col.name = item
            } else {
              col.extra = item
            }
          }
          return col
        }

        const left = parseSigLines(firstBlockLines)
        const right = parseSigLines(secondBlockLines)

        blocks.push({
          kind: 'DOUBLE_SIGNATURE',
          data: { left, right },
        })
        i = lookAheadIdx
        continue
      }
    }

    // 3. Cláusula de contrato
    if (isClauseHeading(trimmed)) {
      blocks.push({ kind: 'CLAUSE', text: cleanHeading(trimmed) })
      i++
      continue
    }

    const kind = classifyLine(trimmed)

    switch (kind) {
      case 'IMAGE_MD': {
        const mdMatch = trimmed.match(/^!\[(.*?)\]\(((?:https?:\/\/|\/assets\/)[^\s)]+)\)$/)
        if (mdMatch) {
          blocks.push({ kind: 'IMAGE', alt: mdMatch[1] || 'Ilustración pedagógica', url: mdMatch[2] })
        } else {
          const tagMatch = trimmed.match(/^\[(?:IMAGEN|DIBUJO|ILUSTRACI[OÓ]N):\s*((?:https?:\/\/|\/assets\/)[^\s\]]+)\]$/i)
          if (tagMatch) {
            blocks.push({ kind: 'IMAGE', alt: 'Ilustración pedagógica', url: tagMatch[1] })
          }
        }
        i++
        break
      }

      case 'MAIN_TITLE':
        blocks.push({ kind: 'MAIN_TITLE', text: cleanHeading(trimmed) })
        i++
        break

      case 'AUTHORITY': {
        const authLines = [cleanHeading(trimmed)]
        i++
        while (i < rawLines.length) {
          const next = rawLines[i].trim()
          if (!next) break
          if (classifyLine(next) === 'AUTHORITY' || /^\([A-Za-zÁÉÍÓÚÑ]/.test(cleanHeading(next))) {
            authLines.push(cleanHeading(next))
            i++
          } else break
        }
        blocks.push({ kind: 'AUTHORITY', lines: authLines })
        break
      }

      case 'SUMILLA': {
        const sumLines = [cleanHeading(trimmed)]
        i++
        while (i < rawLines.length) {
          const next = rawLines[i].trim()
          if (!next) {
            // Si hay una línea en blanco pero la siguiente sigue siendo parte de la carátula/sumilla, continuar en el mismo bloque
            if (i + 1 < rawLines.length) {
              const peekNext = rawLines[i + 1].trim()
              if (peekNext && (classifyLine(peekNext) === 'SUMILLA' || (classifyLine(peekNext) === 'FIELD' && /^(DENUNCIANTE|DENUNCIADO|IMPUTADO|INVESTIGADO|AGRAVIADO|DELITO|MATERIA|DEMANDANTE|DEMANDADO)\s*:/i.test(cleanHeading(peekNext))))) {
                i++
                continue
              }
            }
            break
          }
          const nextKind = classifyLine(next)
          if (nextKind === 'SUMILLA') {
            sumLines.push(cleanHeading(next))
            i++
          } else if (nextKind === 'FIELD' && /^(DENUNCIANTE|DENUNCIADO|IMPUTADO|INVESTIGADO|AGRAVIADO|DELITO|MATERIA|DEMANDANTE|DEMANDADO)\s*:/i.test(cleanHeading(next))) {
            // Campos de carátula judicial o fiscal que forman parte del recuadro derecho
            sumLines.push(cleanHeading(next))
            i++
          } else break
        }
        blocks.push({ kind: 'SUMILLA', lines: sumLines })
        break
      }

      case 'SECTION_ROMAN':
      case 'SECTION_TEXT':
      case 'SECTION_NUM':
      case 'HEADING_MD': {
        const titleText = cleanHeading(trimmed)
        const sublines: string[] = []
        i++
        while (i < rawLines.length) {
          const next = rawLines[i].trim()
          if (!next) break
          if (isClauseHeading(next)) break
          const nKind = classifyLine(next)
          if (nKind === 'CHECKBOX' || nKind === 'BULLET') break
          if (nKind === 'PLAIN') {
            sublines.push(next)
            i++
          } else break
        }
        blocks.push({ kind: 'SECTION', text: titleText, sublines })
        break
      }

      case 'NUMBERED_ITEM': {
        const itemLines = [trimmed]
        i++
        while (i < rawLines.length) {
          const next = rawLines[i].trim()
          if (!next) break
          if (isClauseHeading(next)) break
          if (/^_{4,}/.test(next)) break
          const nKind = classifyLine(next)
          if (nKind === 'CHECKBOX' || nKind === 'BULLET') break
          if (nKind === 'PLAIN') {
            itemLines.push(next)
            i++
          } else break
        }
        const fullItemText = itemLines.join(' ')
        const cIdx = fullItemText.search(/(?:```chart\b|\bchart\s*\{)/i)
        if (cIdx !== -1) {
          const textBefore = fullItemText.slice(0, cIdx).trim()
          const chartPart = fullItemText.slice(cIdx)
          const balanced = extractBalancedJson(chartPart)
          if (balanced) {
            const svgFromChart = chartJsonToSvg(balanced.json)
            const textAfter = chartPart.slice(balanced.endIdx).trim()
            const cleanedText = cleanAllResidualCodeFences([textBefore, textAfter].filter(Boolean).join(' ').trim())
            if (cleanedText) {
              blocks.push({ kind: 'NUMBERED_ITEM', text: cleanedText })
            }
            if (svgFromChart) {
              blocks.push({ kind: 'SVG_GRAPHIC', svg: svgFromChart, title: 'Gráfico Estadístico' })
            }
            break
          }
        }
        blocks.push({ kind: 'NUMBERED_ITEM', text: cleanAllResidualCodeFences(fullItemText) })
        break
      }

      case 'BULLET': {
        const items = [trimmed.replace(/^[•\-\*·✓✔☑✅]\s+/, '').trim()]
        i++
        while (i < rawLines.length) {
          const next = rawLines[i].trim()
          if (!next) break
          if (classifyLine(next) === 'BULLET') {
            items.push(next.replace(/^[•\-\*·✓✔☑✅]\s+/, '').trim())
            i++
          } else break
        }
        blocks.push({ kind: 'BULLET', items })
        break
      }

      case 'CHECKBOX': {
        const items = [cleanAllResidualCodeFences(trimmed)]
        i++
        while (i < rawLines.length) {
          const next = rawLines[i].trim()
          if (!next) break
          if (classifyLine(next) === 'CHECKBOX') {
            items.push(cleanAllResidualCodeFences(next))
            i++
          } else break
        }
        blocks.push({ kind: 'CHECKBOX_LIST', items })
        break
      }

      case 'RULE': {
        blocks.push({ kind: 'RULE' })
        i++
        break
      }

      case 'FIELD': {
        const fieldLines = [cleanHeading(trimmed)]
        i++
        while (i < rawLines.length) {
          const next = rawLines[i].trim()
          if (!next) break
          if (classifyLine(next) === 'FIELD') {
            fieldLines.push(cleanHeading(next))
            i++
          } else break
        }
        blocks.push({ kind: 'FIELD', lines: fieldLines })
        break
      }

      case 'SEPARATOR': {
        blocks.push({ kind: 'SEPARATOR', text: '_______________________________' })
        i++
        const sigLines: string[] = []
        while (i < rawLines.length) {
          const next = rawLines[i].trim()
          if (!next) {
            i++
            continue
          }
          const nKind = classifyLine(next)
          if (nKind === 'SEPARATOR' || nKind === 'MAIN_TITLE' || nKind === 'CLAUSE' || nKind === 'SECTION_ROMAN' || nKind === 'SECTION_TEXT' || nKind === 'TABLE_ROW') {
            break
          }
          sigLines.push(cleanHeading(next))
          i++
        }
        if (sigLines.length > 0) {
          blocks.push({ kind: 'SIGNATURE_LABEL', lines: sigLines })
        }
        break
      }

      case 'SIGNATURE_LABEL': {
        const sigLines = [cleanHeading(trimmed)]
        i++
        while (i < rawLines.length) {
          const next = rawLines[i].trim()
          if (!next) break
          if (classifyLine(next) === 'SIGNATURE_LABEL') {
            sigLines.push(cleanHeading(next))
            i++
          } else break
        }
        blocks.push({ kind: 'SIGNATURE_LABEL', lines: sigLines })
        break
      }

      case 'TABLE_ROW': {
        const tableLines: string[] = [trimmed]
        i++
        while (i < rawLines.length) {
          const next = rawLines[i].trim()
          if (!next) break
          if (classifyLine(next) === 'TABLE_ROW') {
            tableLines.push(next)
            i++
          } else break
        }

        const parseCells = (rowStr: string): string[] => {
          let s = rowStr.trim()
          if (s.startsWith('|')) s = s.slice(1)
          if (s.endsWith('|')) s = s.slice(0, -1)
          const rawCells: string[] = []
          let buf = ''
          let inMath = false
          for (let k = 0; k < s.length; k++) {
            const ch = s[k]
            if (ch === '\\' && s[k + 1] === '|') {
              buf += '|'
              k++
              continue
            }
            if (ch === '$' && s[k - 1] !== '\\') {
              // Ignorar moneda literal como S/. 50 o $50 seguido de espacio si no hay cierre
              const nextCh = s[k + 1] || ''
              if (!inMath && /\s/.test(nextCh)) {
                buf += ch
                continue
              }
              inMath = !inMath
              buf += ch
              continue
            }
            // Preservar norma vectorial ||A|| fuera de $...$
            if (!inMath && ch === '|' && s[k + 1] === '|' && /[A-Za-z0-9(]/.test(s[k + 2] || '')) {
              const closeIdx = s.indexOf('||', k + 2)
              if (closeIdx !== -1 && !s.slice(k + 2, closeIdx).includes('\n')) {
                buf += s.slice(k, closeIdx + 2)
                k = closeIdx + 1
                continue
              }
            }
            if (!inMath && ch === '|') {
              rawCells.push(buf)
              buf = ''
              continue
            }
            buf += ch
          }
          rawCells.push(buf)
          const parsed = rawCells.map(cell => preserveMarkdownCellText(cell.trim()))
          while (parsed.length > 1 && parsed[parsed.length - 1] === '') {
            parsed.pop()
          }
          return parsed
        }

        if (tableLines.length >= 2) {
          const firstCells = parseCells(tableLines[0])
          const secondLine = tableLines[1].trim()
          const isSeparator = /^\|?[\s\-:|]+\|?$/.test(secondLine) && secondLine.includes('-')

          let headers: string[] = []
          let dataLines: string[] = []

          if (isSeparator) {
            headers = firstCells
            dataLines = tableLines.slice(2)
          } else {
            if (firstCells.some(h => /^(CONCEPTO|MONTO|DATO|DETALLE|N°|ITEM|DESCRIPCI[OÓ]N|COMPETENCIA|CAPACIDAD|DESEMPE[ÑN]O|CRITERIO|EVIDENCIA|INSTRUMENTO|ENFOQUE|MOMENTO|PROCESO|ACTIVIDAD|RECURSO|TIEMPO|NIVEL|ÁREA|GRADO|VALOR|ACTITUD)/i.test(cleanHeading(h)))) {
              headers = firstCells
              dataLines = tableLines.slice(1)
            } else {
              headers = []
              dataLines = tableLines
            }
          }

          const rawParsedRows = dataLines
            .filter(l => !(/^\|?[\s\-:|]+\|?$/.test(l.trim()) && l.includes('-')))
            .map(parseCells)
            .filter(r => r.some(c => c.length > 0))

          // Si hay encabezados definidos (>=2 cols), absorber celdas sobrantes ocasionales en la última columna para evitar columnas fantasma
          const rawRows = headers.length >= 2
            ? rawParsedRows.map(r => {
                if (r.length <= headers.length) return r
                const extra = r.slice(headers.length - 1).filter(Boolean).join(' · ')
                return [...r.slice(0, headers.length - 1), extra]
              })
            : rawParsedRows

          const maxCols = headers.length >= 2
            ? headers.length
            : Math.max(headers.length, ...rawRows.map(r => r.length), 1)
          const paddedHeaders = headers.length > 0
            ? [...headers, ...Array(Math.max(0, maxCols - headers.length)).fill('')]
            : []
          const rows = rawRows.map(r =>
            r.length < maxCols ? [...r, ...Array(maxCols - r.length).fill('')] : r
          )

          blocks.push({ kind: 'TABLE', headers: paddedHeaders, rows })
        } else if (tableLines.length === 1) {
          blocks.push({ kind: 'TABLE', headers: [], rows: [parseCells(tableLines[0])] })
        }
        break
      }

      case 'PLAIN':
      default: {
        const paraLines = [trimmed]
        i++
        while (i < rawLines.length) {
          const next = rawLines[i].trim()
          if (!next) break
          if (isClauseHeading(next)) break
          if (/^_{4,}/.test(next)) break
          const nKind = classifyLine(next)
          if (nKind === 'CHECKBOX' || nKind === 'BULLET') break
          if (nKind === 'PLAIN') {
            paraLines.push(next)
            i++
          } else break
        }
        const fullParaText = paraLines.join(' ')
        const cIdx = fullParaText.search(/(?:```chart\b|\bchart\s*\{)/i)
        if (cIdx !== -1) {
          const textBefore = fullParaText.slice(0, cIdx).trim()
          const chartPart = fullParaText.slice(cIdx)
          const balanced = extractBalancedJson(chartPart)
          if (balanced) {
            const svgFromChart = chartJsonToSvg(balanced.json)
            const textAfter = chartPart.slice(balanced.endIdx).trim()
            const cleanedText = cleanAllResidualCodeFences([textBefore, textAfter].filter(Boolean).join(' ').trim())
            if (cleanedText) {
              blocks.push({ kind: 'PLAIN', text: cleanedText })
            }
            if (svgFromChart) {
              blocks.push({ kind: 'SVG_GRAPHIC', svg: svgFromChart, title: 'Gráfico Estadístico' })
            }
            break
          }
        }
        blocks.push({ kind: 'PLAIN', text: cleanAllResidualCodeFences(fullParaText) })
        break
      }
    }
  }

  return blocks
}

// ─── MEMBRETE DE ESTUDIO JURÍDICO & REEMPLAZO DE PLACEHOLDERS ──────────────────
export interface LawFirmLetterhead {
  firmName?: string
  attorneyInfo?: string
  contactInfo?: string
  attorneyName?: string
  cal?: string
  colegiatura?: string
  sinoe?: string
  email?: string
  phone?: string
  address?: string
  educationalContext?: 'urbano' | 'rural_1' | 'rural_2'
  colegio?: string
  ugel?: string
  dre?: string
  docente?: string
  contexto?: string
  schoolLogo?: string
}

export function getSavedLetterhead(): LawFirmLetterhead | null {
  try {
    let userId: string | null = null
    const rawUser = localStorage.getItem('skull_user') || localStorage.getItem('user')
    if (rawUser) {
      try {
        const u = JSON.parse(rawUser)
        if (u?.id) userId = u.id
      } catch {}
    }
    const key = userId ? `skull_letterhead_${userId}` : 'skull_letterhead'
    const raw = userId ? localStorage.getItem(key) : localStorage.getItem('skull_letterhead')
    if (raw) {
      const parsed = JSON.parse(raw)
      if (
        parsed.firmName ||
        parsed.attorneyInfo ||
        parsed.contactInfo ||
        parsed.attorneyName ||
        parsed.cal ||
        parsed.sinoe ||
        parsed.educationalContext
      ) {
        return parsed
      }
    } else if (rawUser) {
      try {
        const u = JSON.parse(rawUser)
        if (u?.name || u?.school_name) {
          return {
            firmName: u.school_name || 'Institución Educativa',
            attorneyName: u.name || 'Profesor(a) de Aula',
            teacherName: u.name || 'Profesor(a) de Aula',
            schoolName: u.school_name || 'Institución Educativa',
          } as any
        }
      } catch {}
    }
  } catch {
    // ignore
  }
  return null
}

export function parseLetterheadDetails(letterhead?: LawFirmLetterhead | null): {
  firmName: string
  attorneyName: string
  cal: string
  sinoe: string
  email: string
  phone: string
  address: string
  educationalContext: 'urbano' | 'rural_1' | 'rural_2'
} {
  if (!letterhead) {
    return { firmName: '', attorneyName: '', cal: '', sinoe: '', email: '', phone: '', address: '', educationalContext: 'urbano' }
  }

  const rawCtx = (letterhead.educationalContext || letterhead.contexto || '').toLowerCase()
  let educationalContext: 'urbano' | 'rural_1' | 'rural_2' = 'urbano'
  if (rawCtx.includes('rural_2') || rawCtx.includes('rural 2') || rawCtx.includes('alternancia') || rawCtx.includes('crfa') || rawCtx.includes('multigrado') || rawCtx.includes('eib')) {
    educationalContext = 'rural_2'
  } else if (rawCtx.includes('rural_1') || rawCtx.includes('rural 1') || rawCtx.includes('periurbano') || rawCtx.includes('periferico') || rawCtx.includes('jer')) {
    educationalContext = 'rural_1'
  } else if (rawCtx.includes('rural')) {
    educationalContext = 'rural_2'
  }

  const res = {
    firmName: (letterhead.firmName || '').trim(),
    attorneyName: (letterhead.attorneyName || '').trim(),
    cal: (letterhead.cal || letterhead.colegiatura || '').trim(),
    sinoe: (letterhead.sinoe || '').trim(),
    email: (letterhead.email || '').trim(),
    phone: (letterhead.phone || '').trim(),
    address: (letterhead.address || '').trim(),
    educationalContext,
  }

  // 1. Extraer nombre y colegiatura de attorneyInfo si no están definidos explícitamente
  const att = (letterhead.attorneyInfo || '').trim()
  if (att) {
    if (!res.attorneyName) {
      const parts = att.split(/\s*[-—|]\s*|\s+(?:Reg\.?|C\.?A\.?L\.?|Colegiatura)\b/i)
      if (parts[0] && parts[0].trim()) {
        res.attorneyName = parts[0].trim()
      }
    }
    if (!res.cal) {
      const calMatch = att.match(/(?:Reg\.?\s*C\.?A\.?L\.?|C\.?A\.?L\.?|Colegiatura|Reg\.?)\s*(?:N°|N|#)?\s*[:.]?\s*([0-9A-Za-z-]+)/i)
        || att.match(/\bCAL\s*[:.]?\s*([0-9A-Za-z-]+)/i)
        || att.match(/\b([0-9]{4,6})\b/)
      if (calMatch) {
        res.cal = calMatch[1] || calMatch[0]
      }
    }
  }

  // 2. Extraer datos de contacto (SINOE, email, celular, dirección) si no están definidos explícitamente
  const contact = (letterhead.contactInfo || '').trim()
  if (contact) {
    if (!res.sinoe) {
      const sinoeMatch = contact.match(/(?:Casilla\s*(?:Electr[oó]nica)?\s*(?:SINOE)?|SINOE)\s*(?:N°|N|#)?\s*[:.]?\s*([0-9A-Za-z-]+)/i)
        || contact.match(/\bSINOE\s*[:.]?\s*([0-9A-Za-z-]+)/i)
      if (sinoeMatch) {
        res.sinoe = sinoeMatch[1]
      }
    }
    if (!res.email) {
      const emailMatch = contact.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)
      if (emailMatch) {
        res.email = emailMatch[0]
      }
    }
    if (!res.phone) {
      const phoneMatch = contact.match(/(?:Cel(?:ular)?|Tel(?:[eé]fono)?|Movil|Móvil)\.?\s*[:.]?\s*([0-9\s-]{7,15})/i)
        || contact.match(/\b(9\d{2}[\s.-]?\d{3}[\s.-]?\d{3})\b/)
      if (phoneMatch) {
        res.phone = phoneMatch[1].trim()
      }
    }
    if (!res.address) {
      const segments = contact.split(/[\n|]/).map(s => s.trim()).filter(Boolean)
      for (const seg of segments) {
        if (!/(?:Cel|SINOE|Casilla|@|Tel)/i.test(seg) && seg.length > 5) {
          res.address = seg
          break
        }
      }
    }
  }

  return res
}

export function replaceLetterheadPlaceholders(
  text: string,
  letterhead?: LawFirmLetterhead | null
): string {
  if (!text) return text
  const lhead = letterhead ?? getSavedLetterhead()
  if (!lhead) return text
  const p = parseLetterheadDetails(lhead)

  let res = text

  // 1. Nombre del Docente / Especialista / Abogado
  if (p.attorneyName) {
    res = res.replace(
      /\[\s*(?:NOMBRE\s+(?:COMPLETO\s+)?(?:DEL\s+)?(?:DOCENTE|PROFESOR|ESPECIALISTA|ABOGADO(?:\s+(?:DEFENSOR|PATROCINANTE|QUE\s+SUSCRIBE))?)|NOMBRE\s+DEL\s+(?:DOCENTE|ABOGADO)\s*\/\s*ESTUDIO|DOCENTE|PROFESOR|ESPECIALISTA|ABOGADO\s+(?:DEFENSOR|PATROCINANTE)|ABOGADO)\s*\]/gi,
      p.attorneyName
    )
  }

  // 2. DRE / UGEL / Colegiatura
  if (p.cal) {
    res = res.replace(
      /\[\s*(?:DRE(?:\s*\/|\s+Y\s+)?UGEL|UGEL|DRE|REGISTRO\s+CAL(?:\s*N°)?|REGISTRO\s+C\.?A\.?L\.?|CAL\s*N°|CAL|COLEGIATURA|N°\s+DE\s+COLEGIATURA|N°\s+COLEGIATURA|REGISTRO\s+DE\s+COLEGIATURA)\s*\]/gi,
      p.cal
    )
  }

  // 3. Grado y Sección / Casilla SINOE
  if (p.sinoe) {
    res = res.replace(
      /\[\s*(?:GRADO(?:\s*Y|\s*\/\s*)?SECCI[OÓ]N|GRADO|SECCI[OÓ]N|SECCION|NIVEL\s*(?:Y\s*GRADO)?|CASILLA\s+SINOE(?:\s*N°)?|CASILLA\s+ELECTR[OÓ]NICA\s+SINOE|CASILLA\s+ELECTR[OÓ]NICA|CASILLA\s+ELECTRONICA|CASILLA|SINOE)\s*\]/gi,
      p.sinoe
    )
  }

  // 4. Correo electrónico procesal
  if (p.email) {
    res = res.replace(
      /\[\s*(?:CORREO\s+ELECTR[OÓ]NICO\s+PROCESAL|CORREO\s+ELECTRONICO\s+PROCESAL|CORREO\s+ELECTR[OÓ]NICO|CORREO\s+ELECTRONICO|CORREO|EMAIL)\s*\]/gi,
      p.email
    )
  }

  // 5. Teléfono / Celular
  if (p.phone) {
    res = res.replace(
      /\[\s*(?:TEL[EÉ]FONO\s+DE\s+CONTACTO|TELEFONO\s+DE\s+CONTACTO|N[UÚ]MERO\s+DE\s+CONTACTO|NUMERO\s+DE\s+CONTACTO|TEL[EÉ]FONO|TELEFONO|CELULAR|NUMERO|N[UÚ]MERO)\s*\]/gi,
      p.phone
    )
  }

  // 6. Domicilio Procesal / Dirección del Estudio
  if (p.address) {
    res = res.replace(
      /\[\s*(?:DIRECCI[OÓ]N\s+(?:DEL\s+ESTUDIO(?:\s+JUR[IÍ]DICO)?|PROCESAL)|DIRECCION\s+(?:DEL\s+ESTUDIO(?:\s+JURIDICO)?|PROCESAL)|DOMICILIO\s+(?:DEL\s+ESTUDIO(?:\s+JUR[IÍ]DICO)?|PROCESAL)(?:\s*\/\s*ESTUDIO)?|DIRECCI[OÓ]N\s+COMPLETA|DIRECCION\s+COMPLETA|DOMICILIO\s+LEGAL|DIRECCI[OÓ]N\s+LEGAL)\s*\]/gi,
      p.address
    )
  }

  // 7. Nombre del Estudio / Institución Educativa
  if (p.firmName) {
    res = res.replace(
      /\[\s*(?:NOMBRE\s+DEL\s+ESTUDIO(?:\s+JUR[IÍ]DICO)?|ESTUDIO\s+JUR[IÍ]DICO|ESTUDIO\s+JURIDICO|RAZ[OÓ]N\s+SOCIAL|RAZON\s+SOCIAL|INSTITUCI[OÓ]N\s+EDUCATIVA|INSTITUCION\s+EDUCATIVA|NOMBRE\s+DE\s+LA\s+I\.?E\.?|I\.?E\.?)\s*\]/gi,
      p.firmName
    )
  }

  // 7.1 Reemplazo pedagógico: Nombre del Docente
  if (p.attorneyName) {
    res = res.replace(
      /\[\s*(?:NOMBRE\s+DEL\s+DOCENTE|DOCENTE(?:\s+RESPONSABLE)?|PROFESOR(?:A)?|DOCENTE)\s*\]/gi,
      p.attorneyName
    )
  }

  // 7.2 Reemplazo pedagógico: DRE / UGEL
  if (p.cal) {
    res = res.replace(
      /\[\s*(?:DRE\s*\/\s*UGEL|DRE|UGEL)\s*\]/gi,
      p.cal
    )
  }

  // 7.3 Reemplazo pedagógico: Director(a)
  if (p.sinoe) {
    res = res.replace(
      /\[\s*(?:DIRECTOR(?:A)?(?:\s+DE\s+LA\s+I\.?E\.?)?|DIRECTOR\(A\))\s*\]/gi,
      p.sinoe
    )
  }

  // 7.4 Reemplazo pedagógico: Nivel / Grado y Sección
  if (p.address) {
    res = res.replace(
      /\[\s*(?:NIVEL\s*\/\s*GRADO\s+Y\s+SECCI[OÓ]N|GRADO\s+Y\s+SECCI[OÓ]N|GRADO|SECCI[OÓ]N)\s*\]/gi,
      p.address
    )
  }

  // 7.5 Reemplazo pedagógico: Área Curricular
  if (p.email) {
    res = res.replace(
      /\[\s*(?:[AÁ]REA\s+CURRICULAR|AREA\s+CURRICULAR|[AÁ]REA|AREA)\s*\]/gi,
      p.email
    )
  }

  // 8. Casilla Física (asigna número SINOE o valor registrado)
  if (p.sinoe) {
    res = res.replace(/\[\s*(?:CASILLA\s+F[IÍ]SICA(?:\s*N°)?|CASILLA\s+FISICA)\s*\]/gi, p.sinoe)
  }

  // 9. Año actual (ej. N° 01-[AÑO ACTUAL])
  const now = new Date()
  res = res.replace(/\[\s*(?:A[ÑN]O\s+ACTUAL|A[ÑN]O)\s*\]/gi, `${now.getFullYear()}`)

  // 10. Fecha procesal (sustituye [fecha completa] o [FECHA] por fecha actual en español)
  const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre']
  const formattedDate = `${now.getDate()} de ${months[now.getMonth()]} de ${now.getFullYear()}`
  res = res.replace(/\[\s*(?:FECHA\s+COMPLETA|FECHA\s+ACTUAL|FECHA)\s*\]/gi, formattedDate)

  return res
}

// ─── GENERADOR DE CUERPO HTML PARA PREVIEW EN CHAT Y MODALES ───────────────────
export function renderDocHtmlBody(content: string, letterhead?: LawFirmLetterhead | null): string {
  const cleanContent = sanitizeTerminalBoxChars(replaceLetterheadPlaceholders(content, letterhead))
  const blocks = parseDocumentBlocks(cleanContent)
  const htmlParts: string[] = []

  for (const block of blocks) {
    switch (block.kind) {
      case 'MAIN_TITLE': {
        const isAnexo = isAnexoHeading(block.text)
        htmlParts.push(`<h1 class="doc-title ${isAnexo ? 'doc-page-break' : ''}">${parseInlineMarkdownToHtml(block.text)}</h1>`)
        break
      }

      case 'AUTHORITY':
        for (const l of block.lines) {
          const isSub = l.trim().startsWith('(')
          htmlParts.push(`<div class="doc-authority" style="${isSub ? 'font-weight:normal;font-style:italic;margin-top:-6px;' : ''}">${parseInlineMarkdownToHtml(l)}</div>`)
        }
        break

      case 'SUMILLA':
        htmlParts.push(`<div class="doc-sumilla-box">`)
        for (const l of block.lines) {
          htmlParts.push(`<div class="doc-sumilla">${parseInlineMarkdownToHtml(l)}</div>`)
        }
        htmlParts.push(`</div>`)
        break

      case 'CLAUSE':
        htmlParts.push(`<div class="doc-clause">${parseInlineMarkdownToHtml(block.text)}</div>`)
        break

      case 'SECTION': {
        const isAnexo = isAnexoHeading(block.text)
        htmlParts.push(`<h2 class="doc-section ${isAnexo ? 'doc-page-break' : ''}">${parseInlineMarkdownToHtml(block.text)}</h2>`)
        for (const sl of block.sublines) {
          htmlParts.push(`<p class="doc-paragraph">${parseInlineMarkdownToHtml(sl)}</p>`)
        }
        break
      }

      case 'BULLET':
        for (const item of block.items) {
          htmlParts.push(`<div class="doc-bullet"><span class="doc-bullet-dot">•</span><span>${parseInlineMarkdownToHtml(item)}</span></div>`)
        }
        break

      case 'CHECKBOX_LIST':
        for (const item of block.items) {
          htmlParts.push(`<div class="doc-checkbox" style="margin-left:16pt;margin-bottom:4pt;display:flex;align-items:flex-start;gap:6px;font-family:Arial,sans-serif;font-size:10.5pt;color:#1e293b;"><span>${parseInlineMarkdownToHtml(item)}</span></div>`)
        }
        break

      case 'FIELD':
        for (const f of block.lines) {
          htmlParts.push(`<div class="doc-field">${parseInlineMarkdownToHtml(f)}</div>`)
        }
        break

      case 'RULE':
        htmlParts.push(`<hr style="border:none;border-top:1px solid #cbd5e1;margin:10pt 0;" />`)
        break

      case 'SEPARATOR':
        htmlParts.push(`<div class="doc-sig-line">_______________________________</div>`)
        break

      case 'SIGNATURE_LABEL':
        for (const sl of block.lines) {
          htmlParts.push(`<div class="doc-sig-field">${parseInlineMarkdownToHtml(sl)}</div>`)
        }
        break

      case 'DOUBLE_SIGNATURE':
        htmlParts.push(`
          <div class="doc-sig-grid">
            <div class="doc-sig-col">
              <div class="doc-sig-line">${parseInlineMarkdownToHtml(block.data.left.line || '_________________________________')}</div>
              ${block.data.left.role ? `<div class="doc-sig-role">${parseInlineMarkdownToHtml(block.data.left.role)}</div>` : ''}
              ${block.data.left.name ? `<div class="doc-sig-name">${parseInlineMarkdownToHtml(block.data.left.name)}</div>` : ''}
              ${block.data.left.docId ? `<div class="doc-sig-id">${parseInlineMarkdownToHtml(block.data.left.docId)}</div>` : ''}
              ${block.data.left.extra ? `<div class="doc-sig-extra">${parseInlineMarkdownToHtml(block.data.left.extra)}</div>` : ''}
            </div>
            <div class="doc-sig-col">
              <div class="doc-sig-line">${parseInlineMarkdownToHtml(block.data.right.line || '_________________________________')}</div>
              ${block.data.right.role ? `<div class="doc-sig-role">${parseInlineMarkdownToHtml(block.data.right.role)}</div>` : ''}
              ${block.data.right.name ? `<div class="doc-sig-name">${parseInlineMarkdownToHtml(block.data.right.name)}</div>` : ''}
              ${block.data.right.docId ? `<div class="doc-sig-id">${parseInlineMarkdownToHtml(block.data.right.docId)}</div>` : ''}
              ${block.data.right.extra ? `<div class="doc-sig-extra">${parseInlineMarkdownToHtml(block.data.right.extra)}</div>` : ''}
            </div>
          </div>
        `)
        break

      case 'TABLE': {
        htmlParts.push('<div class="doc-table-container"><table class="doc-table">')
        if (block.headers.length > 0) {
          htmlParts.push('<thead><tr>')
          for (const h of block.headers) {
            htmlParts.push(`<th>${parseInlineMarkdownToHtml(h)}</th>`)
          }
          htmlParts.push('</tr></thead>')
        }
        htmlParts.push('<tbody>')
        for (const row of block.rows) {
          const isTotal = row.some(cell => /TOTAL/i.test(cell))
          htmlParts.push(`<tr class="${isTotal ? 'doc-table-total-row' : ''}">`)
          row.forEach((cell, cellIdx) => {
            const isMoney = /^(?:S\/?\.?|\$)\s*[\d,.]+|\b[\d,.]+\s*soles\b/i.test(cell)
            const isHeaderCol = block.headers.length === 2 && cellIdx === 0 && !/^(?:CONCEPTO|N°|ITEM)/i.test(block.headers[0])
            const alignClass = isMoney ? 'text-right' : (isHeaderCol ? 'font-bold bg-gray' : '')
            htmlParts.push(`<td class="${alignClass}">${parseInlineMarkdownToHtml(cell)}</td>`)
          })
          htmlParts.push('</tr>')
        }
        htmlParts.push('</tbody></table></div>')
        break
      }

      case 'NUMBERED_ITEM':
        htmlParts.push(`<p class="doc-paragraph doc-numbered-item">${parseInlineMarkdownToHtml(block.text)}</p>`)
        break

      case 'IMAGE':
        htmlParts.push(`
          <div class="doc-image-wrapper" style="text-align:center; margin:14pt 0; page-break-inside:avoid;">
            <img src="${resolveAssetUrl(block.url)}" alt="${block.alt}" style="max-width:85%; max-height:260pt; border-radius:4pt; border:1px solid #e2e8f0; display:inline-block;" />
            ${block.alt ? `<div style="font-size:9pt; color:#64748b; font-style:italic; margin-top:4pt;">${parseInlineMarkdownToHtml(block.alt)}</div>` : ''}
          </div>
        `)
        break

      case 'SVG_GRAPHIC':
        htmlParts.push(`
          <div class="doc-svg-wrapper" style="text-align:center; margin:16pt auto; max-width:85%; page-break-inside:avoid;">
            <div style="background:#ffffff; border:1px solid #cbd5e1; border-radius:6pt; padding:10pt; display:inline-block; max-width:100%;">
              ${block.svg}
            </div>
            ${block.title ? `<div style="font-size:9.5pt; color:#475569; font-weight:bold; margin-top:4pt;">${parseInlineMarkdownToHtml(block.title)}</div>` : ''}
          </div>
        `)
        break

      case 'PLAIN': {
        const isAnexo = isAnexoHeading(block.text)
        if (isAnexo) {
          htmlParts.push(`<h2 class="doc-section doc-page-break" style="text-align:center;">${parseInlineMarkdownToHtml(block.text)}</h2>`)
          break
        }
        htmlParts.push(`<p class="doc-paragraph">${parseInlineMarkdownToHtml(block.text)}</p>`)
        break
      }
    }
  }

  return htmlParts.join('\n')
}

// ─── HOJA CSS COMPLETA PARA IMPRESIÓN / PDF ────────────────────────────────────
function buildDocCSS(fmt: Required<DocFormatOptions>): string {
  return `
    /* ── Tablas procesales oficiales ── */
    .doc-table-container {
      width: 100%;
      margin: 12pt 0;
      page-break-inside: avoid;
    }
    .doc-table {
      width: 100%;
      border-collapse: collapse;
      font-family: ${fmt.fontFamilyCss};
      font-size: 11pt;
      line-height: 1.35;
    }
    .doc-table th, .doc-table td {
      border: 0.5pt solid #CBD5E1;
      padding: 5pt 8pt;
      vertical-align: top;
    }
    .doc-table th {
      background-color: #EBF3FA;
      color: #0F172A;
      font-weight: bold;
      text-align: left;
    }
    .doc-table tr.doc-table-total-row td {
      background-color: #EBF3FA;
      font-weight: bold;
      text-transform: uppercase;
    }
    .doc-table td.bg-gray {
      background-color: #F8FAFC;
      font-weight: bold;
    }
    .doc-table td.text-right {
      text-align: right;
    }

    @page {
      size: A4 portrait;
      margin: ${fmt.marginTopCm}cm ${fmt.marginRightCm}cm ${fmt.marginBottomCm}cm ${fmt.marginLeftCm}cm;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: ${fmt.fontFamilyCss};
      font-size: ${fmt.fontSizePt}pt;
      line-height: ${fmt.lineHeight};
      color: #111;
      background: #fff;
      padding: ${fmt.marginTopCm}cm ${fmt.marginRightCm}cm ${fmt.marginBottomCm}cm ${fmt.marginLeftCm}cm;
      max-width: 21cm;
      margin: 0 auto;
      text-rendering: optimizeLegibility;
    }
    /* ── Título principal centrado ── */
    .doc-title {
      font-size: 13.5pt;
      font-weight: bold;
      text-align: center;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin: 18pt 0 14pt;
      page-break-after: avoid;
    }
    /* ── Destinatario / Autoridad ── */
    .doc-authority {
      font-weight: bold;
      margin: 0 0 6pt;
      line-height: 1.4;
      page-break-after: avoid;
    }
    /* ── Sumilla / Expediente / Carátula Judicial y Fiscal ── */
    .doc-sumilla-box {
      margin: 0 0 16pt auto;
      max-width: 65%;
      text-align: right;
    }
    .doc-sumilla {
      font-weight: bold;
      margin: 0 0 3.5pt;
      line-height: 1.35;
      text-align: right;
      font-size: 10.5pt;
    }
    /* ── Cláusulas de contratos (PRIMERA.-, SEGUNDA.-, etc.) ── */
    .doc-clause {
      font-size: ${fmt.fontSizePt}pt;
      font-weight: bold;
      text-transform: uppercase;
      margin: 16pt 0 6pt;
      letter-spacing: 0.3px;
      page-break-after: avoid;
    }
    /* ── Secciones (I. II. PRIMERO: etc.) ── */
    .doc-section {
      font-size: ${fmt.fontSizePt}pt;
      font-weight: bold;
      text-transform: uppercase;
      margin: 14pt 0 6pt;
      page-break-after: avoid;
    }
    /* ── Párrafo legal justificado ── */
    .doc-paragraph {
      text-align: justify;
      text-justify: inter-word;
      margin: 0 0 8pt;
      line-height: ${fmt.lineHeight};
      orphans: 3;
      widows: 3;
      page-break-inside: avoid;
    }
    /* ── Campos de datos (Nombre: / DNI:) ── */
    .doc-field {
      margin: 2pt 0 2pt 18pt;
      line-height: 1.4;
    }
    /* ── Viñetas ── */
    .doc-bullet {
      display: flex;
      align-items: flex-start;
      gap: 7px;
      margin: 3pt 0 3pt 14pt;
      text-align: justify;
      line-height: ${fmt.lineHeight};
    }
    .doc-bullet-dot {
      font-weight: bold;
      flex-shrink: 0;
      margin-top: 1px;
    }
    /* ── Línea de firma individual ── */
    .doc-sig-line {
      text-align: center;
      margin: 36pt 0 3pt;
      letter-spacing: 1px;
    }
    /* ── Etiquetas de firma individual ── */
    .doc-sig-field {
      text-align: center;
      font-weight: bold;
      margin: 2pt 0;
      line-height: 1.4;
    }
    /* ── Firmas dobles en paralelo (Arrendador / Arrendatario) ── */
    .doc-sig-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      column-gap: 36px;
      row-gap: 6px;
      margin-top: 48pt;
      margin-bottom: 24pt;
      text-align: center;
      page-break-inside: avoid;
    }
    .doc-sig-col {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
    }
    .doc-sig-grid .doc-sig-line {
      margin: 0 0 6pt;
      letter-spacing: 1px;
      color: #333;
    }
    .doc-sig-grid .doc-sig-role {
      font-weight: bold;
      text-transform: uppercase;
      font-size: 10.5pt;
      margin-bottom: 3pt;
      color: #111;
    }
    .doc-sig-grid .doc-sig-name {
      font-size: 10.5pt;
      margin-bottom: 2pt;
      color: #222;
    }
    .doc-sig-grid .doc-sig-id {
      font-size: 9.5pt;
      color: #444;
    }
    .doc-sig-grid .doc-sig-extra {
      font-size: 9pt;
      font-style: italic;
      color: #666;
      margin-top: 2pt;
    }
    /* ── Inline ── */
    strong, b { font-weight: bold; }
    em, i { font-style: italic; }
    code { font-family: Consolas, monospace; font-size: 10pt; background: #f4f4f4; padding: 1px 4px; border-radius: 2px; }
    /* ── Salto de página para Anexos y Fichas ── */
    .doc-page-break {
      page-break-before: always !important;
      break-before: page !important;
      margin-top: 24pt !important;
    }
    @media print {
      .doc-page-break {
        page-break-before: always !important;
        break-before: page !important;
      }
    }
    /* ── Botón de impresión ── */
    .no-print { margin: 14px auto 24px; text-align: center; }
    .btn-print {
      display: inline-flex; align-items: center; gap: 8px;
      padding: 11px 28px; background: #0284c7; color: #ffffff;
      border: none; border-radius: 8px; font-size: 13px;
      font-weight: 700; cursor: pointer; font-family: Arial, sans-serif;
      box-shadow: 0 3px 12px rgba(2,132,199,0.35);
    }
    .btn-print:hover { background: #0369a1; }
    @media print {
      body { padding: 0 !important; margin: 0 !important; max-width: 100% !important; }
      .no-print { display: none !important; }
      .doc-paragraph { page-break-inside: auto; }
      .doc-sig-grid { page-break-inside: avoid; }
    }
    ${fmt.ecoMode ? `
    /* ── MODO IMPRESIÓN AHORRO DE TINTA (Líneas 1px puras, sin fondos ni tintas que gasten tóner) ── */
    @media print, all {
      body, .doc-container { background: #ffffff !important; color: #000000 !important; }
      .doc-table th, .doc-table td { border: 1px solid #000000 !important; background: transparent !important; color: #000000 !important; }
      .doc-table th { background-color: #f8fafc !important; font-weight: bold !important; color: #000000 !important; }
      h1, h2, h3, h4, h5, strong, b { color: #000000 !important; }
      .doc-banner { background: #ffffff !important; border: 1.5px solid #000000 !important; color: #000000 !important; }
      .doc-banner-title { color: #000000 !important; }
      .doc-banner-subtitle { color: #222222 !important; }
      .doc-callout { background: #ffffff !important; border-left: 3px solid #000000 !important; color: #000000 !important; }
    }
    ` : ''}
  `
}

// ─── CONSTRUCTOR HTML OFICIAL PARA IMPRESIÓN Y PDF ────────────────────────────
export function buildPrintHTML(
  title: string,
  content: string,
  options?: DocFormatOptions
): string {
  const fmt = { ...DEFAULT_LEGAL_FORMAT, ...options } as Required<DocFormatOptions>
  const eduMeta = getActiveEducationalLetterhead(content, title, options?.areaOverride)
  const letterhead = getSavedLetterhead()
  if (letterhead?.firmName) eduMeta.schoolName = letterhead.firmName
  if (letterhead?.attorneyName) eduMeta.teacherName = letterhead.attorneyName

  const cleanContent = sanitizeTerminalBoxChars(replaceLetterheadPlaceholders(content, letterhead))
  const bodyHtml = renderDocHtmlBody(cleanContent, letterhead)
  const css = buildDocCSS(fmt)

  const letterheadHtml = fmt.ecoMode
    ? `
    <div style="border-bottom: 2px solid #000000; padding-bottom: 6px; margin-bottom: 14pt; display: flex; justify-content: space-between; align-items: flex-end;">
      <div>
        <div style="font-size: 13pt; font-weight: bold; letter-spacing: 0.5px; text-transform: uppercase; color: #000000;">${parseInlineMarkdownToHtml(eduMeta.schoolName)}</div>
        <div style="font-size: 9pt; color: #111111; margin-top: 2px;">${parseInlineMarkdownToHtml(eduMeta.area)} · ${parseInlineMarkdownToHtml(eduMeta.grade)} · Docente: ${parseInlineMarkdownToHtml(eduMeta.teacherName)}</div>
      </div>
      <div style="font-size: 8.5pt; color: #333333; text-align: right; line-height: 1.35;">
        Año Lectivo: ${eduMeta.year}<br>MINEDU / CNEB Perú · <strong>(Ahorro de Tinta)</strong>
      </div>
    </div>`
    : `
    <div style="border-bottom: 2px solid #0284c7; padding-bottom: 8px; margin-bottom: 16pt; display: flex; justify-content: space-between; align-items: flex-end;">
      <div>
        <div style="font-size: 13pt; font-weight: bold; letter-spacing: 0.5px; text-transform: uppercase; color: #0f172a;">${parseInlineMarkdownToHtml(eduMeta.schoolName)}</div>
        <div style="font-size: 9pt; color: #475569; margin-top: 2px;">${parseInlineMarkdownToHtml(eduMeta.area)} · ${parseInlineMarkdownToHtml(eduMeta.grade)} · Docente: ${parseInlineMarkdownToHtml(eduMeta.teacherName)}</div>
      </div>
      <div style="font-size: 8.5pt; color: #64748b; text-align: right; line-height: 1.35;">
        Año Lectivo: ${eduMeta.year}<br>MINEDU / CNEB Perú
      </div>
    </div>`

  const safeTitle = (title || 'Documento Pedagógico Oficial')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>${safeTitle}</title>
<style>${css}</style>
</head>
<body>
<div class="no-print">
  <button class="btn-print" onclick="window.print()" style="display:inline-flex;align-items:center;gap:6px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg><span>Imprimir / Guardar como PDF Oficial</span></button>
</div>
<div class="doc-container">
${letterheadHtml}
${bodyHtml}
<div style="margin-top: 24pt; padding-top: 8px; border-top: 1px dashed #cbd5e1; font-size: 8pt; color: #64748b; text-align: center; line-height: 1.4;">
  Documento estructurado bajo Currículo Nacional CNEB y RVM N° 094-2020 · <strong>Docentia IA Pedagógica</strong> (docentia.pe)
</div>
</div>
</body>
</html>`
}


// ─── HELPER DE ENTORNO EDUCATIVO ACTIVO (AULAS Y DOCENTE) ────────────────────
function mapSlugToCurricularArea(rawSlug: string): string | null {
  const s = (rawSlug || '').toLowerCase()
  if (!s) return null
  if (s.includes('mateo') || s.includes('matematica')) return 'Matemática'
  if (s.includes('carmen') || s.includes('comunicacion')) return 'Comunicación'
  if (s.includes('diego') || s.includes('ciencia')) return 'Ciencia y Tecnología'
  if (s.includes('rosa') || s.includes('social')) return 'Ciencias Sociales'
  if (s.includes('carlos') || s.includes('ept')) return 'Educación para el Trabajo (EPT)'
  if (s.includes('lucia') || s.includes('primaria')) return 'Educación Primaria'
  if (s.includes('patricia') || s.includes('evaluacion')) return 'Evaluación Formativa'
  if (s.includes('andres') || s.includes('tutoria')) return 'Tutoría y Orientación'
  return null
}

function detectCurricularAreaFromText(probeText: string): string | null {
  const sample = (probeText || '').slice(0, 2600)
  if (!sample) return null
  if (
    /\b(?:VECTORES?|VECTORIAL|MATEM[AÁ]TIC[AO]S?|GEOMETR[IÍ]A|TRIGONOMETR[IÍ]A|[AÁ]LGEBRA|ARITM[EÉ]TICA|ECUACI[OÓ]N(?:ES)?|POLINOMIOS?|FRACCI[OÓ]N(?:ES)?|PIT[AÁ]GORAS|PRODUCTO\s+ESCALAR|M[OÓ]DULO\s+DE\s+UN\s+VECTOR|COMPONENTE\s+HORIZONTAL|RESUELVE\s+PROBLEMAS\s+DE\s+CANTIDAD)\b/i.test(
      sample
    )
  ) {
    return 'Matemática'
  }
  if (
    /\b(?:CIENCIA\s+Y\s+TECNOLOG[IÍ]A|BIOLOG[IÍ]A|QU[IÍ]MICA|ECOLOG[IÍ]A|C[EÉ]LULA|INDAGA\s+MEDIANTE\s+M[EÉ]TODOS\s+CIENT[IÍ]FICOS)\b/i.test(
      sample
    )
  ) {
    return 'Ciencia y Tecnología'
  }
  if (/\b(?:DPCC|DESARROLLO\s+PERSONAL|CIUDADAN[IÍ]A\s+Y\s+C[IÍ]VICA|CONSTRUYE\s+SU\s+IDENTIDAD|CONVIVE\s+Y\s+PARTICIPA)\b/i.test(sample)) {
    return 'Desarrollo Personal, Ciudadanía y Cívica (DPCC)'
  }
  if (/\b(?:CIENCIAS\s+SOCIALES|HISTORIA|GEOGRAF[IÍ]A|ECONOM[IÍ]A|CONSTRUYE\s+INTERPRETACIONES\s+HIST[OÓ]RICAS)\b/i.test(sample)) {
    return 'Ciencias Sociales'
  }
  if (/\b(?:EDUCACI[OÓ]N\s+PARA\s+EL\s+TRABAJO|EMPRENDIMIENTO|DESIGN\s+THINKING)\b/i.test(sample)) {
    return 'Educación para el Trabajo (EPT)'
  }
  if (
    /\b(?:COMPRENSI[OÓ]N\s+LECTORA|COMUNICACI[OÓ]N|GRAM[AÁ]TICA|LITERATURA|ORTOGRAF[IÍ]A|RAZONAMIENTO\s+VERBAL|LEE\s+DIVERSOS\s+TIPOS\s+DE\s+TEXTOS|ESCRIBE\s+DIVERSOS\s+TIPOS\s+DE\s+TEXTOS)\b/i.test(
      sample
    )
  ) {
    return 'Comunicación'
  }
  return null
}

export function getActiveEducationalLetterhead(
  content?: string,
  titleHint?: string,
  areaOverride?: string
): {
  schoolName: string
  gradeSection: string
  grade: string
  teacherName: string
  area: string
  year: string
  schoolLogo?: string
} {
  let detectedArea = ''

  // 1. Área declarada explícitamente dentro del documento (texto o fila de tabla Markdown)
  if (content) {
    const areaMatch =
      content.match(/^\s*\|?\s*\*{0,2}[ÁA]rea(?:\s+Curricular)?\*{0,2}\s*(?::|\|\s*)\s*([^\r\n|]+)/im) ||
      content.match(/[ÁA]rea(?:\s+Curricular)?\s*:\s*([^\r\n|]+)/i)
    if (areaMatch && areaMatch[1]) {
      const cleanA = cleanCellText(areaMatch[1]).replace(/[:|]+$/g, '').trim()
      if (cleanA && cleanA.length <= 60 && !/[{}_]/.test(cleanA)) {
        detectedArea = cleanA
      }
    }
  }

  // 2. Evidencia temática en título + encabezado/enunciados iniciales (antes que ruta genérica)
  if (!detectedArea) {
    const contentProbe = `${titleHint || ''} ${content || ''}`
    const fromText = detectCurricularAreaFromText(contentProbe)
    if (fromText) detectedArea = fromText
  }

  // 3. Skill activo explícito pasado desde la UI (ej. Chat -> activeSkill.name)
  if (!detectedArea && areaOverride && areaOverride.trim() && !areaOverride.includes('{')) {
    detectedArea = areaOverride.trim()
  }

  // 4. Ruta actual o último skill persistido en localStorage
  if (!detectedArea && typeof window !== 'undefined') {
    const fromPath = mapSlugToCurricularArea(window.location.pathname)
    if (fromPath) detectedArea = fromPath
  }
  if (!detectedArea && typeof localStorage !== 'undefined') {
    try {
      const fromStorage = mapSlugToCurricularArea(localStorage.getItem('skull_active_skill_id') || '')
      if (fromStorage) detectedArea = fromStorage
    } catch {}
  }

  if (!detectedArea) detectedArea = 'Comunicación'

  let savedLogo: string | undefined = undefined
  if (typeof localStorage !== 'undefined') {
    savedLogo = localStorage.getItem('skull_school_logo') || undefined
    if (!savedLogo) {
      try {
        const rawLh = localStorage.getItem('skull_letterhead')
        if (rawLh) {
          const parsed = JSON.parse(rawLh)
          if (parsed?.schoolLogo) savedLogo = parsed.schoolLogo
        }
      } catch {}
    }
  }

  try {
    const rawUser = localStorage.getItem('skull_user') || localStorage.getItem('user')
    let userId: string | null = null
    let teacher = 'Profesor(a) de Aula'
    let userSchool = ''
    if (rawUser) {
      try {
        const u = JSON.parse(rawUser)
        if (u?.id) userId = u.id
        if (u?.name) teacher = u.name
        if (u?.school_name) userSchool = u.school_name
      } catch {}
    }

    const keyActive = userId ? `skull_active_classroom_id_${userId}` : 'skull_active_classroom_id'
    const keyClassrooms = userId ? `skull_classrooms_list_v2_${userId}` : 'skull_classrooms_list_v2'
    const keyLetterhead = userId ? `skull_letterhead_${userId}` : 'skull_letterhead'

    const rawActiveId = userId ? localStorage.getItem(keyActive) : localStorage.getItem('skull_active_classroom_id')
    const rawClassrooms = userId ? localStorage.getItem(keyClassrooms) : localStorage.getItem('skull_classrooms_list_v2')
    const rawLetterhead = userId ? localStorage.getItem(keyLetterhead) : localStorage.getItem('skull_letterhead')

    let lhSchool = ''
    let lhTeacher = ''
    if (rawLetterhead) {
      try {
        const lh = JSON.parse(rawLetterhead)
        if (lh.firmName || lh.schoolName) lhSchool = lh.firmName || lh.schoolName
        if (lh.attorneyName || lh.teacherName) lhTeacher = lh.attorneyName || lh.teacherName
      } catch {}
    }

    const effectiveTeacher = lhTeacher || teacher

    if (rawClassrooms && rawActiveId !== '__GENERAL__') {
      const list = JSON.parse(rawClassrooms)
      if (Array.isArray(list) && list.length > 0) {
        const active = list.find((c: any) => c && c.id === rawActiveId) || (!rawActiveId ? list[0] : null)
        if (active) {
          const effectiveSchool = active.schoolName || userSchool || lhSchool || 'Institución Educativa'
          return {
            schoolName: effectiveSchool,
            gradeSection: `${active.grade} "${active.section}" - ${String(active.level || 'Secundaria').toUpperCase()}`,
            grade: `${active.grade} "${active.section}" (${active.level === 'primaria' ? 'Primaria' : 'Secundaria'})`,
            teacherName: effectiveTeacher,
            area: detectedArea,
            year: '2026',
            schoolLogo: active.schoolLogo || savedLogo,
          }
        }
      }
    }

    return {
      schoolName: userSchool || lhSchool || 'Institución Educativa',
      gradeSection: 'EDUCACIÓN BÁSICA REGULAR',
      grade: 'EBR',
      teacherName: effectiveTeacher,
      area: detectedArea,
      year: '2026',
      schoolLogo: savedLogo,
    }
  } catch {}
  return {
    schoolName: 'Institución Educativa',
    gradeSection: 'EDUCACIÓN BÁSICA REGULAR',
    grade: 'EBR',
    teacherName: 'Profesor(a) de Aula',
    area: detectedArea,
    year: '2026',
    schoolLogo: savedLogo,
  }
}

export function isPracticeDoc(content: string, title?: string): boolean {
  if (!content) return false

  // 1. Si es explícitamente una Sesión de Aprendizaje, Unidad, Instrumento de Evaluación, Ficha Informativa o Actividad Lúdica, NUNCA tratar como práctica a 2 columnas
  const isCurricularOrInstrument =
    /(?:SESI[OÓ]N\s+DE\s+APRENDIZAJE|UNIDAD\s+(?:DID[AÁ]CTICA|DE\s+APRENDIZAJE)|EXPERIENCIA\s+DE\s+APRENDIZAJE|PROYECTO\s+DE\s+APRENDIZAJE|PLANIFICACI[OÓ]N\s+CURRICULAR)\b/i.test(content.slice(0, 1000)) ||
    /(?:INSTRUMENTO\s+DE\s+EVALUACI[OÓ]N|LISTA\s+DE\s+COTEJO|R[UÚ]BRICA|MATRIZ\s+DE\s+EVALUACI[OÓ]N|GU[IÍ]A\s+DE\s+OBSERVACI[OÓ]N|ESCALA\s+DE\s+VALORACI[OÓ]N|REGISTRO\s+AUXILIAR)\b/i.test(content.slice(0, 1000)) ||
    /(?:FICHA\s+INFORMATIVA|ACTIVIDAD\s+L[UÚ]DICA|PUPILETRAS|SOPA\s+DE\s+LETRAS|CRUCIGRAMA)\b/i.test(content.slice(0, 1000)) ||
    /(?:SESI[OÓ]N|UNIDAD|PROYECTO|INSTRUMENTO|LISTA\s+DE\s+COTEJO|R[UÚ]BRICA|COTEJO|GU[IÍ]A\s+DE\s+OBSERVACI[OÓ]N|ESCALA\s+DE\s+VALORACI[OÓ]N|FICHA\s+INFORMATIVA|PUPILETRAS|ACTIVIDAD\s+L[UÚ]DICA)\b/i.test(title || '') ||
    (/(?:DATOS\s+INFORMATIVOS|PROP[OÓ]SITOS\s+DE\s+APRENDIZAJE)\b/i.test(content) &&
     /(?:SECUENCIA\s+DID[AÁ]CTICA|MOMENTOS\s+DE\s+LA\s+SESI[OÓ]N|INICIO.*DESARROLLO.*CIERRE)\b/is.test(content)) ||
    (/(?:I\.\s*DATOS\s+INFORMATIVOS|II\.\s*PROP[OÓ]SITO|III\.\s*SECUENCIA)\b/i.test(content)) ||
    (/(?:CRITERIOS\s+DE\s+EVALUACI[OÓ]N|NIVEL\s+DE\s+LOGRO|ESCALA\s+DE\s+VALORACI[OÓ]N)\b/i.test(content) && /(?:AD\s*\|\s*A\s*\|\s*B\s*\|\s*C|S[IÍ]\s*\|\s*NO|NUNCA\s*\|\s*A\s+VECES)/i.test(content)) ||
    (/(?:AUTOEVALUACI[OÓ]N\s+FORMATIVA|MIS\s+APRENDIZAJES)\b/i.test(content) && /(?:LO\s+LOGR[EÉ]|ESTOY\s+EN\s+PROCESO)/i.test(content))

  if (isCurricularOrInstrument) {
    return false
  }

  // 2. Solo es Ficha de Ejercicios / Práctica Dirigida si el encabezado lo indica explícitamente o si es banco de preguntas/balotario
  const isExplicitPracticeHeader =
    /^(?:#+\s*)?(?:PR[AÁ]CTICA\s+DIRIGIDA|PR[AÁ]CTICA\s+CALIFICADA|BANCO\s+DE\s+PREGUNTAS|BALOTARIO|SIMULACRO)\b/im.test(content.slice(0, 600)) ||
    /^(?:#+\s*)?FICHA\s+(?:DIRIGIDA|CALIFICADA|DE\s+EJERCICIOS)\b/im.test(content.slice(0, 600)) ||
    /(?:PR[AÁ]CTICA\s+DIRIGIDA|BANCO\s+DE\s+PREGUNTAS|BALOTARIO|SIMULACRO)\b/i.test(title || '')

  const hasNumberedExercises = /^[0-9]{1,2}[.)]\s+/m.test(content)
  if (hasNumberedExercises && isExplicitPracticeHeader) {
    const parsed = parsePracticeContent(content)
    return parsed.exercises.length >= 2
  }

  return false
}

export interface PracticeExerciseItem {
  num: number
  statement: string
  diagram?: string | null
  svgGraphic?: string | null
  options: string[]
  pngBuffer?: Uint8Array
  pngDataUrl?: string
}

export function sanitizePedagogicalBlanks(text: string): string {
  if (!text) return ''
  // Preservar fórmulas LaTeX ($...$ / $$...$$) con matrices \\ sin convertirlas a líneas de respuesta
  const mathTokens: string[] = []
  const masked = text
    .replace(/\$\$[\s\S]+?\$\$/g, (m) => {
      mathTokens.push(m)
      return `__SKULL_EXPORT_MATH_${mathTokens.length - 1}__`
    })
    .replace(/(?<!\\)\$(?!\s)[^$\n]+?(?<!\s)\$/g, (m) => {
      mathTokens.push(m)
      return `__SKULL_EXPORT_MATH_${mathTokens.length - 1}__`
    })
  const normalized = masked
    .replace(/\\{2,}/g, '______')
    .replace(/\/{2,}/g, '______')
    .replace(/_{6,}/g, '______')
  return normalized.replace(/__SKULL_EXPORT_MATH_(\d+)__/g, (_, idx) => mathTokens[Number(idx)] ?? '')
}

export function parsePracticeContent(content: string): {
  title: string
  topic: string
  preContent: string[]
  exercises: PracticeExerciseItem[]
  answerKey: string
  postContent: string[]
} {
  const sanitized = sanitizePedagogicalBlanks(content)
  const lines = sanitized.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  const preContent: string[] = []
  const exercises: PracticeExerciseItem[] = []
  const postContent: string[] = []
  let answerKey = ''
  let title = 'FICHA DE APLICACIÓN'
  let topic = ''
  let inPostContent = false

  let currentEx: PracticeExerciseItem | null = null

  const postSectionHeadingRegex = /^(?:(?:[IVX]+\.\s*)?(?:FUNDAMENTACI[ÓO]N\s+TE[ÓO]RICA|MARCO\s+TE[ÓO]RICO|RESUMEN\s+TE[ÓO]RICO|S[ÍI]NTESIS\s+TE[ÓO]RICA|BASE\s+TE[ÓO]RICA|ANEXO(?:\s+\d+|\s*:|\s+[-—]|$)|TABLA\b|R[ÚU]BRICA(?:\s+DE|\s*:|$)|RUBRICA\b|LISTA\s+DE\s+COTEJO|INSTRUMENTO(?:\s+DE\s+EVALUACI[ÓO]N)?|CRITERIOS?\b|MATRIZ\b|SOLUCIONARIO\b|METACOGNICI[ÓO]N|AUTOEVALUACI[ÓO]N|RETO\s+EXTRA(?:\s*\([^)]*\))?|RECOMENDACIONES\s+PEDAG[ÓO]GICAS|ORIENTACIONES\s+PEDAG[ÓO]GICAS|INDICACIONES\s+PARA\s+EL\s+DOCENTE|PAUTAS\s+DE\s+CORRECCI[ÓO]N|CLAVE\s+DE\s+RESPUESTAS|RESPUESTAS\s+(?:MODELO|CORRECTAS)|ACTIVIDAD(?:ES)?\s+DE\s+EXTENSI[ÓO]N|TAREA\s+DOMICILIARIA|OBSERVACIONES\b|NOTA\s+PEDAG[ÓO]GICA|EXPORTACI[ÓO]N(?:\s+A\s+WORD)?|REFERENCIAS(?:\s+BIBLIOGR[ÁA]FICAS)?|BIBLIOGRAF[ÍI]A))\b/i
  const levelDividerRegex = /^(?:(?:[IVX]+\.\s*)?(?:EJERCICIOS\s+(?:PR[ÁA]CTICOS|DE\s+APLICACI[ÓO]N)(?:\s*\([^)]+\))?|PREGUNTAS\s+(?:DE\s+APLICACI[ÓO]N|PROPUESTAS)|NIVEL\s+(?:B[ÁA]SICO|INTERMEDIO|AVANZADO|PREUNIVERSITARIO|INICIAL|F[ÁA]CIL|MEDIO|DIF[ÍI]CIL|[IVX]+|\d+)(?:\s*[:\-–].*)?|BLOQUE\s+[IVX0-9]+(?:\s*[:\-–].*)?|PARTE\s+[IVX0-9]+(?:\s*[:\-–].*)?|SECCI[ÓO]N\s+[IVX0-9]+(?:\s*[:\-–].*)?|PROBLEMAS\s+(?:B[ÁA]SICOS|INTERMEDIOS|AVANZADOS|PROPUESTOS)))\s*:?$/i
  const isNonQuestionItem = (stmt: string): boolean => {
    const s = stmt.replace(/\*+/g, '').trim()
    return /^(?:Tiempo\s+estimado\s*:|Dificultad\s+progresiva\s*:|Para\s+estudiantes\s+con\s+dificultades\s*:|Instrumento\s+de\s+evaluaci[oó]n\s+sugerido\s*:|\(Respuestas\s+variables\b|Conectores\s+de\s+[A-ZÁÉÍÓÚÑ\s-]+\s*[:(])/i.test(s)
  }
  const flushTheoryItemsToPreContentIfNeeded = (headerProbe: string) => {
    if (
      /^(?:[IVX]+\.\s*)?(?:EJERCICIOS\s+(?:PR[ÁA]CTICOS|DE\s+APLICACI[ÓO]N)|PREGUNTAS\s+(?:DE\s+APLICACI[ÓO]N|PROPUESTAS))/i.test(headerProbe) &&
      exercises.length > 0 &&
      exercises.every((e) => e.options.length === 0)
    ) {
      for (const th of exercises) {
        preContent.push(`• ${th.statement}`)
      }
      exercises.length = 0
    }
  }

  const consumeAnswerKeyAt = (startIdx: number): number => {
    if (currentEx) {
      exercises.push(currentEx)
      currentEx = null
    }
    inPostContent = true

    const isAnswerContinuation = (rawNext: string): boolean => {
      if (!rawNext) return false
      if (/^(?:#{1,6}\s+|[-*_]{3,}|={3,}|\|)/.test(rawNext)) return false
      const plainNext = rawNext.replace(/\*+/g, '').trim()
      if (/^\d+[.)]\s+[A-ZÁÉÍÓÚÑ]{3,}:/.test(plainNext)) return false
      if (postSectionHeadingRegex.test(plainNext)) return false
      return /^(?:\d{1,2}\s*[-–:]\s*\S|\d{1,2}[.)]\s*[A-Ea-e](?:[\s|,;)]|$)|P?\d{1,2}\s*[-:]\s*)/i.test(plainNext)
    }

    const splitKeyFromTrailingSection = (s: string, minSearchPos = 0): { keyPart: string; postPart: string } => {
      const tail = s.slice(minSearchPos)
      const boundaryRel = tail.search(/\s+(?:#{1,6}\s+[^\s]|(?:---|===)\s*\S|\*{0,2}(?:FUNDAMENTACI[ÓO]N\s+TE[ÓO]RICA|MARCO\s+TE[ÓO]RICO|RESUMEN\s+TE[ÓO]RICO|ANEXO\b|R[ÚU]BRICA\b|LISTA\s+DE\s+COTEJO|NOTA\s+PEDAG[ÓO]GICA|SOLUCIONARIO\b))/i)
      if (boundaryRel !== -1) {
        const absIdx = minSearchPos + boundaryRel
        return {
          keyPart: s.slice(0, absIdx).trim(),
          postPart: s.slice(absIdx).replace(/^\s*(?:---+|===+)\s*/, '').trim(),
        }
      }
      return { keyPart: s.trim(), postPart: '' }
    }

    const firstRaw = lines[startIdx].trim()
    const cleanFirstLabel = firstRaw.replace(/^(?:#{1,6}\s*|\*{1,3}\s*)/, '').replace(/\*{1,3}/g, '').trim()
    const labelEnd = cleanFirstLabel.search(/CLAVE\s+DE\s+RESPUESTAS\b/i)
    const minSearch = labelEnd !== -1 ? labelEnd + 19 : 0
    const firstSplit = splitKeyFromTrailingSection(cleanFirstLabel, minSearch)
    const keyParts = [firstSplit.keyPart].filter(Boolean)

    if (firstSplit.postPart) {
      postContent.push(firstSplit.postPart)
      answerKey = keyParts.join(' ').replace(/\s{2,}/g, ' ').trim()
      return startIdx
    }

    let j = startIdx + 1
    while (j < lines.length) {
      const nxt = lines[j].trim()
      if (!nxt) {
        const peek = j + 1 < lines.length ? lines[j + 1].trim() : ''
        if (isAnswerContinuation(peek)) {
          j++
          continue
        }
        break
      }
      if (!isAnswerContinuation(nxt)) break
      const cleanedNxt = nxt.replace(/\*{1,3}/g, '').trim()
      const nxtSplit = splitKeyFromTrailingSection(cleanedNxt, 0)
      if (nxtSplit.keyPart) keyParts.push(nxtSplit.keyPart)
      if (nxtSplit.postPart) {
        postContent.push(nxtSplit.postPart)
        j++
        break
      }
      j++
    }

    answerKey = keyParts.join(' ').replace(/\s{2,}/g, ' ').trim()
    return j - 1
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) {
      if (inPostContent) postContent.push('')
      else if (!currentEx && exercises.length === 0 && preContent.length > 0 && preContent[preContent.length - 1] !== '') {
        preContent.push('')
      }
      continue
    }

    if (!inPostContent) {
      const cleanTopLine = line.replace(/^(?:#{1,6}\s*|\*{1,3}\s*)/, '').replace(/\*{1,3}\s*$/, '').trim()
      if (/^(?:PR[AÁ]CTICA|FICHA|EXAMEN|EVALUACI[OÓ]N|PRUEBA)\s+(?:DIRIGIDA|CALIFICADA|DE\s+APLICACI[OÓ]N|DE\s+TRABAJO|PEDAG[OÓ]GICA|ESCOLAR|DIAGN[OÓ]STICA|BIMESTRAL|TRIMESTRAL|ESCRITA)/i.test(cleanTopLine) ||
          /^(?:PR[AÁ]CTICA|FICHA|EXAMEN|EVALUACI[OÓ]N)\s*[:–—-]/i.test(cleanTopLine) ||
          /^ACTIVIDADES\s+DE\s+APRENDIZAJE/i.test(cleanTopLine)) {
        const parts = cleanTopLine.split(/\s*[:–—-]\s*/)
        title = parts[0].trim()
        if (parts[1]) topic = parts.slice(1).join(' - ').trim()
        continue
      }

      if (/^TEMA\s*:\s*(.*)$/i.test(cleanTopLine)) {
        const tm = cleanTopLine.match(/^TEMA\s*:\s*(.*)$/i)
        if (tm && tm[1]) topic = tm[1].trim()
        continue
      }

      if (/^(?:#{1,6}\s*|\*{1,3}\s*)?CLAVE\s+DE\s+RESPUESTAS\b/i.test(line)) {
        i = consumeAnswerKeyAt(i)
        continue
      }

      // Detección de corte: tablas, fundamentación teórica, anexos, notas pedagógicas o rúbricas después de ejercicios
      const cleanHeaderProbe = line.replace(/^#{1,6}\s*/, '').replace(/^[*_`]+|[*_`]+$/g, '').trim()
      const isLevelDividerHeader =
        /^(?:[-*_]{3,}|={3,})\s*$/.test(line) ||
        levelDividerRegex.test(cleanHeaderProbe)
      const isPostHeadingHeader =
        (/^#{1,6}\s+/.test(line) && !isLevelDividerHeader && exercises.length > 0) ||
        (exercises.length > 0 && (
          (/^(?:#{1,6}\s+|\*{2,3}|[A-ZÁÉÍÓÚÑ\s\d:.-]+$)/.test(line) &&
            cleanHeaderProbe.length <= 95 &&
            postSectionHeadingRegex.test(cleanHeaderProbe)) ||
          postSectionHeadingRegex.test(cleanHeaderProbe) && /^#{0,6}\s*/.test(line) && !/^\d+[.)]/.test(line) ||
          /(?:---\s*)?#+\s*(?:Nota\s+Pedagógica|Exportación\s+a\s+Word)/i.test(line) ||
          /^\|.*\|$/.test(line)
        ))

      if (isPostHeadingHeader) {
        if (currentEx) {
          exercises.push(currentEx)
          currentEx = null
        }
        inPostContent = true
        postContent.push(line)
        continue
      }

      if (isLevelDividerHeader) {
        if (currentEx) {
          exercises.push(currentEx)
          currentEx = null
        }
        flushTheoryItemsToPreContentIfNeeded(cleanHeaderProbe)
        continue
      }

      const exMatch = line.match(/^(\d{1,2})[.)]\s*(.*)$/)
      if (exMatch) {
        if (currentEx) {
          exercises.push(currentEx)
          currentEx = null
        }
        let statement = exMatch[2]
        // Sanitizar si la IA concatenó notas pedagógicas, secciones romanas o bloque post-ejercicios en la misma línea
        const cutIdx = statement.search(/(?:---\s*)?(?:#+\s*(?:Nota\s+Pedagógica|Exportación\s+a\s+Word|FUNDAMENTACI[ÓO]N|MARCO\s+TE[ÓO]RICO|RESUMEN\s+TE[ÓO]RICO|ANEXO|R[ÚU]BRICA|LISTA\s+DE\s+COTEJO|RECOMENDACIONES\s+PEDAG[ÓO]GICAS|AUTOEVALUACI[ÓO]N|RETO\s+EXTRA)|(?:\b(?:II|III|IV|V)\.\s*(?:EJERCICIOS\s+PR[ÁA]CTICOS|AUTOEVALUACI[ÓO]N|RETO\s+EXTRA)|RECOMENDACIONES\s+PEDAG[ÓO]GICAS\s*:|CLAVE\s+DE\s+RESPUESTAS\s*:))/i)
        if (cutIdx !== -1) {
          const tailStr = statement.slice(cutIdx).trim()
          statement = statement.slice(0, cutIdx).trim()
          if (/^(?:RECOMENDACIONES\s+PEDAG[ÓO]GICAS|III\.\s*AUTOEVALUACI[ÓO]N|IV\.\s*RETO\s+EXTRA|CLAVE\s+DE\s+RESPUESTAS)/i.test(tailStr)) {
            if (!isNonQuestionItem(statement) && statement.length > 0) {
              exercises.push({
                num: parseInt(exMatch[1], 10),
                statement: cleanAllResidualCodeFences(statement),
                diagram: null,
                svgGraphic: null,
                options: [],
              })
            }
            inPostContent = true
            postContent.push(tailStr)
            continue
          } else if (/^(?:II\.\s*EJERCICIOS)/i.test(tailStr)) {
            if (!isNonQuestionItem(statement) && statement.length > 0) {
              preContent.push(`• ${cleanAllResidualCodeFences(statement)}`)
            }
            flushTheoryItemsToPreContentIfNeeded(tailStr)
            continue
          } else {
            postContent.push(tailStr)
          }
        }

        if (isNonQuestionItem(statement)) {
          continue
        }

        let svgGraphic: string | null = null

        // Detectar si el gráfico (SVG o Chart) inicia en la misma línea del enunciado
        const inlineVisualIdx = statement.search(/(?:```(?:svg|chart)|<svg\b)/i)
        if (inlineVisualIdx !== -1) {
          const visualPart = statement.slice(inlineVisualIdx)
          statement = statement.slice(0, inlineVisualIdx).trim()

          const isChart = /```chart/i.test(visualPart)
          const isFenced = /^```/i.test(visualPart)
          let visualBlock = visualPart
          const closesSameLine = isFenced
            ? visualPart.replace(/^```[a-z]*\s*/i, '').includes('```')
            : visualPart.toLowerCase().includes('</svg>')

          if (!closesSameLine) {
            while (i + 1 < lines.length) {
              i++
              const nextL = lines[i]
              visualBlock += '\n' + nextL
              if (isFenced ? nextL.trim().startsWith('```') : (!isChart && nextL.toLowerCase().includes('</svg>'))) {
                break
              }
            }
          }

          if (isChart) {
            const chartJsonMatch = visualBlock.match(/```chart\s*([\s\S]*?)\s*```/i)
            const rawJson = chartJsonMatch ? chartJsonMatch[1] : visualBlock.replace(/^```chart\s*/i, '').replace(/```\s*$/i, '')
            const convertedSvg = chartJsonToSvg(rawJson)
            if (convertedSvg) svgGraphic = convertedSvg
          } else {
            const svgMatch = visualBlock.match(/<svg[\s\S]*<\/svg>/i)
            svgGraphic = svgMatch ? svgMatch[0] : visualBlock.replace(/^```[a-z]*\n?/i, '').replace(/```$/g, '').trim()
          }
        }

        statement = cleanAllResidualCodeFences(statement)

        currentEx = {
          num: parseInt(exMatch[1], 10),
          statement,
          diagram: null,
          svgGraphic,
          options: [],
        }
        continue
      }

      if (currentEx) {
        if (line.startsWith('```svg') || line.startsWith('<svg') || line.startsWith('```chart')) {
          const isChart = line.startsWith('```chart')
          const isFenced = line.startsWith('```')
          const closesSameLine = isFenced
            ? line.slice(3).includes('```')
            : line.toLowerCase().includes('</svg>')
          let blockRaw = line
          if (!closesSameLine) {
            while (i + 1 < lines.length) {
              i++
              const nextL = lines[i]
              blockRaw += '\n' + nextL
              if (isFenced ? nextL.trim().startsWith('```') : (!isChart && nextL.toLowerCase().includes('</svg>'))) {
                break
              }
            }
          }
          if (isChart) {
            const chartJsonMatch = blockRaw.match(/```chart\s*([\s\S]*?)\s*```/i)
            const rawJson = chartJsonMatch ? chartJsonMatch[1] : blockRaw.replace(/^```chart\s*/i, '').replace(/```\s*$/i, '')
            const convertedSvg = chartJsonToSvg(rawJson)
            if (convertedSvg) currentEx.svgGraphic = convertedSvg
          } else {
            const svgMatch = blockRaw.match(/<svg[\s\S]*<\/svg>/i)
            currentEx.svgGraphic = svgMatch ? svgMatch[0] : blockRaw.replace(/^```[a-z]*\n?/i, '').replace(/```$/g, '').trim()
          }
          continue
        }
        if (/^(?:📊\s*)?\[(?:FIGURA|ESQUEMA|DIAGRAMA|GR[AÁ]FICO|ILUSTRACI[OÓ]N|LECTURA)/i.test(line)) {
          currentEx.diagram = line.replace(/^[📊\s*]+/, '').replace(/[\[\]]/g, '').trim()
        } else if (/^[a-e]\)/i.test(line) || /\s+[a-e]\)/i.test(line)) {
          currentEx.options.push(line)
        } else {
          // Cortar si en la misma línea viene un encabezado post-ejercicios, clave o nota
          const cutIdx = line.search(/(?:---\s*)?(?:#+\s*(?:Nota\s+Pedagógica|Exportación\s+a\s+Word|FUNDAMENTACI[ÓO]N|MARCO\s+TE[ÓO]RICO|RESUMEN\s+TE[ÓO]RICO|ANEXO|R[ÚU]BRICA|LISTA\s+DE\s+COTEJO|SOLUCIONARIO|METACOGNICI[ÓO]N|RECOMENDACIONES\s+PEDAG[ÓO]GICAS|AUTOEVALUACI[ÓO]N|RETO\s+EXTRA)|(?:#+\s*|\*{1,3}\s*)?CLAVE\s+DE\s+RESPUESTAS\b|(?:III|IV|V)\.\s*(?:AUTOEVALUACI[ÓO]N|RETO\s+EXTRA)|RECOMENDACIONES\s+PEDAG[ÓO]GICAS\s*:)/i)
          if (cutIdx !== -1) {
            const prefix = line.slice(0, cutIdx).trim()
            if (prefix) currentEx.statement += ' ' + prefix
            exercises.push(currentEx)
            currentEx = null
            inPostContent = true
            const suffix = line.slice(cutIdx).replace(/^\s*---+\s*/, '').trim()
            if (/^(?:#{1,6}\s*|\*{1,3}\s*)?CLAVE\s+DE\s+RESPUESTAS\b/i.test(suffix)) {
              lines[i] = suffix
              i--
            } else if (suffix) {
              postContent.push(suffix)
            }
            continue
          }
          // Quitar divisor de nivel si quedó pegado al final de la línea
          const inlineDivIdx = line.search(/(?:^|\s)(?:---\s*)?(?:#+\s*|\*{1,3}\s*)?(?:EJERCICIOS\s+DE\s+APLICACI[ÓO]N(?:\s*\([^)]+\))?|NIVEL\s+(?:B[ÁA]SICO|INTERMEDIO|AVANZADO|PREUNIVERSITARIO))\*{0,3}\s*$/i)
          if (inlineDivIdx !== -1) {
            const beforeDiv = line.slice(0, inlineDivIdx).trim()
            if (beforeDiv) currentEx.statement += ' ' + beforeDiv
            continue
          }
          currentEx.statement += ' ' + line
        }
      } else if (exercises.length === 0) {
        // Preservar textos de lectura previa, casos o propósito antes de la pregunta 1,
        // omitiendo metadatos institucionales que ya van en el membrete superior.
        const plainPre = line.replace(/^(?:[-•*#]+\s*)/, '').replace(/\*{1,3}/g, '').trim()
        const isRedundantMeta =
          /^(?:Instituci[oó]n\s+Educativa|I\.?E\.?|Docente(?:\s+Responsable)?|Profesor(?:a|\(a\))?|Grado(?:\s+y\s+Secci[oó]n)?|[ÁA]rea(?:\s+Curricular)?|Fecha|A[ñn]o\s+Lectivo|Apellidos\s+y\s+Nombres|Estudiante|Alumno|Instrucciones|Indicaciones(?:\s+generales)?)\s*:/i.test(plainPre) ||
          (/^\|.*\|$/.test(line) && /(?:Instituci[oó]n\s+Educativa|Apellidos\s+y\s+Nombres|DATOS\s+INFORMATIVOS|Grado\s+y\s+Secci[oó]n)/i.test(line))
        if (!isRedundantMeta && plainPre.length > 0) {
          preContent.push(cleanAllResidualCodeFences(line))
        }
      }
    } else {
      if (/^(?:#{1,6}\s*|\*{1,3}\s*)?CLAVE\s+DE\s+RESPUESTAS\b/i.test(line)) {
        i = consumeAnswerKeyAt(i)
        continue
      }
      // Una vez en sección posterior (Clave, Recomendaciones, Autoevaluación, Rúbrica),
      // NUNCA reabrir la captura de ejercicios para evitar convertir notas docentes en preguntas.
      postContent.push(line)
    }
  }

  if (currentEx) exercises.push(currentEx)
  while (preContent.length > 0 && !preContent[preContent.length - 1].trim()) {
    preContent.pop()
  }

  return { title, topic, preContent, exercises, answerKey, postContent }
}

export function resolvePracticeLayout(
  content: string,
  title?: string,
  gradeSection?: string
): '1col' | '2col' {
  // Analiza únicamente título y cabecera (primeros 500 caracteres) para evitar falsos cambios por notas al pie
  const headerProbe = `${title || ''} ${(content || '').slice(0, 500)}`
  const isPrimaria = (gradeSection || '').toUpperCase().includes('PRIMARIA')
  const wants1Col = /1\s*col|una\s*col|desarrollo|ficha\s+de\s+(?:trabajo|aplicaci[oó]n)/i.test(headerProbe)
  const wants2Col =
    /2\s*col|dos\s*col|preuni/i.test(headerProbe) && !/1\s*col|una\s*col/i.test(headerProbe)
  if (wants2Col) return '2col'
  if (wants1Col || isPrimaria) return '1col'
  return '2col'
}

export function synthesizeDiagramSvg(diagramDesc: string, statementContext = ''): string | null {
  const combined = `${diagramDesc || ''} ${statementContext || ''}`
  const escapeXml = (v: string) =>
    v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

  // 1. Plano cartesiano / vector con ángulo o componentes (solo física/vectores, nunca "componente abiótico")
  if (/(?:vector|plano\s*cartesiano|eje\s*[xy]|fuerza\s*resultante|descomposici[oó]n\s+rectangular|componentes?\s+(?:rectangulares|en\s+[xy]|del\s+vector)|[aá]ngulo\s+de\s+\d+)/i.test(combined)) {
    const degMatch =
      diagramDesc.match(/(-?\d+(?:\.\d+)?)\s*°/) || statementContext.match(/(-?\d+(?:\.\d+)?)\s*°/)
    const rawDeg = degMatch ? parseFloat(degMatch[1]) : 37
    const normDeg = ((rawDeg % 360) + 360) % 360
    const rad = (normDeg * Math.PI) / 180
    const magMatch =
      combined.match(/m[oó]dulo\s*(?:de\s*)?(\d+(?:[.,]\d+)?\s*(?:u|N|km|m\/s|m)?)/i) ||
      combined.match(/=\s*(\d+(?:[.,]\d+)?\s*(?:u|N))/i)
    const magLabel = escapeXml((magMatch ? magMatch[1] : 'V').trim())
    const degLabel = `${escapeXml(String(rawDeg))}°`

    // Primer cuadrante optimizado para ángulos agudos (ej. 37°, 45°, 53°)
    if (normDeg > 0 && normDeg < 90) {
      const ox = 72
      const oy = 185
      const len = 175
      const tx = Number((ox + len * Math.cos(rad)).toFixed(1))
      const ty = Number((oy - len * Math.sin(rad)).toFixed(1))
      const arcR = 46
      const ax = Number((ox + arcR * Math.cos(rad)).toFixed(1))
      const ay = Number((oy - arcR * Math.sin(rad)).toFixed(1))
      const midRad = rad / 2
      const lx = Number((ox + (arcR + 18) * Math.cos(midRad)).toFixed(1))
      const ly = Number((oy - (arcR + 18) * Math.sin(midRad) + 4).toFixed(1))
      const mx = Number(((ox + tx) / 2 - 14 * Math.sin(rad)).toFixed(1))
      const my = Number(((oy + ty) / 2 - 14 * Math.cos(rad)).toFixed(1))

      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 230" style="background:#FFFFFF;font-family:Arial,sans-serif">
  <defs>
    <marker id="axisArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/>
    </marker>
    <marker id="vecArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#1E3A8A"/>
    </marker>
  </defs>
  <rect width="400" height="230" fill="#FFFFFF"/>
  <g stroke="#E2E8F0" stroke-width="1" stroke-dasharray="3,3">
    <line x1="72" y1="65" x2="345" y2="65"/>
    <line x1="72" y1="125" x2="345" y2="125"/>
    <line x1="152" y1="25" x2="152" y2="185"/>
    <line x1="232" y1="25" x2="232" y2="185"/>
    <line x1="312" y1="25" x2="312" y2="185"/>
  </g>
  <line x1="42" y1="${oy}" x2="365" y2="${oy}" stroke="#475569" stroke-width="1.8" marker-end="url(#axisArr)"/>
  <line x1="${ox}" y1="212" x2="${ox}" y2="18" stroke="#475569" stroke-width="1.8" marker-end="url(#axisArr)"/>
  <line x1="${tx}" y1="${ty}" x2="${tx}" y2="${oy}" stroke="#94A3B8" stroke-width="1.5" stroke-dasharray="5,4"/>
  <line x1="${ox}" y1="${oy}" x2="${tx}" y2="${ty}" stroke="#1E3A8A" stroke-width="3" marker-end="url(#vecArr)"/>
  <path d="M ${ox + arcR} ${oy} A ${arcR} ${arcR} 0 0 0 ${ax} ${ay}" fill="none" stroke="#D97706" stroke-width="2"/>
  <circle cx="${ox}" cy="${oy}" r="3" fill="#1E3A8A"/>
  <text x="372" y="${oy + 4}" font-size="13" font-weight="bold" fill="#334155">X</text>
  <text x="${ox - 16}" y="22" font-size="13" font-weight="bold" fill="#334155">Y</text>
  <text x="${ox - 16}" y="${oy + 16}" font-size="11" fill="#64748B">O</text>
  <text x="${lx}" y="${ly}" font-size="12" font-weight="bold" fill="#B45309">${degLabel}</text>
  <text x="${mx}" y="${my}" font-size="13" font-weight="bold" fill="#1E3A8A" text-anchor="middle">${magLabel}</text>
  <text x="${Number(((ox + tx) / 2).toFixed(1))}" y="${oy + 17}" font-size="11" fill="#475569" text-anchor="middle">Vx</text>
</svg>`
    }

    // Plano completo centrado para cualquier cuadrante
    const ox = 200
    const oy = 118
    const len = 82
    const tx = Number((ox + len * Math.cos(rad)).toFixed(1))
    const ty = Number((oy - len * Math.sin(rad)).toFixed(1))
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 230" style="background:#FFFFFF;font-family:Arial,sans-serif">
  <defs>
    <marker id="axisArr2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/>
    </marker>
    <marker id="vecArr2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#1E3A8A"/>
    </marker>
  </defs>
  <rect width="400" height="230" fill="#FFFFFF"/>
  <line x1="45" y1="${oy}" x2="355" y2="${oy}" stroke="#475569" stroke-width="1.6" marker-end="url(#axisArr2)"/>
  <line x1="${ox}" y1="210" x2="${ox}" y2="20" stroke="#475569" stroke-width="1.6" marker-end="url(#axisArr2)"/>
  <line x1="${ox}" y1="${oy}" x2="${tx}" y2="${ty}" stroke="#1E3A8A" stroke-width="3" marker-end="url(#vecArr2)"/>
  <circle cx="${ox}" cy="${oy}" r="3" fill="#1E3A8A"/>
  <text x="362" y="${oy + 4}" font-size="13" font-weight="bold" fill="#334155">X</text>
  <text x="${ox + 8}" y="24" font-size="13" font-weight="bold" fill="#334155">Y</text>
  <text x="${tx + 8}" y="${ty - 6}" font-size="12" font-weight="bold" fill="#1E3A8A">${magLabel} (${degLabel})</text>
</svg>`
  }

  // 2. Triángulo rectángulo / Pitágoras
  if (/tri[aá]ngulo\s*rect[aá]ngulo|pit[aá]goras|cateto|hipotenusa/i.test(combined)) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 220" style="background:#FFFFFF;font-family:Arial,sans-serif">
  <rect width="400" height="220" fill="#FFFFFF"/>
  <polygon points="85,180 305,180 85,45" fill="#EFF6FF" stroke="#1E3A8A" stroke-width="2.5"/>
  <polyline points="85,162 103,162 103,180" fill="none" stroke="#D97706" stroke-width="2"/>
  <text x="72" y="192" font-size="12" font-weight="bold" fill="#334155">A</text>
  <text x="312" y="190" font-size="12" font-weight="bold" fill="#334155">B</text>
  <text x="72" y="42" font-size="12" font-weight="bold" fill="#334155">C</text>
  <text x="195" y="198" font-size="12" fill="#475569" text-anchor="middle">cateto base</text>
  <text x="68" y="115" font-size="12" fill="#475569" text-anchor="end">altura</text>
  <text x="212" y="102" font-size="12" font-weight="bold" fill="#1E3A8A">hipotenusa</text>
</svg>`
  }

  // 3. Ciencias: Partes de la Planta y Fotosíntesis (Didáctico CNEB Primaria)
  if (/planta|fotos[ií]ntesis|partes\s*(?:de\s*la)?\s*planta|hoja|tallo|ra[ií]z/i.test(combined)) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 450 310" style="background:#FFFFFF;font-family:Arial,sans-serif">
  <rect width="450" height="310" fill="#FFFFFF"/>
  <!-- Sol y Luz Solar -->
  <circle cx="65" cy="50" r="26" fill="#FDE047" stroke="#EA580C" stroke-width="2"/>
  <g stroke="#EA580C" stroke-width="2" stroke-linecap="round">
    <line x1="65" y1="16" x2="65" y2="6"/>
    <line x1="65" y1="84" x2="65" y2="94"/>
    <line x1="31" y1="50" x2="21" y2="50"/>
    <line x1="99" y1="50" x2="109" y2="50"/>
    <line x1="41" y1="26" x2="33" y2="18"/>
    <line x1="89" y1="74" x2="97" y2="82"/>
    <line x1="89" y1="26" x2="97" y2="18"/>
    <line x1="41" y1="74" x2="33" y2="82"/>
  </g>
  <text x="65" y="112" font-size="11" font-weight="bold" fill="#C2410C" text-anchor="middle">Luz Solar ☀️</text>

  <!-- Flecha de Luz Solar hacia la hoja -->
  <path d="M 85 70 Q 135 95 170 120" fill="none" stroke="#F59E0B" stroke-width="2" stroke-dasharray="4,3"/>

  <!-- Suelo / Tierra -->
  <rect x="25" y="230" width="400" height="70" fill="#FEF3C7" stroke="#D97706" stroke-width="1.5" rx="6"/>
  <line x1="25" y1="230" x2="425" y2="230" stroke="#92400E" stroke-width="2.5"/>
  <text x="38" y="248" font-size="11" font-weight="bold" fill="#78350F">Suelo / Tierra</text>

  <!-- Raíces bajo tierra -->
  <g stroke="#78350F" stroke-width="2.5" stroke-linecap="round" fill="none">
    <path d="M 225 230 Q 220 260 205 290"/>
    <path d="M 225 230 Q 235 265 245 292"/>
    <path d="M 225 242 Q 200 262 185 280"/>
    <path d="M 225 246 Q 255 266 270 282"/>
  </g>
  <text x="140" y="272" font-size="12" font-weight="bold" fill="#92400E">1. RAÍZ</text>
  <text x="140" y="287" font-size="10" fill="#78350F">(Absorbe agua 💧)</text>

  <!-- Tallo -->
  <path d="M 221 230 Q 223 145 225 70 L 229 70 Q 227 145 229 230 Z" fill="#65A30D" stroke="#166534" stroke-width="2"/>
  <text x="270" y="170" font-size="12" font-weight="bold" fill="#15803D">2. TALLO</text>
  <text x="270" y="185" font-size="10" fill="#166534">(Transporta savia)</text>
  <line x1="265" y1="167" x2="232" y2="167" stroke="#15803D" stroke-width="1.5" stroke-dasharray="3,2"/>

  <!-- Hojas para colorear -->
  <!-- Hoja izquierda -->
  <path d="M 223 150 C 160 140 130 110 155 90 C 190 90 215 130 223 150 Z" fill="#DCFCE7" stroke="#15803D" stroke-width="2.5"/>
  <path d="M 223 150 Q 185 120 155 90" fill="none" stroke="#15803D" stroke-width="1.5"/>

  <!-- Hoja derecha -->
  <path d="M 227 130 C 290 115 320 85 295 65 C 260 65 235 110 227 130 Z" fill="#DCFCE7" stroke="#15803D" stroke-width="2.5"/>
  <path d="M 227 130 Q 265 100 295 65" fill="none" stroke="#15803D" stroke-width="1.5"/>
  <text x="90" y="145" font-size="12" font-weight="bold" fill="#15803D">3. HOJAS</text>
  <text x="90" y="160" font-size="10" fill="#166534">(Fabrican alimento)</text>

  <!-- Flor en la copa -->
  <g fill="#F43F5E" stroke="#BE123C" stroke-width="2">
    <circle cx="225" cy="40" r="13" fill="#F43F5E"/>
    <circle cx="209" cy="50" r="13" fill="#F43F5E"/>
    <circle cx="241" cy="50" r="13" fill="#F43F5E"/>
    <circle cx="216" cy="65" r="13" fill="#F43F5E"/>
    <circle cx="234" cy="65" r="13" fill="#F43F5E"/>
  </g>
  <circle cx="225" cy="55" r="11" fill="#FDE047" stroke="#CA8A04" stroke-width="2"/>
  <text x="268" y="44" font-size="12" font-weight="bold" fill="#BE123C">4. FLOR</text>

  <!-- Fotosíntesis: Entra CO2, Sale Oxígeno -->
  <text x="320" y="120" font-size="11" font-weight="bold" fill="#0369A1">Entra CO₂ 🍃</text>
  <path d="M 320 126 Q 285 130 260 120" fill="none" stroke="#0284C7" stroke-width="2"/>
  <text x="320" y="90" font-size="11" font-weight="bold" fill="#059669">Sale Oxígeno (O₂) 💨</text>
  <path d="M 265 85 Q 290 82 315 85" fill="none" stroke="#10B981" stroke-width="2"/>
</svg>`
  }

  // E. Red Trófica / Cadena Alimentaria (fondo blanco opaco, nodos con texto contenido, flechas con origen y destino)
  if (/(?:red\s*tr[oó]fica|cadena\s*alimentaria|ecosistema\s*marino|fitoplancton|anchoveta|productores|descomponedores)/i.test(combined)) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360">
  <rect x="0" y="0" width="640" height="360" fill="#FFFFFF"/>
  <defs>
    <marker id="trophic-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 9 5 L 0 9 z" fill="#1F3864"/>
    </marker>
  </defs>
  <text x="320" y="24" text-anchor="middle" font-family="Calibri, Arial, sans-serif" font-size="14" font-weight="bold" fill="#1F3864">RED TRÓFICA DEL ECOSISTEMA MARINO PERUANO</text>

  <!-- Nivel 4: Consumidor Terciario / Tope -->
  <rect x="220" y="42" width="200" height="44" rx="8" fill="#F2F2F2" stroke="#1F3864" stroke-width="1.8"/>
  <text x="320" y="61" text-anchor="middle" font-family="Calibri, Arial, sans-serif" font-size="11" font-weight="bold" fill="#1F3864">Lobo marino / Pelícano</text>
  <text x="320" y="76" text-anchor="middle" font-family="Calibri, Arial, sans-serif" font-size="9.5" fill="#595959">Consumidor terciario</text>

  <!-- Nivel 3: Consumidores Secundarios -->
  <rect x="90" y="128" width="180" height="44" rx="8" fill="#FFFFFF" stroke="#1F3864" stroke-width="1.5"/>
  <text x="180" y="147" text-anchor="middle" font-family="Calibri, Arial, sans-serif" font-size="11" font-weight="bold" fill="#000000">Anchoveta</text>
  <text x="180" y="162" text-anchor="middle" font-family="Calibri, Arial, sans-serif" font-size="9.5" fill="#595959">Consumidor secundario</text>

  <rect x="370" y="128" width="180" height="44" rx="8" fill="#FFFFFF" stroke="#1F3864" stroke-width="1.5"/>
  <text x="460" y="147" text-anchor="middle" font-family="Calibri, Arial, sans-serif" font-size="11" font-weight="bold" fill="#000000">Pejerrey / Guanay</text>
  <text x="460" y="162" text-anchor="middle" font-family="Calibri, Arial, sans-serif" font-size="9.5" fill="#595959">Consumidor secundario</text>

  <!-- Nivel 2: Consumidor Primario -->
  <rect x="220" y="214" width="200" height="44" rx="8" fill="#FFFFFF" stroke="#1F3864" stroke-width="1.5"/>
  <text x="320" y="233" text-anchor="middle" font-family="Calibri, Arial, sans-serif" font-size="11" font-weight="bold" fill="#000000">Zooplancton</text>
  <text x="320" y="248" text-anchor="middle" font-family="Calibri, Arial, sans-serif" font-size="9.5" fill="#595959">Consumidor primario</text>

  <!-- Nivel 1: Productor y Descomponedores -->
  <rect x="55" y="298" width="220" height="44" rx="8" fill="#F2F2F2" stroke="#1F3864" stroke-width="1.8"/>
  <text x="165" y="317" text-anchor="middle" font-family="Calibri, Arial, sans-serif" font-size="11" font-weight="bold" fill="#1F3864">Fitoplancton y algas</text>
  <text x="165" y="332" text-anchor="middle" font-family="Calibri, Arial, sans-serif" font-size="9.5" fill="#595959">Productores (energía solar)</text>

  <rect x="365" y="298" width="220" height="44" rx="8" fill="#FFFFFF" stroke="#595959" stroke-width="1.5" stroke-dasharray="4 3"/>
  <text x="475" y="317" text-anchor="middle" font-family="Calibri, Arial, sans-serif" font-size="11" font-weight="bold" fill="#000000">Bacterias y hongos</text>
  <text x="475" y="332" text-anchor="middle" font-family="Calibri, Arial, sans-serif" font-size="9.5" fill="#595959">Descomponedores</text>

  <!-- Flechas de flujo de energía (todas con origen y destino exactos) -->
  <line x1="210" y1="298" x2="275" y2="258" stroke="#1F3864" stroke-width="1.6" marker-end="url(#trophic-arrow)"/>
  <line x1="275" y1="214" x2="205" y2="172" stroke="#1F3864" stroke-width="1.6" marker-end="url(#trophic-arrow)"/>
  <line x1="365" y1="214" x2="435" y2="172" stroke="#1F3864" stroke-width="1.6" marker-end="url(#trophic-arrow)"/>
  <line x1="215" y1="128" x2="280" y2="86" stroke="#1F3864" stroke-width="1.6" marker-end="url(#trophic-arrow)"/>
  <line x1="425" y1="128" x2="360" y2="86" stroke="#1F3864" stroke-width="1.6" marker-end="url(#trophic-arrow)"/>
  <line x1="475" y1="172" x2="475" y2="298" stroke="#595959" stroke-width="1.3" stroke-dasharray="4 3" marker-end="url(#trophic-arrow)"/>
  <line x1="365" y1="320" x2="275" y2="320" stroke="#595959" stroke-width="1.3" stroke-dasharray="4 3" marker-end="url(#trophic-arrow)"/>
</svg>`
  }

  return null
}

function buildWordPageFooter(schoolLabel?: string, printableWidthDxa = 9071): Footer {
  const cleanLabel = (schoolLabel || 'Planificación Curricular CNEB / MINEDU').replace(/^[\s\-–—]+/, '').trim()
  return new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { before: 40, after: 0, line: 240 },
        border: { top: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0', space: 4 } },
        tabStops: [{ type: TabStopType.RIGHT, position: printableWidthDxa }],
        children: [
          new TextRun({
            text: `${cleanLabel} · CNEB / MINEDU\t`,
            font: 'Arial',
            size: 16,
            color: '64748B',
          }),
          new TextRun({ text: 'Página ', font: 'Arial', size: 16, color: '64748B' }),
          new TextRun({ children: [PageNumber.CURRENT], font: 'Arial', size: 16, color: '64748B' }),
          new TextRun({ text: ' de ', font: 'Arial', size: 16, color: '64748B' }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], font: 'Arial', size: 16, color: '64748B' }),
        ],
      }),
    ],
  })
}

function buildWordRunningHeader(
  schoolName: string,
  area: string,
  grade: string,
  teacherName: string,
  year: string,
  printableWidthDxa = 9071
): Header {
  const cleanSchool = (schoolName.replace(/^[\s\-–—]+/, '').trim() || 'INSTITUCIÓN EDUCATIVA').toUpperCase()
  return new Header({
    children: [
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { before: 0, after: 60, line: 220 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1', space: 4 } },
        tabStops: [{ type: TabStopType.RIGHT, position: printableWidthDxa }],
        children: [
          new TextRun({
            text: `${cleanSchool}\t`,
            font: 'Arial',
            size: 16,
            bold: true,
            color: '1E293B',
          }),
          new TextRun({
            text: `${area} · ${grade} · Docente: ${teacherName} · ${year}`,
            font: 'Arial',
            size: 15,
            color: '64748B',
          }),
        ],
      }),
    ],
  })
}

export function buildPracticeDocxDocument(
  data: { title: string; topic: string; preContent?: string[]; exercises: PracticeExerciseItem[]; answerKey: string; postContent?: string[] },
  meta: { schoolName: string; gradeSection: string; teacherName: string; area: string; schoolLogo?: string },
  filename?: string,
  forcedLayout?: '1col' | '2col'
): Document {
  const { title, topic, preContent, exercises, answerKey } = data
  const school = meta.schoolName || 'Institución Educativa'
  const gradeSec = meta.gradeSection || '2° "A" Secundaria'
  const teacher = meta.teacherName || 'Profesor(a) de Aula'
  const area = meta.area || 'Comunicación'

  const isPrimaria = gradeSec.toUpperCase().includes('PRIMARIA')
  const totalTableDxa = Math.floor(convertMillimetersToTwip(182)) // A4 (210mm) - 2 * 14mm
  const effectiveLayout = forcedLayout ?? resolvePracticeLayout(title || topic || '', filename || title, gradeSec)
  const is1Col = effectiveLayout === '1col'

  // Helper para renderizar un ejercicio individual
  const renderExerciseItems = (ex: PracticeExerciseItem): any[] => {
    const items: any[] = []
    items.push(
      new Paragraph({
        spacing: { before: is1Col ? 110 : 85, after: 25, line: 250 },
        children: [
          new TextRun({
            text: `${ex.num}. `,
            bold: true,
            size: is1Col ? 20 : 18,
            font: 'Arial',
            color: '1E3A8A',
          }),
          ...parseInlineMarkdownToDocx(cleanAllResidualCodeFences(ex.statement), {
            size: is1Col ? 20 : 18,
            font: 'Arial',
          }),
        ],
      })
    )

    if (ex.pngBuffer) {
      items.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 40, after: 40 },
          children: [
            new ImageRun({
              type: 'png',
              data: ex.pngBuffer as any,
              transformation: {
                width: is1Col ? 290 : 195,
                height: is1Col ? 170 : 115,
              },
            } as any),
          ],
        })
      )
    } else if (ex.diagram) {
      const boxDxa = is1Col ? totalTableDxa : 4750
      items.push(
        new Table({
          width: { size: boxDxa, type: WidthType.DXA },
          columnWidths: [boxDxa],
          borders: {
            top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
            bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
            left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
            right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
            insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'auto' },
            insideVertical: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          },
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: boxDxa, type: WidthType.DXA },
                  shading: {
                    fill: 'F8FAFC',
                    type: ShadingType.CLEAR,
                  },
                  margins: { top: 60, bottom: 60, left: 100, right: 100 },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 20, after: 20 },
                      children: [
                        new TextRun({
                          text: `[${stripAllMarkdown(ex.diagram)}]`,
                          size: 16,
                          font: 'Arial',
                          color: '475569',
                          italics: true,
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
          ],
        })
      )
    }

    if (ex.options && ex.options.length > 0) {
      ex.options.forEach((optLine) => {
        items.push(
          new Paragraph({
            spacing: { before: 15, after: 20, line: 240 },
            children: parseInlineMarkdownToDocx(optLine, {
              size: is1Col ? 19 : 17,
              font: 'Arial',
            }),
          })
        )
      })
    } else {
      // Líneas de respuesta punteadas para caligrafía y desarrollo escolar
      items.push(
        new Paragraph({
          spacing: { before: 40, after: 20 },
          children: [
            new TextRun({
              text: is1Col
                ? 'Rpta: ................................................................................................................................................................'
                : 'Rpta: ....................................................................',
              size: 16,
              font: 'Arial',
              color: '94A3B8',
            }),
          ],
        }),
        new Paragraph({
          spacing: { before: 20, after: 40 },
          children: [
            new TextRun({
              text: is1Col
                ? '          ................................................................................................................................................................'
                : '          ....................................................................',
              size: 16,
              font: 'Arial',
              color: '94A3B8',
            }),
          ],
        })
      )
    }

    return items
  }

  // Encabezado con soporte para Insignia Escolar oficial
  let practiceLogoRun: ImageRun | null = null
  if (meta.schoolLogo) {
    const bytes = base64ToUint8Array(meta.schoolLogo)
    if (bytes && bytes.length > 0) {
      try {
        practiceLogoRun = new ImageRun({
          data: bytes,
          transformation: { width: 50, height: 50 },
          type: detectImageRunType(bytes),
        })
      } catch (err) {
        console.warn('[ExportDoc] No se pudo incrustar insignia en práctica:', err)
      }
    }
  }

  const headerColWidthsDxa = practiceLogoRun ? [1445, 5263, 3611] : [6707, 3612]
  const practiceHeaderCells: TableCell[] = []
  if (practiceLogoRun) {
    practiceHeaderCells.push(
      new TableCell({
        width: { size: headerColWidthsDxa[0], type: WidthType.DXA },
        borders: {
          top: { style: BorderStyle.NONE },
          bottom: { style: BorderStyle.NONE },
          left: { style: BorderStyle.NONE },
          right: { style: BorderStyle.NONE },
        },
        margins: { top: 80, bottom: 80, left: 90, right: 50 },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 10, after: 10 },
            children: [practiceLogoRun],
          }),
        ],
      })
    )
  }

  practiceHeaderCells.push(
    new TableCell({
      width: { size: practiceLogoRun ? headerColWidthsDxa[1] : headerColWidthsDxa[0], type: WidthType.DXA },
      borders: {
        top: { style: BorderStyle.NONE },
        bottom: { style: BorderStyle.NONE },
        left: { style: BorderStyle.NONE },
        right: { style: BorderStyle.NONE },
      },
      margins: { top: 160, bottom: 160, left: practiceLogoRun ? 100 : 180, right: 120 },
      children: [
        new Paragraph({
          spacing: { before: 0, after: 50 },
          children: [
            new TextRun({ text: school.toUpperCase(), bold: true, size: 20, font: 'Arial', color: '1E293B' }),
          ],
        }),
        new Paragraph({
          spacing: { before: 0, after: 35 },
          children: [
            new TextRun({ text: `Área: ${area}   |   Grado y Sección: ${gradeSec}`, size: 17, font: 'Arial', color: '475569' }),
          ],
        }),
        new Paragraph({
          spacing: { before: 0, after: 30 },
          children: [
            new TextRun({ text: `Docente: ${teacher}   |   Año Lectivo: 2026`, size: 17, font: 'Arial', color: '475569' }),
          ],
        }),
      ],
    })
  )

  practiceHeaderCells.push(
    new TableCell({
      width: { size: practiceLogoRun ? headerColWidthsDxa[2] : headerColWidthsDxa[1], type: WidthType.DXA },
      borders: {
        top: { style: BorderStyle.NONE },
        bottom: { style: BorderStyle.NONE },
        left: { style: BorderStyle.NONE },
        right: { style: BorderStyle.NONE },
      },
      verticalAlign: VerticalAlignTable.CENTER,
      shading: {
        fill: '1E3A8A',
        type: ShadingType.CLEAR,
      },
      margins: { top: 140, bottom: 140, left: 100, right: 100 },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 40, after: 40 },
          children: [
            new TextRun({
              text: (title || (isPrimaria ? 'FICHA DE APLICACIÓN' : 'PRÁCTICA DIRIGIDA')).toUpperCase(),
              bold: true,
              size: 18,
              font: 'Arial',
              color: 'FFFFFF',
            }),
          ],
        }),
      ],
    })
  )

  // Encabezado Oficial Institucional (Fila superior con datos y badge azul)
  const headerSectionChildren: any[] = [
    new Table({
      width: { size: totalTableDxa, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      columnWidths: headerColWidthsDxa,
      borders: {
        top: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
        bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
        left: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
        right: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
        insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      },
      rows: [
        new TableRow({
          cantSplit: true,
          children: practiceHeaderCells,
        }),
      ],
    }),

    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { before: 120, after: 100 },
      children: [
        new TextRun({ text: 'Estudiante: ', bold: true, size: 17, font: 'Arial', color: '1E293B' }),
        new TextRun({ text: '______________________________________________________   ', size: 17, font: 'Arial', color: '64748B' }),
        new TextRun({ text: 'Fecha: ', bold: true, size: 17, font: 'Arial', color: '1E293B' }),
        new TextRun({ text: '____/____/2026   ', size: 17, font: 'Arial', color: '64748B' }),
        new TextRun({ text: 'Nota / Logro: ', bold: true, size: 17, font: 'Arial', color: '1E293B' }),
        new TextRun({ text: '__________', size: 17, font: 'Arial', color: '64748B' }),
      ],
    }),

    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 200, after: 80 },
      children: [
        new TextRun({
          text: topic ? `TEMA: ${topic.toUpperCase()}` : (isPrimaria ? 'ACTIVIDADES DE APRENDIZAJE' : 'APLICACIÓN Y RESOLUCIÓN DE PROBLEMAS'),
          bold: true,
          size: 22,
          font: 'Arial',
          color: '1E3A8A',
        }),
      ],
    }),

    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { before: 50, after: 140 },
      children: [
        new TextRun({
          text: is1Col && isPrimaria
            ? 'Instrucciones: Lee atentamente cada actividad, desarróllala con orden y limpieza, y utiliza tus colores o lápiz cuando corresponda.'
            : (is1Col
                ? 'Instrucciones: Lee atentamente cada planteamiento, desarrolla las actividades propuestas y fundamenta tus respuestas.'
                : 'Instrucciones: Lee atentamente cada situación problemática, realiza el planteamiento correspondiente y encierra la alternativa correcta.'),
          italics: true,
          size: 17,
          font: 'Arial',
          color: '475569',
        }),
      ],
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
      },
    }),
  ]

  const exercisesChildren: any[] = []

  if (preContent && preContent.length > 0) {
    for (const rawPre of preContent) {
      const trimmedPre = rawPre.trim()
      if (!trimmedPre) continue
      const isPreHeading = /^#{1,4}\s+/.test(trimmedPre) || (/^[A-ZÁÉÍÓÚÑ0-9\s:."-]{4,80}$/.test(trimmedPre) && trimmedPre.endsWith(':'))
      const cleanedPre = trimmedPre.replace(/^#{1,4}\s+/, '')
      exercisesChildren.push(
        new Paragraph({
          spacing: { before: isPreHeading ? 120 : 60, after: 60, line: 260 },
          children: isPreHeading
            ? [new TextRun({ text: stripAllMarkdown(cleanedPre), bold: true, size: 19, font: 'Arial', color: '1E3A8A' })]
            : parseInlineMarkdownToDocx(cleanedPre, { size: 18, font: 'Arial' }),
        })
      )
    }
  }

  if (is1Col) {
    // Modo 1 Columna: Flujo vertical continuo a ancho completo
    exercises.forEach((ex) => exercisesChildren.push(...renderExerciseItems(ex)))
  } else {
    // Modo 2 Columnas: División 50/50 balanceada estilo academia
    const half = Math.ceil(exercises.length / 2)
    const leftExercises = exercises.slice(0, half)
    const rightExercises = exercises.slice(half)

    const leftChildren: any[] = []
    leftExercises.forEach((ex) => leftChildren.push(...renderExerciseItems(ex)))

    const rightChildren: any[] = []
    rightExercises.forEach((ex) => rightChildren.push(...renderExerciseItems(ex)))

    // Si la columna derecha quedó vacía (caso 1 solo ejercicio), insertar espacio
    if (rightChildren.length === 0) {
      rightChildren.push(new Paragraph({ children: [] }))
    }

    const colWidthsDxa = [4953, 413, 4953] // Sum = 10319 twips (182mm)
    exercisesChildren.push(
      new Table({
        width: { size: totalTableDxa, type: WidthType.DXA },
        columnWidths: colWidthsDxa,
        borders: {
          top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          insideVertical: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: colWidthsDxa[0], type: WidthType.DXA },
                borders: {
                  top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                  bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                  left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                  right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                },
                margins: { top: 20, bottom: 20, left: 0, right: 80 },
                children: leftChildren,
              }),
              new TableCell({
                width: { size: colWidthsDxa[1], type: WidthType.DXA },
                borders: {
                  top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                  bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                  left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                  right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                },
                children: [new Paragraph({ children: [new TextRun({ text: '', size: 2 })] })],
              }),
              new TableCell({
                width: { size: colWidthsDxa[2], type: WidthType.DXA },
                borders: {
                  top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                  bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                  left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                  right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                },
                margins: { top: 20, bottom: 20, left: 80, right: 0 },
                children: rightChildren,
              }),
            ],
          }),
        ],
      })
    )
  }

  // Cuadro final de Clave de Respuestas (separador mínimo de 2pt evita fusión OpenXML de tablas sin desperdiciar altura)
  const footerElements: any[] = []
  if (answerKey) {
    footerElements.push(
      new Paragraph({
        spacing: { before: 70, after: 20, line: 24 },
        children: [new TextRun({ text: '', size: 2 })],
      }),
      new Table({
        width: { size: totalTableDxa, type: WidthType.DXA },
        columnWidths: [totalTableDxa],
        borders: {
          top: { style: BorderStyle.SINGLE, size: 6, color: '1E3A8A' },
          bottom: { style: BorderStyle.SINGLE, size: 6, color: '1E3A8A' },
          left: { style: BorderStyle.SINGLE, size: 6, color: '1E3A8A' },
          right: { style: BorderStyle.SINGLE, size: 6, color: '1E3A8A' },
          insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          insideVertical: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: totalTableDxa, type: WidthType.DXA },
                borders: {
                  top: { style: BorderStyle.NONE },
                  bottom: { style: BorderStyle.NONE },
                  left: { style: BorderStyle.NONE },
                  right: { style: BorderStyle.NONE },
                },
                shading: {
                  fill: 'EEF2FF',
                  type: ShadingType.CLEAR,
                },
                margins: { top: 60, bottom: 60, left: 100, right: 100 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 20, after: 20 },
                    children: [
                      new TextRun({
                        text: stripAllMarkdown(answerKey),
                        bold: true,
                        size: 16,
                        font: 'Arial',
                        color: '1E3A8A',
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    )
  }

  // Helper uniforme para renderizar sub-ítems con viñeta limpia (elimina guiones literales "- Módulo:")
  const pushPostLineParagraph = (target: any[], rawLine: string) => {
    const sanitized = cleanAllResidualCodeFences(rawLine)
    if (!sanitized) return

    const bulletMatch = sanitized.match(/^\s*[–—\-•·]\s+(.*)$/)
    if (bulletMatch) {
      target.push(
        new Paragraph({
          indent: { left: 260, hanging: 140 },
          spacing: { before: 15, after: 15, line: 230 },
          keepLines: true,
          children: [
            new TextRun({ text: '•  ', size: 16, font: 'Arial', bold: true, color: '312E81' }),
            ...parseInlineMarkdownToDocx(bulletMatch[1], { size: 16, font: 'Arial' }),
          ],
        })
      )
      return
    }
    const cleanLine = sanitized.trim()
    target.push(
      new Paragraph({
        spacing: { before: 25, after: 15, line: 230 },
        keepLines: true,
        keepNext: /:\s*$/.test(cleanLine),
        children: parseInlineMarkdownToDocx(cleanLine, { size: 16, font: 'Arial' }),
      })
    )
  }

  // Renderizado a ancho completo de Anexos, Fundamentación Teórica, Tablas y Rúbricas
  const postElements: any[] = []
  if (data.postContent && data.postContent.length > 0) {
    const postText = data.postContent.join('\n').trim()
    if (postText) {
      const postBlocks = parseDocumentBlocks(postText)
      let isFirstHeading = true

      for (const pb of postBlocks) {
        if (pb.kind === 'MAIN_TITLE' || pb.kind === 'SECTION' || pb.kind === 'CLAUSE') {
          postElements.push(
            new Paragraph({
              spacing: { before: isFirstHeading ? 110 : 80, after: 30 },
              keepNext: true,
              children: [
                new TextRun({
                  text: cleanHeading(pb.text).toUpperCase(),
                  bold: true,
                  size: 18,
                  font: 'Arial',
                  color: '312E81',
                }),
              ],
            })
          )
          isFirstHeading = false
          if ('sublines' in pb && pb.sublines && pb.sublines.length > 0) {
            for (const sl of pb.sublines) {
              pushPostLineParagraph(postElements, sl)
            }
          }
        } else if (pb.kind === 'NUMBERED_ITEM') {
          pushPostLineParagraph(postElements, pb.text)
        } else if (pb.kind === 'RULE') {
          postElements.push(
            new Paragraph({
              border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1', space: 4 } },
              spacing: { before: 80, after: 80 },
              children: [],
            })
          )
        } else if (pb.kind === 'TABLE') {
          const numCols = Math.max(pb.headers.length, ...pb.rows.map(r => r.length), 1)
          const totalPostTableDxa = totalTableDxa
          const baseColDxa = Math.floor(totalPostTableDxa / numCols)
          const colWidthsDxa = Array.from({ length: numCols }, (_, cIdx) =>
            cIdx === numCols - 1 ? totalPostTableDxa - baseColDxa * (numCols - 1) : baseColDxa
          )
          const tableBorder = { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' }
          const docxRows: TableRow[] = []

          if (pb.headers.length > 0) {
            docxRows.push(
              new TableRow({
                tableHeader: true,
                cantSplit: true,
                children: pb.headers.map((h, colIdx) => new TableCell({
                  width: { size: colWidthsDxa[colIdx] || baseColDxa, type: WidthType.DXA },
                  margins: { top: 60, bottom: 60, left: 100, right: 100 },
                  shading: { fill: 'EEF2FF', type: ShadingType.CLEAR },
                  borders: { top: tableBorder, bottom: tableBorder, left: tableBorder, right: tableBorder },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 40, after: 40 },
                      children: [new TextRun({ text: cleanHeading(h), bold: true, size: 17, font: 'Arial', color: '1E293B' })],
                    }),
                  ],
                })),
              })
            )
          }

          for (const rawRow of pb.rows) {
            const row = normalizeTableRow(rawRow, numCols)
            docxRows.push(
              new TableRow({
                cantSplit: true,
                children: row.map((cellText, colIdx) => {
                  const cellLines = cellText
                    .split(/<br\s*\/?>|\r?\n/gi)
                    .map(s => cleanCellText(s))
                    .filter(line => line.length > 0)
                  return new TableCell({
                    width: { size: colWidthsDxa[colIdx] || baseColDxa, type: WidthType.DXA },
                    margins: { top: 60, bottom: 60, left: 100, right: 100 },
                    borders: { top: tableBorder, bottom: tableBorder, left: tableBorder, right: tableBorder },
                    children: (cellLines.length > 0 ? cellLines : ['']).map(lineStr =>
                      new Paragraph({
                        alignment: AlignmentType.LEFT,
                        spacing: { before: 30, after: 30 },
                        children: parseInlineMarkdownToDocx(lineStr, { size: 16, font: 'Arial' }),
                      })
                    ),
                  })
                }),
              })
            )
          }

          postElements.push(
            new Table({
              width: { size: totalPostTableDxa, type: WidthType.DXA },
              columnWidths: colWidthsDxa,
              borders: {
                top: tableBorder,
                bottom: tableBorder,
                left: tableBorder,
                right: tableBorder,
                insideHorizontal: tableBorder,
                insideVertical: tableBorder,
              },
              rows: docxRows,
            })
          )
        } else if (pb.kind === 'BULLET') {
          for (const item of pb.items) {
            postElements.push(
              new Paragraph({
                indent: { left: 260, hanging: 140 },
                spacing: { before: 15, after: 15, line: 230 },
                keepLines: true,
                children: [
                  new TextRun({ text: '•  ', size: 16, font: 'Arial', bold: true, color: '312E81' }),
                  ...parseInlineMarkdownToDocx(item, { size: 16, font: 'Arial' }),
                ],
              })
            )
          }
        } else if (pb.kind === 'FIELD' || pb.kind === 'SUMILLA' || pb.kind === 'AUTHORITY') {
          for (const ln of pb.lines) {
            pushPostLineParagraph(postElements, ln)
          }
        } else if (pb.kind === 'SEPARATOR') {
          postElements.push(
            new Paragraph({
              spacing: { before: 60, after: 60 },
              border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' } },
              children: [],
            })
          )
        } else if (pb.kind === 'PLAIN') {
          pushPostLineParagraph(postElements, pb.text)
        }
      }
    }
  }

  const practiceFooter = buildWordPageFooter(school, totalTableDxa)

  return new Document({
    compatibility: {
      version: 15,
    },
    styles: {
      default: {
        document: {
          run: {
            font: 'Arial',
            language: { value: 'es-PE' },
          },
        },
      },
    },
    creator: meta?.schoolName || 'Ministerio de Educación - CNEB',
    lastModifiedBy: 'Docente',
    revision: 1,
    title: filename || (isPrimaria ? 'Ficha de Aplicación Oficial' : 'Práctica Dirigida Oficial'),
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
            },
            margin: {
              top: convertMillimetersToTwip(13),
              bottom: convertMillimetersToTwip(13),
              left: convertMillimetersToTwip(14),
              right: convertMillimetersToTwip(14),
              header: 425,
              footer: 480,
            },
          },
        },
        footers: {
          default: practiceFooter,
        },
        children: [
          ...headerSectionChildren,
          ...exercisesChildren,
          ...footerElements,
          ...postElements,
        ],
      },
    ],
  })
}
// ─── RESOLVER DE BADGE INSTITUCIONAL PARA WORD Y PDF ──────────────────────────
export function resolvePedagogicalDocBadge(content: string, title?: string): string {
  const head = `${title || ''}\n${content.slice(0, 700)}`
  if (/PRESENTACI[OÓ]N|DIAPOSITIVA/i.test(head)) {
    return 'PRESENTACIÓN DIDÁCTICA'
  }
  if (/SIMULACRO/i.test(head)) {
    return 'SIMULACRO MINEDU'
  }
  if (/EVALUACI[OÓ]N\s+DIAGN[OÓ]STICA/i.test(head)) {
    return 'EVALUACIÓN DIAGNÓSTICA'
  }
  if (/PR[AÁ]CTICA\s+CALIFICADA/i.test(head)) {
    return 'PRÁCTICA CALIFICADA'
  }
  if (/ACTIVIDAD\s+L[UÚ]DICA|PUPILETRAS/i.test(head)) {
    return 'ACTIVIDAD LÚDICA CNEB'
  }
  if (/FICHA\s+INFORMATIVA/i.test(head)) {
    return 'FICHA INFORMATIVA'
  }
  const kind = detectEditorialDocKind(content, title)
  return docKindLabel(kind)
}

// ─── GENERADOR DOCX NATIVO OPENXML (.docx) ────────────────────────────────────
export async function downloadTeacherSolutionDocx(
  filename: string,
  content: string,
  title?: string,
  options?: DocFormatOptions
) {
  const eduMeta = getActiveEducationalLetterhead(content, title, options?.areaOverride)
  const letterhead = getSavedLetterhead()
  const schoolName = letterhead?.firmName || eduMeta.schoolName || ''
  const teacherName = letterhead?.attorneyName || eduMeta.teacherName || ''

  const doc = buildTeacherSolutionDocx(content, {
    title: title || filename || 'Solucionario y Criterios de Evaluación',
    schoolName,
    teacherName,
    area: eduMeta.area,
    grade: eduMeta.grade,
    year: eduMeta.year,
  })
  const blob = await Packer.toBlob(doc)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = buildSafeDownloadFilename(`${filename || title || 'Solucionario'}_Solucionario`, 'docx', 'Solucionario_Docente')
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

async function extractExamFigureAssets(_content: string): Promise<EmbeddedFigureAsset[]> {
  // No generar ni incrustar imágenes automáticas: el motor documental inserta un recuadro limpio
  // indicando al docente qué imagen colocar según cada pregunta.
  return []
}

export async function downloadWordDoc(
  filename: string,
  content: string,
  title?: string,
  options?: DocFormatOptions
) {
  const fmt = { ...DEFAULT_LEGAL_FORMAT, ...options } as Required<DocFormatOptions>

  // 0B. Capa 2 directa: Sesión de Aprendizaje JSON V2
  const structuredSession = extractStructuredSessionV2(content)
  if (structuredSession) {
    const eduMeta = getActiveEducationalLetterhead(content, title, options?.areaOverride)
    const letterhead = getSavedLetterhead()
    const docS = buildStructuredSessionDocx(structuredSession, {
      schoolName: letterhead?.firmName || eduMeta.schoolName || '',
      teacherName: letterhead?.attorneyName || eduMeta.teacherName || '',
      year: eduMeta.year,
    })
    const blob = await Packer.toBlob(docS)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = buildSafeDownloadFilename(filename || title, 'docx', 'Sesion_Aprendizaje_CNEB')
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return
  }

  // 0A. Capa 2 directa: Examen Estructurado JSON V2 (4 bloques con saltos de página)
  const structuredV2 = extractStructuredExamV2(content)
  if (structuredV2) {
    const eduMeta = getActiveEducationalLetterhead(content, title, options?.areaOverride)
    const letterhead = getSavedLetterhead()
    const docV2 = buildStructuredExamDocx(structuredV2, {
      schoolName: letterhead?.firmName || eduMeta.schoolName || '',
      teacherName: letterhead?.attorneyName || eduMeta.teacherName || '',
      year: eduMeta.year,
    })
    const blob = await Packer.toBlob(docV2)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = buildSafeDownloadFilename(structuredV2.examen_estudiante.titulo || filename || title, 'docx', 'Evaluacion_CNEB')
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    return
  }

  const editorialKind = detectEditorialDocKind(content, title)

  // 0. Motor Editorial Unificado para TODOS los documentos pedagógicos (Examen, Sesión, Ficha, Lista de Cotejo, Lectura, Solucionario)
  if (editorialKind === 'EXAMEN' || !isPracticeDoc(content, title)) {
    const eduMeta = getActiveEducationalLetterhead(content, title, options?.areaOverride)
    const letterhead = getSavedLetterhead()
    const schoolName = letterhead?.firmName || eduMeta.schoolName || ''
    const teacherName = letterhead?.attorneyName || eduMeta.teacherName || ''
    const figures = await extractExamFigureAssets(content)
    const metaPayload: EditorialMeta = {
      title: title || filename || docKindLabel(editorialKind),
      schoolName,
      teacherName,
      area: eduMeta.area,
      grade: eduMeta.grade,
      gradeSection: eduMeta.gradeSection,
      year: eduMeta.year,
    }

    const editorialDoc =
      editorialKind === 'EXAMEN'
        ? buildStudentExamDocx(content, metaPayload, title || filename, figures)
        : buildEditorialDocx(content, metaPayload, title || filename, editorialKind, figures)

    const blob = await Packer.toBlob(editorialDoc)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = buildSafeDownloadFilename(
      filename || title,
      'docx',
      editorialKind === 'EXAMEN' ? 'Examen_Estudiante' : 'Documento_Pedagogico'
    )
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    return
  }

  // 1. Detección de Práctica Dirigida / Ficha de Ejercicios en 2 Columnas
  if (isPracticeDoc(content, title)) {
    const cleanContent = sanitizeTerminalBoxChars(content)
    const parsed = parsePracticeContent(cleanContent)
    if (parsed.exercises.length >= 2) {
      for (const ex of parsed.exercises) {
        if (ex.diagram && !ex.svgGraphic) {
          ex.statement = `${ex.statement}\n[Nota para el docente: Insertar aquí la imagen correspondiente (${ex.diagram})]`
        }
      }
      const eduMeta = getActiveEducationalLetterhead(content, title, options?.areaOverride)
      const letterhead = getSavedLetterhead()
      if (letterhead?.firmName) eduMeta.schoolName = letterhead.firmName
      if (letterhead?.attorneyName) eduMeta.teacherName = letterhead.attorneyName

      const layoutChoice = resolvePracticeLayout(content, title, eduMeta.gradeSection)

      const practiceDoc = buildPracticeDocxDocument(parsed, eduMeta, filename || title, layoutChoice)
      const blob = await Packer.toBlob(practiceDoc)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const fallbackPracticeName = eduMeta.gradeSection.toUpperCase().includes('PRIMARIA') ? 'Ficha_de_Aplicacion' : 'Practica_Dirigida'
      a.href = url
      a.download = buildSafeDownloadFilename(filename || title, 'docx', fallbackPracticeName)
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      return
    }
  }

  const docChildren: any[] = []
  const eduMeta = getActiveEducationalLetterhead(content, title, options?.areaOverride)
  const letterhead = getSavedLetterhead()
  if (letterhead?.firmName) eduMeta.schoolName = letterhead.firmName
  if (letterhead?.attorneyName) eduMeta.teacherName = letterhead.attorneyName

  // Badge institucional según tipo de documento curricular
  const docBadge = resolvePedagogicalDocBadge(content, title)

  // Encabezado Oficial Institucional MINEDU (Fila superior con datos, insignia y badge azul marino)
  let wordLogoRun: ImageRun | null = null
  if (eduMeta.schoolLogo) {
    const bytes = base64ToUint8Array(eduMeta.schoolLogo)
    if (bytes && bytes.length > 0) {
      try {
        wordLogoRun = new ImageRun({
          data: bytes,
          transformation: { width: 52, height: 52 },
          type: detectImageRunType(bytes),
        })
      } catch (err) {
        console.warn('[ExportDoc] No se pudo incrustar la insignia en Word:', err)
      }
    }
  }

  const printableWidthCmHdr = Math.max(12, 21.0 - (fmt.marginLeftCm || 2.5) - (fmt.marginRightCm || 2.5))
  const totalHeaderWidthDxa = Math.floor(convertMillimetersToTwip(printableWidthCmHdr * 10))
  const headerLogoW = wordLogoRun ? Math.floor(totalHeaderWidthDxa * 0.14) : 0
  const headerBadgeW = Math.floor(totalHeaderWidthDxa * 0.34)
  const headerTextW = totalHeaderWidthDxa - headerLogoW - headerBadgeW
  const headerColWidthsDxa = wordLogoRun ? [headerLogoW, headerTextW, headerBadgeW] : [headerTextW, headerBadgeW]

  const wordHeaderCells: TableCell[] = []
  if (wordLogoRun) {
    wordHeaderCells.push(
      new TableCell({
        width: { size: headerLogoW, type: WidthType.DXA },
        verticalAlign: VerticalAlignTable.CENTER,
        borders: {
          top: { style: BorderStyle.NONE },
          bottom: { style: BorderStyle.NONE },
          left: { style: BorderStyle.NONE },
          right: { style: BorderStyle.NONE },
        },
        margins: { top: 80, bottom: 80, left: 90, right: 50 },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 10, after: 10 },
            children: [wordLogoRun],
          }),
        ],
      })
    )
  }

  wordHeaderCells.push(
    new TableCell({
      width: { size: headerTextW, type: WidthType.DXA },
      verticalAlign: VerticalAlignTable.CENTER,
      borders: {
        top: { style: BorderStyle.NONE },
        bottom: { style: BorderStyle.NONE },
        left: { style: BorderStyle.NONE },
        right: { style: BorderStyle.NONE },
      },
      margins: { top: 110, bottom: 110, left: wordLogoRun ? 90 : 160, right: 100 },
      children: [
        new Paragraph({
          spacing: { before: 0, after: 40, line: 240 },
          children: [
            new TextRun({ text: (eduMeta.schoolName.replace(/^[\s\-–—]+/, '').trim() || 'INSTITUCIÓN EDUCATIVA').toUpperCase(), bold: true, size: 19, font: 'Arial', color: '1E293B' }),
          ],
        }),
        new Paragraph({
          spacing: { before: 0, after: 30, line: 240 },
          children: [
            new TextRun({ text: `Área: ${eduMeta.area}   |   Grado y Sección: ${eduMeta.gradeSection}`, size: 16, font: 'Arial', color: '475569' }),
          ],
        }),
        new Paragraph({
          spacing: { before: 0, after: 0, line: 240 },
          children: [
            new TextRun({ text: `Docente: ${eduMeta.teacherName}   |   Año Lectivo: ${eduMeta.year}`, size: 16, font: 'Arial', color: '475569' }),
          ],
        }),
      ],
    })
  )

  wordHeaderCells.push(
    new TableCell({
      width: { size: headerBadgeW, type: WidthType.DXA },
      verticalAlign: VerticalAlignTable.CENTER,
      borders: {
        top: { style: BorderStyle.NONE },
        bottom: { style: BorderStyle.NONE },
        left: { style: BorderStyle.NONE },
        right: { style: BorderStyle.NONE },
      },
      shading: {
        fill: '1E3A8A',
        type: ShadingType.CLEAR,
      },
      margins: { top: 110, bottom: 110, left: 100, right: 100 },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 20, after: 20, line: 240 },
          children: [
            new TextRun({
              text: docBadge,
              bold: true,
              size: 17,
              font: 'Arial',
              color: 'FFFFFF',
            }),
          ],
        }),
      ],
    })
  )

  const eduHeaderTable = new Table({
    width: { size: totalHeaderWidthDxa, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: headerColWidthsDxa,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
      left: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
      right: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'auto' },
      insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    },
    rows: [
      new TableRow({
        cantSplit: true,
        children: wordHeaderCells,
      }),
    ],
  })

  docChildren.push(eduHeaderTable)
  docChildren.push(new Paragraph({ spacing: { before: 60, after: 80, line: 240 }, children: [] }))

  const cleanContent = sanitizeTerminalBoxChars(replaceLetterheadPlaceholders(content, letterhead))
  const blocks = parseDocumentBlocks(cleanContent)

  for (const block of blocks) {
    switch (block.kind) {
      case 'MAIN_TITLE': {
        const isAnexo = isAnexoHeading(block.text)
        docChildren.push(new Paragraph({
          alignment: AlignmentType.CENTER,
          pageBreakBefore: isAnexo && docChildren.length > 0,
          spacing: { before: isAnexo ? 100 : 120, after: 140, line: 300 },
          keepNext: true,
          children: [new TextRun({
            text: cleanHeading(block.text).toUpperCase(),
            font: 'Arial',
            size: 26, // 13pt oficial A4
            bold: true,
            color: '0F172A',
          })],
        }))
        break
      }

      case 'AUTHORITY':
        for (const l of block.lines) {
          const isSubDirection = l.trim().startsWith('(')
          docChildren.push(new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { before: isSubDirection ? 0 : 100, after: isSubDirection ? 120 : 50, line: 300 },
            keepNext: true,
            children: [new TextRun({
              text: cleanHeading(l),
              font: 'Arial',
              size: 21, // 10.5pt consistente con PDF
              bold: !isSubDirection,
              italics: isSubDirection,
              color: '0F172A',
            })],
          }))
        }
        break

      case 'SUMILLA':
        for (let sIdx = 0; sIdx < block.lines.length; sIdx++) {
          const l = block.lines[sIdx]
          const isLast = sIdx === block.lines.length - 1
          docChildren.push(new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { before: 0, after: isLast ? 140 : 40, line: 300 },
            keepNext: true,
            children: parseInlineMarkdownToDocx(cleanHeading(l), { bold: true, size: 21 }),
          }))
        }
        break

      case 'CLAUSE':
        docChildren.push(new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: { before: 180, after: 80, line: 300 },
          keepNext: true,
          children: [new TextRun({
            text: cleanHeading(block.text),
            font: 'Arial',
            size: 22, // 11pt
            bold: true,
            color: '0F172A',
          })],
        }))
        break

      case 'SECTION': {
        const isAnexo = isAnexoHeading(block.text)
        const isSubSection = /^[IVXLCDM]+(?:\.\d+)+/i.test(block.text)
        const isMainRoman = /^[IVXLCDM]+\.?\s+/i.test(block.text) && !isSubSection

        docChildren.push(new Paragraph({
          alignment: isAnexo ? AlignmentType.CENTER : AlignmentType.LEFT,
          pageBreakBefore: isAnexo && docChildren.length > 0,
          spacing: {
            before: isAnexo ? 100 : (isSubSection ? 80 : 180),
            after: isSubSection ? 60 : 90,
            line: 300,
          },
          keepNext: true,
          children: [new TextRun({
            text: isSubSection && !isMainRoman ? cleanHeading(block.text) : cleanHeading(block.text).toUpperCase(),
            font: 'Arial',
            size: isAnexo ? 25 : (isSubSection ? 21 : 23), // 12.5pt anexo, 11.5pt sección, 10.5pt subsección
            bold: true,
            color: '0F172A',
          })],
        }))
        for (const sl of block.sublines) {
          docChildren.push(new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { before: 0, after: 80, line: 300 },
            children: parseInlineMarkdownToDocx(sl, { size: 21 }),
          }))
        }
        break
      }

      case 'NUMBERED_ITEM': {
        const isSubItem = /^(?:[–—\-•·]|\d{1,2}\))\s+/.test(block.text)
        const isAnnex = /^\d{1,2}-[A-Z]\.?\s+/i.test(block.text)
        const isPetitorioItem = /^\d{1,2}\.\s+Pago\s+de/i.test(block.text)

        docChildren.push(new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: {
            before: 0,
            after: isAnnex ? 40 : (isSubItem ? 40 : 70),
            line: 300,
          },
          indent: (isSubItem || isPetitorioItem) ? { left: 480 } : undefined,
          children: parseInlineMarkdownToDocx(block.text, { size: 21 }),
        }))
        break
      }

      case 'BULLET':
        for (const item of block.items) {
          docChildren.push(new Paragraph({
            alignment: AlignmentType.LEFT,
            indent: { left: 480, hanging: 240 },
            spacing: { before: 0, after: 55, line: 300 },
            children: [
              new TextRun({ text: '•  ', font: 'Arial', size: 21, bold: true }),
              ...parseInlineMarkdownToDocx(item, { size: 21 }),
            ],
          }))
        }
        break

      case 'CHECKBOX_LIST':
        for (const item of block.items) {
          docChildren.push(new Paragraph({
            alignment: AlignmentType.LEFT,
            indent: { left: 480, hanging: 240 },
            spacing: { before: 0, after: 55, line: 300 },
            children: [
              ...parseInlineMarkdownToDocx(item, { size: 21 }),
            ],
          }))
        }
        break

      case 'FIELD':
        for (const f of block.lines) {
          docChildren.push(new Paragraph({
            alignment: AlignmentType.LEFT,
            indent: { left: 360 },
            spacing: { before: 0, after: 40, line: 300 },
            children: parseInlineMarkdownToDocx(f, { size: 20 }),
          }))
        }
        break

      case 'RULE':
        docChildren.push(new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1', space: 4 } },
          spacing: { before: 120, after: 120, line: 240 },
          children: [],
        }))
        break

      case 'SEPARATOR':
        docChildren.push(new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 300, after: 100, line: 360 },
          children: [new TextRun({
            text: '_______________________________',
            font: 'Arial',
            size: 24,
          })],
        }))
        break

      case 'SIGNATURE_LABEL':
        for (const sl of block.lines) {
          const isBold = /^(?:Dr\.|Dra\.|Abog\.|[A-ZÁÉÍÓÚÑ\s]{4,})/i.test(cleanHeading(sl)) && !/^(?:Reg\.|DNI|RUC|CAL|Casilla)/i.test(cleanHeading(sl))
          docChildren.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 40, line: 360 },
            children: parseInlineMarkdownToDocx(sl, { bold: isBold, size: 24 }),
          }))
        }
        break

      case 'DOUBLE_SIGNATURE':
        docChildren.push(new Table({
          width: { size: 8640, type: WidthType.DXA },
          borders: {
            top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
            bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' },
            left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
            right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
            insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'auto' },
            insideVertical: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 4320, type: WidthType.DXA },
                  borders: {
                    top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                    bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                    left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                    right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                  },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 0, after: 40, line: 360 },
                      children: [new TextRun({ text: block.data.left.line || '_______________________________', font: 'Arial', size: 24 })],
                    }),
                    ...(block.data.left.name ? [new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 0, after: 20, line: 360 },
                      children: [new TextRun({ text: block.data.left.name.toUpperCase(), font: 'Arial', size: 24, bold: true })],
                    })] : []),
                    ...(block.data.left.docId ? [new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 0, after: 20, line: 360 },
                      children: [new TextRun({ text: block.data.left.docId, font: 'Arial', size: 24 })],
                    })] : []),
                    ...(block.data.left.role ? [new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 0, after: 0, line: 360 },
                      children: [new TextRun({ text: block.data.left.role, font: 'Arial', size: 24 })],
                    })] : []),
                    ...(block.data.left.extra ? [new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 0, after: 0, line: 360 },
                      children: [new TextRun({ text: block.data.left.extra, font: 'Arial', size: 20, italics: true })],
                    })] : []),
                  ],
                }),
                new TableCell({
                  width: { size: 4320, type: WidthType.DXA },
                  borders: {
                    top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                    bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                    left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                    right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                  },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 0, after: 40, line: 360 },
                      children: [new TextRun({ text: block.data.right.line || '_______________________________', font: 'Arial', size: 24 })],
                    }),
                    ...(block.data.right.name ? [new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 0, after: 20, line: 360 },
                      children: [new TextRun({ text: block.data.right.name, font: 'Arial', size: 24, bold: true })],
                    })] : []),
                    ...(block.data.right.docId ? [new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 0, after: 20, line: 360 },
                      children: [new TextRun({ text: block.data.right.docId, font: 'Arial', size: 24 })],
                    })] : []),
                    ...(block.data.right.role ? [new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 0, after: 0, line: 360 },
                      children: [new TextRun({ text: block.data.right.role, font: 'Arial', size: 24 })],
                    })] : []),
                    ...(block.data.right.extra ? [new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 0, after: 0, line: 360 },
                      children: [new TextRun({ text: block.data.right.extra, font: 'Arial', size: 20, italics: true })],
                    })] : []),
                  ],
                }),
              ],
            }),
          ],
        }))
        break

      case 'TABLE': {
        const isSigTable = block.rows.some(r => r.some(c => /^_{4,}/.test(c.trim()))) ||
          block.headers.some(h => /^_{4,}/.test(h.trim()))
        if (isSigTable) {
          const allRows = block.headers.length > 0 ? [block.headers, ...block.rows] : block.rows
          const leftLines: string[] = []
          const rightLines: string[] = []
          for (const r of allRows) {
            if (r.length >= 2) {
              leftLines.push(r[0])
              rightLines.push(r[1])
            }
          }
          docChildren.push(new Table({
            width: { size: 8640, type: WidthType.DXA },
            borders: {
              top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
              bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' },
              left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
              right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
              insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'auto' },
              insideVertical: { style: BorderStyle.NONE, size: 0, color: 'auto' },
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 4320, type: WidthType.DXA },
                    borders: {
                      top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                      bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                      left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                      right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                    },
                    children: leftLines.map((txt, idx) => new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 0, after: idx === 0 ? 40 : (idx === leftLines.length - 1 ? 0 : 20), line: 360 },
                      children: [new TextRun({
                        text: idx === 1 ? txt.toUpperCase() : txt,
                        font: 'Arial',
                        size: 24,
                        bold: idx === 1,
                      })],
                    })),
                  }),
                  new TableCell({
                    width: { size: 4320, type: WidthType.DXA },
                    borders: {
                      top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                      bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                      left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                      right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                    },
                    children: rightLines.map((txt, idx) => new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 0, after: idx === 0 ? 40 : (idx === rightLines.length - 1 ? 0 : 20), line: 360 },
                      children: [new TextRun({
                        text: idx === 1 ? txt.toUpperCase() : txt,
                        font: 'Arial',
                        size: 24,
                        bold: idx === 1,
                      })],
                    })),
                  }),
                ],
              }),
            ],
          }))
          break
        }

        const numCols = Math.max(block.headers.length, ...block.rows.map(r => r.length), 1)
        const is2Col = numCols === 2
        const is3Col = numCols === 3
        const is4Col = numCols === 4
        const is5Col = numCols === 5

        const hasConceptoHeader = block.headers.some(h => /CONCEPTO/i.test(h)) ||
          block.rows.some(r => r.some(c => /^CONCEPTO$/i.test(c.trim())))
        const hasDataHeader = block.headers.some(h => /^(?:DATO|DETALLE|CAMPO|PARÁMETRO)/i.test(h))
        const isKnownDataTable = block.rows.some(r => r.some(c => /^(?:Fecha de ingreso|Fecha de cese|Cargo desempeñado|Tipo de contrato)/i.test(c)))

        const isDataTable = is2Col && (isKnownDataTable || hasDataHeader || (!hasConceptoHeader && !block.headers.some(h => /MONTO/i.test(h))))
        const isCalcTable = is2Col && !isDataTable

        const printableWidthCm = Math.max(12, 21.0 - (fmt.marginLeftCm || 2.5) - (fmt.marginRightCm || 2.5))
        const totalTableWidthDxa = Math.floor(convertMillimetersToTwip(printableWidthCm * 10))

        const ratios = computePedagogicalTableRatios(numCols, block.headers, block.rows)
        const colWidthsDxa = ratios.map((_, idx) => {
          if (idx < ratios.length - 1) {
            return Math.floor(totalTableWidthDxa * ratios[idx])
          }
          const used = ratios.slice(0, -1).reduce((acc, r) => acc + Math.floor(totalTableWidthDxa * r), 0)
          return Math.max(400, totalTableWidthDxa - used)
        })
        const getColWidthDxa = (colIdx: number): number => colWidthsDxa[colIdx] || colWidthsDxa[0] || 1200

        const tableBorder = { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' }
        const docxRows: TableRow[] = []
        const wordTableFontHalfPt = numCols >= 6 ? 16 : numCols === 5 ? 17 : 18

        // If it's a data table and headers are just DATO / DETALLE, omit header row
        const omitHeader = isDataTable && (block.headers.length === 0 || block.headers.every(h => /^(?:DATO|DETALLE|CAMPO|PARÁMETRO)?$/i.test(cleanHeading(h).trim())))

        if (block.headers.length > 0 && !omitHeader) {
          const headerCells = block.headers.map((h, colIdx) => {
            const widthDxa = getColWidthDxa(colIdx)
            const isMoney = /MONTO/i.test(h)
            return new TableCell({
              width: { size: widthDxa, type: WidthType.DXA },
              verticalAlign: VerticalAlignTable.CENTER,
              margins: { top: 80, bottom: 80, left: 100, right: 100 },
              shading: { fill: 'EBF3FA' }, // Tono azul pizarra suave oficial MINEDU
              borders: {
                top: tableBorder,
                bottom: tableBorder,
                left: tableBorder,
                right: tableBorder,
              },
              children: [
                new Paragraph({
                  alignment: isMoney ? AlignmentType.RIGHT : AlignmentType.LEFT,
                  spacing: { before: 20, after: 20, line: 240 },
                  children: [
                    new TextRun({
                      text: cleanHeading(h).toUpperCase(),
                      font: 'Arial',
                      size: wordTableFontHalfPt, // 8.5-9pt consistente con PDF
                      bold: true,
                      color: '0F172A', // Slate-900
                    }),
                  ],
                }),
              ],
            })
          })
          docxRows.push(new TableRow({ children: headerCells, tableHeader: true, cantSplit: true }))
        }

        const is4ColKV = is4Col && !block.headers.some(h => /MOMENTO|SECUENCIA/i.test(h)) &&
          block.rows.some(r => r.length === 4 && r[0].trim().length <= 30 && r[2].trim().length <= 30)

        for (const rawRow of block.rows) {
          if (omitHeader && rawRow.every(c => /^(?:DATO|DETALLE|CAMPO|PARÁMETRO)?$/i.test(cleanHeading(c).trim()))) {
            continue
          }

          if (isBannerTableRow(rawRow, numCols)) {
            const bannerText = cleanCellText(rawRow[0])
            docxRows.push(
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({
                    columnSpan: numCols,
                    width: { size: totalTableWidthDxa, type: WidthType.DXA },
                    verticalAlign: VerticalAlignTable.CENTER,
                    margins: { top: 80, bottom: 80, left: 100, right: 100 },
                    shading: { fill: 'EBF3FA' },
                    borders: { top: tableBorder, bottom: tableBorder, left: tableBorder, right: tableBorder },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 20, after: 20, line: 240 },
                        children: parseInlineMarkdownToDocx(bannerText, { bold: true, size: wordTableFontHalfPt }),
                      }),
                    ],
                  }),
                ],
              })
            )
            continue
          }

          const row = normalizeTableRow(rawRow, numCols)
          const isTotalRow = row.some(cell => /TOTAL/i.test(cell))
          let totalRowLinesCount = 0
          const cells = row.map((cell, colIdx) => {
            const widthDxa = getColWidthDxa(colIdx)
            const isLabelCol = (isDataTable && colIdx === 0) || (is4ColKV && (colIdx === 0 || colIdx === 2))
            const isMoney = isCalcTable && (colIdx === 1 || /^(?:S\/?\.?|\$)\s*[\d,.]+/i.test(cell))

            const fillShading = isTotalRow ? 'EBF3FA' : (isLabelCol ? 'F8FAFC' : 'FFFFFF')
            const isBold = isTotalRow || isLabelCol

            // Soporte de múltiples párrafos en celdas preservando negritas/cursivas y saltos <br> / \n
            const cellLines = cell
              .split(/<br\s*\/?>|\r?\n/gi)
              .map(s => {
                const prepared = preserveMarkdownCellText(s)
                return isTotalRow ? cleanCellText(prepared).toUpperCase() : prepared
              })
              .filter(line => line.length > 0)
            totalRowLinesCount = Math.max(totalRowLinesCount, cellLines.length)

            const cellParagraphs = (cellLines.length > 0 ? cellLines : ['']).map(lineStr => {
              return new Paragraph({
                alignment: isMoney ? AlignmentType.RIGHT : AlignmentType.LEFT,
                spacing: { before: 20, after: 20, line: 240 },
                children: parseInlineMarkdownToDocx(lineStr, {
                  bold: isBold,
                  size: wordTableFontHalfPt, // 8.5-9pt consistente con PDF
                }),
              })
            })

            return new TableCell({
              width: { size: widthDxa, type: WidthType.DXA },
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              shading: { fill: fillShading },
              borders: {
                top: tableBorder,
                bottom: tableBorder,
                left: tableBorder,
                right: tableBorder,
              },
              children: cellParagraphs,
            })
          })

          // Permitir salto limpio en filas gigantes (p. ej. desarrollo de sesión >25 líneas)
          docxRows.push(new TableRow({ children: cells, cantSplit: totalRowLinesCount <= 25 }))
        }

        docChildren.push(new Table({
          width: { size: totalTableWidthDxa, type: WidthType.DXA },
          layout: TableLayoutType.FIXED,
          columnWidths: colWidthsDxa,
          borders: {
            top: tableBorder,
            bottom: tableBorder,
            left: tableBorder,
            right: tableBorder,
            insideHorizontal: tableBorder,
            insideVertical: tableBorder,
          },
          rows: docxRows,
        }))

        docChildren.push(new Paragraph({
          spacing: { before: 0, after: 100, line: 240 },
          children: [new TextRun({ text: '' })],
        }))
        break
      }

      case 'IMAGE': {
        try {
          const imgBytes = await fetchImageAsUint8Array(block.url)
          if (imgBytes) {
            const dims = await getImageDimensions(imgBytes)
            let imgWidth = 380
            let imgHeight = 240
            if (dims && dims.width > 0 && dims.height > 0) {
              const aspect = dims.width / dims.height
              if (aspect >= 1.3) {
                imgWidth = 380
                imgHeight = Math.min(260, Math.round(380 / aspect))
              } else if (aspect <= 0.85) {
                imgHeight = 260
                imgWidth = Math.round(260 * aspect)
              } else {
                imgWidth = 280
                imgHeight = Math.round(280 / aspect)
              }
            }

            docChildren.push(new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 200, after: 120, line: 360 },
              children: [
                new ImageRun({
                  type: detectImageRunType(imgBytes),
                  data: imgBytes as any,
                  transformation: { width: imgWidth, height: imgHeight },
                } as any),
              ],
            }))
            if (block.alt) {
              docChildren.push(new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 160, line: 360 },
                children: [new TextRun({
                  text: stripAllMarkdown(block.alt),
                  font: 'Arial',
                  size: 20,
                  italics: true,
                  color: '666666',
                })],
              }))
            }
          }
        } catch (e) {
          console.warn('[Docx] Error al incrustar imagen:', e)
        }
        break
      }

      case 'SVG_GRAPHIC': {
        try {
          const pngRes = await svgToHighResPngBuffer(block.svg, 1000, 650)
          if (pngRes) {
            docChildren.push(new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 200, after: 120, line: 360 },
              children: [
                new ImageRun({
                  type: 'png',
                  data: pngRes.buffer as any,
                  transformation: {
                    width: 420,
                    height: Math.round(420 * (pngRes.heightPx / pngRes.widthPx)),
                  },
                } as any),
              ],
            }))
            if (block.title) {
              docChildren.push(new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 160, line: 360 },
                children: [new TextRun({
                  text: stripAllMarkdown(block.title),
                  font: 'Arial',
                  size: 20,
                  italics: true,
                  color: '666666',
                })],
              }))
            }
          }
        } catch (e) {
          console.warn('[Docx] Error al incrustar gráfico SVG:', e)
        }
        break
      }

      case 'PLAIN': {
        const isAnexo = isAnexoHeading(block.text)
        if (isAnexo) {
          docChildren.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            pageBreakBefore: docChildren.length > 0,
            spacing: { before: 100, after: 120, line: 300 },
            keepNext: true,
            children: [new TextRun({
              text: cleanHeading(block.text).toUpperCase(),
              font: 'Arial',
              size: 25,
              bold: true,
              color: '0F172A',
            })],
          }))
          break
        }
        const isDate = /^(?:[A-ZÁÉÍÓÚÑa-záéíóúñ]+,\s+\d{1,2}\s+de\s+[a-z]+\s+de\s+\d{4}\.?)$/i.test(block.text.trim())
        docChildren.push(new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: {
            before: 0,
            after: isDate ? 320 : 90,
            line: 300,
          },
          children: parseInlineMarkdownToDocx(block.text, { size: 21 }),
        }))
        break
      }
    }
  }

  const commonFooter = buildWordPageFooter(eduMeta.schoolName, totalHeaderWidthDxa)
  const runningHeader = buildWordRunningHeader(
    eduMeta.schoolName,
    eduMeta.area,
    eduMeta.grade,
    eduMeta.teacherName,
    eduMeta.year,
    totalHeaderWidthDxa
  )

  // ── Documento OpenXML .docx A4 con tokens de diseño y paginación ──
  const doc = new Document({
    compatibility: {
      version: 15,
    },
    styles: buildDocxStyles(),
    numbering: buildDocxNumbering(),
    creator: letterhead?.firmName || '',
    lastModifiedBy: letterhead?.attorneyName || '',
    revision: 1,
    title: title || filename || '',
    description: '',
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
            },
            margin: {
              top: convertMillimetersToTwip(fmt.marginTopCm * 10),
              bottom: convertMillimetersToTwip(fmt.marginBottomCm * 10),
              left: convertMillimetersToTwip(fmt.marginLeftCm * 10),
              right: convertMillimetersToTwip(fmt.marginRightCm * 10),
              header: 560,
              footer: 560,
            },
          },
          titlePage: true,
        },
        headers: {
          first: new Header({
            children: [],
          }),
          default: runningHeader,
        },
        footers: {
          first: commonFooter,
          default: commonFooter,
        },
        children: docChildren,
      },
    ],
  })

  const blob = await Packer.toBlob(doc)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = buildSafeDownloadFilename(filename || title, 'docx', 'Documento_Pedagogico')
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// ─── GENERADOR NATIVO PDF PARA PRÁCTICAS DIRIGIDAS EN 1 Y 2 COLUMNAS (jsPDF) ─
export function buildPracticePdfDocument(
  pdf: jsPDF,
  data: { title: string; topic: string; preContent?: string[]; exercises: PracticeExerciseItem[]; answerKey: string; postContent?: string[] },
  meta: { schoolName: string; gradeSection: string; teacherName: string; area: string; schoolLogo?: string },
  filename?: string,
  layout?: '1col' | '2col'
): void {
  const { title, topic, preContent, exercises, answerKey, postContent } = data
  const school = sanitizeForPdfText(meta.schoolName || 'Institución Educativa')
  const gradeSec = sanitizeForPdfText(meta.gradeSection || '2° "A" Secundaria')
  const teacher = sanitizeForPdfText(meta.teacherName || 'Profesor(a) de Aula')
  const area = sanitizeForPdfText(meta.area || 'Matemática')

  const pageWidth = 210
  const pageHeight = 297
  const marginLeft = 15
  const marginRight = 15
  const marginTop = 14
  const marginBottom = 14
  const totalContentWidth = pageWidth - marginLeft - marginRight // 180 mm
  const colGap = 8 // mm
  const colWidth = (totalContentWidth - colGap) / 2 // 86 mm

  const isPrimaria = gradeSec.toUpperCase().includes('PRIMARIA')
  const wants2ColExplicit = layout === '2col' || /2\s*col|dos\s*col|preuni/i.test((title || '') + ' ' + (filename || '') + ' ' + (topic || ''))
  const wants1ColExplicit = layout === '1col' || /1\s*col|una\s*col|desarrollo|ficha/i.test((title || '') + ' ' + (filename || '') + ' ' + (topic || ''))
  const is1Col = layout ? layout === '1col' : (wants1ColExplicit || (isPrimaria && !wants2ColExplicit))

  const badgeTitle = (title || (isPrimaria ? 'FICHA DE APLICACIÓN' : 'PRÁCTICA DIRIGIDA')).toUpperCase()
  const topicText = topic ? `TEMA: ${sanitizeForPdfText(topic.toUpperCase())}` : (isPrimaria ? 'ACTIVIDADES DE APRENDIZAJE' : 'APLICACIÓN Y RESOLUCIÓN DE PROBLEMAS')

  const drawPracticeHeader = (isFirstPage: boolean): number => {
    let curY = marginTop
    if (isFirstPage) {
      const boxH = 23
      pdf.setFillColor(248, 250, 252)
      pdf.setDrawColor(203, 213, 225)
      pdf.setLineWidth(0.3)
      pdf.rect(marginLeft, curY, totalContentWidth, boxH, 'FD')

      let textOffsetX = 4
      if (meta.schoolLogo) {
        try {
          pdf.addImage(meta.schoolLogo, 'PNG', marginLeft + 3, curY + 3.5, 16, 16)
          textOffsetX = 22
        } catch {}
      }

      const badgeW = 60
      const badgeH = 14
      const badgeX = marginLeft + totalContentWidth - badgeW - 4
      const badgeY = curY + 4.5
      const maxLeftTextW = Math.max(45, badgeX - (marginLeft + textOffsetX) - 3)

      const clampSinglePdfLine = (txt: string, maxW: number): string => {
        if (pdf.getTextWidth(txt) <= maxW) return txt
        let trimmed = txt
        while (trimmed.length > 4 && pdf.getTextWidth(trimmed + '...') > maxW) {
          trimmed = trimmed.slice(0, -1)
        }
        return trimmed.trimEnd() + '...'
      }

      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(10)
      pdf.setTextColor(30, 41, 59)
      pdf.text(clampSinglePdfLine(school.toUpperCase(), maxLeftTextW), marginLeft + textOffsetX, curY + 6.0)

      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(8)
      pdf.setTextColor(71, 85, 105)
      pdf.text(clampSinglePdfLine(`Área: ${area}   |   Grado y Sección: ${gradeSec}`, maxLeftTextW), marginLeft + textOffsetX, curY + 11.5)
      pdf.text(clampSinglePdfLine(`Docente: ${teacher}   |   Año Lectivo: 2026`, maxLeftTextW), marginLeft + textOffsetX, curY + 16.8)

      pdf.setFillColor(49, 46, 129)
      pdf.setDrawColor(67, 56, 202)
      pdf.rect(badgeX, badgeY, badgeW, badgeH, 'FD')

      const rawBadge = sanitizeForPdfText(badgeTitle)
      const badgeFontSize = rawBadge.length > 22 ? 7.2 : 8.5
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(badgeFontSize)
      pdf.setTextColor(255, 255, 255)
      const badgeLines = pdf.splitTextToSize(rawBadge, badgeW - 5).slice(0, 2)
      const lineStep = badgeFontSize * 0.48
      const startBadgeY = badgeLines.length === 1 ? badgeY + 8.6 : badgeY + 5.8
      badgeLines.forEach((bl: string, idx: number) => {
        const tw = pdf.getTextWidth(bl)
        pdf.text(bl, badgeX + (badgeW - tw) / 2, startBadgeY + idx * lineStep)
      })

      curY += boxH + 5.5

      // Fila de identificación del estudiante (impresa lista para completar)
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(8)
      pdf.setTextColor(30, 41, 59)
      pdf.text('Estudiante:', marginLeft, curY)
      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(100, 116, 139)
      pdf.text('______________________________________________________________', marginLeft + 17, curY)
      pdf.setFont('helvetica', 'bold')
      pdf.setTextColor(30, 41, 59)
      pdf.text('Fecha:', marginLeft + 123, curY)
      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(100, 116, 139)
      pdf.text('___/___/2026', marginLeft + 134, curY)
      pdf.setFont('helvetica', 'bold')
      pdf.setTextColor(30, 41, 59)
      pdf.text('Nota:', marginLeft + 157, curY)
      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(100, 116, 139)
      pdf.text('________', marginLeft + 166, curY)

      curY += 6.5

      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(11)
      pdf.setTextColor(49, 46, 129)
      const topicLines = pdf.splitTextToSize(topicText, totalContentWidth)
      topicLines.forEach((tl: string) => {
        const tw = pdf.getTextWidth(tl)
        pdf.text(tl, marginLeft + (totalContentWidth - tw) / 2, curY)
        curY += 4.5
      })

      pdf.setFont('helvetica', 'italic')
      pdf.setFontSize(7.5)
      pdf.setTextColor(100, 116, 139)
      const instr = is1Col && isPrimaria
        ? 'Instrucciones: Lee atentamente cada actividad, desarróllala con orden y limpieza, y utiliza tus colores o lápiz cuando corresponda.'
        : (is1Col
            ? 'Instrucciones: Lee atentamente cada planteamiento, desarrolla las actividades propuestas y fundamenta tus respuestas.'
            : 'Instrucciones: Lee atentamente cada situación problemática, realiza el planteamiento correspondiente y encierra la alternativa correcta.')
      const instrLines = pdf.splitTextToSize(instr, totalContentWidth)
      instrLines.forEach((il: string) => {
        pdf.text(il, marginLeft, curY)
        curY += 3.2
      })
    } else {
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(8)
      const rightRunning = `${area} · ${gradeSec}`
      const rightW = pdf.getTextWidth(rightRunning)
      const maxRunningLeftW = Math.max(60, totalContentWidth - rightW - 6)

      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(8.5)
      pdf.setTextColor(30, 41, 59)
      let leftRunning = `${school.toUpperCase()} — ${sanitizeForPdfText(badgeTitle)}`
      while (leftRunning.length > 10 && pdf.getTextWidth(leftRunning) > maxRunningLeftW) {
        leftRunning = leftRunning.slice(0, -2).trimEnd() + '...'
      }
      pdf.text(leftRunning, marginLeft, curY + 2)

      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(8)
      pdf.setTextColor(100, 116, 139)
      pdf.text(rightRunning, marginLeft + totalContentWidth - rightW, curY + 2)
      curY += 4
    }

    pdf.setDrawColor(203, 213, 225)
    pdf.setLineWidth(0.3)
    pdf.line(marginLeft, curY, marginLeft + totalContentWidth, curY)
    return curY + 4
  }

  const stmtFontSize = is1Col ? 10.0 : 9.2
  const stmtLineHeight = is1Col ? 4.8 : 4.2
  const optFontSize = is1Col ? 9.2 : 8.8
  const optLineHeight = is1Col ? 4.4 : 4.0
  const maxAllowedY = pageHeight - marginBottom - 4

  const measureExerciseHeight = (ex: PracticeExerciseItem, currentWidth: number): number => {
    let h = 0
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(stmtFontSize)
    const numWidth = pdf.getTextWidth(`${ex.num}. `)

    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(stmtFontSize)
    const stmtLines = pdf.splitTextToSize(sanitizeForPdfText(cleanAllResidualCodeFences(ex.statement)), currentWidth - numWidth)
    h += Math.max(1, stmtLines.length) * stmtLineHeight

    if (ex.pngDataUrl) {
      h += (is1Col ? 45 : 30) + 4
    } else if (ex.diagram) {
      const diagText = sanitizeForPdfText(ex.diagram)
      const diagLines = pdf.splitTextToSize(`[${diagText}]`, currentWidth - 4)
      h += Math.max(7.0, diagLines.length * 3.4 + 2.5) + 4
    }

    if (ex.options && ex.options.length > 0) {
      h += 1.0
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(optFontSize)
      for (const opt of ex.options) {
        const optLines = pdf.splitTextToSize(sanitizeForPdfText(opt), currentWidth)
        h += Math.max(1, optLines.length) * optLineHeight
      }
    } else {
      h += 9.5
    }
    return h
  }

  const drawSingleExercise = (ex: PracticeExerciseItem, startX: number, startY: number, currentWidth: number): number => {
    let y = startY
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(stmtFontSize)
    pdf.setTextColor(30, 27, 75)
    const numPrefix = `${ex.num}. `
    const numWidth = pdf.getTextWidth(numPrefix)
    pdf.text(numPrefix, startX, y)

    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(stmtFontSize)
    pdf.setTextColor(15, 23, 42)
    const stmtLines = pdf.splitTextToSize(sanitizeForPdfText(cleanAllResidualCodeFences(ex.statement)), currentWidth - numWidth)
    if (stmtLines.length > 0) {
      pdf.text(stmtLines[0], startX + numWidth, y)
      y += stmtLineHeight
      for (let j = 1; j < stmtLines.length; j++) {
        pdf.text(stmtLines[j], startX, y)
        y += stmtLineHeight
      }
    }

    if (ex.pngDataUrl) {
      y += 1.5
      const imgW = Math.min(currentWidth * 0.95, is1Col ? 100 : 55)
      const imgH = is1Col ? 45 : 30
      pdf.addImage(ex.pngDataUrl, 'PNG', startX + (currentWidth - imgW) / 2, y, imgW, imgH)
      y += imgH + 2.5
    } else if (ex.diagram) {
      y += 1.5
      pdf.setFillColor(248, 250, 252)
      pdf.setDrawColor(203, 213, 225)
      pdf.setLineWidth(0.2)
      const diagText = sanitizeForPdfText(ex.diagram)
      const diagLines = pdf.splitTextToSize(`[${diagText}]`, currentWidth - 4)
      const diagBoxH = Math.max(7.0, diagLines.length * 3.4 + 2.5)
      pdf.rect(startX, y, currentWidth, diagBoxH, 'FD')

      pdf.setFont('helvetica', 'italic')
      pdf.setFontSize(8.0)
      pdf.setTextColor(71, 85, 105)
      diagLines.forEach((dl: string, dIdx: number) => {
        pdf.text(dl, startX + 2, y + 3.5 + (dIdx * 3.4))
      })
      y += diagBoxH + 2.5
    }

    if (ex.options && ex.options.length > 0) {
      y += 1.0
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(optFontSize)
      pdf.setTextColor(51, 65, 85)
      for (const opt of ex.options) {
        const cleanOpt = sanitizeForPdfText(opt)
        const optLines = pdf.splitTextToSize(cleanOpt, currentWidth)
        optLines.forEach((ol: string) => {
          pdf.text(ol, startX, y)
          y += optLineHeight
        })
      }
    } else {
      y += 1.5
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(8.0)
      pdf.setTextColor(148, 163, 184)
      pdf.text(is1Col
        ? 'Rpta: ............................................................................................................................................................................'
        : 'Rpta: ....................................................................', startX, y)
      y += 4.0
      pdf.text(is1Col
        ? '          ............................................................................................................................................................................'
        : '          ....................................................................', startX, y)
      y += 4.0
    }

    return y
  }

  let curPageStartY = drawPracticeHeader(true)
  let lastUsedY = curPageStartY

  if (preContent && preContent.length > 0) {
    let preY = curPageStartY
    for (const rawPre of preContent) {
      const trimmedPre = rawPre.trim()
      if (!trimmedPre) {
        preY += 1.5
        continue
      }
      const isPreHeading = /^#{1,4}\s+/.test(trimmedPre) || (/^[A-ZÁÉÍÓÚÑ0-9\s:."-]{4,80}$/.test(trimmedPre) && trimmedPre.endsWith(':'))
      const cleanPre = sanitizeForPdfText(trimmedPre.replace(/^#{1,4}\s+/, ''))
      if (!cleanPre) continue
      pdf.setFont('helvetica', isPreHeading ? 'bold' : 'normal')
      pdf.setFontSize(isPreHeading ? 9.5 : 9.0)
      pdf.setTextColor(isPreHeading ? 30 : 30, isPreHeading ? 58 : 41, isPreHeading ? 138 : 59)
      const wrappedPre = pdf.splitTextToSize(cleanPre, totalContentWidth)
      for (const pl of wrappedPre) {
        if (preY + 4.5 > maxAllowedY) {
          pdf.addPage()
          preY = drawPracticeHeader(false)
          pdf.setFont('helvetica', isPreHeading ? 'bold' : 'normal')
          pdf.setFontSize(isPreHeading ? 9.5 : 9.0)
          pdf.setTextColor(isPreHeading ? 30 : 30, isPreHeading ? 58 : 41, isPreHeading ? 138 : 59)
        }
        pdf.text(pl, marginLeft, preY)
        preY += 4.2
      }
      preY += 1.2
    }
    pdf.setDrawColor(226, 232, 240)
    pdf.setLineWidth(0.25)
    pdf.line(marginLeft, preY, marginLeft + totalContentWidth, preY)
    curPageStartY = preY + 4
    lastUsedY = curPageStartY
  }

  if (is1Col) {
    let y = curPageStartY
    for (const ex of exercises) {
      const h = measureExerciseHeight(ex, totalContentWidth)
      if (y + h > maxAllowedY && y > curPageStartY + 5) {
        pdf.addPage()
        curPageStartY = drawPracticeHeader(false)
        y = curPageStartY
      }
      y = drawSingleExercise(ex, marginLeft, y, totalContentWidth) + 5.5
      lastUsedY = y
    }
  } else {
    // Modo 2 columnas equilibradas por página (ej. 1-5 izquierda, 6-10 derecha) sin desbordes ni saltos prematuros
    let idx = 0
    let isFirst = true
    const rightStartX = marginLeft + colWidth + colGap
    const midLineX = marginLeft + colWidth + (colGap / 2)

    while (idx < exercises.length) {
      if (!isFirst) {
        pdf.addPage()
        curPageStartY = drawPracticeHeader(false)
      }
      isFirst = false

      const minGap = 4.5
      const avail = maxAllowedY - curPageStartY
      const remaining = exercises.slice(idx)
      const heights = remaining.map(ex => measureExerciseHeight(ex, colWidth))

      const sumColH = (start: number, end: number): number => {
        if (end <= start) return 0
        let total = 0
        for (let k = start; k < end; k++) total += heights[k]
        return total + Math.max(0, end - start - 1) * minGap
      }

      // Buscar el mayor prefijo de ejercicios [0..count) divisible equilibradamente entre izquierda y derecha
      let bestCount = 1
      let bestSplit = 1
      for (let count = remaining.length; count >= 1; count--) {
        if (count === 1) {
          bestCount = 1
          bestSplit = 1
          break
        }
        const candidateSplits = [Math.ceil(count / 2), Math.floor(count / 2), Math.min(count - 1, Math.ceil(count / 2) + 1), Math.max(1, Math.floor(count / 2) - 1)]
        let foundSplit = -1
        for (const sp of candidateSplits) {
          if (sp < 1 || sp > count) continue
          const leftH = sumColH(0, sp)
          const rightH = sumColH(sp, count)
          if (leftH <= avail && rightH <= avail) {
            foundSplit = sp
            break
          }
        }
        if (foundSplit !== -1) {
          bestCount = count
          bestSplit = foundSplit
          break
        }
      }

      const pageLeft = remaining.slice(0, bestSplit)
      const pageRight = remaining.slice(bestSplit, bestCount)
      idx += bestCount

      const isFinalPage = idx >= exercises.length
      const keyReserve = (isFinalPage && answerKey) ? 12 : 0
      const targetAvail = Math.max(
        Math.max(sumColH(0, bestSplit), sumColH(bestSplit, bestCount)),
        avail - keyReserve
      )

      const renderColBalanced = (colList: PracticeExerciseItem[], startX: number): number => {
        if (colList.length === 0) return curPageStartY
        const contentH = colList.reduce((sum, item) => sum + measureExerciseHeight(item, colWidth), 0)
        const gap = colList.length > 1
          ? Math.min(Math.max((targetAvail - contentH) / (colList.length - 0.5), 4.5), 14.0)
          : 6.0
        let y = curPageStartY
        for (const item of colList) {
          y = drawSingleExercise(item, startX, y, colWidth) + gap
        }
        return y
      }

      const leftEndY = renderColBalanced(pageLeft, marginLeft)
      const rightEndY = renderColBalanced(pageRight, rightStartX)
      lastUsedY = Math.max(leftEndY, rightEndY)

      if (pageRight.length > 0) {
        const dividerBottom = Math.min(lastUsedY, maxAllowedY)
        pdf.setDrawColor(226, 232, 240)
        pdf.setLineWidth(0.3)
        pdf.line(midLineX, curPageStartY - 1, midLineX, dividerBottom)
      }
    }
  }

  // Clave de respuestas: al pie si cabe cómodamente en la última página, sino en página nueva
  if (answerKey) {
    const cleanKey = sanitizeForPdfText(answerKey.replace(/^(?:#{1,6}\s*)?CLAVE\s+DE\s+RESPUESTAS\s*:?\s*/i, ''))
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(8.2)
    const keyLines = pdf.splitTextToSize(`CLAVE DE RESPUESTAS:  ${cleanKey}`, totalContentWidth - 8)
    const keyBoxH = Math.max(7, keyLines.length * 3.8 + 3)
    const hasPostContent = Boolean(postContent && postContent.some(l => l.trim().length > 0))

    let keyY = hasPostContent
      ? lastUsedY + 4
      : Math.max(lastUsedY + 3, pageHeight - marginBottom - keyBoxH - 3)
    if (lastUsedY + keyBoxH + 4 > pageHeight - marginBottom) {
      pdf.addPage()
      curPageStartY = drawPracticeHeader(false)
      keyY = curPageStartY + 2
      lastUsedY = keyY + keyBoxH
    } else {
      lastUsedY = keyY + keyBoxH
    }

    pdf.setFillColor(241, 245, 249)
    pdf.setDrawColor(203, 213, 225)
    pdf.setLineWidth(0.3)
    pdf.rect(marginLeft, keyY, totalContentWidth, keyBoxH, 'FD')
    pdf.setTextColor(30, 41, 59)
    keyLines.forEach((kl: string, kIdx: number) => {
      pdf.text(kl, marginLeft + 4, keyY + 4.5 + kIdx * 3.8)
    })
  }

  // Anexos / Fundamentación Teórica / Rúbricas posteriores si existen
  if (postContent && postContent.length > 0) {
    const postText = postContent.join('\n').trim()
    if (postText) {
      const postBlocks = parseDocumentBlocks(postText)
      if (postBlocks.length > 0) {
        let py = lastUsedY + 7
        if (py > maxAllowedY - 22) {
          pdf.addPage()
          py = drawPracticeHeader(false)
        }
        const writeWrappedPostLines = (raw: string, fontStyle: 'normal' | 'bold' | 'italic', fontSize: number, indentX = 0, stepY = 4.2, color: [number, number, number] = [51, 65, 85]) => {
          const sanitizedRaw = cleanAllResidualCodeFences(raw)
          if (!sanitizedRaw) return
          const cleanStr = sanitizeForPdfText(sanitizedRaw)
          if (!cleanStr) return
          pdf.setFont('helvetica', fontStyle)
          pdf.setFontSize(fontSize)
          pdf.setTextColor(color[0], color[1], color[2])
          const lines = pdf.splitTextToSize(cleanStr, totalContentWidth - indentX)
          lines.forEach((l: string) => {
            if (py > maxAllowedY) {
              pdf.addPage()
              py = drawPracticeHeader(false)
              // Reaplicar estilo de fuente tras drawPracticeHeader
              pdf.setFont('helvetica', fontStyle)
              pdf.setFontSize(fontSize)
              pdf.setTextColor(color[0], color[1], color[2])
            }
            pdf.text(l, marginLeft + indentX, py)
            py += stepY
          })
        }

        for (const pb of postBlocks) {
          if (pb.kind === 'MAIN_TITLE' || pb.kind === 'SECTION' || pb.kind === 'CLAUSE') {
            if (py > maxAllowedY - 12) {
              pdf.addPage()
              py = drawPracticeHeader(false)
            }
            writeWrappedPostLines(cleanHeading(pb.text).toUpperCase(), 'bold', 10, 0, 4.8, [30, 58, 138])
            if ('sublines' in pb && pb.sublines && pb.sublines.length > 0) {
              for (const sl of pb.sublines) {
                const isBulleted = /^\s*[-•·]\s+/.test(sl)
                writeWrappedPostLines(sl.replace(/^\s*[-·]\s+/, '• '), 'normal', 9, isBulleted ? 2 : 0, 4.2, [51, 65, 85])
              }
            }
            py += 1.5
          } else if (pb.kind === 'NUMBERED_ITEM') {
            writeWrappedPostLines(pb.text, 'normal', 9, 0, 4.3, [30, 41, 59])
            py += 0.8
          } else if (pb.kind === 'TABLE') {
            const numCols = Math.max(pb.headers.length, ...pb.rows.map(r => r.length), 1)
            const ratios = computePedagogicalTableRatios(numCols, pb.headers, pb.rows)
            const colWidths = ratios.map(r => totalContentWidth * r)
            const hasHeaders = pb.headers.length > 0
            const normalizedHeaders = hasHeaders ? normalizeTableRow(pb.headers, numCols) : []
            const headerLayout = hasHeaders
              ? computePdfTableHeaderLayout(pdf, normalizedHeaders, colWidths, numCols)
              : { fontSizePt: 8, linesPerCol: [] as string[][], lineHeightMm: 3.5 }
            const headerH = hasHeaders
              ? Math.max(7, Math.max(...headerLayout.linesPerCol.map(hl => hl.length), 1) * headerLayout.lineHeightMm + 3)
              : 0

            const practiceRowMeta = pb.rows.map((rawRow) => {
              const row = normalizeTableRow(rawRow, numCols)
              const styledCols = row.map((cell, cIdx) => {
                const w = colWidths[cIdx] || colWidths[0]
                return wrapStyledPdfText(pdf, preserveMarkdownCellText(cell), Math.max(10, w - 3.6), 8)
              })
              const rowH = Math.max(6, Math.max(...styledCols.map(c => c.length), 1) * 3.5 + 2.5)
              return { row, styledCols, rowH }
            })

            const drawPracticeTableHeader = () => {
              if (!hasHeaders) return
              let hx = marginLeft
              normalizedHeaders.forEach((_, cIdx) => {
                const w = colWidths[cIdx] || colWidths[0]
                pdf.setFillColor(235, 243, 250)
                pdf.setDrawColor(203, 213, 225)
                pdf.setLineWidth(0.25)
                pdf.rect(hx, py, w, headerH, 'FD')
                pdf.setFont('helvetica', 'bold')
                pdf.setFontSize(headerLayout.fontSizePt)
                pdf.setTextColor(15, 23, 42)
                headerLayout.linesPerCol[cIdx].forEach((hl: string, lIdx: number) => {
                  pdf.text(hl, hx + 1.8, py + 4.2 + lIdx * headerLayout.lineHeightMm)
                })
                hx += w
              })
              py += headerH
            }

            if (hasHeaders) {
              const firstRowH = practiceRowMeta[0]?.rowH || 0
              if (py + headerH + firstRowH > maxAllowedY) {
                pdf.addPage()
                py = drawPracticeHeader(false)
              }
              drawPracticeTableHeader()
            }

            for (const rMeta of practiceRowMeta) {
              if (py + rMeta.rowH > maxAllowedY) {
                pdf.addPage()
                py = drawPracticeHeader(false)
                drawPracticeTableHeader()
              }
              let rx = marginLeft
              rMeta.row.forEach((_, cIdx) => {
                const w = colWidths[cIdx] || colWidths[0]
                pdf.setFillColor(255, 255, 255)
                pdf.setDrawColor(203, 213, 225)
                pdf.setLineWidth(0.25)
                pdf.rect(rx, py, w, rMeta.rowH, 'FD')
                pdf.setTextColor(30, 41, 59)
                rMeta.styledCols[cIdx].forEach((lineSegs, lIdx) => {
                  drawPdfStyledLine(pdf, lineSegs, rx + 1.8, py + 3.8 + lIdx * 3.5, 8)
                })
                rx += w
              })
              py += rMeta.rowH
            }
            py += 4
          } else if (pb.kind === 'BULLET') {
            for (const item of pb.items) {
              writeWrappedPostLines(`• ${cleanHeading(item)}`, 'normal', 9, 2, 4.2, [51, 65, 85])
            }
          } else if (pb.kind === 'CHECKBOX_LIST') {
            for (const item of pb.items) {
              writeWrappedPostLines(item, 'normal', 9, 2, 4.2, [51, 65, 85])
            }
          } else if (pb.kind === 'FIELD' || pb.kind === 'SUMILLA' || pb.kind === 'AUTHORITY') {
            for (const ln of pb.lines) {
              writeWrappedPostLines(cleanHeading(ln), 'normal', 9, 0, 4.2, [51, 65, 85])
            }
          } else if (pb.kind === 'RULE' || pb.kind === 'SEPARATOR') {
            if (py > maxAllowedY - 4) {
              pdf.addPage()
              py = drawPracticeHeader(false)
            }
            pdf.setDrawColor(203, 213, 225)
            pdf.setLineWidth(0.25)
            pdf.line(marginLeft, py, marginLeft + totalContentWidth, py)
            py += 3
          } else if (pb.kind === 'PLAIN') {
            writeWrappedPostLines(pb.text, 'normal', 9, 0, 4.2, [51, 65, 85])
          }
        }
      }
    }
  }

  // Pie de página dinámico en todas las páginas
  const totalPages = (pdf as any).internal.getNumberOfPages()
  const footerY = pageHeight - 5
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(7)
    pdf.setTextColor(148, 163, 184)
    pdf.text('Documento Curricular Oficial — Generado para uso docente', marginLeft, footerY)
    const pageStr = `Página ${p} de ${totalPages}`
    const pageStrW = pdf.getTextWidth(pageStr)
    pdf.text(pageStr, marginLeft + totalContentWidth - pageStrW, footerY)
  }
}

// ─── GENERADOR NATIVO PDF OFICIAL A4 (jsPDF) ──────────────────────────────────
export async function generatePdfDocBlob(
  filename: string,
  content: string,
  title?: string,
  options?: DocFormatOptions
): Promise<{ blob: Blob; filename: string }> {
  const { pdf, downloadFilename } = await buildPdfDocInstance(filename, content, title, options)
  return { blob: pdf.output('blob'), filename: downloadFilename }
}

export async function downloadPdfDoc(
  filename: string,
  content: string,
  title?: string,
  options?: DocFormatOptions
): Promise<void> {
  const { pdf, downloadFilename } = await buildPdfDocInstance(filename, content, title, options)
  pdf.save(downloadFilename)
}

async function buildPdfDocInstance(
  filename: string,
  content: string,
  title?: string,
  options?: DocFormatOptions
): Promise<{ pdf: jsPDF; downloadFilename: string }> {
  const downloadFilename = buildSafeDownloadFilename(filename || title, 'pdf', 'Documento_Pedagogico')

  // 0B. Capa 2 directa PDF: Sesión de Aprendizaje JSON V2
  const structuredSession = extractStructuredSessionV2(content)
  if (structuredSession) {
    const eduMeta = getActiveEducationalLetterhead(content, title, options?.areaOverride)
    const letterhead = getSavedLetterhead()
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    buildStructuredSessionPdf(pdf, structuredSession, {
      schoolName: letterhead?.firmName || eduMeta.schoolName || '',
      year: eduMeta.year,
    })
    return {
      pdf,
      downloadFilename: buildSafeDownloadFilename(filename || title, 'pdf', 'Sesion_Aprendizaje_CNEB'),
    }
  }

  // 0A. Capa 2 directa PDF: Examen Estructurado JSON V2 (4 bloques con saltos de página)
  const structuredV2 = extractStructuredExamV2(content)
  if (structuredV2) {
    const eduMeta = getActiveEducationalLetterhead(content, title, options?.areaOverride)
    const letterhead = getSavedLetterhead()
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    buildStructuredExamPdf(pdf, structuredV2, {
      schoolName: letterhead?.firmName || eduMeta.schoolName || '',
      teacherName: letterhead?.attorneyName || eduMeta.teacherName || '',
      year: eduMeta.year,
    })
    return {
      pdf,
      downloadFilename: buildSafeDownloadFilename(
        structuredV2.examen_estudiante.titulo || filename || title,
        'pdf',
        'Evaluacion_CNEB'
      ),
    }
  }

  const editorialKind = detectEditorialDocKind(content, title)

  // 0. Motor Editorial Unificado PDF 1:1 para TODOS los documentos pedagógicos
  if (editorialKind === 'EXAMEN' || !isPracticeDoc(content, title)) {
    const eduMeta = getActiveEducationalLetterhead(content, title, options?.areaOverride)
    const letterhead = getSavedLetterhead()
    const schoolName = letterhead?.firmName || eduMeta.schoolName || ''
    const teacherName = letterhead?.attorneyName || eduMeta.teacherName || ''
    const figures = await extractExamFigureAssets(content)
    const metaPayload: EditorialMeta = {
      title: title || filename || docKindLabel(editorialKind),
      schoolName,
      teacherName,
      area: eduMeta.area,
      grade: eduMeta.grade,
      gradeSection: eduMeta.gradeSection,
      year: eduMeta.year,
    }

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    })
    if (editorialKind === 'EXAMEN') {
      buildStudentExamPdf(pdf, content, metaPayload, title || filename, figures)
    } else {
      buildEditorialPdf(pdf, content, metaPayload, title || filename, editorialKind)
    }
    return { pdf, downloadFilename }
  }

  // 1. Detección de Práctica Dirigida / Ficha de Ejercicios en 1 o 2 Columnas para PDF
  if (isPracticeDoc(content, title)) {
    const cleanContent = sanitizeTerminalBoxChars(content)
    const parsed = parsePracticeContent(cleanContent)
    if (parsed.exercises.length >= 2) {
      for (const ex of parsed.exercises) {
        if (ex.diagram && !ex.svgGraphic) {
          ex.statement = `${ex.statement}\n[Nota para el docente: Insertar aquí la imagen correspondiente (${ex.diagram})]`
        }
      }
      const eduMeta = getActiveEducationalLetterhead(content, title, options?.areaOverride)
      const letterhead = getSavedLetterhead()
      if (letterhead?.firmName) eduMeta.schoolName = letterhead.firmName
      if (letterhead?.attorneyName) eduMeta.teacherName = letterhead.attorneyName

      const layoutChoice = resolvePracticeLayout(content, title, eduMeta.gradeSection)

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      })
      buildPracticePdfDocument(pdf, parsed, eduMeta, filename || title, layoutChoice)
      return { pdf, downloadFilename }
    }
  }
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  const fmt = { ...DEFAULT_LEGAL_FORMAT, ...options } as Required<DocFormatOptions>
  const pageWidth = 210
  const pageHeight = 297
  const marginLeft = Math.max(12, Math.min(35, (fmt.marginLeftCm || 2.5) * 10))
  const marginRight = Math.max(12, Math.min(35, (fmt.marginRightCm || 2.5) * 10))
  const marginTop = Math.max(15, Math.min(35, (fmt.marginTopCm || 2.5) * 10))
  const marginBottom = Math.max(18, Math.min(35, (fmt.marginBottomCm || 2.5) * 10))
  const contentWidth = pageWidth - marginLeft - marginRight // 160 mm por defecto
  const safeTextWidth = contentWidth - 2 // 158 mm margen de seguridad anti-desborde
  const pageStartY = Math.max(marginTop, 26)
  const maxBodyY = pageHeight - Math.max(marginBottom, 18) - 4

  const eduMeta = getActiveEducationalLetterhead(content, title, options?.areaOverride)
  const letterhead = getSavedLetterhead()
  if (letterhead?.firmName) eduMeta.schoolName = letterhead.firmName
  if (letterhead?.attorneyName) eduMeta.teacherName = letterhead.attorneyName
  const cleanSchoolName = eduMeta.schoolName.replace(/^[\s\-–—]+/, '').trim() || 'Institución Educativa'
  const docBadge = resolvePedagogicalDocBadge(content, title)

  let currentY = marginTop

  // Encabezado Oficial Institucional MINEDU en Página 1 (idéntico al Word: caja blanca + badge azul marino #1E3A8A)
  const drawFirstPageHeaderBox = () => {
    const boxY = marginTop
    const badgeW = Math.round(contentWidth * 0.34)
    const leftW = contentWidth - badgeW

    let textX = marginLeft + 4
    if (eduMeta.schoolLogo) {
      textX = marginLeft + 18.5
    }
    const maxMetaW = Math.max(30, leftW - (textX - marginLeft) - 3)

    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(9.5)
    const schoolLines = pdf.splitTextToSize(sanitizeForPdfText(cleanSchoolName).toUpperCase(), maxMetaW).slice(0, 2)

    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(8.0)
    const line1Lines = pdf.splitTextToSize(
      sanitizeForPdfText(`Área: ${eduMeta.area}   |   Grado y Sección: ${eduMeta.gradeSection}`),
      maxMetaW
    ).slice(0, 2)
    const line2Lines = pdf.splitTextToSize(
      sanitizeForPdfText(`Docente: ${eduMeta.teacherName}   |   Año Lectivo: ${eduMeta.year}`),
      maxMetaW
    ).slice(0, 2)

    const textBlockH = 4.0 + schoolLines.length * 4.2 + 0.8 + line1Lines.length * 3.8 + line2Lines.length * 3.8 + 2.8
    const boxH = Math.max(19, textBlockH)

    // Caja principal con borde #CBD5E1
    pdf.setDrawColor(203, 213, 225)
    pdf.setLineWidth(0.3)
    pdf.setFillColor(255, 255, 255)
    pdf.rect(marginLeft, boxY, leftW, boxH, 'FD')

    // Badge azul marino #1E3A8A a la derecha
    pdf.setFillColor(30, 58, 138)
    pdf.rect(marginLeft + leftW, boxY, badgeW, boxH, 'F')
    pdf.setDrawColor(203, 213, 225)
    pdf.rect(marginLeft + leftW, boxY, badgeW, boxH, 'S')

    if (eduMeta.schoolLogo) {
      try {
        pdf.addImage(eduMeta.schoolLogo, 'PNG', marginLeft + 3, boxY + (boxH - 13) / 2, 13, 13)
      } catch {}
    }

    let metaY = boxY + 5.2
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(9.5)
    pdf.setTextColor(30, 41, 59)
    schoolLines.forEach((sl: string) => {
      pdf.text(sl, textX, metaY)
      metaY += 4.2
    })
    metaY += 0.6

    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(8.0)
    pdf.setTextColor(71, 85, 105)
    line1Lines.forEach((l1: string) => {
      pdf.text(l1, textX, metaY)
      metaY += 3.8
    })
    line2Lines.forEach((l2: string) => {
      pdf.text(l2, textX, metaY)
      metaY += 3.8
    })

    // Texto del badge azul marino centrado vertical y horizontalmente
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(8.5)
    pdf.setTextColor(255, 255, 255)
    const badgeLines = pdf.splitTextToSize(sanitizeForPdfText(docBadge), badgeW - 6)
    const badgeStartY = boxY + (boxH - (badgeLines.length - 1) * 3.8) / 2 + 1.1
    badgeLines.forEach((bl: string, idx: number) => {
      const bw = pdf.getTextWidth(bl)
      pdf.text(bl, marginLeft + leftW + (badgeW - bw) / 2, badgeStartY + idx * 3.8)
    })

    return boxY + boxH + 6
  }

  const addHeader = (pageNum: number) => {
    if (pageNum === 1) return
    // Encabezado compacto en páginas siguientes (2+) idéntico al Word
    let textX = marginLeft
    if (eduMeta.schoolLogo) {
      try {
        pdf.addImage(eduMeta.schoolLogo, 'PNG', marginLeft, 9, 10, 10)
        textX = marginLeft + 12.5
      } catch {}
    }

    const availHeaderW = pageWidth - marginRight - textX
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(8.5)
    pdf.setTextColor(30, 41, 59)
    const hdrSchool = pdf.splitTextToSize(sanitizeForPdfText(cleanSchoolName).toUpperCase(), availHeaderW)[0] || ''
    pdf.text(hdrSchool, textX, 13.5)

    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(7.5)
    pdf.setTextColor(100, 116, 139)
    const hdrMeta = pdf.splitTextToSize(
      sanitizeForPdfText(`${eduMeta.area} · ${eduMeta.grade} · Docente: ${eduMeta.teacherName} · Año Lectivo: ${eduMeta.year}`),
      availHeaderW
    )[0] || ''
    pdf.text(hdrMeta, textX, 17.8)

    pdf.setDrawColor(203, 213, 225)
    pdf.setLineWidth(0.25)
    pdf.line(marginLeft, 20.5, pageWidth - marginRight, 20.5)
  }

  const addFooter = (pageNum: number, totalPages: number) => {
    const footerY = pageHeight - 11
    pdf.setDrawColor(226, 232, 240)
    pdf.setLineWidth(0.2)
    pdf.line(marginLeft, footerY - 2.5, pageWidth - marginRight, footerY - 2.5)

    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(7.8)
    pdf.setTextColor(100, 116, 139)
    pdf.text(sanitizeForPdfText(`${cleanSchoolName} · CNEB / MINEDU`), marginLeft, footerY + 1.5)

    const pageStr = `Página ${pageNum} de ${totalPages}`
    const pageStrWidth = pdf.getTextWidth(pageStr)
    const pageX = pageWidth - marginRight - pageStrWidth
    pdf.text(pageStr, pageX, footerY + 1.5)
  }

  currentY = drawFirstPageHeaderBox()

  const cleanContent = sanitizeTerminalBoxChars(replaceLetterheadPlaceholders(content, letterhead))
  const blocks = parseDocumentBlocks(cleanContent)

  for (const block of blocks) {
    switch (block.kind) {
      case 'MAIN_TITLE': {
        const isAnexo = isAnexoHeading(block.text)
        if (isAnexo && (pdf.getNumberOfPages() > 1 || currentY > pageStartY + 2 || blocks.indexOf(block) > 0)) {
          pdf.addPage()
          currentY = pageStartY
        } else {
          currentY += 3.5
          if (currentY > maxBodyY - 12) {
            pdf.addPage()
            currentY = pageStartY
          }
        }
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(13)
        pdf.setTextColor(15, 23, 42)
        const wrapped = pdf.splitTextToSize(sanitizeForPdfText(cleanHeading(block.text)).toUpperCase(), safeTextWidth)
        wrapped.forEach((wl: string) => {
          if (currentY > maxBodyY) {
            pdf.addPage()
            currentY = pageStartY
          }
          const textW = pdf.getTextWidth(wl)
          const xPos = marginLeft + (contentWidth - textW) / 2
          pdf.text(wl, xPos, currentY)
          currentY += 5.4
        })
        currentY += 2
        break
      }

      case 'SUMILLA': {
        pdf.setTextColor(15, 23, 42)
        const sumillaWidth = Math.min(95, contentWidth * 0.62)
        const sumillaX = pageWidth - marginRight - sumillaWidth
        for (const l of block.lines) {
          const styledLines = wrapStyledPdfText(pdf, cleanHeading(l), sumillaWidth - 2, 10.5, { bold: true })
          styledLines.forEach((lineSegs) => {
            if (currentY > maxBodyY) {
              pdf.addPage()
              currentY = pageStartY
            }
            drawPdfStyledLine(pdf, lineSegs, sumillaX, currentY, 10.5)
            currentY += 4.8
          })
        }
        currentY += 2
        break
      }

      case 'AUTHORITY': {
        currentY += 2.5
        for (const l of block.lines) {
          const isSub = l.trim().startsWith('(')
          pdf.setFont('helvetica', isSub ? 'italic' : 'bold')
          pdf.setFontSize(10.5)
          pdf.setTextColor(15, 23, 42)
          const raw = sanitizeForPdfText(cleanHeading(l))
          const textToPrint = isSub ? raw : raw.toUpperCase()
          const wrapped = pdf.splitTextToSize(textToPrint, safeTextWidth)
          wrapped.forEach((wl: string) => {
            if (currentY > maxBodyY) {
              pdf.addPage()
              currentY = pageStartY
            }
            pdf.text(wl, marginLeft, currentY)
            currentY += 4.8
          })
        }
        currentY += 1.5
        break
      }

      case 'CLAUSE': {
        currentY += 3.5
        if (currentY > maxBodyY - 10) {
          pdf.addPage()
          currentY = pageStartY
        }
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(11)
        pdf.setTextColor(15, 23, 42)
        const wrapped = pdf.splitTextToSize(sanitizeForPdfText(cleanHeading(block.text)), safeTextWidth)
        wrapped.forEach((wl: string) => {
          if (currentY > maxBodyY) {
            pdf.addPage()
            currentY = pageStartY
          }
          pdf.text(wl, marginLeft, currentY)
          currentY += 5.0
        })
        currentY += 1
        break
      }

      case 'SECTION': {
        const isAnexo = isAnexoHeading(block.text)
        const isSubSection = /^[IVXLCDM]+(?:\.\d+)+/i.test(block.text)
        const isMainRoman = /^[IVXLCDM]+\.?\s+/i.test(block.text) && !isSubSection
        if (isAnexo && (pdf.getNumberOfPages() > 1 || currentY > pageStartY + 2 || blocks.indexOf(block) > 0)) {
          pdf.addPage()
          currentY = pageStartY
        } else {
          currentY += isSubSection ? 1.8 : 3.2
          if (currentY > maxBodyY - 12) {
            pdf.addPage()
            currentY = pageStartY
          }
        }
        const headingPt = isAnexo ? 12.5 : (isSubSection ? 10.5 : 11.5)
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(headingPt)
        pdf.setTextColor(15, 23, 42)
        const headingStr = isSubSection && !isMainRoman
          ? sanitizeForPdfText(cleanHeading(block.text))
          : sanitizeForPdfText(cleanHeading(block.text)).toUpperCase()
        const wrappedTitle = pdf.splitTextToSize(headingStr, safeTextWidth)
        wrappedTitle.forEach((wl: string) => {
          if (currentY > maxBodyY) {
            pdf.addPage()
            currentY = pageStartY
          }
          if (isAnexo) {
            const tw = pdf.getTextWidth(wl)
            pdf.text(wl, marginLeft + (contentWidth - tw) / 2, currentY)
          } else {
            pdf.text(wl, marginLeft, currentY)
          }
          currentY += 4.9
        })
        currentY += 1

        pdf.setTextColor(30, 41, 59)
        for (const sl of block.sublines) {
          const styledLines = wrapStyledPdfText(pdf, sl, safeTextWidth, 10.5)
          styledLines.forEach((lineSegs) => {
            if (currentY > maxBodyY) {
              pdf.addPage()
              currentY = pageStartY
            }
            drawPdfStyledLine(pdf, lineSegs, marginLeft, currentY, 10.5)
            currentY += 4.8
          })
          currentY += 0.8
        }
        break
      }

      case 'NUMBERED_ITEM': {
        pdf.setTextColor(30, 41, 59)
        const isSubItem = /^(?:[–—\-•·]|\d{1,2}\))\s+/.test(block.text)
        const itemX = isSubItem ? marginLeft + 5 : marginLeft
        const itemMaxW = isSubItem ? safeTextWidth - 5 : safeTextWidth
        const styledLines = wrapStyledPdfText(pdf, block.text, itemMaxW, 10.5)
        styledLines.forEach((lineSegs) => {
          if (currentY > maxBodyY) {
            pdf.addPage()
            currentY = pageStartY
          }
          drawPdfStyledLine(pdf, lineSegs, itemX, currentY, 10.5)
          currentY += 4.8
        })
        currentY += 0.9
        break
      }

      case 'BULLET': {
        pdf.setTextColor(30, 41, 59)
        for (const item of block.items) {
          const styledLines = wrapStyledPdfText(pdf, item, safeTextWidth - 6, 10.5)
          styledLines.forEach((lineSegs, idx) => {
            if (currentY > maxBodyY) {
              pdf.addPage()
              currentY = pageStartY
            }
            if (idx === 0) {
              pdf.setFont('helvetica', 'bold')
              pdf.setFontSize(10.5)
              pdf.text('•', marginLeft + 1.5, currentY)
            }
            drawPdfStyledLine(pdf, lineSegs, marginLeft + 5.5, currentY, 10.5)
            currentY += 4.8
          })
          currentY += 0.8
        }
        break
      }

      case 'CHECKBOX_LIST': {
        pdf.setTextColor(30, 41, 59)
        for (const item of block.items) {
          const styledLines = wrapStyledPdfText(pdf, item, safeTextWidth - 5, 10.5)
          styledLines.forEach((lineSegs) => {
            if (currentY > maxBodyY) {
              pdf.addPage()
              currentY = pageStartY
            }
            drawPdfStyledLine(pdf, lineSegs, marginLeft + 3, currentY, 10.5)
            currentY += 4.8
          })
          currentY += 0.8
        }
        break
      }

      case 'FIELD': {
        pdf.setTextColor(30, 41, 59)
        for (const f of block.lines) {
          const styledLines = wrapStyledPdfText(pdf, f, safeTextWidth - 5, 10.0)
          styledLines.forEach((lineSegs) => {
            if (currentY > maxBodyY) {
              pdf.addPage()
              currentY = pageStartY
            }
            drawPdfStyledLine(pdf, lineSegs, marginLeft + 4, currentY, 10.0)
            currentY += 4.5
          })
        }
        break
      }

      case 'RULE': {
        currentY += 2.5
        if (currentY > pageHeight - marginBottom - 12) {
          pdf.addPage()
          currentY = 27
        }
        pdf.setDrawColor(203, 213, 225)
        pdf.setLineWidth(0.25)
        pdf.line(marginLeft, currentY, pageWidth - marginRight, currentY)
        currentY += 3.5
        break
      }

      case 'SEPARATOR': {
        currentY += 12
        if (currentY > pageHeight - marginBottom - 25) {
          pdf.addPage()
          currentY = 27
        }
        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(10)
        pdf.setTextColor(60, 60, 60)
        const sigLine = '____________________________________'
        const sigW = pdf.getTextWidth(sigLine)
        pdf.text(sigLine, marginLeft + (contentWidth - sigW) / 2, currentY)
        currentY += 4.5
        break
      }

      case 'SIGNATURE_LABEL': {
        for (const sl of block.lines) {
          if (currentY > pageHeight - marginBottom - 10) {
            pdf.addPage()
            currentY = 27
          }
          pdf.setFont('helvetica', 'bold')
          pdf.setFontSize(9.5)
          pdf.setTextColor(20, 20, 20)
          const cleanSig = sanitizeForPdfText(cleanHeading(sl))
          const textW = pdf.getTextWidth(cleanSig)
          pdf.text(cleanSig, marginLeft + (contentWidth - textW) / 2, currentY)
          currentY += 4.2
        }
        break
      }

      case 'DOUBLE_SIGNATURE': {
        currentY += 14
        if (currentY > pageHeight - marginBottom - 35) {
          pdf.addPage()
          currentY = 27
        }

        const leftX = marginLeft + (contentWidth * 0.25)
        const rightX = marginLeft + (contentWidth * 0.75)
        const sigLine = '________________________________'

        // 1. Líneas de firma
        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(10)
        pdf.setTextColor(60, 60, 60)
        pdf.text(sigLine, leftX - pdf.getTextWidth(sigLine) / 2, currentY)
        pdf.text(sigLine, rightX - pdf.getTextWidth(sigLine) / 2, currentY)
        currentY += 5

        // 2. Nombres (Bold)
        if (block.data.left.name || block.data.right.name) {
          pdf.setFont('helvetica', 'bold')
          pdf.setFontSize(9.5)
          pdf.setTextColor(20, 20, 20)
          if (block.data.left.name) {
            const n = sanitizeForPdfText(block.data.left.name)
            pdf.text(n, leftX - pdf.getTextWidth(n) / 2, currentY)
          }
          if (block.data.right.name) {
            const n = sanitizeForPdfText(block.data.right.name)
            pdf.text(n, rightX - pdf.getTextWidth(n) / 2, currentY)
          }
          currentY += 4.5
        }

        // 3. Documentos / DNIs
        if (block.data.left.docId || block.data.right.docId) {
          pdf.setFont('helvetica', 'normal')
          pdf.setFontSize(9)
          pdf.setTextColor(50, 50, 50)
          if (block.data.left.docId) {
            const d = sanitizeForPdfText(block.data.left.docId)
            pdf.text(d, leftX - pdf.getTextWidth(d) / 2, currentY)
          }
          if (block.data.right.docId) {
            const d = sanitizeForPdfText(block.data.right.docId)
            pdf.text(d, rightX - pdf.getTextWidth(d) / 2, currentY)
          }
          currentY += 4.2
        }

        // 4. Roles
        if (block.data.left.role || block.data.right.role) {
          pdf.setFont('helvetica', 'normal')
          pdf.setFontSize(9)
          pdf.setTextColor(40, 40, 40)
          if (block.data.left.role) {
            const r = sanitizeForPdfText(block.data.left.role)
            pdf.text(r, leftX - pdf.getTextWidth(r) / 2, currentY)
          }
          if (block.data.right.role) {
            const r = sanitizeForPdfText(block.data.right.role)
            pdf.text(r, rightX - pdf.getTextWidth(r) / 2, currentY)
          }
          currentY += 4.2
        }

        // 5. Extras (si existen)
        if (block.data.left.extra || block.data.right.extra) {
          pdf.setFont('helvetica', 'italic')
          pdf.setFontSize(8)
          pdf.setTextColor(80, 80, 80)
          if (block.data.left.extra) {
            const ex = sanitizeForPdfText(block.data.left.extra)
            pdf.text(ex, leftX - pdf.getTextWidth(ex) / 2, currentY)
          }
          if (block.data.right.extra) {
            const ex = sanitizeForPdfText(block.data.right.extra)
            pdf.text(ex, rightX - pdf.getTextWidth(ex) / 2, currentY)
          }
          currentY += 4
        }

        currentY += 6
        break
      }

      case 'TABLE': {
        const numCols = Math.max(block.headers.length, ...block.rows.map(r => r.length), 1)
        const is2Col = numCols === 2
        const is4Col = numCols === 4
        const is4ColKV =
          is4Col &&
          !block.headers.some(h => /MOMENTO|SECUENCIA/i.test(h)) &&
          block.rows.some(r => r.length === 4 && r[0].trim().length <= 30 && r[2].trim().length <= 30)

        const ratios = computePedagogicalTableRatios(numCols, block.headers, block.rows)
        const colWidths = ratios.map(r => contentWidth * r)

        const omitHeader = is2Col && (block.headers.length === 0 || block.headers.every(h => /^(?:DATO|DETALLE|CAMPO|PARÁMETRO)?$/i.test(cleanHeading(h).trim())))
        const hasHeaders = block.headers.length > 0 && !omitHeader
        const normalizedHeaders = hasHeaders ? normalizeTableRow(block.headers, numCols) : []
        const headerLayout = hasHeaders
          ? computePdfTableHeaderLayout(pdf, normalizedHeaders, colWidths, numCols)
          : { fontSizePt: 8.8, linesPerCol: [] as string[][], lineHeightMm: 3.6 }
        const maxHeaderLines = hasHeaders ? Math.max(...headerLayout.linesPerCol.map(l => l.length), 1) : 0
        const headerRowH = hasHeaders ? Math.max(7.2, maxHeaderLines * headerLayout.lineHeightMm + 3.0) : 0

        const bodyFontPt = numCols >= 6 ? 8.0 : numCols === 5 ? 8.2 : 8.8
        const cellLineH = numCols >= 5 ? 3.5 : 3.8

        interface PdfStyledRowMeta {
          isBanner: boolean
          isTotalRow: boolean
          row: string[]
          bannerLines: string[]
          styledLinesPerCol: StyledTextPart[][][]
          maxLines: number
          rowH: number
        }

        const tableRowMeta: PdfStyledRowMeta[] = block.rows
          .filter(rawRow => !(omitHeader && rawRow.every(c => /^(?:DATO|DETALLE|CAMPO|PARÁMETRO)?$/i.test(cleanHeading(c).trim()))))
          .map((rawRow) => {
            if (isBannerTableRow(rawRow, numCols)) {
              pdf.setFont('helvetica', 'bold')
              pdf.setFontSize(bodyFontPt)
              const bannerText = sanitizeForPdfText(cleanCellText(rawRow[0]))
              const bannerLines = pdf.splitTextToSize(bannerText, Math.max(20, contentWidth - 6))
              const rowH = Math.max(6.5, bannerLines.length * cellLineH + 2.8)
              return {
                isBanner: true,
                isTotalRow: false,
                row: [rawRow[0]],
                bannerLines,
                styledLinesPerCol: [],
                maxLines: bannerLines.length,
                rowH,
              }
            }

            const row = normalizeTableRow(rawRow, numCols)
            const isTotalRow = row.some(c => /TOTAL/i.test(c))
            const styledLinesPerCol = row.map((cell, colIdx) => {
              const w = colWidths[colIdx] || colWidths[0]
              const isLabelCol = (is2Col && colIdx === 0) || (is4ColKV && (colIdx === 0 || colIdx === 2))
              const isBold = isTotalRow || isLabelCol
              const prepared = isTotalRow ? cleanCellText(cell).toUpperCase() : preserveMarkdownCellText(cell)
              return wrapStyledPdfText(pdf, prepared, Math.max(8, w - 3.8), bodyFontPt, { bold: isBold })
            })
            const maxLines = Math.max(...styledLinesPerCol.map(l => l.length), 1)
            const rowH = Math.max(6.5, maxLines * cellLineH + 2.8)
            return {
              isBanner: false,
              isTotalRow,
              row,
              bannerLines: [],
              styledLinesPerCol,
              maxLines,
              rowH,
            }
          })

        const drawTableHeader = () => {
          if (!hasHeaders) return
          let curX = marginLeft
          normalizedHeaders.forEach((_, colIdx) => {
            const w = colWidths[colIdx] || colWidths[0]
            const lines = headerLayout.linesPerCol[colIdx] || ['']
            pdf.setFillColor(235, 243, 250) // #EBF3FA
            pdf.setDrawColor(203, 213, 225) // #CBD5E1
            pdf.setLineWidth(0.2)
            pdf.rect(curX, currentY, w, headerRowH, 'FD')

            pdf.setFont('helvetica', 'bold')
            pdf.setFontSize(headerLayout.fontSizePt)
            pdf.setTextColor(15, 23, 42)

            const blockH = lines.length * headerLayout.lineHeightMm
            const topOffset = Math.max(3.8, (headerRowH - blockH) / 2 + headerLayout.lineHeightMm * 0.72)
            lines.forEach((lineText: string, lineIdx: number) => {
              pdf.text(lineText, curX + 1.8, currentY + topOffset + (lineIdx * headerLayout.lineHeightMm))
            })
            curX += w
          })
          currentY += headerRowH
        }

        // Evitar encabezado huérfano: garantizar espacio para el encabezado y parte de la primera fila
        if (hasHeaders) {
          const minNeeded = headerRowH + Math.min(tableRowMeta[0]?.rowH || 0, 22)
          if (currentY + minNeeded > maxBodyY) {
            pdf.addPage()
            currentY = pageStartY
          }
          drawTableHeader()
        }

        // Filas de datos con soporte de partición limpia en filas gigantes (>1 página) y repetición de encabezado
        for (const rMeta of tableRowMeta) {
          if (rMeta.isBanner) {
            if (currentY + rMeta.rowH > maxBodyY) {
              pdf.addPage()
              currentY = pageStartY
              drawTableHeader()
            }
            pdf.setFillColor(235, 243, 250)
            pdf.setDrawColor(203, 213, 225)
            pdf.setLineWidth(0.2)
            pdf.rect(marginLeft, currentY, contentWidth, rMeta.rowH, 'FD')
            pdf.setFont('helvetica', 'bold')
            pdf.setFontSize(bodyFontPt)
            pdf.setTextColor(15, 23, 42)
            rMeta.bannerLines.forEach((lineText: string, lineIdx: number) => {
              const tw = pdf.getTextWidth(lineText)
              pdf.text(lineText, marginLeft + Math.max(2, (contentWidth - tw) / 2), currentY + 4.0 + (lineIdx * cellLineH))
            })
            currentY += rMeta.rowH
            continue
          }

          // Si cabe en la página actual o si conviene saltar primero a página nueva
          const fullPageBodyCapacity = maxBodyY - pageStartY - headerRowH - 4
          if (currentY + rMeta.rowH > maxBodyY && rMeta.rowH <= fullPageBodyCapacity) {
            pdf.addPage()
            currentY = pageStartY
            drawTableHeader()
          }

          let startLine = 0
          while (startLine < rMeta.maxLines) {
            const availH = maxBodyY - currentY
            const maxLinesFit = Math.floor((availH - 2.8) / cellLineH)
            if (maxLinesFit < 3) {
              pdf.addPage()
              currentY = pageStartY
              drawTableHeader()
              continue
            }

            const endLine = startLine === 0 && currentY + rMeta.rowH <= maxBodyY
              ? rMeta.maxLines
              : Math.min(rMeta.maxLines, startLine + maxLinesFit)
            const sliceLineCount = endLine - startLine
            const sliceH = startLine === 0 && endLine === rMeta.maxLines
              ? rMeta.rowH
              : Math.max(6.0, sliceLineCount * cellLineH + 2.8)

            let curX = marginLeft
            rMeta.row.forEach((_, colIdx) => {
              const w = colWidths[colIdx] || colWidths[0]
              const isLabelCol = (is2Col && colIdx === 0) || (is4ColKV && (colIdx === 0 || colIdx === 2))
              const linesSlice = rMeta.styledLinesPerCol[colIdx].slice(startLine, endLine)

              if (rMeta.isTotalRow) {
                pdf.setFillColor(235, 243, 250)
              } else if (isLabelCol) {
                pdf.setFillColor(248, 250, 252)
              } else {
                pdf.setFillColor(255, 255, 255)
              }

              pdf.setDrawColor(203, 213, 225)
              pdf.setLineWidth(0.2)
              pdf.rect(curX, currentY, w, sliceH, 'FD')
              pdf.setTextColor(30, 41, 59)

              linesSlice.forEach((lineSegs, lineIdx) => {
                drawPdfStyledLine(pdf, lineSegs, curX + 1.8, currentY + 3.9 + (lineIdx * cellLineH), bodyFontPt)
              })

              curX += w
            })

            currentY += sliceH
            startLine = endLine
            if (startLine < rMeta.maxLines) {
              pdf.addPage()
              currentY = pageStartY
              drawTableHeader()
            }
          }
        }

        currentY += 4
        break
      }

      case 'IMAGE': {
        try {
          const imgBytes = await fetchImageAsUint8Array(block.url)
          if (imgBytes) {
            const isPng = imgBytes.length >= 4 && imgBytes[0] === 0x89 && imgBytes[1] === 0x50 && imgBytes[2] === 0x4e && imgBytes[3] === 0x47
            const imgMime = isPng ? 'image/png' : 'image/jpeg'
            const pdfFormat = isPng ? 'PNG' : 'JPEG'
            const blob = new Blob([imgBytes as any], { type: imgMime })
            const dataUrl = await new Promise<string>((resolve) => {
              const reader = new FileReader()
              reader.onloadend = () => resolve(reader.result as string)
              reader.readAsDataURL(blob)
            })

            const dims = await getImageDimensions(imgBytes)
            let imgWidth = 95
            let imgHeight = 60
            if (dims && dims.width > 0 && dims.height > 0) {
              const aspect = dims.width / dims.height
              if (aspect >= 1.3) {
                imgWidth = 95
                imgHeight = Math.min(75, Math.round(95 / aspect))
              } else if (aspect <= 0.85) {
                imgHeight = 70
                imgWidth = Math.round(70 * aspect)
              } else {
                imgWidth = 72
                imgHeight = Math.round(72 / aspect)
              }
            }

            if (currentY + imgHeight > pageHeight - marginBottom - 10) {
              pdf.addPage()
              currentY = 27
            }
            const imgX = marginLeft + (contentWidth - imgWidth) / 2
            pdf.addImage(dataUrl, pdfFormat, imgX, currentY, imgWidth, imgHeight)
            currentY += imgHeight + 2

            if (block.alt) {
              pdf.setFont('helvetica', 'italic')
              pdf.setFontSize(8.5)
              pdf.setTextColor(100, 100, 100)
              const cleanAlt = sanitizeForPdfText(block.alt)
              const wrappedAlt = pdf.splitTextToSize(cleanAlt, safeTextWidth)
              currentY += 3
              wrappedAlt.forEach((wl: string) => {
                if (currentY > pageHeight - marginBottom - 10) {
                  pdf.addPage()
                  currentY = 27
                }
                const tw = pdf.getTextWidth(wl)
                pdf.text(wl, marginLeft + (contentWidth - tw) / 2, currentY)
                currentY += 3.8
              })
              currentY += 2
            }
          }
        } catch (e) {
          console.warn('[PDF] Error al incrustar imagen:', e)
        }
        break
      }

      case 'SVG_GRAPHIC': {
        try {
          const pngRes = await svgToHighResPngBuffer(block.svg, 1000, 650)
          if (pngRes) {
            const imgWidth = Math.min(contentWidth * 0.75, 110)
            const imgHeight = Math.round(imgWidth * (pngRes.heightPx / pngRes.widthPx))
            if (currentY + imgHeight > pageHeight - marginBottom - 10) {
              pdf.addPage()
              currentY = 27
            }
            const imgX = marginLeft + (contentWidth - imgWidth) / 2
            pdf.addImage(pngRes.dataUrl, 'PNG', imgX, currentY, imgWidth, imgHeight)
            currentY += imgHeight + 2

            if (block.title) {
              pdf.setFont('helvetica', 'italic')
              pdf.setFontSize(8.5)
              pdf.setTextColor(100, 100, 100)
              const cleanTitle = sanitizeForPdfText(block.title)
              const wrappedTitle = pdf.splitTextToSize(cleanTitle, safeTextWidth)
              currentY += 3
              wrappedTitle.forEach((wl: string) => {
                if (currentY > pageHeight - marginBottom - 10) {
                  pdf.addPage()
                  currentY = 27
                }
                const tw = pdf.getTextWidth(wl)
                pdf.text(wl, marginLeft + (contentWidth - tw) / 2, currentY)
                currentY += 3.8
              })
              currentY += 2
            }
          }
        } catch (e) {
          console.warn('[PDF] Error al incrustar gráfico SVG:', e)
        }
        break
      }

      case 'PLAIN': {
        const isAnexo = isAnexoHeading(block.text)
        if (isAnexo) {
          if (pdf.getNumberOfPages() > 1 || currentY > pageStartY + 2 || blocks.indexOf(block) > 0) {
            pdf.addPage()
            currentY = pageStartY
          }
          pdf.setFont('helvetica', 'bold')
          pdf.setFontSize(12.5)
          pdf.setTextColor(15, 23, 42)
          const clean = sanitizeForPdfText(cleanHeading(block.text)).toUpperCase()
          const wrapped = pdf.splitTextToSize(clean, safeTextWidth)
          wrapped.forEach((wl: string) => {
            const tw = pdf.getTextWidth(wl)
            pdf.text(wl, marginLeft + (contentWidth - tw) / 2, currentY)
            currentY += 5.2
          })
          currentY += 2
          break
        }
        pdf.setTextColor(30, 41, 59)
        const styledLines = wrapStyledPdfText(pdf, block.text, safeTextWidth, 10.5)
        styledLines.forEach((lineSegs) => {
          if (currentY > maxBodyY) {
            pdf.addPage()
            currentY = pageStartY
          }
          drawPdfStyledLine(pdf, lineSegs, marginLeft, currentY, 10.5)
          currentY += 4.8
        })
        currentY += 1.4
        break
      }
    }
  }

  const totalPages = (pdf as any).internal.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p)
    addHeader(p)
    addFooter(p, totalPages)
  }

  return { pdf, downloadFilename }
}

// ─── IMPRESIÓN / PDF ───────────────────────────────────────────────────────────
export function printDocument(title: string, content: string, options?: DocFormatOptions) {
  const html = buildPrintHTML(title, content, options)
  const win = window.open('', '_blank', 'width=970,height=780')
  if (win) {
    win.document.write(html)
    win.document.close()
  }
}

// ─── EXTRACCIÓN DE DOCUMENTOS DEL MENSAJE IA ──────────────────────────────────
export interface ExtractedDocument {
  title: string
  type: string
  content: string
}

function inferPedagogicalDocType(body: string, title: string): string {
  const head = body.slice(0, 300)
  if (/presentaci[oó]n(?:\s+did[aá]ctica)?/i.test(head.slice(0, 250)) || /presentaci[oó]n/i.test(title)) {
    return 'PRESENTACIÓN DIDÁCTICA CNEB'
  }
  if (/unidad\s+did[aá]ctica|experiencia\s+de\s+aprendizaje/i.test(head.slice(0, 250)) || /unidad/i.test(title)) {
    return 'UNIDAD DIDÁCTICA CNEB'
  }
  if (/gu[ií]a\s+de\s+observaci[oó]n/i.test(head.slice(0, 250)) || /gu[ií]a\s+de\s+observaci[oó]n/i.test(title)) {
    return 'GUÍA DE OBSERVACIÓN CNEB'
  }
  if (/escala\s+de\s+valoraci[oó]n/i.test(head.slice(0, 250)) || /escala\s+de\s+valoraci[oó]n/i.test(title)) {
    return 'ESCALA DE VALORACIÓN RVM 094'
  }
  if (/lista\s+de\s+cotejo/i.test(head.slice(0, 250)) || /lista\s+de\s+cotejo/i.test(title)) {
    return 'LISTA DE COTEJO CNEB'
  }
  if (/r[uú]brica/i.test(title) || /r[uú]brica/i.test(head.slice(0, 250))) {
    return 'RÚBRICA ANALÍTICA RVM 094-2020'
  }
  if (/simulacro/i.test(head.slice(0, 250)) || /simulacro/i.test(title)) {
    return 'SIMULACRO DOCENTE MINEDU'
  }
  if (/evaluaci[oó]n\s+diagn[oó]stica/i.test(head.slice(0, 250)) || /evaluaci[oó]n\s+diagn[oó]stica/i.test(title)) {
    return 'EVALUACIÓN DIAGNÓSTICA CNEB'
  }
  if (/(?:examen|evaluaci[oó]n\s+(?:bimestral|trimestral|escrita|sumativa|de\s+unidad|de\s+salida|de\s+entrada)|prueba\s+(?:escrita|objetiva))/i.test(head.slice(0, 250)) || /(?:examen|evaluaci[oó]n\s+(?:bimestral|trimestral|escrita|de\s+unidad)|prueba\s+escrita)/i.test(title)) {
    return 'EVALUACIÓN ESCRITA CNEB'
  }
  if (/pr[aá]ctica\s+calificada/i.test(head.slice(0, 250)) || /pr[aá]ctica\s+calificada/i.test(title)) {
    return 'PRÁCTICA CALIFICADA CNEB'
  }
  if (/pupiletras|actividad\s+l[uú]dica/i.test(head.slice(0, 250)) || /pupiletras/i.test(title)) {
    return 'ACTIVIDAD LÚDICA IMPRIMIBLE'
  }
  if (/ficha\s+informativa/i.test(head.slice(0, 250)) || /ficha\s+informativa/i.test(title)) {
    return 'FICHA INFORMATIVA CNEB'
  }
  if (/pr[aá]ctica\s+dirigida/i.test(title) || /pr[aá]ctica\s+dirigida/i.test(head)) {
    return 'PRÁCTICA DIRIGIDA (2 COLUMNAS)'
  }
  if (/ficha/i.test(title) || /ejercicios/i.test(title)) {
    return 'FICHA DE TRABAJO DEL ESTUDIANTE'
  }
  return 'SESIÓN DE APRENDIZAJE OFICIAL CNEB'
}

export function extractDocumentFromMessage(rawContent: string): {
  conversationalText: string
  document: ExtractedDocument | null
} {
  if (!rawContent || typeof rawContent !== 'string') {
    return { conversationalText: rawContent || '', document: null }
  }

  // 1. Bloque explícito ```document ... ``` con blindaje anti-corte para bloques o tablas internas
  const docStartMatch = rawContent.match(/```(?:document|doc|escrito|contrato|demanda|denuncia)\s*\r?\n/i)
  if (docStartMatch && docStartMatch.index !== undefined) {
    const startIdx = docStartMatch.index + docStartMatch[0].length
    const lastCloseIdx = rawContent.lastIndexOf('```')

    let blockContent = ''
    let conversationalText = ''

    if (lastCloseIdx > startIdx) {
      blockContent = rawContent.substring(startIdx, lastCloseIdx).trim()
      const beforeDoc = rawContent.substring(0, docStartMatch.index).trim()
      const afterDoc = rawContent.substring(lastCloseIdx + 3).trim()
      conversationalText = [beforeDoc, afterDoc].filter(Boolean).join('\n\n')
    } else {
      blockContent = rawContent.substring(startIdx).trim()
      conversationalText = rawContent.substring(0, docStartMatch.index).trim()
    }

    // Normalizar y sanear bloques de código redundantes preservando bloques visuales deterministas (svg, mermaid, chart)
    const rawBlockLines = blockContent.split(/\r?\n/)
    const cleanBlockLines: string[] = []
    let inInnerVisual = false
    for (const rawLine of rawBlockLines) {
      const trimmedLine = rawLine.trim()
      if (!inInnerVisual) {
        if (/^```(?:svg|mermaid|chart)\b/i.test(trimmedLine)) {
          inInnerVisual = true
          cleanBlockLines.push(rawLine)
        } else if (/^```(?:markdown|table|text|code)?\s*$/i.test(trimmedLine)) {
          // Omitir bloque redundante dentro de document
        } else {
          cleanBlockLines.push(rawLine)
        }
      } else {
        cleanBlockLines.push(rawLine)
        if (trimmedLine === '```') {
          inInnerVisual = false
        }
      }
    }
    if (inInnerVisual) cleanBlockLines.push('```')
    blockContent = cleanBlockLines.join('\n')

    // Fast-path para Examen Estructurado JSON V2
    const structuredV2 = extractStructuredExamV2(blockContent)
    if (structuredV2) {
      return {
        conversationalText,
        document: {
          title: structuredV2.examen_estudiante.titulo || 'Evaluación Escrita CNEB',
          type: 'EVALUACIÓN ESCRITA CNEB',
          content: blockContent,
        },
      }
    }

    // Fast-path para Sesión de Aprendizaje JSON V2
    const structuredSessionV2 = extractStructuredSessionV2(blockContent)
    if (structuredSessionV2) {
      return {
        conversationalText,
        document: {
          title: structuredSessionV2.datos_informativos.titulo || 'Sesión de Aprendizaje CNEB',
          type: 'SESIÓN DE APRENDIZAJE OFICIAL CNEB',
          content: blockContent,
        },
      }
    }

    let title = 'Sesion_Aprendizaje_Oficial_CNEB'
    let docType = 'SESIÓN DE APRENDIZAJE OFICIAL CNEB'
    let docBody = blockContent

    const titleMatch = blockContent.match(/^T[IÍ]TULO(?:\s+DE\s+LA\s+(?:SESI[OÓ]N|UNIDAD))?\s*:\s*["']?([^"'\n\r]+)["']?/im) ||
                       blockContent.match(/^(?:SESI[OÓ]N\s+DE\s+APRENDIZAJE|UNIDAD\s+DID[AÁ]CTICA|EXPERIENCIA\s+DE\s+APRENDIZAJE|GU[IÍ]A\s+DE\s+OBSERVACI[OÓ]N|ESCALA\s+DE\s+VALORACI[OÓ]N|R[UÚ]BRICA\s+ANAL[IÍ]TICA|PLAN\s+DE\s+CLASE|PR[AÁ]CTICA\s+DIRIGIDA|PR[AÁ]CTICA\s+CALIFICADA|FICHA\s+INFORMATIVA|FICHA\s+DE\s+TRABAJO|FICHA\s+DE\s+APRENDIZAJE|ACTIVIDAD\s+L[UÚ]DICA(?:\s+DE\s+CONSOLIDACI[OÓ]N)?|SIMULACRO\s+MINEDU)\s*:\s*["']?([^"'\n\r]+)["']?/im) ||
                       blockContent.match(/^TEMA\s*:\s*["']?([^"'\n\r]+)["']?/im) ||
                       blockContent.match(/^(?:PR[AÁ]CTICA\s+(?:DIRIGIDA|CALIFICADA)|FICHA\s+DE\s+TRABAJO)\s*[-–—]\s*["']?([^"'\n\r]+)["']?/im)
    const typeMatch = blockContent.match(/^TIPO:\s*(.+)$/im)

    if (titleMatch) {
      title = titleMatch[1].trim().replace(/^["']|["']$/g, '')
    } else {
      const lines = blockContent.split('\n').map(l => l.replace(/[*#_`]/g, '').trim()).filter(Boolean)
      const headingRegex = /^(PRESENTACI[OÓ]N(?:\s+DID[AÁ]CTICA)?|SESI[OÓ]N|PLAN\s+DE\s+CLASE|UNIDAD|EXPERIENCIA|INSTRUMENTO|GU[IÍ]A\s+DE\s+OBSERVACI[OÓ]N|ESCALA\s+DE\s+VALORACI[OÓ]N|R[UÚ]BRICA|PLANIFICACI[OÓ]N|FICHA|ACTIVIDAD\s+L[UÚ]DICA|PUPILETRAS|SIMULACRO|PR[AÁ]CTICA|TEMA|T[IÍ]TULO)/i
      const headerZone = lines.slice(0, 8)
      const topNonTableHeading = lines.find((l, idx) => idx < 5 && !l.startsWith('|') && !/^[-_=]{3,}$/.test(l) && l.length >= 5 && l.length <= 85 && !/^(?:I\.E\.|Instituci[oó]n\s+Educativa)\b/i.test(l))
      const foundHeading = headerZone.find(l => headingRegex.test(l)) || topNonTableHeading || lines.find(l => headingRegex.test(l))
      title = foundHeading ? foundHeading.replace(/^(?:T[IÍ]TULO|TEMA|PR[AÁ]CTICA\s+DIRIGIDA|UNIDAD\s+DID[AÁ]CTICA)\s*[:–—]\s*/i, '').slice(0, 60) : 'Documento_Pedagogico_CNEB'
    }

    docType = typeMatch ? typeMatch[1].trim().toUpperCase() : inferPedagogicalDocType(blockContent, title)

    docBody = blockContent
      .replace(/^(?:#{1,4}\s*|\*{1,2})?T[IÍ]TULO(?:\s+DE\s+LA\s+SESI[OÓ]N)?\s*:[^\n]*$/im, '')
      .replace(/^TIPO:\s*.*$/im, '')
      .replace(/^---+\s*$/m, '')
      .trim()

    // Si el cuerpo del documento es solo un placeholder vacío
    const isPlaceholderOnly = !docBody ||
      docBody.includes('[CUERPO DEL DOCUMENTO') ||
      (docBody.startsWith('[') && docBody.endsWith(']') && docBody.length < 150);

    if (isPlaceholderOnly) {
      return {
        conversationalText,
        document: null,
      }
    }

    return {
      conversationalText,
      document: { title, type: docType, content: replaceLetterheadPlaceholders(docBody || blockContent) },
    }
  }

  // 2. Detección automática de encabezados pedagógicos formales CNEB con encabezado Markdown explícito (# o ##)
  const pedagogicalMarkers = [
    /(?:^|\n)#{1,3}\s*(SESI[ÓO]N\s+DE\s+APRENDIZAJE[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(PLAN\s+DE\s+CLASE[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(R[UÚ]BRICA\s+ANAL[IÍ]TICA[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(R[UÚ]BRICA\s+DE\s+EVALUACI[ÓO]N[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(UNIDAD\s+DID[ÁA]CTICA[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(EXPERIENCIA\s+DE\s+APRENDIZAJE[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(FICHA\s+DE\s+APRENDIZAJE[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(PR[AÁ]CTICA\s+DIRIGIDA[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(PR[AÁ]CTICA\s+CALIFICADA[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(FICHA\s+DE\s+EJERCICIOS[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(BANCO\s+DE\s+EJERCICIOS[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(BANCO\s+DE\s+PREGUNTAS[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(FICHA\s+DE\s+TRABAJO[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(MATERIAL\s+DE\s+ESTUDIO[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(GU[IÍ]A\s+DE\s+APRENDIZAJE[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(ACTIVIDAD\s+DE\s+APRENDIZAJE[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(INSTRUMENTO\s+DE\s+EVALUACI[ÓO]N[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(LISTA\s+DE\s+COTEJO[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(GU[ÍI]A\s+DE\s+OBSERVACI[ÓO]N[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(ESCALA\s+DE\s+VALORACI[ÓO]N[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(FICHA\s+INFORMATIVA[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(ACTIVIDAD\s+L[ÚU]DICA[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(SIMULACRO\s+MINEDU[\s\S]{300,})/i,
    /(?:^|\n)#{1,3}\s*(EVALUACI[ÓO]N\s+(?:DIAGN[ÓO]STICA|BIMESTRAL|TRIMESTRAL|ESCRITA|DE\s+[A-ZÁÉÍÓÚÑ\s]+)[\s\S]{250,})/i,
    /(?:^|\n)#{1,3}\s*(EXAMEN\s+[\s\S]{250,})/i,
    /(?:^|\n)#{1,3}\s*(PRUEBA\s+(?:ESCRITA|OBJETIVA|DIAGN[ÓO]STICA)[\s\S]{250,})/i,
    /(?:^|\n)#{1,3}\s*(PLANIFICACI[ÓO]N\s+CURRICULAR[\s\S]{300,})/i,
    /(?:^|\n)(I\.\s+DATOS\s+INFORMATIVOS[\s\S]{300,})/i,
  ]

  for (const marker of pedagogicalMarkers) {
    const m = rawContent.match(marker)
    if (m && m[1]) {
      const docBody = m[1].trim()
      const firstLine = docBody.split('\n')[0].replace(/[*#_`]/g, '').trim()
      const title = firstLine.length > 5 && firstLine.length < 80 ? firstLine : 'Sesion_Aprendizaje_Oficial_CNEB'
      const conversationalText =
        typeof m.index === 'number' ? rawContent.slice(0, m.index).trim() : ''
      return {
        conversationalText,
        document: {
          title,
          type: inferPedagogicalDocType(docBody, title),
          content: replaceLetterheadPlaceholders(docBody),
        },
      }
    }
  }

  // Si no hay bloque ```document ni encabezado formal y el texto es un saludo o respuesta conversacional, NUNCA tratar como documento formal
  const trimmed = rawContent.trim()
  const isConversationalGreeting = /^(?:[¡!¿?]\s*)?(?:hola|buenos\s+d[ií]as|buenas\s+tardes|buenas\s+noches|bienvenido|bienvenida|estimad[oa]|saludos|claro|por\s+supuesto|con\s+gusto|hola\s+docente|me\s+encuentro)\b/i.test(trimmed)
  if (isConversationalGreeting) {
    return { conversationalText: rawContent, document: null }
  }

  // 3. Detección por estructura pedagógica formal con encabezados de momentos
  if (
    rawContent.length > 600 &&
    /(?:^|\n)#{1,3}\s*(?:PROP[OÓ]SITOS?\s+DE\s+APRENDIZAJE|DATOS\s+INFORMATIVOS)/i.test(rawContent) &&
    /(?:^|\n)#{1,3}\s*.*(?:INICIO|MOTIVACI[OÓ]N)/i.test(rawContent) &&
    /(?:^|\n)#{1,3}\s*.*(?:DESARROLLO)/i.test(rawContent) &&
    /(?:^|\n)#{1,3}\s*.*(?:CIERRE)/i.test(rawContent)
  ) {
    const lines = rawContent.split('\n').map(l => l.replace(/[*#_`]/g, '').trim()).filter(Boolean)
    const title = lines[0]?.slice(0, 70) || 'Sesion_Aprendizaje_Oficial_CNEB'
    return {
      conversationalText: '',
      document: { title, type: 'SESIÓN DE APRENDIZAJE OFICIAL CNEB', content: replaceLetterheadPlaceholders(rawContent.trim()) },
    }
  }

  // 4. Detección de respaldo para Exámenes (JSON V2 o Markdown con secciones I./II. sin etiqueta ```document)
  const rawStructuredExam = extractStructuredExamV2(rawContent)
  if (rawStructuredExam) {
    return {
      conversationalText: '',
      document: {
        title: rawStructuredExam.examen_estudiante.titulo || 'Evaluación Escrita CNEB',
        type: 'EVALUACIÓN ESCRITA CNEB',
        content: rawContent.trim(),
      },
    }
  }

  if (
    rawContent.length > 500 &&
    /(?:^|\n)(?:#{1,3}\s*)?I\.\s*OPCI[OÓ]N\s+M[ÚU]LTIPLE/i.test(rawContent) &&
    /(?:^|\n)(?:#{1,3}\s*)?(?:II\.\s*VERDADERO|CLAVE\s+DE\s+RESPUESTAS)/i.test(rawContent)
  ) {
    const startMatch = rawContent.match(/(?:^|\n)(?:I\.E\.|#{1,3}\s*(?:MATRIZ|EXAMEN|EVALUACI[OÓ]N)|I\.\s*OPCI[OÓ]N\s+M[ÚU]LTIPLE)/i)
    const startIdx = startMatch?.index ?? 0
    const docSlice = rawContent
      .slice(startIdx)
      .replace(/\n+(?:Para convertir este contenido en DOCX\/PDF:|Qué puedes hacer para obtener los archivos:)[\s\S]*$/i, '')
      .trim()
    return {
      conversationalText: rawContent.slice(0, startIdx).trim(),
      document: {
        title: 'Evaluación Escrita CNEB',
        type: 'EVALUACIÓN ESCRITA CNEB',
        content: replaceLetterheadPlaceholders(docSlice),
      },
    }
  }

  return { conversationalText: rawContent, document: null }
}
