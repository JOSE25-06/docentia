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
  /** Taxonomía de Bloom revisada: Recordar | Comprender | Aplicar | Analizar | Evaluar | Crear. */
  nivel_cognitivo?: string;
  puntaje?: number;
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
  /** Solución paso a paso (problemas) o respuesta modelo completa (preguntas abiertas). */
  procedimiento?: string;
  /** Qué error conceptual revela cada distractor / error frecuente del estudiante. */
  errores_frecuentes?: string;
  /** Cómo asignar puntaje parcial en preguntas abiertas (p. ej. "2 pts: ...; 1 pt: ..."). */
  criterios_puntaje?: string;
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
  /** Problemas de calidad psicométrica/pedagógica (no invalidan; justifican un reintento). */
  qualityIssues: string[];
  questionCount: number;
  computedTotalPoints: number;
  normalized?: StructuredExamV2;
}

export interface ExamValidationOptions {
  /** Cantidad de preguntas pedida por el docente (si la indicó). */
  expectedQuestions?: number;
  /** Total de puntos cuando la evaluación es vigesimal (por defecto 20). */
  vigesimalTotal?: number;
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
export function validateAndNormalizeStructuredExamV2(
  raw: unknown,
  options: ExamValidationOptions = {}
): StructuredExamV2Validation {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['El examen JSON no es un objeto válido.'], qualityIssues: [], questionCount: 0, computedTotalPoints: 0 };
  }

  const data = raw as Partial<StructuredExamV2>;
  if (!data.matriz_especificaciones || !data.examen_estudiante || !Array.isArray(data.clave_respuestas) || !data.criterios_evaluacion) {
    return {
      valid: false,
      errors: ['Faltan uno o más bloques obligatorios: matriz_especificaciones, examen_estudiante, clave_respuestas, criterios_evaluacion.'],
      qualityIssues: [],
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
        q.lineas_respuesta = Math.min(10, Math.max(4, Number(q.lineas_respuesta || 4)));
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

  if (options.vigesimalTotal) exam.tipo_evaluacion = 'vigesimal';
  if (exam.tipo_evaluacion === 'competencias') {
    exam.puntaje_total = null;
  } else {
    // Vigesimal: si el modelo no cuadró los puntos, se reparten de forma determinista hasta sumar exacto.
    const target = options.vigesimalTotal || 20;
    if (qCounter > 0 && Math.abs(totalPoints - target) > 0.001) {
      redistributePoints(cloned, target);
      totalPoints = target;
    }
    exam.puntaje_total = totalPoints > 0 ? Math.round(totalPoints * 100) / 100 : null;
  }

  // Copiar puntajes a la clave para que el docente califique sin cruzar documentos.
  const pointsById = new Map<string, number>();
  for (const sec of exam.secciones || []) for (const q of sec.preguntas || []) if (typeof q.puntaje === 'number') pointsById.set(q.id, q.puntaje);
  for (const k of cloned.clave_respuestas) if (pointsById.has(String(k.id))) k.puntaje = pointsById.get(String(k.id));

  balanceAnswerPositions(cloned);
  const qualityIssues = assessExamQuality(cloned, qCounter, options);

  return {
    valid: errors.length === 0,
    errors,
    qualityIssues,
    questionCount: qCounter,
    computedTotalPoints: Math.round(totalPoints * 100) / 100,
    normalized: cloned,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Calidad psicométrica determinista
// ─────────────────────────────────────────────────────────────────────────────

const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const OPTION_REFERENCES_OTHERS = /\b(?:todas|ninguna|ambas|los\s+dos)\b.*\b(?:anteriores|arriba|opciones)\b|\b[a-e]\s*(?:y|e|,)\s*[a-e]\b\s*(?:son|es)?\s*(?:correct|ciert|v[aá]lid)|\bambas\b|\bno\s+hay\s+respuesta\b/i;

function normText(s: string): string {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Intenta resolver el índice de la alternativa correcta a partir del texto de la clave ("B", "B) ...", "b.", o el texto). */
function resolveCorrectIndex(options: string[], rawKey: string): number {
  const key = String(rawKey || '').trim();
  const m = key.match(/^\(?([A-Ea-e])\)?(?:[.):\s-]|$)/);
  if (m) {
    const idx = LETTERS.indexOf(m[1].toUpperCase());
    if (idx >= 0 && idx < options.length) return idx;
  }
  const nk = normText(key.replace(/^\(?[A-Ea-e][.)]\s*/, ''));
  if (nk) {
    const idx = options.findIndex((o) => normText(o) === nk);
    if (idx >= 0) return idx;
  }
  return -1;
}

/**
 * Los LLM concentran la respuesta correcta en B/C. Reordena las alternativas de forma determinista para que las
 * posiciones queden equilibradas (A..D) y actualiza la clave. Se omite si la pregunta referencia otras alternativas.
 */
export function balanceAnswerPositions(exam: StructuredExamV2): string[] {
  const notes: string[] = [];
  const keyById = new Map<string, ClaveRespuestaItem>();
  for (const k of exam.clave_respuestas) keyById.set(String(k.id), k);

  const mcqs: Array<{ q: PreguntaOpcionMultiple; key: ClaveRespuestaItem; correct: number }> = [];
  for (const sec of exam.examen_estudiante.secciones || []) {
    for (const q of sec.preguntas || []) {
      if (q.tipo !== 'opcion_multiple') continue;
      const key = keyById.get(String(q.id));
      if (!key) continue;
      if (q.opciones.some((o) => OPTION_REFERENCES_OTHERS.test(o)) || /\b(?:todas|ninguna)\s+las\s+anteriores\b/i.test(q.enunciado)) continue;
      const correct = resolveCorrectIndex(q.opciones, key.respuesta_correcta);
      if (correct < 0) continue;
      mcqs.push({ q, key, correct });
    }
  }
  if (mcqs.length < 3) return notes;

  // Distribución objetivo: ciclo A,B,C,D,... con un desplazamiento fijo para que no sea predecible.
  const maxOpts = Math.min(4, Math.min(...mcqs.map((m) => m.q.opciones.length)));
  const order = Array.from({ length: maxOpts }, (_, i) => i);
  const shift = mcqs.length % maxOpts;
  mcqs.forEach((m, i) => {
    const target = order[(i + shift) % maxOpts];
    const opts = [...m.q.opciones];
    const [correctText] = opts.splice(m.correct, 1);
    opts.splice(Math.min(target, opts.length), 0, correctText);
    m.q.opciones = opts;
    const letter = LETTERS[opts.indexOf(correctText)];
    m.key.respuesta_correcta = `${letter}) ${correctText}`;
  });
  notes.push('Posición de la alternativa correcta equilibrada (A–D).');
  return notes;
}

/** Reparte exactamente `target` puntos: abiertas pesan más que objetivas. Cada pregunta >= 0.5. */
function redistributePoints(exam: StructuredExamV2, target: number): void {
  const qs: Array<{ q: PreguntaExamenV2; w: number }> = [];
  for (const sec of exam.examen_estudiante.secciones || []) {
    for (const q of sec.preguntas || []) {
      const w = q.tipo === 'abierta' ? 3 : q.tipo === 'relacionar' ? 2 : q.tipo === 'verdadero_falso' ? 1.5 : 1;
      qs.push({ q, w });
    }
  }
  if (qs.length === 0) return;
  const unit = 0.5;
  const totalUnits = Math.round(target / unit);
  const sumW = qs.reduce((a, b) => a + b.w, 0);
  const raw = qs.map((x) => (x.w / sumW) * totalUnits);
  const units = raw.map((r) => Math.max(1, Math.floor(r)));
  let diff = totalUnits - units.reduce((a, b) => a + b, 0);
  const idxs = raw.map((r, i) => ({ i, f: r - Math.floor(r) })).sort((a, b) => b.f - a.f).map((o) => o.i);
  let g = 0;
  while (diff !== 0 && g < 10000) {
    const i = idxs[g % idxs.length];
    if (diff > 0) { units[i] += 1; diff -= 1; } else if (units[i] > 1) { units[i] -= 1; diff += 1; }
    g++;
  }
  qs.forEach((x, i) => { x.q.puntaje = units[i] * unit; });
}

export function assessExamQuality(exam: StructuredExamV2, questionCount: number, options: ExamValidationOptions = {}): string[] {
  const issues: string[] = [];
  const keyById = new Map(exam.clave_respuestas.map((k) => [String(k.id), k] as const));
  const rowById = new Map((exam.matriz_especificaciones.filas || []).map((f) => [String(f.id), f] as const));

  if (options.expectedQuestions && Math.abs(options.expectedQuestions - questionCount) > 0) {
    issues.push(`El docente pidió ${options.expectedQuestions} preguntas y el examen tiene ${questionCount}.`);
  }
  if (questionCount < 8) issues.push(`Un examen debe tener al menos 8 preguntas (hay ${questionCount}).`);

  let openCount = 0;
  let higherOrder = 0;
  const bloomHigh = /aplicar|analizar|evaluar|crear/i;

  for (const sec of exam.examen_estudiante.secciones || []) {
    for (const q of sec.preguntas || []) {
      const key = keyById.get(String(q.id));
      const fila = rowById.get(String(q.id));
      if (fila?.nivel_cognitivo && bloomHigh.test(fila.nivel_cognitivo)) higherOrder++;
      if (q.tipo === 'opcion_multiple') {
        const norm = q.opciones.map(normText);
        if (new Set(norm).size !== norm.length) issues.push(`${q.id}: tiene alternativas repetidas.`);
        if (q.enunciado.trim().length < 25) issues.push(`${q.id}: el enunciado es demasiado corto/ambiguo.`);
        if (q.opciones.some((o) => /^(?:todas|ninguna)\s+(?:las|de\s+las)\s+anteriores/i.test(o.trim()))) {
          issues.push(`${q.id}: evita "todas/ninguna de las anteriores"; usa distractores plausibles basados en errores frecuentes.`);
        }
        const lens = q.opciones.map((o) => o.length);
        const idx = key ? resolveCorrectIndex(q.opciones, key.respuesta_correcta) : -1;
        if (idx >= 0 && lens.length >= 3) {
          const maxLen = Math.max(...lens);
          const others = lens.filter((_, i) => i !== idx);
          const avgOthers = others.reduce((a, b) => a + b, 0) / others.length;
          if (lens[idx] === maxLen && lens[idx] > avgOthers * 1.8 && lens[idx] > 40) {
            issues.push(`${q.id}: la alternativa correcta es notoriamente más larga que los distractores (pista involuntaria).`);
          }
        }
      }
      if (q.tipo === 'abierta') {
        openCount++;
        if (key && !(key.procedimiento || '').trim() && (key.fundamentacion_cientifica || '').trim().length < 60) {
          issues.push(`${q.id}: la pregunta abierta necesita respuesta modelo/procedimiento y criterios de puntaje en la clave.`);
        }
      }
      if (key && (key.fundamentacion_cientifica || '').trim().length < 20 && !(key.procedimiento || '').trim()) {
        issues.push(`${q.id}: la clave carece de fundamentación o procedimiento.`);
      }
      const text = q.tipo === 'relacionar' ? q.consigna : (q as any).enunciado;
      if (/\[[^\]]{2,}\]/.test(String(text || ''))) issues.push(`${q.id}: contiene un placeholder entre corchetes.`);
    }
  }

  if (questionCount >= 8 && higherOrder < Math.ceil(questionCount * 0.3)) {
    issues.push('Al menos 30% de las preguntas debe ser de nivel Aplicar/Analizar/Evaluar (indica "nivel_cognitivo" en la matriz).');
  }
  if (openCount === 0) issues.push('Incluye al menos 1 pregunta abierta o de resolución de problemas con procedimiento.');
  return issues;
}
