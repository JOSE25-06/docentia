/**
 * Esquema estricto V2 para Sesiones de Aprendizaje CNEB (MINEDU Perú).
 * Garantiza separación entre desempeño oficial CNEB y precisión pedagógica,
 * suma exacta de tiempos (Inicio + Desarrollo + Cierre) y lista de cotejo.
 */

export interface SessionMomento {
  duracion_min: number;
  procesos_pedagogicos: string[];
  actividades_docente_estudiante: string[];
  recursos?: string[];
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
  };
  situacion_significativa?: string;
  secuencia_didactica: {
    inicio: SessionMomento;
    desarrollo: SessionMomento;
    cierre: SessionMomento;
  };
  lista_cotejo: Array<{
    criterio: string;
    inicio_b?: string;
    proceso_a?: string;
    logrado?: string;
  }>;
  observaciones_docente?: string;
}

export interface SessionValidationResult {
  valid: boolean;
  errors: string[];
  normalized?: StructuredSessionV2;
  totalMinutes: number;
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

export function validateAndNormalizeStructuredSessionV2(
  input: StructuredSessionV2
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
    return { valid: false, errors, totalMinutes: 0 };
  }

  const normalizeMoment = (m: SessionMomento, fallbackMin: number): SessionMomento => ({
    duracion_min: Math.max(5, Number(m.duracion_min) || fallbackMin),
    procesos_pedagogicos: Array.isArray(m.procesos_pedagogicos)
      ? m.procesos_pedagogicos.map((s) => String(s).trim()).filter(Boolean)
      : [],
    actividades_docente_estudiante: Array.isArray(m.actividades_docente_estudiante)
      ? m.actividades_docente_estudiante.map((s) => String(s).trim()).filter(Boolean)
      : [],
    recursos: Array.isArray(m.recursos) ? m.recursos.map((s) => String(s).trim()).filter(Boolean) : [],
  });

  const inicio = normalizeMoment(seq.inicio, 15);
  const desarrollo = normalizeMoment(seq.desarrollo, 60);
  const cierre = normalizeMoment(seq.cierre, 15);
  const totalMinutes = inicio.duracion_min + desarrollo.duracion_min + cierre.duracion_min;

  const rawNivel = String(input.nivel || '').toLowerCase();
  const nivel: 'Inicial' | 'Primaria' | 'Secundaria' = rawNivel.includes('inicial')
    ? 'Inicial'
    : rawNivel.includes('primaria')
      ? 'Primaria'
      : 'Secundaria';

  const normalized: StructuredSessionV2 = {
    nivel,
    datos_informativos: {
      titulo: String(input.datos_informativos.titulo).trim(),
      institucion: input.datos_informativos.institucion?.trim() || undefined,
      docente: input.datos_informativos.docente?.trim() || undefined,
      area: String(input.datos_informativos.area || 'Área Curricular').trim(),
      grado_seccion: String(input.datos_informativos.grado_seccion || '').trim(),
      fecha: input.datos_informativos.fecha?.trim() || undefined,
      duracion_total_min: totalMinutes,
    },
    proposito_aprendizaje: {
      competencia_cneb: String(input.proposito_aprendizaje.competencia_cneb).trim(),
      capacidades: Array.isArray(input.proposito_aprendizaje.capacidades)
        ? input.proposito_aprendizaje.capacidades.map((c) => String(c).trim()).filter(Boolean)
        : [],
      desempeno_oficial_cneb: String(input.proposito_aprendizaje.desempeno_oficial_cneb || '').trim(),
      desempeno_precisado: String(input.proposito_aprendizaje.desempeno_precisado || '').trim(),
      criterios_evaluacion: Array.isArray(input.proposito_aprendizaje.criterios_evaluacion)
        ? input.proposito_aprendizaje.criterios_evaluacion.map((c) => String(c).trim()).filter(Boolean)
        : [],
      evidencia_aprendizaje: String(input.proposito_aprendizaje.evidencia_aprendizaje || '').trim(),
      enfoque_transversal: String(input.proposito_aprendizaje.enfoque_transversal || '').trim(),
      valor_actitud: input.proposito_aprendizaje.valor_actitud?.trim() || undefined,
    },
    situacion_significativa: input.situacion_significativa?.trim() || undefined,
    secuencia_didactica: { inicio, desarrollo, cierre },
    lista_cotejo: Array.isArray(input.lista_cotejo)
      ? input.lista_cotejo.map((item) => ({
          criterio: String(item.criterio || '').trim(),
          inicio_b: item.inicio_b?.trim() || 'En inicio',
          proceso_a: item.proceso_a?.trim() || 'En proceso',
          logrado: item.logrado?.trim() || 'Logrado',
        }))
      : [],
    observaciones_docente: input.observaciones_docente?.trim() || undefined,
  };

  return { valid: true, errors: [], normalized, totalMinutes };
}
