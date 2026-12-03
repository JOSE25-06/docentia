import type { ClassroomSessionTemplate } from '@/types'

const MAX_TEMPLATE_CHARS = 10000

const SECTION_HEADING_PATTERN =
  /^(?:[IVX]+\.\s*.+|(?:\d+\.)?\s*(?:DATOS\s+(?:INFORMATIVOS|GENERALES)|PROP[OÓ]SITOS?\s+DE\s+APRENDIZAJE|SECUENCIA\s+DID[AÁ]CTICA|MOMENTOS\s+DE\s+LA\s+SESI[OÓ]N|EVALUACI[OÓ]N|RECURSOS|MATERIALES|REFLEXIONES|ANEXO|FICHA|INSTRUMENTO).*)/i

export function detectTemplateSections(rawText: string): string[] {
  const seen = new Set<string>()
  const sections: string[] = []

  for (const rawLine of (rawText || '').split('\n')) {
    const cleaned = rawLine.replace(/[*#|`]/g, ' ').replace(/\s+/g, ' ').trim()
    if (cleaned.length < 4 || cleaned.length > 85) continue
    if (!SECTION_HEADING_PATTERN.test(cleaned)) continue
    const key = cleaned.toUpperCase()
    if (seen.has(key)) continue
    seen.add(key)
    sections.push(cleaned)
    if (sections.length >= 6) break
  }

  return sections
}

export function createClassroomSessionTemplate(
  fileName: string,
  rawText: string,
  id?: string
): ClassroomSessionTemplate {
  const trimmed = (rawText || '').trim().slice(0, MAX_TEMPLATE_CHARS)
  return {
    id: id || `tpl_${Date.now()}`,
    fileName: fileName.trim() || 'Plantilla_Sesion.docx',
    uploadedAt: new Date().toISOString(),
    rawText: trimmed,
    sectionsDetected: detectTemplateSections(trimmed),
  }
}

export interface TeacherCustomTemplate {
  id: string
  name: string
  fileName: string
  uploadedAt: string
  rawText: string
  sectionsDetected?: string[]
  fileSize?: number
  classroomId?: string
  isActive?: boolean
}

export function createTeacherCustomTemplate(
  fileName: string,
  rawText: string,
  options?: { id?: string; fileSize?: number; classroomId?: string; isActive?: boolean }
): TeacherCustomTemplate {
  const trimmed = (rawText || '').trim().slice(0, MAX_TEMPLATE_CHARS)
  return {
    id: options?.id || `tpl_${Date.now()}`,
    name: fileName.replace(/\.[^.]+$/, '').trim() || 'Mi Plantilla de Sesión',
    fileName: fileName.trim() || 'Plantilla_Sesion.docx',
    uploadedAt: new Date().toISOString(),
    rawText: trimmed,
    sectionsDetected: detectTemplateSections(trimmed),
    fileSize: options?.fileSize,
    classroomId: options?.classroomId,
    isActive: options?.isActive ?? true,
  }
}

export function looksLikeSessionTemplate(fileName: string, rawText: string): boolean {
  const combined = `${fileName || ''}\n${(rawText || '').slice(0, 2500)}`
  return /\b(?:sesi[oó]n(?:\s+de\s+aprendizaje|\s+modelo)?|datos\s+informativos|prop[oó]sito(?:s)?\s+de\s+aprendizaje|secuencia\s+did[aá]ctica|momentos\s+de\s+la\s+sesi[oó]n)\b/i.test(
    combined
  )
}

