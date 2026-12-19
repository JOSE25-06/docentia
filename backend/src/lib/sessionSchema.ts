/**
 * Esquema estricto para Sesiones de Aprendizaje CNEB (MINEDU Perú) — V2 compatible + V3 enriquecido.
 *
 * V2 (original): datos_informativos, proposito_aprendizaje, secuencia_didactica (inicio/desarrollo/cierre), lista_cotejo.
 * V3 (aditivo, todo opcional para no romper documentos antiguos):
 *  - preguntas_retadoras, competencias_transversales, materiales
 *  - secuencia_didactica.*.pasos[]  → guion minuto a minuto (qué hace el docente / qué hacen los estudiantes)
 *  - ficha_estudiante               → material imprimible con contenido real + clave docente
 *  - rubrica                        → niveles AD/A/B/C por criterio
 *  - atencion_diversidad (DUA), retroalimentacion, tarea_extension, reflexion_docente
 *
 * El validador es DETERMINISTA: ajusta tiempos para que sumen exacto, deriva campos legacy desde los pasos
 * y emite `qualityIssues` cuando el contenido es genérico / de relleno, para disparar un reintento con feedback.
 */

export interface SessionPaso {
  titulo: string;
  minutos: number;
  docente: string;
  estudiantes: string;
  preguntas_guia?: string[];
  producto?: string;
}

export interface SessionMomento {
  duracion_min: number;
  procesos_pedagogicos: string[];
  actividades_docente_estudiante: string[];
  recursos?: string[];
  pasos?: SessionPaso[];
}

export interface FichaActividad {
  titulo: string;
  tipo?: string;
  consigna: string;
  items?: string[];
  clave_docente?: string[];
  lineas_respuesta?: number;
}

export interface FichaEstudiante {
  titulo: string;
  proposito?: string;
  lectura?: { titulo?: string; texto: string } | null;
  marco_conceptual?: string;
  ejemplo_resuelto?: string;
  actividades: FichaActividad[];
  autoevaluacion?: string[];
}

export interface RubricaFila {
  criterio: string;
  AD: string;
  A: string;
  B: string;
  C: string;
}

export interface StructuredSessionV2 {
  nivel: 'Inicial' | 'Primaria' | 'Secundaria';
  datos_informativos: {
    titulo: string;
    institucion?: string;
    docente?: string;
    area: string;
    grado_seccion: string;
    fecha?: string;
    duracion_total_min: number;
  };
  proposito_aprendizaje: {
    competencia_cneb: string;
    capacidades: string[];
    desempeno_oficial_cneb: string;
    desempeno_precisado: string;
    criterios_evaluacion: string[];
    evidencia_aprendizaje: string;
    enfoque_transversal: string;
    valor_actitud?: string;
    campo_tematico?: string;
    instrumento_evaluacion?: string;
  };
  situacion_significativa?: string;
  preguntas_retadoras?: string[];
  competencias_transversales?: Array<{ competencia: string; capacidad?: string; criterio?: string }>;
  materiales?: { estudiante?: string[]; docente?: string[] };
  secuencia_didactica: {
    inicio: SessionMomento;
    desarrollo: SessionMomento;
    cierre: SessionMomento;
  };
  ficha_estudiante?: FichaEstudiante | null;
  lista_cotejo: Array<{
    criterio: string;
    inicio_b?: string;
    proceso_a?: string;
    logrado?: string;
  }>;
  rubrica?: RubricaFila[];
  atencion_diversidad?: { dua?: string[]; apoyo?: string; extension?: string };
  retroalimentacion?: string[];
  tarea_extension?: string;
  reflexion_docente?: string[];
  observaciones_docente?: string;
}

export interface SessionValidationResult {
  valid: boolean;
  errors: string[];
  /** Problemas de CALIDAD (contenido genérico, pasos pobres). No invalidan, pero justifican un reintento. */
  qualityIssues: string[];
  normalized?: StructuredSessionV2;
  totalMinutes: number;
}

export interface SessionValidationOptions {
  /** Duración solicitada por el docente: si difiere de la suma, se reescala de forma determinista. */
  expectedMinutes?: number;
}

export function extractStructuredSessionJson(rawText: string): StructuredSessionV2 | null {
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
      parsed.datos_informativos &&
      parsed.proposito_aprendizaje &&
      parsed.secuencia_didactica?.inicio &&
      parsed.secuencia_didactica?.desarrollo &&
      parsed.secuencia_didactica?.cierre
    ) {
      return parsed as StructuredSessionV2;
    }
    return null;
  } catch {
    return null;
  }
}

/** Reparte `total` entre `weights` con el método del mayor resto; cada parte >= `min`. La suma es EXACTA. */
export function scaleToTotal(weights: number[], total: number, min = 1): number[] {
  const n = weights.length;
  if (n === 0) return [];
  const safeTotal = Math.max(total, min * n);
  const w = weights.map((x) => (Number.isFinite(x) && x > 0 ? x : 1));
  const sum = w.reduce((a, b) => a + b, 0);
  const raw = w.map((x) => (x / sum) * safeTotal);
  const out = raw.map((x) => Math.max(min, Math.floor(x)));
  let diff = safeTotal - out.reduce((a, b) => a + b, 0);
  const order = raw
    .map((x, i) => ({ i, frac: x - Math.floor(x) }))
    .sort((a, b) => b.frac - a.frac)
    .map((o) => o.i);
  let guard = 0;
  while (diff !== 0 && guard < 10000) {
    const idx = order[guard % n];
    if (diff > 0) {
      out[idx] += 1;
      diff -= 1;
    } else if (out[idx] > min) {
      out[idx] -= 1;
      diff += 1;
    }
    guard++;
  }
  return out;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v)).trim();
const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((s) => str(s)).filter(Boolean) : typeof v === 'string' && v.trim() ? [v.trim()] : [];

/** Frases de relleno que delatan una plantilla copiada en vez de contenido pedagógico real. */
const GENERIC_PATTERNS: RegExp[] = [
  /\[[^\]]{2,}\]/, // [Completar], [Tema], [Actividad 1]
  /\blorem ipsum\b/i,
  /^\s*(?:presentaci[oó]n del reto|preguntas abiertas concretas|rol facilitador|trabajo individual o colaborativo)\b/i,
  /\b(?:aqu[ií] va|por definir|por completar|a definir|seg[uú]n corresponda|etc\.?\s*$)/i,
  /\bdesarrolla (?:la|el|las|los) (?:actividad|tema|contenido)s?\b\s*\.?$/i,
];

const isGeneric = (s: string): boolean => GENERIC_PATTERNS.some((re) => re.test(s));

function normalizePasos(raw: unknown, momentoMin: number): SessionPaso[] {
  if (!Array.isArray(raw)) return [];
  const pasos = raw
    .map((p: any) => ({
      titulo: str(p?.titulo),
      minutos: Number(p?.minutos) || 0,
      docente: str(p?.docente),
      estudiantes: str(p?.estudiantes),
      preguntas_guia: strList(p?.preguntas_guia),
      producto: str(p?.producto) || undefined,
    }))
    .filter((p) => p.titulo || p.docente || p.estudiantes);
  if (pasos.length === 0) return [];
  const mins = scaleToTotal(
    pasos.map((p) => p.minutos),
    momentoMin,
    1
  );
  return pasos.map((p, i) => ({ ...p, minutos: mins[i] }));
}

function normalizeMoment(m: SessionMomento, fallbackMin: number): SessionMomento {
  const duracion = Math.max(5, Math.round(Number(m?.duracion_min) || fallbackMin));
  const pasos = normalizePasos((m as any)?.pasos, duracion);
  let actividades = strList(m?.actividades_docente_estudiante);
  // Derivar el campo legacy desde los pasos para que los renderizadores antiguos sigan mostrando contenido real.
  if (actividades.length === 0 && pasos.length > 0) {
    actividades = pasos.map(
      (p) =>
        `${p.titulo} (${p.minutos} min): ${p.docente}${p.estudiantes ? ` — Estudiantes: ${p.estudiantes}` : ''}`
    );
  }
  return {
    duracion_min: duracion,
    procesos_pedagogicos: strList(m?.procesos_pedagogicos),
    actividades_docente_estudiante: actividades,
    recursos: strList(m?.recursos),
    pasos,
  };
}

function normalizeFicha(raw: any): FichaEstudiante | null {
  if (!raw || typeof raw !== 'object') return null;
  const actividades: FichaActividad[] = (Array.isArray(raw.actividades) ? raw.actividades : [])
    .map((a: any) => ({
      titulo: str(a?.titulo),
      tipo: str(a?.tipo) || undefined,
      consigna: str(a?.consigna),
      items: strList(a?.items),
      clave_docente: strList(a?.clave_docente),
      lineas_respuesta: Math.min(8, Math.max(0, Number(a?.lineas_respuesta) || 0)) || undefined,
    }))
    .filter((a: FichaActividad) => a.consigna || (a.items && a.items.length));
  if (actividades.length === 0) return null;
  const lectura = raw.lectura && str(raw.lectura.texto) ? { titulo: str(raw.lectura.titulo) || undefined, texto: str(raw.lectura.texto) } : null;
  return {
    titulo: str(raw.titulo) || 'Ficha de trabajo',
    proposito: str(raw.proposito) || undefined,
    lectura,
    marco_conceptual: str(raw.marco_conceptual) || undefined,
    ejemplo_resuelto: str(raw.ejemplo_resuelto) || undefined,
    actividades,
    autoevaluacion: strList(raw.autoevaluacion),
  };
}

export function assessSessionQuality(s: StructuredSessionV2): string[] {
  const issues: string[] = [];
  const seq = s.secuencia_didactica;
  const texts: string[] = [];

  const pushMoment = (name: string, m: SessionMomento, minPasos: number) => {
    const pasos = m.pasos || [];
    if (pasos.length < minPasos) {
      issues.push(`${name}: se esperan al menos ${minPasos} pasos detallados en "pasos" (hay ${pasos.length}).`);
    }
    pasos.forEach((p, i) => {
      texts.push(p.docente, p.estudiantes);
      if (p.docente.length < 70) issues.push(`${name} paso ${i + 1} ("${p.titulo}"): la acción del docente es muy breve; escribe lo que dice y hace realmente (mín. 70 caracteres).`);
      if (p.estudiantes.length < 50) issues.push(`${name} paso ${i + 1} ("${p.titulo}"): describe qué hacen/producen los estudiantes (mín. 50 caracteres).`);
    });
  };
  pushMoment('INICIO', seq.inicio, 3);
  pushMoment('DESARROLLO', seq.desarrollo, 4);
  pushMoment('CIERRE', seq.cierre, 2);

  const sit = s.situacion_significativa || '';
  if (sit.length < 300) issues.push('situacion_significativa: debe ser un contexto real y concreto de 120-220 palabras, no una frase.');
  if ((s.preguntas_retadoras || []).length < 2) issues.push('preguntas_retadoras: incluye 2 a 4 preguntas retadoras concretas.');
  if ((s.proposito_aprendizaje.criterios_evaluacion || []).length < 2) issues.push('proposito_aprendizaje.criterios_evaluacion: incluye al menos 2 criterios observables.');
  if (!s.proposito_aprendizaje.desempeno_oficial_cneb) issues.push('proposito_aprendizaje.desempeno_oficial_cneb está vacío.');

  const ficha = s.ficha_estudiante;
  if (!ficha) {
    issues.push('ficha_estudiante: falta la ficha imprimible con actividades reales para el estudiante.');
  } else {
    if (ficha.actividades.length < 3) issues.push('ficha_estudiante: incluye al menos 3 actividades graduadas (explorar, practicar, retar).');
    const itemsTotal = ficha.actividades.reduce((n, a) => n + (a.items?.length || 0), 0);
    if (itemsTotal < 6) issues.push('ficha_estudiante: faltan ejercicios/preguntas concretos (mín. 6 ítems en total, con datos y números reales).');
    const conClave = ficha.actividades.filter((a) => (a.clave_docente || []).length > 0).length;
    if (conClave < Math.ceil(ficha.actividades.length / 2)) issues.push('ficha_estudiante: agrega clave_docente (respuestas esperadas) a las actividades.');
    ficha.actividades.forEach((a) => texts.push(a.consigna, ...(a.items || [])));
  }

  if ((s.lista_cotejo || []).length < 3 && (s.rubrica || []).length < 3) {
    issues.push('Evaluación: incluye lista_cotejo con al menos 3 criterios (o rubrica con niveles AD/A/B/C).');
  }
  if (!s.atencion_diversidad || (s.atencion_diversidad.dua || []).length === 0) {
    issues.push('atencion_diversidad: incluye ajustes DUA concretos (representación, acción/expresión, motivación).');
  }

  const generic = texts.filter((t) => t && isGeneric(t));
  if (generic.length > 0) {
    issues.push(`Se detectó texto de plantilla/relleno (p. ej. "${generic[0].slice(0, 60)}…"). Reescribe con contenido concreto del tema.`);
  }
  return issues;
}

export function validateAndNormalizeStructuredSessionV2(
  input: StructuredSessionV2,
  options: SessionValidationOptions = {}
): SessionValidationResult {
  const errors: string[] = [];
  if (!input?.datos_informativos?.titulo) errors.push('Falta datos_informativos.titulo');
  if (!input?.proposito_aprendizaje?.competencia_cneb) {
    errors.push('Falta proposito_aprendizaje.competencia_cneb');
  }
  const seq = input?.secuencia_didactica;
  if (!seq?.inicio || !seq?.desarrollo || !seq?.cierre) {
    errors.push('Falta secuencia_didactica completa (inicio, desarrollo, cierre)');
  }

  if (errors.length > 0) {
    return { valid: false, errors, qualityIssues: [], totalMinutes: 0 };
  }

  let inicio = normalizeMoment(seq.inicio, 15);
  let desarrollo = normalizeMoment(seq.desarrollo, 60);
  let cierre = normalizeMoment(seq.cierre, 15);
  let totalMinutes = inicio.duracion_min + desarrollo.duracion_min + cierre.duracion_min;

  // Suma exacta: si el docente pidió N minutos y el modelo no cuadró, reescalar de forma determinista.
  const expected = Math.round(Number(options.expectedMinutes) || 0);
  if (expected >= 20 && expected !== totalMinutes) {
    const [a, b, c] = scaleToTotal([inicio.duracion_min, desarrollo.duracion_min, cierre.duracion_min], expected, 5);
    inicio = normalizeMoment({ ...inicio, duracion_min: a }, a);
    desarrollo = normalizeMoment({ ...desarrollo, duracion_min: b }, b);
    cierre = normalizeMoment({ ...cierre, duracion_min: c }, c);
    totalMinutes = a + b + c;
  }

  const rawNivel = String(input.nivel || '').toLowerCase();
  const nivel: 'Inicial' | 'Primaria' | 'Secundaria' = rawNivel.includes('inicial')
    ? 'Inicial'
    : rawNivel.includes('primaria')
      ? 'Primaria'
      : 'Secundaria';

  const p = input.proposito_aprendizaje;
  const rubrica: RubricaFila[] = (Array.isArray(input.rubrica) ? input.rubrica : [])
    .map((r: any) => ({ criterio: str(r?.criterio), AD: str(r?.AD), A: str(r?.A), B: str(r?.B), C: str(r?.C) }))
    .filter((r) => r.criterio);

  const normalized: StructuredSessionV2 = {
    nivel,
    datos_informativos: {
      titulo: str(input.datos_informativos.titulo),
      institucion: str(input.datos_informativos.institucion) || undefined,
      docente: str(input.datos_informativos.docente) || undefined,
      area: str(input.datos_informativos.area) || 'Área Curricular',
      grado_seccion: str(input.datos_informativos.grado_seccion),
      fecha: str(input.datos_informativos.fecha) || undefined,
      duracion_total_min: totalMinutes,
    },
    proposito_aprendizaje: {
      competencia_cneb: str(p.competencia_cneb),
      capacidades: strList(p.capacidades),
      desempeno_oficial_cneb: str(p.desempeno_oficial_cneb),
      desempeno_precisado: str(p.desempeno_precisado),
      criterios_evaluacion: strList(p.criterios_evaluacion),
      evidencia_aprendizaje: str(p.evidencia_aprendizaje),
      enfoque_transversal: str(p.enfoque_transversal),
      valor_actitud: str(p.valor_actitud) || undefined,
      campo_tematico: str(p.campo_tematico) || undefined,
      instrumento_evaluacion: str(p.instrumento_evaluacion) || undefined,
    },
    situacion_significativa: str(input.situacion_significativa) || undefined,
    preguntas_retadoras: strList(input.preguntas_retadoras),
    competencias_transversales: (Array.isArray(input.competencias_transversales) ? input.competencias_transversales : [])
      .map((c: any) => ({ competencia: str(c?.competencia), capacidad: str(c?.capacidad) || undefined, criterio: str(c?.criterio) || undefined }))
      .filter((c) => c.competencia),
    materiales: {
      estudiante: strList(input.materiales?.estudiante),
      docente: strList(input.materiales?.docente),
    },
    secuencia_didactica: { inicio, desarrollo, cierre },
    ficha_estudiante: normalizeFicha(input.ficha_estudiante),
    lista_cotejo: Array.isArray(input.lista_cotejo)
      ? input.lista_cotejo
          .map((item) => ({
            criterio: str(item?.criterio),
            inicio_b: str(item?.inicio_b) || 'En inicio',
            proceso_a: str(item?.proceso_a) || 'En proceso',
            logrado: str(item?.logrado) || 'Logrado',
          }))
          .filter((i) => i.criterio)
      : [],
    rubrica,
    atencion_diversidad: input.atencion_diversidad
      ? {
          dua: strList(input.atencion_diversidad.dua),
          apoyo: str(input.atencion_diversidad.apoyo) || undefined,
          extension: str(input.atencion_diversidad.extension) || undefined,
        }
      : undefined,
    retroalimentacion: strList(input.retroalimentacion),
    tarea_extension: str(input.tarea_extension) || undefined,
    reflexion_docente: strList(input.reflexion_docente),
    observaciones_docente: str(input.observaciones_docente) || undefined,
  };

  return {
    valid: true,
    errors: [],
    qualityIssues: assessSessionQuality(normalized),
    normalized,
    totalMinutes,
  };
}
