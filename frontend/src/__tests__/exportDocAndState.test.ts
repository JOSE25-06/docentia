import { describe, it, expect } from 'vitest'
import { Packer } from 'docx'
import { jsPDF } from 'jspdf'
import {
  parsePracticeContent,
  buildPracticeDocxDocument,
  buildPracticePdfDocument,
  extractDocumentFromMessage,
  resolvePedagogicalDocBadge,
  synthesizeDiagramSvg,
} from '../lib/exportDoc'
import {
  cleanEditorialMarkdown,
  splitExamAndTeacherMaterial,
  buildStudentExamDocx,
  buildTeacherSolutionDocx,
  buildEditorialDocx,
} from '../lib/docxTemplates'
import { buildStudentExamPdf } from '../lib/pdfTemplates'
import { parseExamToIR } from '../lib/examDocumentIR'
import { structuredExamToPreviewMarkdown } from '../lib/structuredExamRenderer'
import {
  extractStructuredSessionV2,
  buildStructuredSessionDocx,
  buildStructuredSessionPdf,
  structuredSessionToPreviewMarkdown,
} from '../lib/structuredSessionRenderer'
import {
  buildStructuredExamDocx,
  buildStructuredExamPdf,
  extractStructuredExamV2,
} from '../lib/structuredExamRenderer'

describe('Frontend Document Parsing, Word (.docx) & PDF (.pdf) Export Verification', () => {
  it('excludes teacher recommendations, time estimates, and theory bullets from exam questions while preserving reading passages', () => {
    const rawPractice = `PRÁCTICA DIRIGIDA DE COMUNICACIÓN: USO DE CONECTORES LÓGICOS

Texto de lectura:
"El agua es un recurso indispensable para la vida en los Andes peruanos. Por un lado, permite la agricultura familiar; sin embargo, el retroceso glaciar amenaza su disponibilidad."

1. Conectores de ADICIÓN (suman ideas): y, además, también, asimismo
2. Conectores de CONTRASTE (oponen ideas): pero, sin embargo, no obstante
3. Conectores de CAUSA-CONSECUENCIA: porque, por tanto, así que II. EJERCICIOS PRÁCTICOS:

1. Según el texto leído, ¿qué conector introduce una oposición de ideas?
a) Por un lado
b) Sin embargo
c) Además
d) Porque

2. Completa la oración: "Las tareas requieren disciplina, _______ nos ayudan a consolidar lo aprendido."
a) aunque
b) además
c) sin embargo
d) pero

3. Redacta un argumento breve a favor del cuidado del agua empleando dos conectores distintos. (Respuestas variables, verificar: uso correcto de conectores + coherencia) RECOMENDACIONES PEDAGÓGICAS:
1. Tiempo estimado: 45 minutos
2. Dificultad progresiva: Básico (ej. 1) -> Intermedio (ej. 2) -> Avanzado (ej. 3)
3. Para estudiantes con dificultades: Proporcionar banco de conectores impreso
4. Instrumento de evaluación sugerido: Lista de cotejo con 3 criterios

CLAVE DE RESPUESTAS: 1-b | 2-b`

    const parsed = parsePracticeContent(rawPractice)

    // Reading text before Question 1 must NOT be lost
    expect(parsed.preContent.join(' ')).toContain('El agua es un recurso indispensable')

    // Only real student exercises (1, 2, 3) should be in exercises — NEVER "Tiempo estimado: 45 minutos"
    expect(parsed.exercises).toHaveLength(3)
    expect(parsed.exercises.some((e) => /Tiempo estimado/i.test(e.statement))).toBe(false)
    expect(parsed.exercises.some((e) => /Dificultad progresiva/i.test(e.statement))).toBe(false)
    expect(parsed.exercises.some((e) => /Conectores de ADICIÓN/i.test(e.statement))).toBe(false)
    expect(parsed.exercises[0].options).toHaveLength(4)
    expect(parsed.answerKey).toContain('1-b | 2-b')
  })

  it('generates a valid OpenXML Word (.docx) binary containing student header, reading text, and exercises', async () => {
    const parsed = parsePracticeContent(`# PRÁCTICA CALIFICADA: COMPRENSIÓN LECTORA
Lectura breve: La biodiversidad amazónica alberga miles de especies únicas.

1. ¿Qué destaca la lectura sobre la Amazonía?
a) Su clima frío
b) Su biodiversidad única
c) Su falta de ríos
d) Su relieve desértico

2. Explica por qué debemos conservar la Amazonía peruana.

CLAVE DE RESPUESTAS: 1-b`)

    const doc = buildPracticeDocxDocument(
      parsed,
      {
        schoolName: 'I.E. Emblemática Nuestra Señora de Guadalupe',
        gradeSection: '2° "A" Secundaria',
        teacherName: 'Prof. Carmen Rojas',
        area: 'Comunicación',
      },
      'Practica_Comunicacion',
      '2col'
    )

    const buffer = await Packer.toBuffer(doc)
    // Valid ZIP/DOCX PK header (0x50 0x4B)
    expect(buffer.byteLength).toBeGreaterThan(2000)
    expect(buffer[0]).toBe(0x50)
    expect(buffer[1]).toBe(0x4b)
  })

  it('generates a valid A4 PDF (.pdf) binary without crashing or clipping long headers and badges', () => {
    const parsed = parsePracticeContent(`# PRÁCTICA DIRIGIDA DE COMUNICACIÓN: CONECTORES Y COHESIÓN
Texto base: La lectura crítica fortalece la ciudadanía democrática en la escuela.

1. ¿Qué fortalece la lectura crítica según el enunciado?
a) La memoria mecánica
b) La ciudadanía democrática
c) El aislamiento
d) La improvisación

2. Escribe un ejemplo con conector causal.

CLAVE DE RESPUESTAS: 1-b`)

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    buildPracticePdfDocument(
      pdf,
      parsed,
      {
        schoolName: 'Institución Educativa Emblemática Gran Unidad Escolar Mariano Melgar de Breña',
        gradeSection: '5° "B" - EDUCACIÓN SECUNDARIA JORNADA ESCOLAR COMPLETA',
        teacherName: 'Prof. Valentino',
        area: 'Desarrollo Personal, Ciudadanía y Cívica (DPCC)',
      },
      'Evaluacion_DPCC',
      '2col'
    )

    const rawPdf = pdf.output()
    expect(rawPdf.startsWith('%PDF-')).toBe(true)
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(1)
  })

  it('recognizes official Exam, Diagnostic Evaluation, Rubric, Unit, and Session badges accurately', () => {
    expect(resolvePedagogicalDocBadge('# EVALUACIÓN DIAGNÓSTICA DE MATEMÁTICA\n...', 'Evaluación Diagnóstica')).toBe(
      'EVALUACIÓN DIAGNÓSTICA'
    )
    expect(resolvePedagogicalDocBadge('# EXAMEN BIMESTRAL DE COMUNICACIÓN\n...', 'Examen Bimestral')).toBe(
      'EXAMEN DEL ESTUDIANTE'
    )
    expect(
      resolvePedagogicalDocBadge(
        '# SESIÓN DE APRENDIZAJE N° 04\nI. DATOS INFORMATIVOS\n...\nANEXO 2: LISTA DE COTEJO\n| Criterio | Sí | No |',
        'Sesión de Aprendizaje'
      )
    ).toBe('SESIÓN DE APRENDIZAJE')
    expect(resolvePedagogicalDocBadge('# PRÁCTICA CALIFICADA N° 2\n...', 'Práctica Calificada')).toBe(
      'PRÁCTICA CALIFICADA'
    )

    const extracted = extractDocumentFromMessage(
      'Aquí tienes tu evaluación:\n```document\n# EXAMEN BIMESTRAL DE CIENCIA Y TECNOLOGÍA\n| Estudiante: _____ | Nota: ___ |\n|---|---|\n1. Pregunta uno\n```'
    )
    expect(extracted.document).not.toBeNull()
    expect(extracted.document?.type).toBe('EVALUACIÓN ESCRITA CNEB')
  })

  it('sanitizes markdown/chat leaks and separates student exam from teacher answer key & matrix', async () => {
    const rawExam = `# EXAMEN BIMESTRAL DE COMUNICACIÓN (20 puntos)
Duración: 45 minutos | Puntaje total: 20 puntos

MATRIZ DE ESPECIFICACIONES
| Competencia | Capacidad | Ítems | Puntaje |
|---|---|---|---|
| Lee diversos tipos de textos | Obtiene información | 1-2 | 4 pts |

I. COMPRENSIÓN LECTORA (10 pts)
[Texto de 387 palabras con estructura argumentativa clara]
1. ¿Cuál es el tema central? (5 pts)
a) Opción A
b) Opción B
c) Opción C
d) Opción D

2. Marca VERDERO O FALSO según corresponda: (5 pts)
[ ] La idea principal está explícita.

---
TIPO ()
| [ ] Estadística | [ ] Hecho |

SOLUCIONARIO Y CLAVE DE RESPUESTAS:
1. b (2 pts)
2. V (2 pts)

¿Necesitas ajustar el nivel de complejidad o prefieres agregar una sección de vocabulario clave?
Versión imprimible optimizada: diseño a 1 columna, tipografía Arial 11pt.
Material desarrollado bajo licencia Creative Commons BY-NC-SA 4.0 - MINEDU Perú
Docente: Administrador Principal`

    const cleaned = cleanEditorialMarkdown(rawExam)
    expect(cleaned).not.toContain('¿Necesitas')
    expect(cleaned).not.toContain('Versión imprimible')
    expect(cleaned).not.toContain('[Texto de 387')
    expect(cleaned).not.toContain('Creative Commons')
    expect(cleaned).not.toContain('Administrador Principal')
    expect(cleaned).not.toContain('VERDERO O FALSO')
    expect(cleaned).not.toContain('TIPO ()')
    expect(cleaned).not.toContain('[ ]')
    expect(cleaned).not.toMatch(/^\s*---+\s*$/m)
    expect(cleaned).toContain('VERDADERO O FALSO')
    expect(cleaned).toContain('☐')

    const split = splitExamAndTeacherMaterial(rawExam)
    expect(split.studentContent).not.toContain('MATRIZ DE ESPECIFICACIONES')
    expect(split.studentContent).not.toContain('SOLUCIONARIO Y CLAVE DE RESPUESTAS')
    expect(split.teacherContent).toContain('MATRIZ DE ESPECIFICACIONES')
    expect(split.teacherContent).toContain('SOLUCIONARIO')

    const studentDoc = buildStudentExamDocx(rawExam, {
      title: 'Examen Bimestral de Comunicación',
      schoolName: 'I.E. Emblemática Mariano Melgar',
      teacherName: 'Prof. Valentino',
      area: 'Comunicación',
      grade: '3° Secundaria',
      year: '2026',
    })
    const studentBuf = await Packer.toBuffer(studentDoc)
    expect(studentBuf.byteLength).toBeGreaterThan(2000)

    const teacherDoc = buildTeacherSolutionDocx(rawExam, {
      title: 'Solucionario - Examen Bimestral de Comunicación',
      schoolName: 'I.E. Emblemática Mariano Melgar',
      teacherName: 'Prof. Valentino',
      area: 'Comunicación',
      grade: '3° Secundaria',
      year: '2026',
    })
    const teacherBuf = await Packer.toBuffer(teacherDoc)
    expect(teacherBuf.byteLength).toBeGreaterThan(2000)

    const sessionDoc = buildEditorialDocx(
      '# SESIÓN DE APRENDIZAJE: Redes tróficas\n\n## I. DATOS INFORMATIVOS\n| Campo | Detalle |\n|---|---|\n| Área | Ciencia y Tecnología |\n\n## II. SECUENCIA DIDÁCTICA\n1. Inicio (15 min): Observación del ecosistema marino.',
      {
        title: 'Sesión de Aprendizaje: Redes tróficas',
        schoolName: '',
        teacherName: '',
        area: 'Ciencia y Tecnología',
        grade: '2° Secundaria',
      }
    )
    const sessionBuf = await Packer.toBuffer(sessionDoc)
    expect(sessionBuf.byteLength).toBeGreaterThan(2000)

    const longHeaderExam = `DATOS INFORMATIVOS | DETALLE INSTITUCIONAL
| Campo | Detalle |
|---|---|
| INSTITUCIÓN EDUCATIVA | I.E. NUEVO HORIZONTE |
| Grado y Sección | 2.° "A" - Secundaria |
| Docente Responsable | ____________________ |
| Área Curricular | Ciencia y Tecnología |
| Duración | 45 minutos |
| Fecha | 29 de octubre de 2026 |

MATRIZ DE ESPECIFICACIONES - EVALUACIÓN BIMESTRAL IV
| N° | CAPACIDAD CNEB | DESEMPEÑO PRECISADO | INDICADOR | PREG. | NIVEL |
|---|---|---|---|---|---|
| 1 | Comprende conocimientos sobre seres vivos | Identifica componentes bióticos y abióticos en ecosistemas peruanos | Clasifica organismos por nivel trófico | 1, 2, 7 | Básico |
| 2 | Evalúa implicancias científicas | Analiza consecuencias de alteraciones en redes tróficas | Predice efectos de la desaparición de especies clave | 8, 9 | Intermedio |
| 3 | Usa conocimientos sobre biodiversidad | Propone acciones para mitigar impactos humanos | Explica casos reales de contaminación en Perú | 10, 11, 12 | Avanzado |

EXAMEN DE CIENCIA Y TECNOLOGÍA
1. ¿Qué organismo cumple el rol de productor en la cadena alimentaria marina de Paracas?
a) Pelícano
b) Anchoveta
c) Fitoplancton
d) Ballena jorobada
5. Los hongos son considerados productores en los ecosistemas. ( ) Justificación: ____________________`

    expect(resolvePedagogicalDocBadge(longHeaderExam, 'Documento Pedagógico')).toBe('EXAMEN DEL ESTUDIANTE')
    const splitLong = splitExamAndTeacherMaterial(longHeaderExam)
    expect(splitLong.studentContent).not.toContain('MATRIZ DE ESPECIFICACIONES')
    expect(splitLong.studentContent).toContain('EXAMEN DE CIENCIA Y TECNOLOGÍA')

    const examPdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    buildStudentExamPdf(examPdf, longHeaderExam, {
      title: 'Examen de Ciencia y Tecnología',
      schoolName: 'I.E. Nuevo Horizonte',
      area: 'Ciencia y Tecnología',
      grade: '2.° "A" - Secundaria',
      year: '2026',
    })
    const examPdfRaw = examPdf.output()
    expect(examPdfRaw.startsWith('%PDF-')).toBe(true)
    expect(examPdf.getNumberOfPages()).toBeGreaterThanOrEqual(1)

    expect(synthesizeDiagramSvg('¿Cuál es un componente abiótico?', '')).toBeNull()
    const trophicSvg = synthesizeDiagramSvg('Observa la red trófica del ecosistema marino peruano', '')
    expect(trophicSvg).not.toBeNull()
    expect(trophicSvg).toContain('RED TRÓFICA')
    expect(trophicSvg).not.toContain('37°')

    const noisyExam = `# EXAMEN DE CIENCIA Y TECNOLOGÍA
Nombre:** ______________________
Grado/Sección: **2.° "A"** ____ Fecha:** ___/___/___

#### I. OPCIÓN MÚLTIPLE (4 pts)
1. En un ecosistema marino, ¿cuál es un componente abiótico?
a) Algas
b) Agua salada

#### II. VERDADERO O FALSO (3 pts)
5. Los hongos son productores.
6. La tala ilegal afecta solo a los árboles.
#### III. RELACIONA (2 pts)
| Organismo | Categoría |
|---|---|
| 8. Cochinilla | a) Consumidor primario |
| 9. Zorro andino | b) Consumidor secundario |
| | c) Consumidor terciario |

#### IV. ANALIZA LA RED TRÓFICA (4 pts)
8. ¿Qué ocurriría si desaparece el bonito? Explica dos consecuencias:`

    const ir = parseExamToIR(noisyExam, { area: 'Ciencia y Tecnología' }, 'Documento_Pedagogico_CNEB')
    expect(ir.title).toBe('EXAMEN DE CIENCIA Y TECNOLOGÍA')
    expect(ir.meta.gradeSection).toBe('2.° "A"')
    const qNums: number[] = []
    for (const s of ir.sections) {
      expect(s.heading).not.toContain('#')
      for (const b of s.blocks) {
        if (b.kind === 'mc' || b.kind === 'tf' || b.kind === 'open') qNums.push(b.num)
        if (b.kind === 'matching') {
          expect(b.rows).toHaveLength(2) // Sin fila vacía "3."
          expect(b.rows[0].left).toBe('Cochinilla')
          expect(b.rows[0].right).toBe('Consumidor primario')
        }
        if (b.kind === 'open') {
          expect(b.lineCount).toBeGreaterThanOrEqual(3)
        }
      }
    }
    expect(qNums).toEqual([1, 2, 3, 4]) // Numeración correlativa estricta sin repetir 8

    // Regresión: "2.° de secundaria 'A'" + tabla de Apellidos/Grado/Sección/Fecha NUNCA debe volverse pregunta 1
    const gradeTableExam = `2.° de secundaria "A"
| Apellidos y nombres: | ______________________ |
|---|---|
| Grado: | 2.° |
| Sección: | "A" |
| Fecha: | _____ de noviembre de 2026 |
| Puntaje total: | 20 puntos |

# EXAMEN DE CIENCIA Y TECNOLOGÍA
## I. OPCIÓN MÚLTIPLE (4 pts)
1. ¿Cuál es un productor primario?
a) Fitoplancton
b) Lobo marino`

    const irGrade = parseExamToIR(
      gradeTableExam,
      { area: 'Ciencia y Tecnología' },
      'MATRIZ DE ESPECIFICACIONES, EXAMEN, CLAVE Y CRITERIOS DE EVA'
    )
    expect(irGrade.title).toBe('EXAMEN DE CIENCIA Y TECNOLOGÍA')
    expect(irGrade.questionCount).toBe(1)
    const allBlocks = irGrade.sections.flatMap((s) => s.blocks)
    expect(allBlocks.some((b) => b.kind === 'matching')).toBe(false)
    expect(allBlocks.some((b) => b.kind === 'table')).toBe(false)
  })

  it('renders 4-block StructuredExamV2 JSON directly to DOCX and PDF with explicit page breaks and competency mode', async () => {
    const jsonExam = JSON.stringify({
      matriz_especificaciones: {
        titulo: 'Matriz de Especificaciones - Ciencia y Tecnología',
        area: 'Ciencia y Tecnología',
        grado_seccion: '2.° "A" - Secundaria',
        duracion_minutos: 45,
        competencia_cneb: 'Explica el mundo físico basándose en conocimientos sobre los seres vivos',
        filas: [
          { id: 'q1', capacidad: 'Comprende', desempeno_precisado: 'Identifica factores', indicador: 'Distingue abióticos', dificultad: 'Básico', evidencia: 'Marca alternativa' },
          { id: 'q2', capacidad: 'Evalúa', desempeno_precisado: 'Justifica afirmaciones', indicador: 'Sustenta V/F', dificultad: 'Intermedio', evidencia: 'Justificación escrita' },
          { id: 'q3', capacidad: 'Comprende', desempeno_precisado: 'Relaciona niveles', indicador: 'Asocia organismos', dificultad: 'Básico', evidencia: 'Relacionar columnas' },
          { id: 'q4', capacidad: 'Evalúa', desempeno_precisado: 'Analiza casos', indicador: 'Explica consecuencias', dificultad: 'Avanzado', evidencia: 'Respuesta abierta' },
        ],
      },
      examen_estudiante: {
        titulo: 'Evaluación de Ciencia y Tecnología',
        area: 'Ciencia y Tecnología',
        grado_seccion: '2.° "A" - Secundaria',
        duracion_minutos: 45,
        tipo_evaluacion: 'competencias',
        instrucciones: ['Lee con atención cada pregunta.'],
        secciones: [
          {
            titulo: 'I. OPCIÓN MÚLTIPLE',
            preguntas: [
              { id: 'q1', tipo: 'opcion_multiple', enunciado: '¿Cuál es un factor abiótico?', opciones: ['Zorro', 'Humedad', 'Ichu', 'Caracol'] },
            ],
          },
          {
            titulo: 'II. VERDADERO O FALSO',
            preguntas: [
              { id: 'q2', tipo: 'verdadero_falso', enunciado: 'Todos los organismos fabrican su propio alimento.', lineas_justificacion: 2 },
            ],
          },
          {
            titulo: 'III. RELACIONA',
            preguntas: [
              { id: 'q3', tipo: 'relacionar', consigna: 'Relaciona organismo y nivel:', columna_izquierda: ['Ichu', 'Vicuña'], columna_derecha: ['Productor', 'Consumidor primario'] },
            ],
          },
          {
            titulo: 'IV. ANÁLISIS DE RED TRÓFICA',
            placeholder_imagen: 'Red trófica amazónica con productores y depredadores',
            caso_lectura: { titulo: 'Caso del río Mantaro', texto: 'Los relaves mineros afectan la cadena alimentaria.' },
            preguntas: [
              { id: 'q4', tipo: 'abierta', enunciado: 'Explica dos consecuencias sobre los peces.', lineas_respuesta: 4 },
            ],
          },
        ],
      },
      clave_respuestas: [
        { id: 'q1', respuesta_correcta: 'b) Humedad', fundamentacion_cientifica: 'Es un factor abiótico.', criterio_evaluacion: 'Distingue factores.' },
        { id: 'q2', respuesta_correcta: 'Falso', fundamentacion_cientifica: 'Solo los autótrofos producen alimento.', criterio_evaluacion: 'Sustenta V/F.' },
        { id: 'q3', respuesta_correcta: '1-A, 2-B', fundamentacion_cientifica: 'Ichu es productor.', criterio_evaluacion: 'Relaciona niveles.' },
        { id: 'q4', respuesta_correcta: 'Bioacumulación y pérdida de especies.', fundamentacion_cientifica: 'Metales pesados.', criterio_evaluacion: 'Explica impactos.' },
      ],
      criterios_evaluacion: {
        norma_referencia: 'R.V.M. N.° 094-2020-MINEDU',
        descriptores_minedu: [
          { nivel: 'AD', titulo: 'Logro destacado', descriptor: 'Explica con precisión.' },
          { nivel: 'A', titulo: 'Logro esperado', descriptor: 'Identifica correctamente.' },
          { nivel: 'B', titulo: 'En proceso', descriptor: 'Explicación parcial.' },
          { nivel: 'C', titulo: 'En inicio', descriptor: 'Requiere apoyo.' },
        ],
        rubrica: [{ criterio: 'Explica relaciones', AD: 'Completo', A: 'Adecuado', B: 'Parcial', C: 'Inicial' }],
      },
    })

    const parsed = extractStructuredExamV2(`\`\`\`document\n${jsonExam}\n\`\`\``)
    expect(parsed).not.toBeNull()
    expect(parsed?.clave_respuestas[3].numero).toBe(4)

    const docx = buildStructuredExamDocx(parsed!, { schoolName: 'I.E. Nuevo Horizonte', year: '2026' })
    const buf = await Packer.toBuffer(docx)
    expect(buf.byteLength).toBeGreaterThan(3000)

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    buildStructuredExamPdf(pdf, parsed!, { schoolName: 'I.E. Nuevo Horizonte', year: '2026' })
    expect(pdf.output().startsWith('%PDF-')).toBe(true)
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(4) // 4 bloques en páginas separadas

    const previewMd = structuredExamToPreviewMarkdown(parsed!)
    expect(previewMd).toContain('## 1. MATRIZ DE ESPECIFICACIONES')
    expect(previewMd).toContain('## 2. EXAMEN DEL ESTUDIANTE')
    expect(previewMd).toContain('## 3. CLAVE DE RESPUESTAS')
    expect(previewMd).toContain('## 4. CRITERIOS DE EVALUACIÓN')
    expect(previewMd).not.toContain('"matriz_especificaciones"')
    expect(previewMd).not.toContain('"clave_respuestas"')

    // Inspección real del XML interno del .docx generado (word/document.xml)
    const JSZip = (await import('jszip')).default
    const zip = await JSZip.loadAsync(buf)
    const docXml = await zip.file('word/document.xml')?.async('string')
    expect(docXml).toBeTruthy()
    const plainXmlText = docXml!.replace(/<[^>]+>/g, '')
    // 1) Exactamente 1 recuadro de Apellidos y nombres (sin duplicación)
    expect((plainXmlText.match(/Apellidos y nombres:/g) || []).length).toBe(1)
    // 2) Saltos de página explícitos separando los 4 bloques (pageBreakBefore o w:br)
    expect((docXml!.match(/pageBreakBefore|w:br[^>]*w:type="page"/g) || []).length).toBeGreaterThanOrEqual(3)
    // 3) Opciones de Opción Múltiple presentes (a), b), c), d))
    expect(plainXmlText).toContain('a) Zorro')
    expect(plainXmlText).toContain('b) Humedad')
    // 4) Verdadero o Falso sin duplicar ( V ) ( F )
    expect(plainXmlText).toContain('Justificación:')
    expect(plainXmlText).not.toContain('( V ) ( F )')
    // 5) Placeholder de imagen único
    expect((plainXmlText.match(/Espacio para insertar imagen/g) || []).length).toBe(1)
    // 6) Cero JSON crudo ni fugas de IA
    expect(plainXmlText).not.toContain('matriz_especificaciones')
    expect(plainXmlText).not.toContain('No puedo generar')
  })

  it('renders StructuredSessionV2 JSON to DOCX, PDF and clean preview Markdown', async () => {
    const sessionJson = JSON.stringify({
      nivel: 'Primaria',
      datos_informativos: {
        titulo: 'Ecosistemas y cadenas alimentarias',
        institucion: 'I.E. Nuevo Horizonte',
        docente: 'Prof. Lucía',
        area: 'Ciencia y Tecnología',
        grado_seccion: '5.° "A"',
        duracion_total_min: 90,
      },
      proposito_aprendizaje: {
        competencia_cneb: 'Explica el mundo físico basándose en conocimientos sobre los seres vivos.',
        capacidades: ['Comprende y usa conocimientos'],
        desempeno_oficial_cneb: 'Describe ecosistemas y cadenas alimentarias.',
        desempeno_precisado: 'Explica la relación entre productores y consumidores.',
        criterios_evaluacion: ['Identifica productores y consumidores'],
        evidencia_aprendizaje: 'Esquema de cadena alimentaria local',
        enfoque_transversal: 'Enfoque Ambiental',
      },
      situacion_significativa: 'En nuestra comunidad observamos cambios en la laguna local.',
      secuencia_didactica: {
        inicio: { duracion_min: 15, procesos_pedagogicos: ['Motivación'], actividades_docente_estudiante: ['Observan lámina'] },
        desarrollo: { duracion_min: 60, procesos_pedagogicos: ['Indagación'], actividades_docente_estudiante: ['Elaboran cadena trófica'] },
        cierre: { duracion_min: 15, procesos_pedagogicos: ['Metacognición'], actividades_docente_estudiante: ['Reflexionan sobre lo aprendido'] },
      },
      lista_cotejo: [{ criterio: 'Identifica productores y consumidores' }],
    })

    const parsed = extractStructuredSessionV2(`\`\`\`document\n${sessionJson}\n\`\`\``)
    expect(parsed).not.toBeNull()
    const docx = buildStructuredSessionDocx(parsed!, { year: '2026' })
    const buf = await Packer.toBuffer(docx)
    expect(buf.byteLength).toBeGreaterThan(2500)

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    buildStructuredSessionPdf(pdf, parsed!, { year: '2026' })
    expect(pdf.output().startsWith('%PDF-')).toBe(true)

    const md = structuredSessionToPreviewMarkdown(parsed!)
    expect(md).toContain('## IV. SECUENCIA DIDÁCTICA')
    expect(md).toContain('60 min')
  })
})
