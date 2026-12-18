/**
 * Esquema Estructurado y Validador Determinista para Exámenes CNEB (20 puntos)
 * Cero dependencias externas: compatible con JSON Schema (OpenRouter response_format)
 * y validación estricta en tiempo de ejecución.
 */

export interface StructuredExamItemMC {
  tipo: 'opcion_multiple';
  numero: number;
  enunciado: string;
  opciones: [string, string, string, string] | string[];
  puntaje: number;
}

export interface StructuredExamItemTF {
  tipo: 'verdadero_falso';
  numero: number;
  afirmacion: string;
  requiereJustificacion: boolean;
  puntaje: number;
}

export interface StructuredExamItemMatching {
  tipo: 'relaciona';
  numero: number;
  consigna: string;
  pares: Array<{ izquierda: string; derecha: string }>;
  puntaje: number;
}

export interface StructuredExamItemOpen {
  tipo: 'abierta';
  numero: number;
  enunciado: string;
  lineasRespuesta?: number;
  notaImagenDocente?: string;
  puntaje: number;
}

export type StructuredExamItem =
  | StructuredExamItemMC
  | StructuredExamItemTF
  | StructuredExamItemMatching
  | StructuredExamItemOpen;

export interface StructuredExamSection {
  titulo: string;
  puntajeSeccion: number;
  lectura?: { titulo: string; texto: string };
  notaImagenDocente?: string;
  preguntas: StructuredExamItem[];
}

export interface StructuredExam {
  titulo: string;
  area: string;
  gradoSeccion?: string;
  duracionMinutos: number;
  puntajeTotal: number;
  instrucciones: string[];
  secciones: StructuredExamSection[];
  matrizEspecificaciones: Array<{
    competencia: string;
    capacidad: string;
    desempeno: string;
    indicador: string;
    preguntas: string;
    dificultad: 'Básico' | 'Básico-intermedio' | 'Intermedio' | 'Intermedio-avanzado' | 'Avanzado';
  }>;
  solucionario: Array<{
    numero: number;
    respuesta: string;
    puntaje: number;
  }>;
  criteriosRvm094?: Array<{
    nivel: 'AD' | 'A' | 'B' | 'C';
    descriptor: string;
    orientacion: string;
  }>;
}

export interface StructuredExamValidation {
  valid: boolean;
  errors: string[];
  totalSectionPoints: number;
  totalItemPoints: number;
  totalKeyPoints: number;
  questionCount: number;
}

export const EXAM_JSON_SCHEMA = {
  type: 'object',
  required: ['titulo', 'area', 'duracionMinutos', 'puntajeTotal', 'instrucciones', 'secciones', 'matrizEspecificaciones', 'solucionario'],
  properties: {
    titulo: { type: 'string', minLength: 5 },
    area: { type: 'string', minLength: 3 },
    gradoSeccion: { type: 'string' },
    duracionMinutos: { type: 'number', minimum: 15, maximum: 180 },
    puntajeTotal: { type: 'number', const: 20 },
    instrucciones: { type: 'array', items: { type: 'string' }, minItems: 1 },
    secciones: { type: 'array', minItems: 1 },
    matrizEspecificaciones: { type: 'array', minItems: 1 },
    solucionario: { type: 'array', minItems: 1 },
  },
} as const;

export function validateStructuredExam(raw: unknown): StructuredExamValidation {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['El examen estructurado no es un objeto válido.'], totalSectionPoints: 0, totalItemPoints: 0, totalKeyPoints: 0, questionCount: 0 };
  }

  const exam = raw as Partial<StructuredExam>;
  if (!exam.titulo || typeof exam.titulo !== 'string' || exam.titulo.trim().length < 4) {
    errors.push('Falta el título del examen.');
  }
  if (!exam.area || typeof exam.area !== 'string') {
    errors.push('Falta el área curricular.');
  }
  if (exam.puntajeTotal !== 20) {
    errors.push(`puntajeTotal debe ser 20 (recibido: ${exam.puntajeTotal}).`);
  }
  if (!Array.isArray(exam.secciones) || exam.secciones.length === 0) {
    errors.push('El examen debe incluir al menos una sección.');
  }

  let totalSectionPoints = 0;
  let totalItemPoints = 0;
  const questionNums: number[] = [];

  for (const sec of exam.secciones || []) {
    totalSectionPoints += Number(sec.puntajeSeccion || 0);
    for (const q of sec.preguntas || []) {
      questionNums.push(q.numero);
      totalItemPoints += Number(q.puntaje || 0);
      if (q.tipo === 'opcion_multiple' && (!Array.isArray(q.opciones) || q.opciones.length < 3)) {
        errors.push(`Pregunta ${q.numero}: debe tener al menos 3 alternativas.`);
      }
      if (q.tipo === 'relaciona' && (!Array.isArray(q.pares) || q.pares.length < 2)) {
        errors.push(`Pregunta ${q.numero}: la sección Relaciona debe tener al menos 2 pares completos.`);
      }
    }
  }

  const sortedQ = [...questionNums].sort((a, b) => a - b);
  for (let i = 0; i < sortedQ.length; i++) {
    if (sortedQ[i] !== i + 1) {
      errors.push(`Numeración discontinua en preguntas: se esperaba ${i + 1} y se encontró ${sortedQ[i]}.`);
      break;
    }
  }

  if (Math.abs(totalSectionPoints - 20) > 0.01) {
    errors.push(`La suma de puntajes por sección es ${totalSectionPoints} y debe ser exactamente 20.`);
  }
  if (Math.abs(totalItemPoints - 20) > 0.01) {
    errors.push(`La suma de puntajes por ítem es ${totalItemPoints} y debe ser exactamente 20.`);
  }

  let totalKeyPoints = 0;
  const keyNums = new Set<number>();
  for (const k of exam.solucionario || []) {
    keyNums.add(k.numero);
    totalKeyPoints += Number(k.puntaje || 0);
  }
  for (const qn of sortedQ) {
    if (!keyNums.has(qn)) {
      errors.push(`Falta clave en el solucionario para la pregunta ${qn}.`);
    }
  }
  if (exam.solucionario && exam.solucionario.length > 0 && Math.abs(totalKeyPoints - 20) > 0.01) {
    errors.push(`La suma de puntajes del solucionario es ${totalKeyPoints} y debe ser exactamente 20.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    totalSectionPoints,
    totalItemPoints,
    totalKeyPoints,
    questionCount: questionNums.length,
  };
}

export function renderStructuredExamToMarkdown(exam: StructuredExam): string {
  const out: string[] = [];
  out.push(`# ${exam.titulo.toUpperCase()}`);
  out.push(`Duración: ${exam.duracionMinutos} minutos | Puntaje total: ${exam.puntajeTotal} puntos`);
  out.push('');
  out.push('Instrucciones:');
  for (const inst of exam.instrucciones) {
    out.push(`- ${inst}`);
  }
  out.push('');

  for (const sec of exam.secciones) {
    out.push(`## ${sec.titulo} (${sec.puntajeSeccion} puntos)`);
    if (sec.lectura) {
      out.push(`Texto de lectura: ${sec.lectura.titulo}`);
      out.push(sec.lectura.texto);
      out.push('');
    }
    if (sec.notaImagenDocente) {
      out.push(`[Nota para el docente: Insertar aquí imagen de ${sec.notaImagenDocente}]`);
      out.push('');
    }
    for (const q of sec.preguntas) {
      if (q.tipo === 'opcion_multiple') {
        out.push(`${q.numero}. ${q.enunciado}`);
        q.opciones.forEach((opt, idx) => {
          out.push(`${String.fromCharCode(97 + idx)}) ${opt}`);
        });
      } else if (q.tipo === 'verdadero_falso') {
        out.push(`${q.numero}. ${q.afirmacion} ( )`);
        if (q.requiereJustificacion) {
          out.push('Justificación:');
        }
      } else if (q.tipo === 'relaciona') {
        out.push(`${q.numero}. ${q.consigna}`);
        out.push('| Elemento | Correspondencia |');
        out.push('|---|---|');
        for (const par of q.pares) {
          out.push(`| ${par.izquierda} | ${par.derecha} |`);
        }
      } else {
        out.push(`${q.numero}. ${q.enunciado}`);
        if (q.notaImagenDocente) {
          out.push(`[Nota para el docente: Insertar aquí imagen de ${q.notaImagenDocente}]`);
        }
      }
      out.push('');
    }
  }

  out.push('---');
  out.push('## MATRIZ DE ESPECIFICACIONES');
  out.push('| Competencia CNEB | Capacidad | Desempeño precisado | Indicador observable | Preguntas | Dificultad |');
  out.push('|---|---|---|---|---|---|');
  for (const row of exam.matrizEspecificaciones) {
    out.push(`| ${row.competencia} | ${row.capacidad} | ${row.desempeno} | ${row.indicador} | ${row.preguntas} | ${row.dificultad} |`);
  }
  out.push('');

  out.push('## CLAVE DE RESPUESTAS Y SOLUCIONARIO DOCENTE');
  out.push('| N.° | Respuesta / Evidencia esperada | Puntaje |');
  out.push('|---|---|---|');
  for (const k of exam.solucionario) {
    out.push(`| ${k.numero} | ${k.respuesta} | ${k.puntaje} |`);
  }

  if (exam.criteriosRvm094 && exam.criteriosRvm094.length > 0) {
    out.push('');
    out.push('## CRITERIOS DE EVALUACIÓN Y VALORACIÓN (R.V.M. N.° 094-2020-MINEDU)');
    out.push('| Nivel | Descriptor | Orientación para este instrumento |');
    out.push('|---|---|---|');
    for (const c of exam.criteriosRvm094) {
      out.push(`| ${c.nivel} | ${c.descriptor} | ${c.orientacion} |`);
    }
  }

  return out.join('\n').trim();
}
