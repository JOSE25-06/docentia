/**
 * Contrato de Datos Estricta (JSON) y Validador Determinista — Capa 1
 * Cuatro bloques independientes:
 *  1. matriz_especificaciones
 *  2. examen_estudiante
 *  3. clave_respuestas
 *  4. criterios_evaluacion
 */

export interface MatrizEspecificacionFila {
  id: string;
  numero?: number;
  capacidad: string;
  desempeno_precisado: string;
  indicador: string;
  dificultad: 'Básico' | 'Intermedio' | 'Avanzado' | string;
  evidencia: string;
}

export interface MatrizEspecificacionesBlock {
  titulo: string;
  institucion?: string;
  area: string;
  grado_seccion: string;
  duracion_minutos: number;
  competencia_cneb: string;
  enfoque_transversal?: string;
  filas: MatrizEspecificacionFila[];
}

export interface PreguntaOpcionMultiple {
  id: string;
  tipo: 'opcion_multiple';
  enunciado: string;
  opciones: string[];
  puntaje?: number;
}

export interface PreguntaVerdaderoFalso {
  id: string;
  tipo: 'verdadero_falso';
  enunciado: string;
  lineas_justificacion?: number;
  puntaje?: number;
}

export interface PreguntaRelacionar {
  id: string;
  tipo: 'relacionar';
  consigna: string;
  columna_izquierda: string[];
  columna_derecha: string[];
  puntaje?: number;
}

export interface PreguntaAbierta {
  id: string;
  tipo: 'abierta';
  enunciado: string;
  lineas_respuesta?: number;
  puntaje?: number;
}

export type PreguntaExamenV2 =
  | PreguntaOpcionMultiple
  | PreguntaVerdaderoFalso
  | PreguntaRelacionar
  | PreguntaAbierta;

export interface SeccionExamenV2 {
  titulo: string;
  caso_lectura?: { titulo?: string; texto: string } | null;
  placeholder_imagen?: string | null;
  preguntas: PreguntaExamenV2[];
}

export interface ExamenEstudianteBlock {
  titulo: string;
  area: string;
  grado_seccion: string;
  duracion_minutos: number;
  tipo_evaluacion: 'competencias' | 'vigesimal';
  puntaje_total?: number | null;
  instrucciones: string[];
  secciones: SeccionExamenV2[];
}

export interface ClaveRespuestaItem {
  id: string;
  numero?: number;
  respuesta_correcta: string;
  fundamentacion_cientifica: string;
  criterio_evaluacion: string;
  puntaje?: number;
}

export interface CriteriosEvaluacionBlock {
  norma_referencia: string;
  descriptores_minedu: Array<{
    nivel: 'AD' | 'A' | 'B' | 'C';
    titulo?: string;
    descriptor: string;
  }>;
  rubrica: Array<{
    criterio: string;
    AD: string;
    A: string;
    B: string;
    C: string;
  }>;
}

export interface StructuredExamV2 {
  matriz_especificaciones: MatrizEspecificacionesBlock;
  examen_estudiante: ExamenEstudianteBlock;
  clave_respuestas: ClaveRespuestaItem[];
  criterios_evaluacion: CriteriosEvaluacionBlock;
}

export interface StructuredExamV2Validation {
  valid: boolean;
  errors: string[];
  questionCount: number;
  computedTotalPoints: number;
  normalized?: StructuredExamV2;
}

export function extractStructuredExamJson(rawText: string): StructuredExamV2 | null {
  if (!rawText || typeof rawText !== 'string') return null;
  const cleaned = rawText
    .replace(/^```(?:document|json)?\s*/gim, '')
    .replace(/```\s*$/gim, '')
    .trim();

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) return null;

  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    if (
      parsed &&
      typeof parsed === 'object' &&
      parsed.matriz_especificaciones &&
      parsed.examen_estudiante &&
      parsed.clave_respuestas &&
      parsed.criterios_evaluacion
    ) {
      return parsed as StructuredExamV2;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Valida y normaliza un examen JSON V2:
 * - Asigna numeración correlativa 1..N desde el código (sin confiar en el LLM).
 * - Verifica correspondencia exacta de `id` entre Matriz, Examen y Clave.
 * - Calcula puntajes reales sumando cada pregunta; respeta evaluación por competencias (sin escala /20).
 */
export function validateAndNormalizeStructuredExamV2(raw: unknown): StructuredExamV2Validation {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['El examen JSON no es un objeto válido.'], questionCount: 0, computedTotalPoints: 0 };
  }

  const data = raw as Partial<StructuredExamV2>;
  if (!data.matriz_especificaciones || !data.examen_estudiante || !Array.isArray(data.clave_respuestas) || !data.criterios_evaluacion) {
    return {
      valid: false,
      errors: ['Faltan uno o más bloques obligatorios: matriz_especificaciones, examen_estudiante, clave_respuestas, criterios_evaluacion.'],
      questionCount: 0,
      computedTotalPoints: 0,
    };
  }

  const cloned: StructuredExamV2 = JSON.parse(JSON.stringify(data));
  const exam = cloned.examen_estudiante;
  const idToNum = new Map<string, number>();
  let qCounter = 0;
  let totalPoints = 0;

  for (const sec of exam.secciones || []) {
    for (const q of sec.preguntas || []) {
      qCounter++;
      const qId = String(q.id || `q${qCounter}`);
      q.id = qId;
      idToNum.set(qId, qCounter);

      if (typeof q.puntaje === 'number' && Number.isFinite(q.puntaje)) {
        totalPoints += q.puntaje;
      }

      if (q.tipo === 'opcion_multiple') {
        if (!Array.isArray(q.opciones) || q.opciones.length < 3) {
          errors.push(`Pregunta ${qCounter} (${qId}): opción múltiple requiere al menos 3 alternativas.`);
        } else {
          q.opciones = q.opciones.map((o) => String(o).replace(/^[a-eA-E][.)]\s*/, '').trim());
        }
      } else if (q.tipo === 'verdadero_falso') {
        q.lineas_justificacion = Math.max(2, Number(q.lineas_justificacion || 2));
      } else if (q.tipo === 'relacionar') {
        const left = Array.isArray(q.columna_izquierda) ? q.columna_izquierda.filter((s) => String(s).trim()) : [];
        const right = Array.isArray(q.columna_derecha) ? q.columna_derecha.filter((s) => String(s).trim()) : [];
        if (left.length < 2 || left.length !== right.length) {
          errors.push(`Pregunta ${qCounter} (${qId}): relacionar requiere columnas izquierda y derecha de igual tamaño (>= 2).`);
        }
        q.columna_izquierda = left.map((s) => String(s).replace(/^(?:\d+[.)]\s*|[a-zA-Z][.)]\s*)+/, '').trim());
        q.columna_derecha = right.map((s) => String(s).replace(/^(?:\d+[.)]\s*|[a-zA-Z][.)]\s*)+/, '').trim());
      } else if (q.tipo === 'abierta') {
        q.lineas_respuesta = Math.min(6, Math.max(4, Number(q.lineas_respuesta || 4)));
      }
    }
  }

  if (qCounter === 0) {
    errors.push('El examen no contiene preguntas.');
  }

  // Sincronizar numeración en Matriz y Clave por `id`
  const keyIds = new Set<string>();
  for (const k of cloned.clave_respuestas) {
    keyIds.add(String(k.id));
    if (idToNum.has(String(k.id))) {
      k.numero = idToNum.get(String(k.id));
    } else {
      errors.push(`Clave de respuesta referencia un id inexistente: "${k.id}".`);
    }
  }

  for (const [id, num] of idToNum.entries()) {
    if (!keyIds.has(id)) {
      errors.push(`Falta clave de respuesta para la pregunta ${num} (id: "${id}").`);
    }
  }

  const matrizIds = new Set<string>();
  for (const fila of cloned.matriz_especificaciones.filas || []) {
    matrizIds.add(String(fila.id));
    if (idToNum.has(String(fila.id))) {
      fila.numero = idToNum.get(String(fila.id));
    }
  }
  for (const [id, num] of idToNum.entries()) {
    if (!matrizIds.has(id)) {
      errors.push(`Falta fila en matriz_especificaciones para la pregunta ${num} (id: "${id}").`);
    }
  }

  if (exam.tipo_evaluacion === 'competencias') {
    exam.puntaje_total = null;
  } else {
    exam.puntaje_total = totalPoints > 0 ? Math.round(totalPoints * 100) / 100 : null;
  }

  return {
    valid: errors.length === 0,
    errors,
    questionCount: qCounter,
    computedTotalPoints: Math.round(totalPoints * 100) / 100,
    normalized: cloned,
  };
}
