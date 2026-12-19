import { describe, it, expect } from 'vitest';
import {
  detectDocumentRequestFlags,
  buildOfficialExamDirective,
  buildCompleteSessionPackDirective,
  buildDidacticUnitDirective,
} from '../lib/sessionPromptDirectives';
import {
  validateAndNormalizeDocumentOutput,
  validateExamScoresAndKeys,
} from '../lib/documentContract';
import { evaluatePedagogicalResponse } from '../lib/pedagogicalJudge';
import { verifyResponseGrounding } from '../lib/ragEngine';
import { validateAndNormalizeStructuredExamV2, StructuredExamV2 } from '../lib/examSchema';

describe('Professional Document Generation & Exam Architecture', () => {
  describe('detectDocumentRequestFlags', () => {
    it('classifies exam and written evaluation queries as isExamQuery', () => {
      const queries = [
        'Hazme un examen de comunicación sobre conectores lógicos para 2° de secundaria',
        'Elabora una evaluación diagnóstica de matemática para 4° grado de primaria',
        'Crea una evaluación bimestral de ciencia y tecnología sobre la célula',
        'Prepara una prueba escrita de historia del Perú sobre el Tahuantinsuyo',
      ];

      for (const q of queries) {
        const flags = detectDocumentRequestFlags(q);
        expect(flags.isExamQuery).toBe(true);
        expect(flags.isSessionQuery).toBe(false);
        expect(flags.isInstrumentQuery).toBe(false);
      }
    });

    it('keeps explicit 2-column practice requests in isPracticeQuery', () => {
      const flags = detectDocumentRequestFlags(
        'Genera un examen sobre ecuaciones [DIRECTIVA DE FORMATO OBLIGATORIA: Genera el documento como PRÁCTICA DIRIGIDA a 2 Columnas]'
      );
      expect(flags.isPracticeQuery).toBe(true);
      expect(flags.isExamQuery).toBe(false);
    });

    it('classifies práctica calificada and cuestionario as isPracticeQuery', () => {
      expect(detectDocumentRequestFlags('Elabora una práctica calificada de fracciones').isPracticeQuery).toBe(true);
      expect(detectDocumentRequestFlags('Dame un cuestionario sobre ecosistemas').isPracticeQuery).toBe(true);
    });

    it('preserves rubric, unit, session, and worksheet classifications without regression', () => {
      expect(detectDocumentRequestFlags('Crea una rúbrica analítica de exposición oral').isInstrumentQuery).toBe(true);
      expect(detectDocumentRequestFlags('Diseña una unidad didáctica sobre ciudadanía').isUnitQuery).toBe(true);
      expect(detectDocumentRequestFlags('Elabora una sesión completa con ficha y lista de cotejo').isCompletePackQuery).toBe(true);
      expect(detectDocumentRequestFlags('Prepara una ficha de trabajo para el estudiante sobre el verbo').isActivityWorksheetQuery).toBe(true);
    });
  });

  describe('buildOfficialExamDirective & Curricular Directives', () => {
    it('includes all mandatory professional exam elements', () => {
      const directive = buildOfficialExamDirective();
      expect(directive).toContain('matriz_especificaciones');
      expect(directive).toContain('examen_estudiante');
      expect(directive).toContain('clave_respuestas');
      expect(directive).toContain('criterios_evaluacion');
      expect(directive).toContain('placeholder_imagen');
      expect(directive).toContain('opcion_multiple');
      expect(directive).toContain('verdadero_falso');
      expect(directive).toContain('relacionar');
      expect(directive).toContain('R.V.M. N.° 094-2020-MINEDU');
      expect(directive).toContain('```document');
    });

    it('includes full CNEB structure in complete session pack and didactic unit directives', () => {
      const pack = buildCompleteSessionPackDirective(false);
      expect(pack).toContain('PARTE 1: SESIÓN DE APRENDIZAJE');
      expect(pack).toContain('ANEXO 1: FICHA DE TRABAJO');
      expect(pack).toContain('ANEXO 2: LISTA DE COTEJO');

      const unit = buildDidacticUnitDirective();
      expect(unit).toContain('SITUACIÓN SIGNIFICATIVA');
      expect(unit).toContain('SECUENCIA DE SESIONES DE APRENDIZAJE');
    });
  });

  describe('validateAndNormalizeDocumentOutput (Contract Repair)', () => {
    it('separates inline-glued Roman section headers and teacher recommendations', () => {
      const malformed = [
        '```document',
        '# PRÁCTICA DE COMUNICACIÓN',
        '3. Conectores de causa: porque, ya que. II. EJERCICIOS PRÁCTICOS:',
        '1. Subraya los conectores del párrafo.',
        '2. Crea argumentos coherentes. (10 pts) III. AUTOEVALUACIÓN: Marca según tu logro',
        '3. Respuesta libre. RECOMENDACIONES PEDAGÓGICAS:',
        '```',
      ].join('\n');

      const report = validateAndNormalizeDocumentOutput(malformed);
      expect(report.cleanOutput).toContain('\n\n## II. EJERCICIOS PRÁCTICOS:');
      expect(report.cleanOutput).toContain('\n\n## III. AUTOEVALUACIÓN:');
      expect(report.cleanOutput).toContain('\n\n## RECOMENDACIONES PEDAGÓGICAS:');
    });

    it('auto-closes truncated ```document fence and removes ASCII box characters', () => {
      const truncated = '```document\n╔═══╗\n# SESIÓN DE APRENDIZAJE\n| Campo | Valor |\n|---|---|\n| Área | **Matemática** |';
      const report = validateAndNormalizeDocumentOutput(truncated);
      expect(report.hasDocumentBlock).toBe(true);
      expect(report.cleanOutput.trim().endsWith('```')).toBe(true);
      expect(report.cleanOutput).not.toContain('╔');
      expect(report.cleanOutput).toContain('| Área | Matemática |');
    });
  });

  describe('Pedagogical Quality & Anti-Hallucination Verification', () => {
    it('scores complete CNEB session highly and verifies grounding', () => {
      const sessionDoc = `\`\`\`document
# SESIÓN DE APRENDIZAJE: Fracciones en nuestra comunidad
## I. DATOS INFORMATIVOS
| Institución Educativa | I.E. República del Perú |
|---|---|
| Competencia | Resuelve problemas de cantidad |
| Capacidad | Traduce cantidades a expresiones numéricas |
| Enfoque Transversal | Enfoque Intercultural |

## II. PROPÓSITO DE APRENDIZAJE
Situación significativa: Los estudiantes enfrentan el reto de repartir equitativamente las parcelas del biohuerto escolar. Conflicto cognitivo: ¿Cómo representar partes iguales de un total?

## III. SECUENCIA DIDÁCTICA
- **Inicio:** Motivación y rescate de saberes previos.
- **Desarrollo:** Gestión y acompañamiento con material concreto.
- **Cierre:** Metacognición y evaluación formativa.

## IV. EVALUACIÓN FORMATIVA (R.V.M. N° 094-2020-MINEDU)
Instrumento: Lista de cotejo con criterios precisados y niveles AD, A, B (en proceso) y C (en inicio). Evidencia: Ficha resuelta.
\`\`\``;

      const evalRes = evaluatePedagogicalResponse(sessionDoc);
      const groundRes = verifyResponseGrounding(sessionDoc, 'mateo');

      expect(evalRes.score).toBeGreaterThanOrEqual(8.5);
      expect(groundRes.isGrounded).toBe(true);
      expect(groundRes.warnings).toHaveLength(0);
    });

    it('validates exam score sum = 20, 1:1 key correspondence, and flags unverified stats', () => {
      const validExam = `# EXAMEN DE COMUNICACIÓN
Puntaje total: 20 puntos

## I. COMPRENSIÓN LECTORA (10 pts)
1. Pregunta uno (5 pts)
2. Pregunta dos (5 pts)

## II. GRAMÁTICA (10 pts)
3. Pregunta tres (5 pts)
4. Pregunta cuatro (5 pts)

SOLUCIONARIO:
1. A
2. B
3. C
4. D`;

      const ok = validateExamScoresAndKeys(validExam);
      expect(ok.scoreValid).toBe(true);
      expect(ok.keysValid).toBe(true);
      expect(ok.issues).toHaveLength(0);

      const brokenExam = `# EXAMEN DE CIENCIA
Puntaje total: 20 puntos
## I. SECCIÓN A (8 pts)
1. Pregunta 1 (4 pts)
## II. SECCIÓN B (5 pts)
3. Pregunta 3 (5 pts)

SOLUCIONARIO:
14a. A`;

      const bad = validateExamScoresAndKeys(brokenExam);
      expect(bad.scoreValid).toBe(false);
      expect(bad.keysValid).toBe(false);
      expect(bad.issues.length).toBeGreaterThanOrEqual(2);

      const fakeStats = verifyResponseGrounding(
        'Según la UNESCO 2023, el 68% de estudiantes en 50 colegios reportó mejoras según Stanford (23%).'
      );
      expect(fakeStats.isGrounded).toBe(false);
      expect(fakeStats.warnings.some((w) => w.includes('estadística no verificada'))).toBe(true);
    });

    it('validates 4-block StructuredExamV2 schema (programmatic numbering, ID integrity, competency mode)', () => {
      const structured: StructuredExamV2 = {
        matriz_especificaciones: {
          titulo: 'Matriz de Especificaciones - Ciencia y Tecnología',
          area: 'Ciencia y Tecnología',
          grado_seccion: '2.° "A" - Secundaria',
          duracion_minutos: 45,
          competencia_cneb: 'Explica el mundo físico',
          filas: [
            { id: 'q1', capacidad: 'Comprende', desempeno_precisado: 'D1', indicador: 'I1', dificultad: 'Básico', evidencia: 'Marca' },
            { id: 'q2', capacidad: 'Evalúa', desempeno_precisado: 'D2', indicador: 'I2', dificultad: 'Intermedio', evidencia: 'Justifica' },
            { id: 'q3', capacidad: 'Comprende', desempeno_precisado: 'D3', indicador: 'I3', dificultad: 'Básico', evidencia: 'Relaciona' },
            { id: 'q4', capacidad: 'Evalúa', desempeno_precisado: 'D4', indicador: 'I4', dificultad: 'Avanzado', evidencia: 'Explica' },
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
                { id: 'q1', tipo: 'opcion_multiple', enunciado: '¿Cuál es un factor abiótico?', opciones: ['a) Zorro', 'b) Agua', 'c) Ichu', 'd) Cóndor'] },
              ],
            },
            {
              titulo: 'II. VERDADERO O FALSO',
              preguntas: [
                { id: 'q2', tipo: 'verdadero_falso', enunciado: 'Los descomponedores reciclan nutrientes.', lineas_justificacion: 2 },
              ],
            },
            {
              titulo: 'III. RELACIONA',
              preguntas: [
                { id: 'q3', tipo: 'relacionar', consigna: 'Relaciona:', columna_izquierda: ['1. Ichu', '2. Vicuña'], columna_derecha: ['A. Productor', 'B. Consumidor primario'] },
              ],
            },
            {
              titulo: 'IV. ANÁLISIS',
              placeholder_imagen: 'Red trófica amazónica',
              preguntas: [
                { id: 'q4', tipo: 'abierta', enunciado: 'Explica dos consecuencias.', lineas_respuesta: 4 },
              ],
            },
          ],
        },
        clave_respuestas: [
          { id: 'q1', respuesta_correcta: 'b) Agua', fundamentacion_cientifica: 'Abiótico.', criterio_evaluacion: 'Distingue.' },
          { id: 'q2', respuesta_correcta: 'Verdadero', fundamentacion_cientifica: 'Ciclo.', criterio_evaluacion: 'Sustenta.' },
          { id: 'q3', respuesta_correcta: '1-A, 2-B', fundamentacion_cientifica: 'Niveles.', criterio_evaluacion: 'Asocia.' },
          { id: 'q4', respuesta_correcta: 'Impacto trófico.', fundamentacion_cientifica: 'Cadena.', criterio_evaluacion: 'Explica.' },
        ],
        criterios_evaluacion: {
          norma_referencia: 'R.V.M. N.° 094-2020-MINEDU',
          descriptores_minedu: [
            { nivel: 'AD', descriptor: 'Destacado' },
            { nivel: 'A', descriptor: 'Esperado' },
            { nivel: 'B', descriptor: 'Proceso' },
            { nivel: 'C', descriptor: 'Inicio' },
          ],
          rubrica: [{ criterio: 'Criterio 1', AD: 'AD', A: 'A', B: 'B', C: 'C' }],
        },
      };

      const check = validateAndNormalizeStructuredExamV2(structured);
      expect(check.valid).toBe(true);
      expect(check.questionCount).toBe(4);
      expect(check.normalized?.examen_estudiante.puntaje_total).toBeNull();
      expect(check.normalized?.clave_respuestas[3].numero).toBe(4);
      expect((check.normalized?.examen_estudiante.secciones[0].preguntas[0] as any).opciones[0]).toBe('Zorro');

      const contract = validateAndNormalizeDocumentOutput(`Aquí tienes:\n\`\`\`document\n${JSON.stringify(structured)}\n\`\`\``);
      expect(contract.isValid).toBe(true);
      expect(contract.cleanOutput.startsWith('```document')).toBe(true);
      expect(contract.cleanOutput).not.toContain('Aquí tienes');
    });

    it('detects exam requests even when prompt mentions rúbrica, matriz, or 2 columnas', () => {
      const flags = detectDocumentRequestFlags(
        'Genera un examen de Ciencia y Tecnología para 2do secundaria con matriz de especificaciones, examen, clave y rúbrica. No uses 2 columnas.'
      );
      expect(flags.isExamQuery).toBe(true);
      expect(flags.isInstrumentQuery).toBe(false);
    });
  });
});
