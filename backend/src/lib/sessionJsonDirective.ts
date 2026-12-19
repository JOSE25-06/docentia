/**
 * Directiva de Sesión de Aprendizaje en JSON enriquecido (V3).
 *
 * Diferencia clave con la directiva Markdown anterior: aquí NO se le entrega al modelo una plantilla con frases
 * genéricas para copiar ("Presentación del reto...") sino (1) un esquema, (2) un estándar de calidad medible y
 * (3) un ejemplo corto con el NIVEL DE CONCRECIÓN esperado. El armador Word/PDF es determinista (sin IA).
 */

export interface SessionDirectiveOptions {
  /** Duración total en minutos (por defecto 90). */
  durationMin?: number;
  /** Texto libre con área/agente/grado para elegir procesos didácticos propios del área. */
  areaHint?: string;
  levelHint?: 'Inicial' | 'Primaria' | 'Secundaria';
  /** Si el docente pidió "sesión completa / con ficha e instrumento" se refuerzan los anexos. */
  isPack?: boolean;
}

/** Duración solicitada explícitamente: "90 minutos", "2 horas pedagógicas", "1 hora", "45 min". undefined si no la indicó. */
export function detectRequestedDuration(text: string): number | undefined {
  const t = (text || '').toLowerCase();
  const min = t.match(/(\d{2,3})\s*(?:min(?:utos?)?|m\b)/);
  if (min) {
    const n = Number(min[1]);
    if (n >= 20 && n <= 240) return n;
  }
  const horas = t.match(/(\d+(?:[.,]\d)?)\s*(?:horas?|h\b)\s*(?:pedag[oó]gicas?)?/);
  if (horas) {
    const n = Math.round(Number(horas[1].replace(',', '.')) * (/pedag/.test(t) ? 45 : 60));
    if (n >= 20 && n <= 240) return n;
  }
  const hp = t.match(/(\d)\s*hp\b/);
  if (hp) return Number(hp[1]) * 45;
  return undefined;
}

interface AreaDidactics {
  label: string;
  procesos: string;
  materialClave: string;
}

const AREA_DIDACTICS: Array<{ re: RegExp; data: AreaDidactics }> = [
  {
    re: /matem[aá]tic|mateo|aritm|geometr|[aá]lgebra|trigonom|estad[ií]stic/i,
    data: {
      label: 'Matemática',
      procesos:
        'Familiarización con el problema → Búsqueda y ejecución de estrategias → Socialización de representaciones → Reflexión y formalización → Planteamiento de otros problemas. La situación problemática debe tener DATOS NUMÉRICOS REALES y una pregunta que se resuelva con el tema; incluye al menos un problema resuelto paso a paso por el docente y 2 de práctica con números distintos.',
      materialClave: 'material concreto o gráfico (regletas, cuadrículas, geoplano, calculadora) y problemas con datos reales del contexto peruano (precios en soles, distancias, medidas).',
    },
  },
  {
    re: /comunicaci|carmen|lectura|redacci|literat/i,
    data: {
      label: 'Comunicación',
      procesos:
        'Comprensión: Antes de la lectura (propósito, predicciones) → Durante (estrategias: subrayado, preguntas, inferencias) → Después (literal, inferencial, crítico). Producción: Planificación → Textualización → Revisión (coherencia, cohesión, ortografía) → Publicación. Oralidad: preparación → exposición → escucha activa y coevaluación. INCLUYE el texto completo (o el fragmento íntegro) en la ficha, nunca "lee un texto sobre...".',
      materialClave: 'textos completos adaptados al grado, organizadores gráficos, lista de cotejo de revisión del texto.',
    },
  },
  {
    re: /ciencia\s*y\s*tecnolog|diego|biolog|f[ií]sica|qu[ií]mic|indaga/i,
    data: {
      label: 'Ciencia y Tecnología',
      procesos:
        'Indagación: Problematiza la situación (pregunta investigable + hipótesis) → Diseña estrategias (variables, materiales, procedimiento) → Genera y registra datos (tabla) → Analiza datos e información → Evalúa y comunica conclusiones. Para Explica el mundo físico: Exploración de ideas previas → Contraste con modelo científico → Aplicación a situaciones cotidianas. Incluye experimento con materiales de bajo costo y medidas de seguridad.',
      materialClave: 'materiales de bajo costo del hogar/aula, tabla de registro de datos, esquema o modelo del fenómeno.',
    },
  },
  {
    re: /ciencias\s*sociales|sociales|historia|geograf[ií]a|econom[ií]a|rosa|ciudadan/i,
    data: {
      label: 'Ciencias Sociales',
      procesos:
        'Análisis de fuentes (fuente primaria/secundaria, autor, contexto) → Línea de tiempo y causalidad (causas, consecuencias, cambios y permanencias) → Debate argumentado con evidencias → Conclusión y compromiso ciudadano. Incluye al menos una fuente textual o gráfica citada (fragmento real) y preguntas de pensamiento crítico.',
      materialClave: 'fuentes históricas/geográficas (texto, mapa, imagen), línea de tiempo, mapa mudo.',
    },
  },
  {
    re: /dpcc|desarrollo\s*personal|tutor[ií]a|convivencia|[eé]tica|lucia/i,
    data: {
      label: 'DPCC / Tutoría',
      procesos:
        'Vivencia (dinámica o dilema real) → Reflexión grupal guiada → Conceptualización (valores, derechos, habilidades socioemocionales) → Compromiso personal y práctica. Incluye un dilema o caso concreto y preguntas de reflexión; cuida la sensibilidad emocional del grupo.',
      materialClave: 'caso o dilema, tarjetas de reflexión, cartel de acuerdos.',
    },
  },
  {
    re: /educaci[oó]n\s*f[ií]sica|deport|psicomotr/i,
    data: {
      label: 'Educación Física',
      procesos: 'Activación corporal (calentamiento específico) → Exploración motriz → Práctica con progresión (de lo simple a lo complejo) → Juego aplicado/competencia cooperativa → Vuelta a la calma y reflexión sobre salud.',
      materialClave: 'implementos deportivos o reciclados, conos, cronómetro, espacio seguro.',
    },
  },
  {
    re: /arte|cultura|m[uú]sica|danza|teatro|pl[aá]stic/i,
    data: {
      label: 'Arte y Cultura',
      procesos: 'Percepción y apreciación (observar/escuchar una obra real) → Exploración de técnicas y materiales → Creación/ensayo del producto → Socialización y reflexión crítica (qué comunico, con qué recursos).',
      materialClave: 'obra o referente artístico real, materiales de bajo costo, rúbrica de apreciación.',
    },
  },
  {
    re: /ingl[eé]s|english|idioma/i,
    data: {
      label: 'Inglés',
      procesos: 'Warm-up → Presentation (modelo del lenguaje) → Controlled practice → Free practice (producción comunicativa en pares) → Wrap-up. Las consignas y el vocabulario meta van en inglés con apoyo en español.',
      materialClave: 'flashcards, audio/diálogo modelo, tarjetas de role-play.',
    },
  },
  {
    re: /religi[oó]n|educaci[oó]n\s*religiosa|ere\b/i,
    data: {
      label: 'Educación Religiosa',
      procesos: 'Ver (situación de vida) → Juzgar (texto bíblico/enseñanza) → Actuar (compromiso concreto) → Celebrar/Orar. Respeta la diversidad de credos.',
      materialClave: 'texto bíblico o enseñanza citada, caso de vida, oración.',
    },
  },
  {
    re: /educaci[oó]n\s*para\s*el\s*trabajo|\bept\b|emprend|carlos/i,
    data: {
      label: 'Educación para el Trabajo',
      procesos: 'Identificación de necesidad/oportunidad → Diseño de la propuesta (idea, costos, recursos) → Ejecución del prototipo → Evaluación del producto y mejora → Presentación.',
      materialClave: 'matriz de costos, prototipo, lista de verificación de calidad.',
    },
  },
];

function pickArea(hint?: string): AreaDidactics | null {
  if (!hint) return null;
  const found = AREA_DIDACTICS.find((a) => a.re.test(hint));
  return found ? found.data : null;
}

const LEVEL_GUIDE: Record<'Inicial' | 'Primaria' | 'Secundaria', string> = {
  Inicial:
    'NIVEL INICIAL: usa juego y exploración como eje; consignas cortas y orales; momentos de 5-10 min; psicomotricidad y material concreto; la ficha es gráfica (colorear, unir, trazar, pegar), nunca lectoescritura formal; evalúa con lista de cotejo de observación (Logrado / En proceso).',
  Primaria:
    'NIVEL PRIMARIA: lenguaje cercano y motivador, trabajo en parejas/equipos, material manipulativo y ejemplos del entorno del niño; la ficha mezcla completar, unir, resolver y crear con espacios de respuesta amplios.',
  Secundaria:
    'NIVEL SECUNDARIA: situaciones auténticas de la vida adolescente/comunidad, trabajo colaborativo con roles, argumentación con evidencias, retos de transferencia; la ficha incluye casos, problemas con varios pasos y producción propia.',
};

export function buildStructuredSessionJsonDirective(opts: SessionDirectiveOptions): string {
  const total = Math.max(20, Math.round(opts.durationMin || 90));
  const inicio = Math.max(8, Math.round(total * 0.15));
  const cierre = Math.max(8, Math.round(total * 0.15));
  const desarrollo = total - inicio - cierre;
  const area = pickArea(opts.areaHint);
  const levelGuide = opts.levelHint ? LEVEL_GUIDE[opts.levelHint] : `${LEVEL_GUIDE.Primaria}\n${LEVEL_GUIDE.Secundaria}`;
  const areaBlock = area
    ? `PROCESOS DIDÁCTICOS PROPIOS DEL ÁREA (${area.label}) — OBLIGATORIO seguirlos en los pasos del DESARROLLO y nombrarlos en "procesos_pedagogicos":
${area.procesos}
Materiales típicos del área: ${area.materialClave}`
    : 'Usa los procesos didácticos propios del área curricular solicitada (nómbralos explícitamente en "procesos_pedagogicos" y aplícalos en los pasos del DESARROLLO).';

  return `════════════════════════════════════════════════════════════════
DIRECTIVA SUPREMA — SESIÓN DE APRENDIZAJE COMPLETA, LISTA PARA DICTAR (JSON V3)
════════════════════════════════════════════════════════════════
El docente pidió una SESIÓN DE APRENDIZAJE${opts.isPack ? ' COMPLETA (sesión + ficha del estudiante + instrumento de evaluación)' : ''}. Docentia convierte tu JSON en un Word/PDF profesional. Tú SOLO decides el CONTENIDO PEDAGÓGICO, pero ese contenido debe ser tan concreto que otro docente pueda dictar la clase mañana sin añadir nada.

Responde ÚNICAMENTE con UN bloque \`\`\`document que contenga JSON válido (sin saludo, sin Markdown, sin comentarios fuera del bloque). NO digas que no puedes generar Word/PDF: este bloque genera los botones de descarga.

ESTÁNDAR DE CALIDAD (se verifica automáticamente; si falla, se te pedirá rehacerlo):
1. CONCRECIÓN TOTAL. Prohibido describir en abstracto ("presenta un reto", "formula preguntas", "trabajo colaborativo"). Escribe LO QUE EL DOCENTE DICE Y HACE: la pregunta exacta entre comillas, el problema con sus datos y números, el texto de lectura completo, el ejemplo resuelto, la consigna literal.
2. TIEMPOS EXACTOS: duración total = ${total} min → INICIO ${inicio} + DESARROLLO ${desarrollo} + CIERRE ${cierre} (puedes ajustar ±5 min pero la suma DEBE ser ${total}). Los "minutos" de los pasos de cada momento deben sumar la duración de ese momento.
3. PASOS DETALLADOS: INICIO ≥ 3 pasos (motivación/situación, saberes previos con preguntas literales, conflicto cognitivo, propósito y criterios). DESARROLLO ≥ 4 pasos siguiendo los procesos didácticos del área, con gradualidad: modelado del docente → práctica guiada → práctica autónoma → socialización. CIERRE ≥ 2 pasos (metacognición con preguntas literales + transferencia/evaluación rápida).
4. SITUACIÓN SIGNIFICATIVA real del contexto peruano (120-220 palabras): personajes/lugar/dato verificable, problemática y retos que conectan con el tema. Debe terminar en las "preguntas_retadoras" (2-4).
5. FICHA DEL ESTUDIANTE CON CONTENIDO REAL: ≥ 3 actividades graduadas (explorar → practicar → retar) con ≥ 6 ítems concretos en total, datos y números reales, textos completos, y "clave_docente" con las respuestas esperadas. Incluye "ejemplo_resuelto" cuando el área lo permita. Prohibido "[Completar]", "Actividad 1: ...", "etc.".
6. EVALUACIÓN COHERENTE: criterios observables que coincidan con la ficha y el desempeño precisado; "lista_cotejo" (≥ 3 criterios) y "rubrica" (AD/A/B/C por criterio, descriptores distintos entre niveles).
7. DESEMPEÑO: copia el desempeño OFICIAL del CNEB (grado/ciclo correcto) en "desempeno_oficial_cneb" y adáptalo al tema en "desempeno_precisado". NO inventes competencias; usa los nombres oficiales del CNEB.
8. ATENCIÓN A LA DIVERSIDAD (DUA): ajustes concretos para múltiples formas de representación, acción/expresión y motivación; un apoyo para quienes se retrasan y una extensión para quienes terminan antes.
9. Sin emojis, sin placeholders entre corchetes, sin URLs inventadas, sin "etc.".

${levelGuide}

${areaBlock}

ESQUEMA JSON EXACTO (tipos y nombres de campo obligatorios):
\`\`\`document
{
  "nivel": "Inicial | Primaria | Secundaria",
  "datos_informativos": { "titulo": "Título motivador y específico del tema", "institucion": "", "docente": "", "area": "Área oficial CNEB", "grado_seccion": "Grado y sección", "fecha": "", "duracion_total_min": ${total} },
  "proposito_aprendizaje": {
    "competencia_cneb": "Nombre oficial exacto de la competencia",
    "capacidades": ["Capacidad oficial 1", "Capacidad oficial 2"],
    "desempeno_oficial_cneb": "Desempeño oficial del CNEB para el grado",
    "desempeno_precisado": "Desempeño adaptado al tema con verbo observable y condición",
    "criterios_evaluacion": ["Criterio observable 1", "Criterio observable 2", "Criterio observable 3"],
    "evidencia_aprendizaje": "Producto/actuación concreta que se evalúa hoy",
    "enfoque_transversal": "Enfoque + valor + actitud observable",
    "campo_tematico": "Tema específico de la sesión",
    "instrumento_evaluacion": "Lista de cotejo | Rúbrica analítica"
  },
  "situacion_significativa": "120-220 palabras con contexto real y dato concreto",
  "preguntas_retadoras": ["¿Pregunta retadora concreta 1?", "¿Pregunta 2?"],
  "competencias_transversales": [{ "competencia": "Se desenvuelve en entornos virtuales generados por las TIC | Gestiona su aprendizaje de manera autónoma", "capacidad": "", "criterio": "" }],
  "materiales": { "estudiante": ["Cuaderno", "Ficha de trabajo impresa"], "docente": ["Plumones", "Papelógrafo con el problema"] },
  "secuencia_didactica": {
    "inicio": {
      "duracion_min": ${inicio},
      "procesos_pedagogicos": ["Motivación", "Saberes previos", "Conflicto cognitivo", "Propósito"],
      "pasos": [
        { "titulo": "Motivación y situación significativa", "minutos": 4, "docente": "Qué dice y hace el docente, con la pregunta o el reto literal", "estudiantes": "Qué hacen/responden/producen", "preguntas_guia": ["Pregunta literal 1", "Pregunta literal 2"], "producto": "" }
      ],
      "recursos": ["Recurso concreto"]
    },
    "desarrollo": { "duracion_min": ${desarrollo}, "procesos_pedagogicos": ["Procesos del área"], "pasos": [ { "titulo": "", "minutos": 0, "docente": "", "estudiantes": "", "preguntas_guia": [], "producto": "" } ], "recursos": [] },
    "cierre": { "duracion_min": ${cierre}, "procesos_pedagogicos": ["Metacognición", "Evaluación", "Transferencia"], "pasos": [ { "titulo": "", "minutos": 0, "docente": "", "estudiantes": "", "preguntas_guia": [], "producto": "" } ], "recursos": [] }
  },
  "ficha_estudiante": {
    "titulo": "Título de la ficha",
    "proposito": "Qué lograré hoy (en lenguaje del estudiante)",
    "lectura": { "titulo": "", "texto": "Texto completo si el área lo requiere; si no, null" },
    "marco_conceptual": "Explicación breve y clara del concepto con un ejemplo",
    "ejemplo_resuelto": "Problema/ejemplo modelo resuelto paso a paso",
    "actividades": [
      { "titulo": "Actividad 1 — Exploro", "tipo": "comprension | ejercicios | completar | relacionar | produccion | reto", "consigna": "Consigna literal", "items": ["Ítem concreto 1 con datos", "Ítem 2"], "clave_docente": ["Respuesta esperada 1", "Respuesta 2"], "lineas_respuesta": 3 }
    ],
    "autoevaluacion": ["Logré identificar...", "Puedo explicar..."]
  },
  "lista_cotejo": [ { "criterio": "Criterio observable alineado a la ficha" } ],
  "rubrica": [ { "criterio": "", "AD": "Logro destacado", "A": "Logro esperado", "B": "En proceso", "C": "En inicio" } ],
  "atencion_diversidad": { "dua": ["Ajuste de representación", "Ajuste de acción y expresión", "Ajuste de motivación"], "apoyo": "Apoyo para quienes lo necesiten", "extension": "Reto para quienes terminan antes" },
  "retroalimentacion": ["Pregunta de andamiaje o frase de retroalimentación descriptiva concreta"],
  "tarea_extension": "Actividad breve para casa, con consigna literal",
  "reflexion_docente": ["¿Qué evidencias muestran que lograron el propósito?", "¿Qué ajustaría la próxima vez?"]
}
\`\`\`

EJEMPLO DEL NIVEL DE CONCRECIÓN ESPERADO (solo para un paso; NO copies su contenido, copia su profundidad):
{ "titulo": "Problematización con la compra en la bodega", "minutos": 5, "docente": "Pega en la pizarra el afiche: 'Arroz 3 kg por S/ 12,60 — Arroz 5 kg por S/ 20,00'. Pregunta: '¿Cuál conviene más si mi familia consume 5 kg al mes? ¿Cómo lo comprobamos sin adivinar?'. Anota 2 hipótesis de los estudiantes en un papelógrafo.", "estudiantes": "En parejas calculan mentalmente el precio de 1 kg en cada oferta, anotan su hipótesis en el cuaderno y la comparten con otra pareja en 1 minuto.", "preguntas_guia": ["¿Qué dato necesitamos para comparar ofertas distintas?", "¿Qué operación nos da el precio de 1 kg?"], "producto": "Hipótesis escrita en el cuaderno" }

NO uses frases como "presenta el tema", "dialoga con los estudiantes" o "se realizan actividades" sin decir exactamente cuáles.
Responde con el bloque \`\`\`document ... \`\`\` y nada más.
════════════════════════════════════════════════════════════════\n\n`;
}

/** Mensaje de reintento con el feedback específico de calidad/validación. */
export function buildSessionRetryFeedback(issues: string[]): string {
  const list = issues.slice(0, 12).map((i, n) => `${n + 1}. ${i}`).join('\n');
  return `Tu JSON de sesión NO cumple el estándar de calidad de Docentia. Corrige TODO lo siguiente y devuelve el JSON completo (mismo esquema, mismo tema) dentro de un único bloque \`\`\`document:\n${list}\n\nRecuerda: contenido concreto y dictable (preguntas literales, problemas con datos, textos completos, claves de respuesta), sin placeholders.`;
}
