import { describe, it, expect } from 'vitest'
import { Packer } from 'docx'
import { jsPDF } from 'jspdf'
import JSZip from 'jszip'
import sessionFixture from './fixtures/sesion_matematica_v3.json'
import examFixture from './fixtures/examen_matematica_v2.json'
import {
  extractStructuredSessionV2,
  buildStructuredSessionDocx,
  buildStructuredSessionPdf,
  structuredSessionToPreviewMarkdown,
} from '../lib/structuredSessionRenderer'
import { buildStructuredExamDocx, buildStructuredExamPdf, extractStructuredExamV2, structuredExamToPreviewMarkdown } from '../lib/structuredExamRenderer'
import { pdfSafeText } from '../lib/pdfSafeText'

describe('Sesión V3 enriquecida (fixture de referencia)', () => {
  const raw = '```document\n' + JSON.stringify(sessionFixture) + '\n```'

  it('la vista previa incluye guion minuto a minuto, ficha, clave docente e instrumento', () => {
    const s = extractStructuredSessionV2(raw)!
    expect(s).toBeTruthy()
    const md = structuredSessionToPreviewMarkdown(s)
    expect(md).toContain('| Min | Paso | Docente | Estudiantes |')
    expect(md).not.toContain('undefined')
    expect(md).toContain('ANEXO 1: FICHA DEL ESTUDIANTE')
    expect(md).toContain('Clave docente')
    expect(md).toContain('ANEXO 2: INSTRUMENTO')
    expect(md).toContain('ATENCIÓN A LA DIVERSIDAD')
  })

  it('los minutos de los pasos suman la duración de cada momento y la sesión suma 90', () => {
    const s = extractStructuredSessionV2(raw)!
    const seq = s.secuencia_didactica
    let total = 0
    for (const m of [seq.inicio, seq.desarrollo, seq.cierre]) {
      expect(m.pasos!.reduce((a, p) => a + p.minutos, 0)).toBe(m.duracion_min)
      total += m.duracion_min
    }
    expect(total).toBe(s.datos_informativos.duracion_total_min)
  })

  it('genera DOCX con todas las secciones y PDF multipágina sin texto corrupto', async () => {
    const s = extractStructuredSessionV2(raw)!
    const buf = await Packer.toBuffer(buildStructuredSessionDocx(s, { year: '2026' }))
    const xml = await (await JSZip.loadAsync(buf)).file('word/document.xml')!.async('string')
    for (const t of ['SESIÓN DE APRENDIZAJE', 'SITUACIÓN SIGNIFICATIVA', 'SECUENCIA DIDÁCTICA', 'ANEXO 1', 'CLAVE DE RESPUESTAS', 'INSTRUMENTO DE EVALUACIÓN', 'ATENCIÓN A LA DIVERSIDAD']) {
      expect(xml).toContain(t)
    }
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
    buildStructuredSessionPdf(pdf, s, { year: '2026' })
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(6)
  })

  it('un documento V2 antiguo (sin pasos ni ficha) sigue renderizando', async () => {
    const legacy = {
      nivel: 'Primaria',
      datos_informativos: { titulo: 'T', area: 'Comunicación', grado_seccion: '3.°', duracion_total_min: 90 },
      proposito_aprendizaje: { competencia_cneb: 'Lee', capacidades: [], desempeno_oficial_cneb: 'd', desempeno_precisado: 'p', criterios_evaluacion: [], evidencia_aprendizaje: 'e', enfoque_transversal: 'x' },
      secuencia_didactica: {
        inicio: { duracion_min: 15, procesos_pedagogicos: ['a'], actividades_docente_estudiante: ['Actividad 1'] },
        desarrollo: { duracion_min: 60, procesos_pedagogicos: ['b'], actividades_docente_estudiante: ['Actividad 2'] },
        cierre: { duracion_min: 15, procesos_pedagogicos: ['c'], actividades_docente_estudiante: ['Actividad 3'] },
      },
      lista_cotejo: [{ criterio: 'Criterio' }],
    }
    const s = extractStructuredSessionV2('```document\n' + JSON.stringify(legacy) + '\n```')!
    expect((await Packer.toBuffer(buildStructuredSessionDocx(s, {}))).byteLength).toBeGreaterThan(2000)
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
    buildStructuredSessionPdf(pdf, s, {})
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(1)
  })
})

describe('Examen con clave enriquecida', () => {
  it('muestra procedimiento y errores frecuentes en la clave (DOCX, PDF y vista previa)', async () => {
    const exam = extractStructuredExamV2('```document\n' + JSON.stringify(examFixture) + '\n```')!
    expect(exam).toBeTruthy()
    const md = structuredExamToPreviewMarkdown(exam)
    expect(md).toContain('Procedimiento:')
    expect(md).toContain('Errores frecuentes:')
    const xml = await (await JSZip.loadAsync(await Packer.toBuffer(buildStructuredExamDocx(exam, {})))).file('word/document.xml')!.async('string')
    expect(xml).toContain('Procedimiento: ')
    expect(xml).toContain('Dificultad / Nivel')
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
    buildStructuredExamPdf(pdf, exam, {})
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(5)
  })
})

describe('pdfSafeText', () => {
  it('traduce símbolos fuera de Latin-1 a equivalentes legibles', () => {
    expect(pdfSafeText('x² ≤ 9 → √4 ☐')).toBe('x^2 <= 9 > raiz 4 [   ]')
    expect(pdfSafeText('Ñandú á é í ó ú ¿?')).toBe('Ñandú á é í ó ú ¿?')
  })
})
