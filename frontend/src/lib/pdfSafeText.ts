import type { jsPDF } from 'jspdf'

/**
 * Las fuentes estándar de jsPDF (Helvetica) solo cubren WinAnsi/Latin-1. Símbolos frecuentes en material escolar
 * (→, ☐, √, π, ≤, ≥, ≠, ², ³, etc.) salen como caracteres corruptos. Esta función los traduce a equivalentes legibles.
 */
const MAP: Record<string, string> = {
  '→': '>', '←': '<', '⇒': '=>', '↔': '<->',
  '☐': '[   ]', '☑': '[x]', '✓': 'v', '✔': 'v', '✗': 'x', '✘': 'x',
  '≤': '<=', '≥': '>=', '≠': '!=', '≈': '~', '∞': 'inf.', '√': 'raiz ', 'π': 'pi', '∑': 'suma', '∆': 'delta', 'Δ': 'delta',
  '²': '2', '³': '3', '⁴': '4', '₀': '0', '₁': '1', '₂': '2', '₃': '3',
  '“': '"', '”': '"', '‘': "'", '’': "'", '…': '...', '•': '-', '·': '-',
  '\u00A0': ' ', '\u200B': '',
}

export function pdfSafeText(text: unknown): string {
  let s = String(text ?? '')
  // Preservar superíndices comunes como notación legible: x² → x^2
  s = s.replace(/([A-Za-z0-9)])²/g, '$1^2').replace(/([A-Za-z0-9)])³/g, '$1^3')
  return s.replace(/[^\u0000-\u00FF\u2013\u2014\u20AC]/g, (ch) => (ch in MAP ? MAP[ch] : '')).replace(/[•·]/g, (ch) => MAP[ch] ?? ch)
}

/** Parchea la instancia para sanear cualquier texto que se dibuje o mida. Idempotente. */
export function patchPdfSafeText(pdf: jsPDF): jsPDF {
  const anyPdf = pdf as any
  if (anyPdf.__safeText) return pdf
  anyPdf.__safeText = true
  const origText = pdf.text.bind(pdf) as (...a: any[]) => jsPDF
  const origSplit = pdf.splitTextToSize.bind(pdf) as (t: any, w: number, o?: any) => string[]
  anyPdf.text = (text: any, ...rest: any[]) =>
    origText(Array.isArray(text) ? text.map((t) => pdfSafeText(t)) : pdfSafeText(text), ...rest)
  anyPdf.splitTextToSize = (text: any, w: number, o?: any) =>
    origSplit(Array.isArray(text) ? text.map((t) => pdfSafeText(t)) : pdfSafeText(text), w, o)
  return pdf
}
