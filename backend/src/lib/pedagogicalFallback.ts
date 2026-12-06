/**
 * Motor Pedagógico Determinista de Contingencia — Docentia CNEB 2026
 * Genera sesiones oficiales, unidades didácticas, 4 instrumentos RVM 094,
 * fichas informativas, simulacros MINEDU y pupiletras SVG adaptados a los
 * 8 especialistas curriculares CNEB, Primaria/Secundaria y 3 ámbitos del Perú.
 */

import { generatePupiletrasBackend } from './pupiletrasSvg';

export interface FallbackGenerationOptions {
  agentId: string;
  query: string;
  historyText?: string;
  letterhead?: any;
  educationalContext?: 'urbano' | 'rural_1' | 'rural_2' | 'rural';
  classroom?: {
    name?: string;
    grade?: string;
    section?: string;
    level?: string;
    schoolName?: string;
    period?: string;
  };
  teacherName?: string;
}

type CanonicalAreaKey =
  | 'mateo'
  | 'carmen'
  | 'diego'
  | 'rosa'
  | 'carlos'
  | 'lucia'
  | 'patricia'
  | 'andres';

function normalizeAreaKey(agentId: string): CanonicalAreaKey {
  const norm = (agentId || '').toLowerCase().trim();
  const map: Record<string, CanonicalAreaKey> = {
    mateo: 'mateo',
    mateo_matematica: 'mateo',
    matematica: 'mateo',
    carmen: 'carmen',
    carmen_comunicacion: 'carmen',
    comunicacion: 'carmen',
    diego: 'diego',
    diego_cyt: 'diego',
    ciencia: 'diego',
    ciencia_tecnologia: 'diego',
    cyt: 'diego',
    rosa: 'rosa',
    rosa_sociales: 'rosa',
    sociales: 'rosa',
    ciencias_sociales: 'rosa',
    dpcc: 'rosa',
    carlos: 'carlos',
    carlos_ept: 'carlos',
    ept: 'carlos',
    lucia: 'lucia',
    lucia_primaria: 'lucia',
    primaria: 'lucia',
    primaria_integral: 'lucia',
    patricia: 'patricia',
    patricia_evaluacion: 'patricia',
    evaluacion: 'patricia',
    evaluacion_formativa: 'patricia',
    andres: 'andres',
    andres_tutoria: 'andres',
    tutoria: 'andres',
    toe: 'andres',
  };
  return map[norm] || 'mateo';
}

export function stripInternalDirectives(raw: string): string {
  return (raw || '')
    .replace(/\[(?:DIRECTIVA DE FORMATO OBLIGATORIA|CONTEXTO PEDAG[ÓO]GICO (?:SKULL|DOCENTIA)|CNEB_COMPETENCIA|CNEB_CAPACIDADES|ENFOQUE_TRANSVERSAL|DUA_PRINCIPIOS|COMPONENTE_TIC|PALABRAS_PUPILETRAS|FECHA_INICIO|FECHA_FIN|PRODUCTO_UNIDAD|DURACION_SEMANAS)[^\[\]]*(?:\[[^\[\]]*\][^\[\]]*)*\]\.?/gi, '')
    .replace(/\[REGISTRO DE AVANCE CURRICULAR[^\[\]]*\](?::[ \t]*(?:\r?\n[ \t]*-\s+[^\n]*)*)?/gi, '')
    .replace(/\.?\s*Adapta con rigor el nivel cognitivo[\s\S]*?peruano\.?\]?/gi, '')
    .replace(/=== RECURSOS VINCULADOS[\s\S]*?(?:=== FIN DE CARPETA ===|===|$)/gi, '')
    .replace(/--- DOCUMENTO ADJUNTO[\s\S]*?(?:--- FIN DEL DOCUMENTO ---|$)/gi, '')
    .replace(/--- CONTENIDO EXTRA[IÍ]DO[\s\S]*?(?:--- FIN DEL DOCUMENTO ---|$)/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanQueryForTopic(raw: string): string {
  return stripInternalDirectives(raw).replace(/\s+/g, ' ').trim();
}

function extractInlineTag(rawQuery: string, tagName: string): string | null {
  const regex = new RegExp(`\\[${tagName}\\s*:\\s*([^\\]]+)\\]`, 'i');
  const match = (rawQuery || '').match(regex);
  return match?.[1]?.trim() || null;
}

function extractRequestedTopic(cleanQuery: string): string | null {
  if (!cleanQuery || cleanQuery.length < 4) return null;
  const cleanCandidate = (raw: string) =>
    raw
      .replace(/\s+(?:para\s+\d°|con\s+enfoque|en\s+el\s+aula|de\s+primaria|de\s+secundaria|con\s+palabras|usando\s+la\s+competencia).*$/i, '')
      .replace(/["“”.,;!?]+$/g, '')
      .trim();

  // 0. Marcadores explícitos con comillas: sobre: "Ecuaciones lineales..."
  const quotedExplicitMatch = cleanQuery.match(
    /(?:sobre|acerca\s+de|tema|en\s+torno\s+a|para\s+trabajar|para\s+evaluar|orientad[oa]\s+a|titulad[oa])\s*[:\-]?\s*["“]([^"”\n]{3,95})["”]/i
  );
  if (quotedExplicitMatch?.[1]) {
    const candidate = cleanCandidate(quotedExplicitMatch[1]);
    if (candidate.length >= 3) {
      return candidate;
    }
  }

  // 1. Marcadores explícitos de tema sin comillas (acepta ':' opcional tras 'sobre:')
  const explicitMatch = cleanQuery.match(
    /(?:sobre|acerca\s+de|tema|en\s+torno\s+a|para\s+trabajar|para\s+evaluar)\s*[:\-]?\s+["“]?([a-zA-ZáéíóúÁÉÍÓÚñÑ0-9,\-\s°]{4,90})/i
  );
  if (explicitMatch?.[1]) {
    const candidate = cleanCandidate(explicitMatch[1]);
    if (candidate.length >= 4 && !/^(?:la|el|los|las|una|un|aprendizaje|clase|primaria|secundaria)$/i.test(candidate)) {
      return candidate;
    }
  }

  // 2. Despojar verbos de comando y tipo de documento
  const stripped = cleanQuery
    .replace(/^(?:por\s+favor\s+|hola[,!\s]*)?(?:diseña|elabora|crea|planifica|genera|prepara|hazme|dame|necesito)\s+(?:una?|el|la)?\s*(?:sesi[oó]n(?:\s+de\s+aprendizaje)?|unidad(?:\s+did[aá]ctica|\s+de\s+aprendizaje)?|experiencia\s+de\s+aprendizaje|gu[ií]a\s+de\s+observaci[oó]n|escala\s+de\s+valoraci[oó]n|ficha(?:\s+informativa|\s+de\s+trabajo|\s+pr[aá]ctica|\s+de\s+aplicaci[oó]n)?|pr[aá]ctica(?:\s+dirigida)?|r[uú]brica(?:\s+anal[ií]tica)?|lista\s+de\s+cotejo|pupiletras(?:\s+pedag[oó]gico)?|sopa\s+de\s+letras|simulacro)\s*(?:sobre|de|para)?\s*[:\-]?\s*/i, '')
    .replace(/\s+(?:para\s+\d°.*|en\s+\d\s+col.*)$/i, '')
    .trim();
  const strippedCandidate = cleanCandidate(stripped);
  if (strippedCandidate.length >= 4 && strippedCandidate.length <= 80 && !/^oficial\s+alinead/i.test(strippedCandidate)) {
    return strippedCandidate;
  }

  // 3. Último recurso: preposición 'de'
  const deMatch = cleanQuery.match(/\bde\s+([a-zA-ZáéíóúÁÉÍÓÚñÑ0-9,\-\s"“”°]{4,80})/i);
  if (deMatch?.[1]) {
    const candidate = cleanCandidate(deMatch[1]);
    if (
      candidate.length >= 4 &&
      !/^(?:aprendizaje(?:\s+oficial.*)?|trabajo|cotejo|observaci[oó]n|valoraci[oó]n|primaria|secundaria|escala\s+magisterial)$/i.test(candidate)
    ) {
      return candidate;
    }
  }
  return null;
}

interface AreaBlueprint {
  areaLabel: string;
  competence: string;
  capacities: string[];
  methodologyName: string;
  defaultTopic: string;
  criteriaBase: [string, string, string];
  inicioHook: (topic: string, level: string) => string;
  desarrolloSteps: (topic: string, grade: string) => string;
  recursosInicio: string;
  recursosDesarrollo: string;
  evidencia: string;
  anexoItems: (topic: string) => string;
}

const AREA_BLUEPRINTS: Record<CanonicalAreaKey, AreaBlueprint> = {
  mateo: {
    areaLabel: 'Matemática',
    competence: 'Resuelve problemas de cantidad / forma, movimiento y localización',
    capacities: [
      'Traduce / modela cantidades y formas a expresiones matemáticas.',
      'Comunica su comprensión sobre relaciones numéricas y geométricas.',
      'Usa estrategias y procedimientos de estimación y cálculo.',
      'Argumenta afirmaciones sobre relaciones y propiedades matemáticas.',
    ],
    methodologyName: '5 Procesos Didácticos de la Matemática (George Pólya)',
    defaultTopic: 'Resolución de problemas contextualizados con fracciones, proporciones y relaciones geométricas',
    criteriaBase: ['Modelación matemática', 'Estrategias y cálculo', 'Argumentación de resultados'],
    inicioHook: (topic) =>
      `• **Motivación:** Presentación de una situación retadora cotidiana vinculada a **${topic}** en la realidad local.<br>• **Saberes previos:** ¿Qué nociones previas o representaciones usamos para resolver problemas sobre ${topic}?<br>• **Problematización:** ¿Cómo modelar y comprobar la solución exacta de ${topic} usando estrategias gráficas y simbólicas?<br>• **Propósito:** Resolver situaciones problemáticas sobre ${topic} aplicando los pasos de Pólya.`,
    desarrolloSteps: (topic) =>
      `1. **Familiarización con el problema:** Lectura analítica del reto central sobre **${topic}**, identificando datos e incógnitas.<br>2. **Búsqueda y ejecución de estrategias:** Diseño en equipos de esquemas tabulares, rectas numéricas o representaciones geométricas.<br>3. **Socialización de representaciones:** Concreto/Vivencial → Gráfico (esquema) → Simbólico (operación matemática y verificación).<br>4. **Formalización y reflexión:** Sistematización colectiva de propiedades clave de ${topic} y análisis de errores frecuentes.<br>5. **Planteamiento de otros problemas:** Transferencia mediante 3 retos graduados del entorno escolar.`,
    recursosInicio: 'Pizarra interactiva / papelógrafos, tarjetas numéricas, material concreto',
    recursosDesarrollo: 'Fichas impresas de problemas, cuaderno de trabajo MINEDU, calculadora científica o GeoGebra',
    evidencia: 'Ficha de resolución de problemas con representación gráfica, cálculo ordenado y justificación escrita',
    anexoItems: (topic) => `1. Nivel Básico: Identifica los datos principales en una situación escolar sobre ${topic} y realiza la representación gráfica inicial.
2. Nivel Intermedio: Resuelve un problema cotidiano aplicando dos estrategias distintas sobre ${topic} y verifica el resultado obtenido.
3. Nivel Retador: Plantea y argumenta un caso aplicado al presupuesto o diseño de un proyecto escolar integrando ${topic}.`,
  },
  carmen: {
    areaLabel: 'Comunicación',
    competence: 'Lee diversos tipos de textos escritos en su lengua materna / Escribe diversos tipos de textos',
    capacities: [
      'Obtiene información del texto escrito.',
      'Infiere e interpreta información del texto.',
      'Reflexiona y evalúa la forma, el contenido y contexto del texto.',
    ],
    methodologyName: 'Procesos Didácticos de Comprensión Lectora (Antes, Durante y Después de la Lectura)',
    defaultTopic: 'Comprensión inferencial, sumillado y argumentación crítica de textos',
    criteriaBase: ['Comprensión literal e inferencial', 'Cohesión y análisis textual', 'Juicio crítico fundamentado'],
    inicioHook: (topic) =>
      `• **Motivación:** Lectura en voz alta de un fragmento motivador e imagen detonante sobre **${topic}**.<br>• **Saberes previos:** ¿Qué indicios del título y estructura reconocemos respecto a ${topic}?<br>• **Conflicto cognitivo:** ¿Por qué dos lectores pueden interpretar un mensaje implícito de forma distinta?<br>• **Propósito:** Comprender, analizar y producir reflexiones fundamentadas sobre ${topic} (niveles literal, inferencial y crítico).`,
    desarrolloSteps: (topic) =>
      `1. **Antes de la lectura:** Formulación de hipótesis predictivas a partir del título, paratextos y propósito lector sobre **${topic}**.<br>2. **Durante la lectura:** Lectura silenciosa y compartida aplicando técnicas de subrayado, sumillado por párrafos y deducción por contexto.<br>3. **Después de la lectura:** Organización de ideas en un esquema gráfico y diálogo socrático respondiendo preguntas literales, inferenciales y críticas.<br>4. **Aplicación / Producción breve:** Redacción de un párrafo argumentativo coherente integrando conectores lógicos.`,
    recursosInicio: 'Lectura impresa motivadora, pizarra, plumones de colores para subrayado',
    recursosDesarrollo: 'Texto completo impreso, guía de comprensión (literal, inferencial, crítico), diccionarios escolares',
    evidencia: 'Organizador visual sumillado y ficha resuelta con preguntas de los 3 niveles de lectura',
    anexoItems: (topic) => `1. Nivel Literal: Subraya y extrae dos ideas explícitas principales relacionadas con ${topic} dentro del texto leído.
2. Nivel Inferencial: Deduce la intención comunicativa del autor y el significado contextual de un enunciado clave sobre ${topic}.
3. Nivel Crítico: Redacta tu postura fundamentada en 5 líneas evaluando el impacto actual de ${topic} en tu comunidad.`,
  },
  diego: {
    areaLabel: 'Ciencia y Tecnología',
    competence: 'Indaga mediante métodos científicos para construir sus conocimientos',
    capacities: [
      'Problematiza situaciones para hacer indagación.',
      'Diseña estrategias para hacer indagación.',
      'Genera y registra datos o información.',
      'Analiza datos e información y evalúa el proceso.',
    ],
    methodologyName: '6 Procesos Didácticos de Indagación Científica Escolar',
    defaultTopic: 'Indagación experimental con variables independiente y dependiente',
    criteriaBase: ['Formulación de hipótesis y variables', 'Registro experimental de datos', 'Conclusión con sustento científico'],
    inicioHook: (topic) =>
      `• **Motivación:** Observación directa de un fenómeno natural cotidiano vinculado a **${topic}**.<br>• **Saberes previos:** ¿Qué factores o causas observamos que influyen en ${topic}?<br>• **Conflicto cognitivo:** ¿Cómo demostrar experimentalmente la relación causa-efecto entre las variables de ${topic}?<br>• **Propósito:** Indagar científicamente sobre ${topic}, registrando evidencias medibles.`,
    desarrolloSteps: (topic) =>
      `1. **Planteamiento del problema:** Formulación grupal de la pregunta investigable sobre **${topic}**.<br>2. **Planteamiento de hipótesis y variables:** Definición explícita de variable independiente, variable dependiente y variables intervinientes.<br>3. **Plan de acción:** Selección de materiales accesibles y medidas de bioseguridad.<br>4. **Recojo y análisis de datos:** Experimento guiado, registro tabular de observaciones y comparación gráfica.<br>5. **Estructuración del saber y conclusiones:** Validación o refutación de la hipótesis frente a fuentes científicas.`,
    recursosInicio: 'Muestra demostrativa o lámina científica, pizarra, fichas de observación',
    recursosDesarrollo: 'Materiales accesibles de laboratorio/aula, guía de indagación, tabla de registro experimental',
    evidencia: 'Informe breve de indagación científica con pregunta, hipótesis, tabla de datos y conclusión',
    anexoItems: (topic) => `1. Identificación de variables: Señala la variable independiente, dependiente e interviniente en una experiencia sobre ${topic}.
2. Análisis de datos: Interpreta la tabla de mediciones obtenida en la experimentación escolar y explica la tendencia observada.
3. Conclusión científica: Contrasta tu hipótesis inicial con la evidencia registrada sobre ${topic} y propón una mejora experimental.`,
  },
  rosa: {
    areaLabel: 'Ciencias Sociales y DPCC',
    competence: 'Construye interpretaciones históricas / Convive y participa democráticamente',
    capacities: [
      'Interpreta críticamente fuentes diversas.',
      'Comprende el tiempo histórico y el espacio geográfico.',
      'Delibera sobre asuntos públicos y construye acuerdos.',
    ],
    methodologyName: 'Análisis Crítico de Fuentes y Deliberación Democrática',
    defaultTopic: 'Análisis de fuentes históricas, territorio y participación ciudadana',
    criteriaBase: ['Contraste crítico de fuentes', 'Comprensión histórica / ética', 'Deliberación argumentada'],
    inicioHook: (topic) =>
      `• **Motivación:** Presentación de dos testimonios o imágenes históricas contrastantes respecto a **${topic}**.<br>• **Saberes previos:** ¿Qué antecedentes conocemos sobre ${topic} en nuestra localidad o país?<br>• **Conflicto cognitivo:** ¿Por qué distintas fuentes muestran posturas diferentes ante un mismo proceso social?<br>• **Propósito:** Analizar críticamente fuentes sobre ${topic} para asumir posturas éticas y ciudadanas informadas.`,
    desarrolloSteps: (topic) =>
      `1. **Problematización:** Contextualización espacial, temporal y cívica del asunto vinculado a **${topic}**.<br>2. **Análisis de fuentes diversas:** Contraste en equipos de fuentes primarias y secundarias identificando autoría, perspectiva e intención.<br>3. **Acuerdos / Deliberación argumentada:** Plenario estructurado escuchando diversas posturas sustentadas en derechos humanos y evidencia.<br>4. **Síntesis reflexiva:** Elaboración de conclusiones históricas y compromisos ciudadanos.`,
    recursosInicio: 'Línea de tiempo, fotografías históricas, noticia local o caso ético',
    recursosDesarrollo: 'Dos fuentes escritas contrastantes impresas, matriz comparativa, Constitución / CNEB',
    evidencia: 'Cuadro comparativo de fuentes históricas y pronunciamiento argumentado del equipo',
    anexoItems: (topic) => `1. Análisis de fuente: Identifica el autor, contexto y argumento principal de la Fuente A respecto a ${topic}.
2. Comparación histórica: Señala una semejanza y una diferencia crítica entre dos perspectivas sobre ${topic}.
3. Compromiso ciudadano: Redacta una propuesta viable de mejora para tu institución educativa o comunidad vinculada a ${topic}.`,
  },
  carlos: {
    areaLabel: 'Educación para el Trabajo (EPT)',
    competence: 'Gestiona proyectos de emprendimiento económico o social',
    capacities: [
      'Crea propuestas de valor aplicando metodologías ágiles.',
      'Aplica habilidades técnicas en prototipado.',
      'Trabaja cooperativamente y evalúa resultados del proyecto.',
    ],
    methodologyName: 'Design Thinking (Empatizar, Definir, Idear, Prototipar, Evaluar)',
    defaultTopic: 'Diseño de propuesta de valor y prototipo escolar (Lean Canvas)',
    criteriaBase: ['Detección de necesidad (Empatizar)', 'Propuesta de valor y prototipo', 'Validación con usuarios'],
    inicioHook: (topic) =>
      `• **Motivación:** Estudio de caso real de un emprendimiento juvenil exitoso relacionado con **${topic}**.<br>• **Saberes previos:** ¿Qué necesidades concretas de nuestra comunidad podríamos resolver con ${topic}?<br>• **Conflicto cognitivo:** ¿Cómo pasamos de una idea general a un prototipo económico o social viable?<br>• **Propósito:** Desarrollar una solución emprendedora centrada en el usuario mediante ${topic}.`,
    desarrolloSteps: (topic) =>
      `1. **Empatizar y Definir:** Entrevista breve por equipos para redactar el Punto de Vista (POV) en torno a **${topic}**.<br>2. **Idear:** Lluvia de ideas guiada (técnica Da Vinci / SCAMPER) seleccionando la solución más innovadora y sostenible.<br>3. **Prototipar:** Construcción del boceto funcional, maqueta rápida o bloque del lienzo Lean Canvas.<br>4. **Evaluar:** Aplicación de la Malla Receptora de Información entre pares para refinar la propuesta.`,
    recursosInicio: 'Tarjetas de retos, notas adhesivas, casos de emprendimiento escolar',
    recursosDesarrollo: 'Plantilla Lean Canvas, malla receptora de información, materiales de prototipado rápido',
    evidencia: 'Prototipo inicial o bloque Lean Canvas validado mediante la malla receptora',
    anexoItems: (topic) => `1. Empatizar: Formula tres preguntas abiertas para entrevistar a posibles usuarios sobre ${topic}.
2. Definir: Completa el enunciado POV (Usuario + Necesidad + Revelación) para tu proyecto de ${topic}.
3. Evaluar: Registra al menos una crítica constructiva y una nueva idea recibida durante la presentación de tu prototipo.`,
  },
  lucia: {
    areaLabel: 'Primaria Integral',
    competence: 'Resuelve problemas / Lee y escribe diversos tipos de textos en su entorno cotidiano',
    capacities: [
      'Explora situaciones lúdicas con material concreto.',
      'Comunica sus descubrimientos de forma oral, gráfica y escrita.',
      'Comprende e interactúa respetuosamente en el trabajo colaborativo.',
    ],
    methodologyName: 'Enfoque Vivencial, Lúdico y Material Concreto (DUA)',
    defaultTopic: 'Aprendizaje lúdico con material concreto y comprensión contextualizada',
    criteriaBase: ['Exploración con material concreto', 'Expresión gráfica y oral', 'Participación activa y orden'],
    inicioHook: (topic) =>
      `• **Motivación:** Dinámica lúdica con canción / caja sorpresa sobre **${topic}**.<br>• **Saberes previos:** Preguntas abiertas recuperando experiencias familiares de los estudiantes sobre ${topic}.<br>• **Conflicto cognitivo:** ¿De cuántas maneras divertidas podemos representar y compartir lo que descubrimos sobre ${topic}?<br>• **Propósito:** Explorar **${topic}** manipulando materiales concretos y compartiendo nuestras creaciones.`,
    desarrolloSteps: (topic) =>
      `1. **Vivenciación y juego:** Exploración corporal o lúdica en el patio/aula conectada con **${topic}**.<br>2. **Manipulación de material concreto:** Trabajo en equipos pequeños usando material estructurado o del entorno (semillas, regletas, letras móviles).<br>3. **Representación gráfica y simbólica:** Dibujo libre guiado y escritura de frases o expresiones en su cuaderno.<br>4. **Socialización amable:** Exposición oral breve celebrando la diversidad de estrategias.`,
    recursosInicio: 'Caja sorpresa, tarjetas ilustradas, canción o adivinanza motivadora',
    recursosDesarrollo: 'Base Diez / letras móviles / semillas o tapitas recicladas, colores, papelógrafos',
    evidencia: 'Ficha gráfica trabajada con material concreto y explicación oral frente al grupo',
    anexoItems: (topic) => `1. Observa y relaciona con una línea cada figura o elemento vinculado con ${topic}.
2. Utiliza tus colores para encerrar o completar la secuencia propuesta sobre ${topic}.
3. Escribe en las líneas punteadas una breve oración explicando lo que más te gustó aprender hoy: ..................................................`,
  },
  patricia: {
    areaLabel: 'Evaluación Formativa (RVM 094)',
    competence: 'Evaluación formativa para el desarrollo de competencias (RVM N° 094-2020-MINEDU)',
    capacities: [
      'Formula criterios observables alineados al estándar de aprendizaje.',
      'Diseña rúbricas y listas de cotejo con escala literal (AD, A, B, C).',
      'Brinda retroalimentación reflexiva mediante la Escalera de Wilson.',
    ],
    methodologyName: 'Diseño Curricular Inverso y Retroalimentación Formativa (Escalera de Wilson)',
    defaultTopic: 'Instrumentos de evaluación formativa con criterios CNEB y retroalimentación',
    criteriaBase: ['Coherencia criterio-estándar', 'Precisión de descriptores (AD-C)', 'Retroalimentación reflexiva'],
    inicioHook: (topic) =>
      `• **Motivación:** Análisis comparativo de dos evidencias estudiantiles con distinto nivel de logro sobre **${topic}**.<br>• **Saberes previos:** ¿Qué diferencia una calificación punitiva de una evaluación para el aprendizaje?<br>• **Conflicto cognitivo:** ¿Cómo redactar descriptores claros en AD, A, B y C sin ambigüedades?<br>• **Propósito:** Estructurar criterios observables, rúbricas RVM 094 y retroalimentación por descubrimiento para ${topic}.`,
    desarrolloSteps: (topic) =>
      `1. **Desglose de estándar y desempeño:** Identificación de habilidades verificables para **${topic}**.<br>2. **Redacción de criterios de evaluación:** Formulación en lenguaje comprensible para los estudiantes.<br>3. **Gradación de descriptores (C, B, A, AD):** Diferenciación progresiva por complejidad, autonomía y precisión.<br>4. **Aplicación de la Escalera de Wilson:** Clarificar, Valorar, Expresar inquietudes y Sugerir.`,
    recursosInicio: 'Ejemplos anonimizados de producciones estudiantiles, CNEB impreso',
    recursosDesarrollo: 'Matriz RVM 094-2020-MINEDU, guía Escalera de Wilson, registro auxiliar',
    evidencia: 'Rúbrica analítica validada o lista de cotejo con protocolo de retroalimentación',
    anexoItems: (topic) => `1. Clarificar: Formula dos preguntas abiertas para entender el razonamiento del estudiante sobre ${topic}.
2. Valorar: Señala específicamente un acierto observable en la evidencia presentada.
3. Expresar inquietudes y Sugerir: Redacta una repregunta reflexiva que guíe al estudiante a mejorar su producto de ${topic}.`,
  },
  andres: {
    areaLabel: 'Tutoría y Orientación Educativa (TOE)',
    competence: 'Construye su identidad / Convive y participa democráticamente (Bienestar Socioemocional)',
    capacities: [
      'Autorregula sus emociones y fortalece su autoestima.',
      'Se relaciona empáticamente previniendo conflictos o acoso escolar.',
      'Toma decisiones responsables sobre su proyecto de vida.',
    ],
    methodologyName: 'Dinámica Vivencial TOE (Ver, Juzgar/Reflexionar y Actuar)',
    defaultTopic: 'Convivencia armoniosa, empatía y habilidades socioemocionales',
    criteriaBase: ['Reconocimiento emocional y empatía', 'Análisis asertivo de situaciones', 'Compromiso de convivencia'],
    inicioHook: (topic) =>
      `• **Motivación:** Dinámica rompe-hielo o lectura de un caso escolar cercano sobre **${topic}**.<br>• **Saberes previos:** ¿Cómo nos sentimos cuando presenciamos o vivimos una situación vinculada a ${topic}?<br>• **Conflicto cognitivo:** ¿De qué manera nuestras respuestas cotidianas fortalecen o dañan el bienestar grupal?<br>• **Propósito:** Reflexionar sobre ${topic} para construir acuerdos empáticos y saludables.`,
    desarrolloSteps: (topic) =>
      `1. **Presentación del caso o vivencia:** Análisis respetuoso en círculos de diálogo sobre **${topic}**.<br>2. **Reflexión socioemocional:** Identificación de emociones involucradas y consecuencias de nuestras decisiones.<br>3. **Construcción de estrategias asertivas:** Juego de roles practicando comunicación respetuosa y pedido de apoyo oportuno.<br>4. **Acuerdo grupal (Compromiso TOE):** Redacción colectiva de una acción concreta de cuidado mutuo.`,
    recursosInicio: 'Tarjetas de emociones, relato breve de caso cotidiano, música suave opcional',
    recursosDesarrollo: 'Cartulinas para compromisos, guía de círculo de diálogo, buzón de confianza',
    evidencia: 'Mural o tarjeta de compromiso personal y acuerdos de convivencia del aula',
    anexoItems: (topic) => `1. Reconocimiento emocional: Identifica dos emociones presentes ante la situación analizada sobre ${topic}.
2. Respuesta asertiva: Escribe cómo responderías con respeto, calma y firmeza frente a un conflicto de ${topic}.
3. Compromiso personal: Anota una acción positiva que pondrás en práctica esta semana en tu aula.`,
  },
};

export function generatePedagogicalFallbackResponse(options: FallbackGenerationOptions): string {
  const { agentId, query, historyText = '', letterhead, educationalContext, classroom, teacherName } = options;
  const areaKey = normalizeAreaKey(agentId);
  const blueprint = AREA_BLUEPRINTS[areaKey];

  const cleanQuery = cleanQueryForTopic(query);
  const fullText = `${historyText} ${cleanQuery}`.toLowerCase();
  const q = cleanQuery.trim().toLowerCase();

  // 1. Detección inteligente de Nivel y Grado desde classroom activo o consulta
  const levelRaw = String(classroom?.level || '').toLowerCase();
  const isPrimaria =
    levelRaw === 'primaria' ||
    fullText.includes('primaria') ||
    areaKey === 'lucia' ||
    fullText.includes('6°') ||
    fullText.includes('sexto');
  const levelLabel = isPrimaria ? 'Primaria' : 'Secundaria';

  const rawGrade = String(classroom?.grade || '').trim();
  let gradoNum = rawGrade === '-' ? '' : rawGrade;
  if (!gradoNum) {
    if (fullText.includes('1°') || fullText.includes('primero') || fullText.includes('1er')) gradoNum = '1°';
    else if (fullText.includes('2°') || fullText.includes('segundo') || fullText.includes('2do')) gradoNum = '2°';
    else if (fullText.includes('3°') || fullText.includes('tercero') || fullText.includes('3er')) gradoNum = '3°';
    else if (fullText.includes('4°') || fullText.includes('cuarto') || fullText.includes('4to')) gradoNum = '4°';
    else if (fullText.includes('5°') || fullText.includes('quinto') || fullText.includes('5to')) gradoNum = '5°';
    else if (isPrimaria && (fullText.includes('6°') || fullText.includes('sexto') || fullText.includes('6to'))) gradoNum = '6°';
    else gradoNum = isPrimaria ? '4°' : '2°';
  }
  const rawSection = String(classroom?.section || '').trim();
  const sectionSuffix = rawSection && rawSection !== '-' ? ` "${rawSection}"` : '';
  const grado = `${gradoNum}${sectionSuffix} de ${levelLabel}`;

  // 2. Detección de Contexto Educativo (3 Ámbitos)
  let effectiveContext: 'urbano' | 'rural_1' | 'rural_2' = 'urbano';
  const rawCtx = String(educationalContext || letterhead?.educationalContext || letterhead?.contexto || '').toLowerCase();
  if (
    rawCtx.includes('rural_2') ||
    rawCtx.includes('rural 2') ||
    rawCtx.includes('alternancia') ||
    rawCtx.includes('crfa') ||
    rawCtx.includes('multigrado') ||
    rawCtx.includes('eib') ||
    rawCtx === 'rural' ||
    fullText.includes('rural 2') ||
    fullText.includes('crfa') ||
    fullText.includes('multigrado')
  ) {
    effectiveContext = 'rural_2';
  } else if (
    rawCtx.includes('rural_1') ||
    rawCtx.includes('rural 1') ||
    rawCtx.includes('periurbano') ||
    rawCtx.includes('jer') ||
    fullText.includes('rural 1') ||
    fullText.includes('periurbano')
  ) {
    effectiveContext = 'rural_1';
  }

  // 3. Tema específico del docente o tema curricular del área
  const extractedTopic = extractRequestedTopic(cleanQuery);
  const tema = extractedTopic || blueprint.defaultTopic;
  const isMathOrGeom = areaKey === 'mateo' || /pit[aá]goras|tri[aá]ngulo|geometr|[áa]rea|per[íi]metro|fracci/i.test(tema);

  const contextoTipo =
    effectiveContext === 'rural_2'
      ? 'Zona Rural 2 (Modelo de Servicio Educativo MSE Rural / CRFA / Multigrado)'
      : effectiveContext === 'rural_1'
      ? 'Zona Periurbana / Rural 1 (Jornada Escolar Regular / JER - Distrital)'
      : 'Zona Urbana Céntrica (Jornada Escolar Completa / JEC - Monogrado con TIC)';

  const ctxAdapt =
    effectiveContext === 'rural_2'
      ? {
          inicioExtra: isMathOrGeom
            ? `<br>• **Contextualización MSE Rural:** Demarcación práctica de ángulos rectos en el biohuerto escolar usando la cuerda andina de 12 nudos (relación 3-4-5) y estacas.`
            : `<br>• **Contextualización MSE Rural:** Vinculación directa con la realidad comunal, el biohuerto escolar y los saberes locales.`,
          desarrolloExtra: isMathOrGeom
            ? `<br>6. **Experimentación en Campo (MSE Rural):** Verificación real en el biohuerto utilizando la cuerda andina de 12 nudos y registro comunitario.`
            : `<br>5. **Extensión Vivencial (MSE Rural):** Aplicación de lo aprendido en un proyecto del biohuerto o actividad productiva de la comunidad.`,
          recursosInicio: `${blueprint.recursosInicio}, materiales del entorno rural${isMathOrGeom ? ', cuerda andina de 12 nudos' : ''}`,
          recursosDesarrollo: isMathOrGeom
            ? `Cuerda andina de 12 nudos, estacas para el biohuerto, cintas métricas y cuaderno de trabajo multigrado MINEDU`
            : `${blueprint.recursosDesarrollo} y recursos vivenciales del biohuerto comunal (MSE Rural)`,
        }
      : effectiveContext === 'rural_1'
      ? {
          inicioExtra: `<br>• **Contextualización Rural 1 (JER):** Situación problemática vinculada a la feria distrital escolar y la dinámica productiva del centro poblado.`,
          desarrolloExtra: `<br>6. **Socialización Distrital (JER):** Sistematización grupal en Papelógrafos para presentar las conclusiones en la feria distrital de aprendizajes.`,
          recursosInicio: `Papelógrafos, plumones gruesos, ${blueprint.recursosInicio}`,
          recursosDesarrollo: `Papelógrafos colaborativos, guía práctica para la feria distrital y cuaderno de trabajo MINEDU`,
        }
      : {
          inicioExtra: `<br>• **Integración Digital JEC:** Presentación interactiva mediante herramientas TIC y análisis visual en pantalla.`,
          desarrolloExtra: `<br>6. **Comprobación Digital (TIC):** Validación y modelación interactiva utilizando GeoGebra y recursos TIC del aula de innovación JEC.`,
          recursosInicio: `Proyector multimedia, pizarra interactiva TIC, ${blueprint.recursosInicio}`,
          recursosDesarrollo: `Software GeoGebra, recursos TIC del aula JEC, fichas de trabajo y cuaderno MINEDU`,
        };

  const dreUgel = letterhead?.dreUgel || letterhead?.cal || (letterhead?.dre && letterhead?.ugel ? `${letterhead.dre} / ${letterhead.ugel}` : null) || 'DRE Lima Metropolitana / UGEL N° 03';
  const colegio = classroom?.schoolName || letterhead?.firmName || letterhead?.schoolName || letterhead?.colegio || 'Institución Educativa';
  const docente = teacherName || letterhead?.attorneyName || letterhead?.docente || 'Prof. Docente Especialista';
  const todayFormatted = new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' });
  const periodo = classroom?.period ? ` · Periodo: ${classroom.period}` : '';

  const tagCompetence = extractInlineTag(query, 'CNEB_COMPETENCIA');
  const tagCapacities = extractInlineTag(query, 'CNEB_CAPACIDADES');
  const tagEnfoque = extractInlineTag(query, 'ENFOQUE_TRANSVERSAL');
  const tagDua = extractInlineTag(query, 'DUA_PRINCIPIOS');
  const tagTic = extractInlineTag(query, 'COMPONENTE_TIC');
  const tagPalabras = extractInlineTag(query, 'PALABRAS_PUPILETRAS');
  const tagWeeks = extractInlineTag(query, 'DURACION_SEMANAS');
  const tagFechaInicio = extractInlineTag(query, 'FECHA_INICIO');
  const tagFechaFin = extractInlineTag(query, 'FECHA_FIN');
  const tagProducto = extractInlineTag(query, 'PRODUCTO_UNIDAD');

  const resolvedCompetence = tagCompetence || blueprint.competence;
  const resolvedCapacitiesList = tagCapacities
    ? tagCapacities.split(';').map((s) => s.trim()).filter(Boolean)
    : blueprint.capacities;
  const resolvedEnfoque = tagEnfoque || 'Enfoque Inclusivo o de Atención a la Diversidad (Equidad y respeto por las diferencias)';
  const hasDuaFocus = Boolean(tagDua) || /\bdua\b|inclusi[oó]n|necesidades\s+educativas|nee\b|tdah/i.test(q);
  const hasTicFocus = tagTic === 'SI' || /\btic\b|entornos\s+virtuales|herramientas\s+digitales/i.test(q);

  // Caso 0A: Pupiletras / Sopa de Letras Vectorial (SVG imprimible)
  if ((/\bpupiletras\b|\bsopa\s+de\s+letras\b/i.test(q) || Boolean(tagPalabras)) && !/\bsesi[oó]n\b/i.test(q)) {
    const pupiData = generatePupiletrasBackend(tema, areaKey, tagPalabras || undefined);
    const clueRows = pupiData.placedWords
      .map((pw, idx) => `| 0${idx + 1} | ${pw.word} | ${pw.clue} |`)
      .join('\n');
    const keySummary = pupiData.placedWords
      .map((pw) => `${pw.word} (${String.fromCharCode(65 + pw.row)}${pw.col + 1}, ${pw.direction})`)
      .join(' | ');

    return `Colega **${docente}**, aquí tienes tu **Actividad Lúdica: Pupiletras Pedagógico Imprimible** sobre **${tema}** (${grado}) con grilla vectorial lista para descargar en **Word (.docx)** y **PDF**:

\`\`\`document
ACTIVIDAD LÚDICA DE CONSOLIDACIÓN: PUPILETRAS SOBRE ${tema.toUpperCase()}

I. DATOS DEL ESTUDIANTE:

| DATOS INFORMATIVOS | DETALLES |
| :--- | :--- |
| Institución Educativa | ${colegio} |
| Área Curricular | ${blueprint.areaLabel} |
| Grado y Sección | ${grado}${periodo} |
| Docente | ${docente} |
| Apellidos y Nombres | __________________________________________________ |

II. CONSIGNA DE APRENDIZAJE:
Observa atentamente el tablero e identifica de manera horizontal, vertical o diagonal las ${pupiData.placedWords.length} palabras clave sobre **${tema}**. Luego, relaciona cada término con su definición pedagógica.

\`\`\`svg
${pupiData.svg}
\`\`\`

III. BANCO DE PISTAS Y CONCEPTOS CLAVE:

| N° | TÉRMINO | DEFINICIÓN PEDAGÓGICA |
| :---: | :--- | :--- |
${clueRows}

IV. TRANSFERENCIA Y METACOGNICIÓN:
1. Elige dos palabras encontradas en el tablero sobre ${tema} y redacta con ellas un ejemplo aplicado a tu comunidad: ....................................................................................................
2. ¿Qué concepto te resultó más claro y cuál te gustaría profundizar en clase? ....................................................................................................

CLAVE DE UBICACIÓN (DOCENTE): ${keySummary}
\`\`\`

Puedes imprimir esta hoja o exportarla directamente a **Word (.docx)** y **PDF**.`;
  }

  // Caso 0B: Simulacro MINEDU (Ascenso / Nombramiento / Directivos)
  const isSimulacroMinedu =
    /\bsimulacro\b/i.test(q) ||
    (/\b(ascenso|nombramiento|directivos)\b/i.test(q) && /\b(casu[ií]stica|evaluaci[oó]n\s+docente|balotario|preguntas|examen)\b/i.test(q));
  if (isSimulacroMinedu) {
    const trackTitle = /directivo/i.test(q)
      ? 'ACCESO A CARGOS DIRECTIVOS (CGE Y SÍSEVE)'
      : /nombramiento/i.test(q)
      ? 'NOMBRAMIENTO DOCENTE CPM'
      : 'ASCENSO DE ESCALA MAGISTERIAL';

    return `Colega **${docente}**, he estructurado un **Simulacro Oficial de Preparación Docente MINEDU** orientado a **${trackTitle}** en formato de doble columna imprimible con su solucionario normativo:

\`\`\`document
SIMULACRO MINEDU: ${trackTitle}
TEMA: ${tema}
INSTITUCIÓN EDUCATIVA: ${colegio}
ÁREA: ${blueprint.areaLabel} | NORMATIVA: CNEB y RVM N° 094-2020-MINEDU

1. Durante la mediación sobre ${tema} en ${grado}, un estudiante plantea una respuesta errónea creyendo haber hallado la solución correcta. Según el enfoque de evaluación formativa de la RVM N° 094-2020-MINEDU, ¿qué intervención docente promueve la retroalimentación por descubrimiento?
A) Indicarle directamente qué paso corregir y proporcionarle la respuesta modelo para evitar confusión.
B) Formular repreguntas reflexivas sobre el procedimiento empleado para que contraste sus evidencias y descubra el error.
C) Registrar inmediatamente el nivel de logro C en el registro auxiliar y continuar con el siguiente tema.

2. Al inicio de la sesión sobre ${tema}, el docente presenta una situación retadora vinculada a la vida comunal de ${grado} para recoger saberes previos e iniciar el conflicto cognitivo. ¿Qué propósito cumple el conflicto cognitivo según los procesos pedagógicos del CNEB?
A) Desequilibrar las concepciones previas para generar la necesidad genuina de construir un nuevo aprendizaje.
B) Comprobar mediante un examen de entrada qué estudiantes memorizaron el tema el año anterior.
C) Reemplazar la manipulación de material concreto por exposición teórica magistral desde los primeros minutos.

3. En un aula inclusiva donde participan estudiantes con distintos ritmos y estilos de aprendizaje al trabajar ${tema}, ¿qué criterio expresa coherentemente el Diseño Universal para el Aprendizaje (DUA) y el Enfoque Inclusivo del CNEB?
A) Mantener los propósitos curriculares comunes brindando múltiples formatos de acceso y diversas opciones para demostrar lo aprendido.
B) Disminuir permanentemente las metas de aprendizaje para los estudiantes que requieren apoyos visuales o temporales.
C) Exonerar del trabajo colaborativo a quienes presentan dificultades atencionales para mantener el orden del aula.

4. Un equipo docente analiza evidencias sobre ${tema} para asignar niveles de logro (AD, A, B, C) al cierre del bimestre. ¿Cuál es la práctica coherente con la evaluación por competencias según la RVM N° 094-2020-MINEDU?
A) Promediar aritméticamente las notas de cuaderno, puntualidad y examen escrito de cada semana.
B) Valorar de forma integral y cualitativa el conjunto de evidencias recientes frente a los criterios derivados del estándar del ciclo.
C) Asignar puntos extra en la competencia por conducta ejemplar y entrega anticipada de materiales.

5. Durante una actividad colaborativa sobre ${tema}, dos estudiantes discuten alzando la voz por desacuerdos en sus roles. ¿Qué primera acción responde al manejo constructivo de conflictos del CGE 5 y DS N° 004-2018-MINEDU?
A) Sancionar disciplinariamente al grupo reduciendo su calificación en actitud frente al área.
B) Facilitar un breve espacio de calma emocional y guiar un diálogo restaurativo escuchando las perspectivas de ambos antes de acordar soluciones.
C) Exponer el conflicto frente a toda el aula para ejemplificar qué conductas no deben repetirse.

CLAVE DE RESPUESTAS Y SUSTENTO PEDAGÓGICO:
1-B (La RVM 094 define la retroalimentación por descubrimiento mediante preguntas reflexivas que guían la autonomía del estudiante) | 2-A (El conflicto cognitivo moviliza la zona de desarrollo próximo al cuestionar esquemas iniciales) | 3-A (El DUA diversifica representación, expresión y compromiso sin rebajar expectativas del CNEB) | 4-B (La evaluación formativa no se reduce al promedio numérico simple sino a la progresión frente al estándar) | 5-B (La convivencia democrática prioriza la autorregulación y el diálogo restaurativo antes que medidas punitivas)
\`\`\`

Puedes exportar este simulacro directamente a **Word (.docx)** o **PDF** en formato de doble columna.`;
  }

  // Caso 0C: Unidad Didáctica / Experiencia de Aprendizaje CNEB
  const isUnidadOnly =
    /\bunidad\s+(?:did[aá]ctica|de\s+aprendizaje)\b|\bexperiencia\s+de\s+aprendizaje\b/i.test(q) &&
    !/\bsesi[oó]n\s+de\s+aprendizaje\b/i.test(q);
  if (isUnidadOnly) {
    const [c1, c2, c3] = blueprint.criteriaBase;
    const capBullets = resolvedCapacitiesList.map((c) => `• ${c}`).join('<br>');
    const durationWeeks = tagWeeks || '4 semanas';
    const dateRange =
      tagFechaInicio && tagFechaFin
        ? `Del ${tagFechaInicio} al ${tagFechaFin} (${durationWeeks})`
        : `${durationWeeks} (Año Lectivo 2026)`;
    const finalProduct =
      tagProducto || `Portafolio / Producto integrador de equipo sobre ${tema} contextualizado para ${grado}`;

    return `Colega **${docente}**, he estructurado la **Unidad Didáctica Oficial CNEB** sobre **${tema}** para **${blueprint.areaLabel}** (${grado}), alineada al Currículo Nacional y a la **RVM N° 094-2020-MINEDU**:

\`\`\`document
UNIDAD DIDÁCTICA: "${tema.toUpperCase()}"

I. DATOS INFORMATIVOS:

| DATOS INFORMATIVOS | ESPECIFICACIÓN INSTITUCIONAL |
| :--- | :--- |
| **DRE / UGEL** | ${dreUgel} |
| **Institución Educativa** | ${colegio} |
| **Nivel, Grado y Sección** | ${grado}${periodo} |
| **Área Curricular** | ${blueprint.areaLabel} |
| **Temporalización / Duración** | ${dateRange} |
| **Docente Responsable** | ${docente} |
| **Modalidad y Contexto** | ${contextoTipo} |

II. SITUACIÓN SIGNIFICATIVA Y RETO DE LA UNIDAD:
En nuestra institución educativa y comunidad local (${contextoTipo}), los estudiantes de ${grado} enfrentan cotidianamente situaciones vinculadas a **${tema}**. Frente a este contexto surge el conflicto cognitivo y reto central: **¿Cómo podemos analizar, proponer y fundamentar soluciones viables sobre ${tema} mediante ${blueprint.methodologyName} que generen un producto útil para nuestro entorno?** Como resultado de la unidad, los estudiantes elaborarán: **${finalProduct}**.

III. PROPÓSITOS DE APRENDIZAJE, CRITERIOS Y ENFOQUES TRANSVERSALES (CNEB & RVM 094):

| Competencia y Capacidades | Desempeños Precisados | Criterios de Evaluación | Evidencia / Producto | Instrumento |
| :--- | :--- | :--- | :--- | :--- |
| **${resolvedCompetence}**<br>${capBullets} | Analiza, modela y argumenta situaciones del contexto sobre **${tema}** aplicando estrategias del área acordes a ${grado}. | 1. **${c1}:** Organiza evidencias sobre ${tema}.<br>2. **${c2}:** Ejecuta estrategias con orden.<br>3. **${c3}:** Fundamenta sus conclusiones con sustento CNEB. | ${finalProduct} | Rúbrica Analítica Formativa (AD, A, B, C) y Lista de Cotejo |

| Enfoque Transversal | Valores Priorizados | Actitud Observable en la Unidad |
| :--- | :--- | :--- |
| **${resolvedEnfoque}** | Respeto, solidaridad y responsabilidad | Estudiantes y docente demuestran apertura reflexiva, equidad en los equipos y cuidado mutuo durante toda la unidad. |
${hasDuaFocus ? `| **Atención a la Diversidad (DUA)** | Equidad y accesibilidad | Se incorporan múltiples medios de representación visual/concreta, consignas secuenciadas y opciones flexibles de expresión. |\n` : ''}${hasTicFocus ? `| **Competencia Transversal TIC** | Entornos virtuales | Uso responsable de herramientas TIC para modelar, indagar y comunicar productos digitales sobre ${tema}. |\n` : ''}
IV. SECUENCIA DE SESIONES DE APRENDIZAJE SUGERIDAS:

| N° | Título de la Sesión | Propósito Principal | Actividad y Momento Clave (Inicio - Desarrollo - Cierre) | Tiempo |
| :---: | :--- | :--- | :--- | :---: |
| **01** | Exploramos la situación significativa sobre ${tema} | Plantear el reto de unidad y recoger saberes previos. | Inicio con dinámica detonante, conflicto cognitivo y organización de metas del equipo. | 90 min |
| **02** | Investigamos y representamos conceptos clave de ${tema} | Construir nociones y análisis guiado según ${blueprint.methodologyName}. | Desarrollo manipulativo, gráfico y contraste de fuentes con retroalimentación formativa. | 90 min |
| **03** | Aplicamos estrategias y diseñamos nuestro producto | Transferir aprendizajes resolviendo casos contextualizados. | Trabajo colaborativo con acompañamiento docente, borrador de producto y autoevaluación. | 90 min |
| **04** | Socializamos logros y evaluamos aprendizajes (Cierre) | Presentar **${finalProduct}** y reflexionar metacognitivamente. | Exposición dialogada, coevaluación con Escalera de Wilson y cierre de unidad RVM 094. | 90 min |

V. EVALUACIÓN FORMATIVA Y MATERIALES:
- **Evaluación:** Diagnóstica al inicio, formativa de proceso (Escalera de Wilson) y certificadora cualitativa al término con escala literal CNEB (**Logro Destacado AD**, **Logro Esperado A**, **En Proceso B**, **En Inicio C**).
- **Materiales y Recursos:** Cuadernos de trabajo MINEDU, fichas impresas de la unidad, recursos ${effectiveContext === 'rural_2' ? 'del entorno comunal MSE Rural' : effectiveContext === 'rural_1' ? 'locales para la feria distrital JER' : 'digitales y proyector JEC'}.

____________________________                ____________________________
    Profesor(a) del Área                        Director(a) de la I.E.
\`\`\`

Puedes guardar esta unidad en tu **Carpeta Docente** o exportarla a **Word (.docx)** y **PDF**.`;
  }

  // Caso 1: Instrumentos de Evaluación Formativa RVM 094 (4 variantes diferenciadas)
  const isGuiaObservacion = /\bgu[ií]a\s+de\s+observaci[oó]n\b/i.test(q);
  const isEscalaValoracion = /\bescala\s+de\s+valoraci[oó]n\b/i.test(q);
  const isListaCotejo = /\blista\s+de\s+cotejo\b/i.test(q);
  const isRubricOnly =
    isGuiaObservacion ||
    isEscalaValoracion ||
    isListaCotejo ||
    areaKey === 'patricia' ||
    q === '2' ||
    /\br[uú]brica\b|\binstrumento\s+de\s+evaluaci[oó]n\b/i.test(q);

  if (isRubricOnly && !/\bsesi[oó]n\b/i.test(q)) {
    const [c1, c2, c3] = blueprint.criteriaBase;
    const capBullets = resolvedCapacitiesList.map((c) => `• ${c}`).join('<br>');

    if (isGuiaObservacion) {
      return `Estimado(a) colega **${docente}**: He elaborado la **Guía de Observación Directa en Aula** alineada a la **RVM N° 094-2020-MINEDU** para evaluar **${tema}** (${grado}):

\`\`\`document
TÍTULO: "GUÍA DE OBSERVACIÓN FORMATIVA — ${tema.toUpperCase()}"

I. DATOS INFORMATIVOS:

| DATOS INFORMATIVOS | DETALLES OFICIALES DE LA INSTITUCIÓN |
| :--- | :--- |
| **DRE / UGEL** | ${dreUgel} |
| **Institución Educativa** | ${colegio} |
| **Nivel y Grado** | ${grado}${periodo} |
| **Área Curricular** | ${blueprint.areaLabel} |
| **Competencia CNEB** | ${resolvedCompetence} |
| **Docente Responsable** | ${docente} |
| **Fecha de Observación** | ${todayFormatted} |

II. MATRIZ DE GUÍA DE OBSERVACIÓN DIRECTA (DESEMPEÑO EN VIVO):

| N° | Aspecto / Indicador Observable | Conductas y Evidencias Esperadas | Valoración (AD / A / B / C) | Mediación y Observaciones |
| :---: | :--- | :--- | :---: | :--- |
| **01** | **${c1}** | Identifica datos, fuentes o elementos clave vinculados a ${tema} durante la actividad presencial. | | |
| **02** | **${c2}** | Aplica estrategias pertinentes, dialoga con sus pares y organiza sus registros con coherencia. | | |
| **03** | **${c3}** | Explica sus hallazgos, escucha con respeto y sustenta sus conclusiones en el plenario. | | |

III. REGISTRO AUXILIAR DE OBSERVACIÓN POR ESTUDIANTES:

| N° | Apellidos y Nombres | Indicador 1 | Indicador 2 | Indicador 3 | Nivel Final | Sugerencia Formativa (Wilson) |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| 01 | Estudiante 1 | | | | | |
| 02 | Estudiante 2 | | | | | |
| 03 | Estudiante 3 | | | | | |
| 04 | Estudiante 4 | | | | | |

____________________________                ____________________________
    Profesor(a) del Área                        Coordinación Pedagógica
\`\`\`

Puedes descargar esta **Guía de Observación** en **Word (.docx)** o **PDF**.`;
    }

    if (isEscalaValoracion) {
      return `Estimado(a) colega **${docente}**: Aquí tienes la **Escala de Valoración Formativa** alineada a la **RVM N° 094-2020-MINEDU** para **${tema}** (${grado}):

\`\`\`document
TÍTULO: "ESCALA DE VALORACIÓN FORMATIVA — ${tema.toUpperCase()}"

I. DATOS INFORMATIVOS:

| DATOS INFORMATIVOS | DETALLES OFICIALES DE LA INSTITUCIÓN |
| :--- | :--- |
| **DRE / UGEL** | ${dreUgel} |
| **Institución Educativa** | ${colegio} |
| **Nivel y Grado** | ${grado}${periodo} |
| **Área Curricular** | ${blueprint.areaLabel} |
| **Competencia CNEB** | ${resolvedCompetence} |
| **Docente Responsable** | ${docente} |
| **Fecha de Aplicación** | ${todayFormatted} |

II. MATRIZ DE ESCALA DE VALORACIÓN POR FRECUENCIA (EQUIVALENCIA CNEB):

| N° | Indicadores de Desempeño Precisado | Nunca (C) | A veces (B) | Casi siempre (A) | Siempre (AD) | Evidencia Verificada |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| **01** | **${c1}:** Comprende y selecciona información relevante sobre ${tema}. | | | | | |
| **02** | **${c2}:** Ejecuta ordenadamente las estrategias y procedimientos asignados en ${tema}. | | | | | |
| **03** | **${c3}:** Fundamenta con argumentos claros sus conclusiones y participa constructivamente. | | | | | |
| **04** | **Autorregulación y Colaboración:** Aplica acuerdos de convivencia y revisa su progreso con autonomía. | | | | | |

III. REGISTRO AUXILIAR DE SEGUIMIENTO:

| N° | Apellidos y Nombres | Ind. 1 | Ind. 2 | Ind. 3 | Ind. 4 | Nivel de Logro | Retroalimentación |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| 01 | Estudiante 1 | | | | | | |
| 02 | Estudiante 2 | | | | | | |
| 03 | Estudiante 3 | | | | | | |
| 04 | Estudiante 4 | | | | | | |

____________________________                ____________________________
    Profesor(a) del Área                        Coordinación Pedagógica
\`\`\`

Puedes descargar esta **Escala de Valoración** en **Word (.docx)** o **PDF**.`;
    }

    if (isListaCotejo) {
      return `Estimado(a) colega **${docente}**: Conforme a lo solicitado, he diseñado la **Lista de Cotejo Oficial CNEB** alineada a la **RVM N° 094-2020-MINEDU** para evaluar **${tema}** (${grado}):

\`\`\`document
TÍTULO: "LISTA DE COTEJO FORMATIVA — ${tema.toUpperCase()}"

I. DATOS INFORMATIVOS:

| DATOS INFORMATIVOS | DETALLES OFICIALES DE LA INSTITUCIÓN |
| :--- | :--- |
| **DRE / UGEL** | ${dreUgel} |
| **Institución Educativa** | ${colegio} |
| **Nivel y Grado** | ${grado}${periodo} |
| **Área Curricular** | ${blueprint.areaLabel} |
| **Competencia y Capacidades** | ${resolvedCompetence}<br>${capBullets} |
| **Docente Responsable** | ${docente} |
| **Fecha de Aplicación** | ${todayFormatted} |

II. MATRIZ DE LISTA DE COTEJO (CRITERIOS OBSERVABLES SÍ / NO):

| N° | Criterios de Evaluación (Desempeño Precisado) | Sí | No | Evidencia u Observación de Apoyo |
| :---: | :--- | :---: | :---: | :--- |
| **01** | **${c1}:** Identifica y organiza con claridad los elementos centrales en torno a ${tema}. | | | |
| **02** | **${c2}:** Ejecuta de forma ordenada la secuencia de pasos o procedimientos sobre ${tema}. | | | |
| **03** | **${c3}:** Sustenta sus conclusiones empleando lenguaje del área y criterios del CNEB. | | | |
| **04** | **Reflexión Formativa:** Corrige errores identificados a partir de preguntas de mediación. | | | |

III. REGISTRO AUXILIAR DE COTEJO POR ESTUDIANTES:

| N° | Apellidos y Nombres | Criterio 1 | Criterio 2 | Criterio 3 | Criterio 4 | Nivel CNEB (AD/A/B/C) |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| 01 | Estudiante 1 | | | | | |
| 02 | Estudiante 2 | | | | | |
| 03 | Estudiante 3 | | | | | |
| 04 | Estudiante 4 | | | | | |

____________________________                ____________________________
    Profesor(a) del Área                        Coordinación Pedagógica
\`\`\`

Puedes descargar esta **Lista de Cotejo** en **Word (.docx)** o **PDF**.`;
    }

    return `Estimado(a) colega **${docente}**: Conforme a lo solicitado, he diseñado el instrumento oficial de **Evaluación Formativa** alineado a la **RVM N° 094-2020-MINEDU** sobre **${tema}** (${grado}).

\`\`\`document
TÍTULO: "RÚBRICA ANALÍTICA DE EVALUACIÓN FORMATIVA — ${tema.toUpperCase()}"

I. DATOS INFORMATIVOS:

| DATOS INFORMATIVOS | DETALLES OFICIALES DE LA INSTITUCIÓN |
| :--- | :--- |
| **DRE / UGEL** | ${dreUgel} |
| **Institución Educativa** | ${colegio} |
| **Nivel y Grado** | ${grado}${periodo} |
| **Área Curricular** | ${blueprint.areaLabel} |
| **Competencia CNEB** | ${resolvedCompetence} |
| **Docente Responsable** | ${docente} |
| **Fecha de Aplicación** | ${todayFormatted} |
| **Modalidad y Contexto** | ${contextoTipo} |

II. MATRIZ DE RÚBRICA ANALÍTICA FORMATIVA (RVM 094-2020-MINEDU):

| Criterios de Evaluación | En Inicio (C) | En Proceso (B) | Logro Esperado (A) | Logro Destacado (AD) |
| :--- | :--- | :--- | :--- | :--- |
| **${c1}** | Presenta dificultades iniciales para identificar los elementos clave en torno a ${tema}. | Reconoce aspectos parciales sobre ${tema}, requiriendo orientación mediadora continua. | Analiza y estructura con claridad y sin errores conceptuales los elementos de ${tema}. | Demuestra dominio integral y transfiere sus análisis sobre ${tema} a contextos nuevos. |
| **${c2}** | Aplica procedimientos incompletos o desordenados sin evidencia de estrategia. | Ejecuta pasos básicos con omisiones parciales al desarrollar las actividades propuestas. | Ejecuta de manera ordenada y pertinente las estrategias y recursos asignados. | Selecciona múltiples estrategias eficientes articulando precisión y claridad. |
| **${c3}** | No logra sustentar sus respuestas ni responder a preguntas reflexivas. | Explica sus ideas de manera intuitiva o descriptiva con sustento parcial. | Justifica razonadamente sus conclusiones empleando criterios observables y vocabulario del área. | Argumenta con solidez crítica, evalúa sus propios aciertos y propone mejoras fundamentadas. |

____________________________                ____________________________
    Profesor(a) del Área                        Coordinación Pedagógica
\`\`\`

Puedes descargar este instrumento en **Word (.docx)** o **PDF** utilizando los botones debajo de esta vista.`;
  }

  // Caso 1B: Ficha Informativa / Lectura Conceptual CNEB
  if (/\bficha\s+informativa\b/i.test(q) && !/\bsesi[oó]n\b/i.test(q)) {
    const [c1, c2, c3] = blueprint.criteriaBase;
    return `Colega **${docente}**, he preparado una **Ficha Informativa y de Lectura Conceptual** sobre **${tema}** para **${blueprint.areaLabel}** (${grado}):

\`\`\`document
FICHA INFORMATIVA: ${tema.toUpperCase()}

| DATOS INFORMATIVOS | DETALLES |
| :--- | :--- |
| **Institución Educativa** | ${colegio} |
| **Área Curricular** | ${blueprint.areaLabel} |
| **Grado y Sección** | ${grado}${periodo} |
| **Docente Responsable** | ${docente} |
| **Apellidos y Nombres del Estudiante** | __________________________________________________ |

I. PROPÓSITO DE LA FICHA:
Comprender los conceptos esenciales, relaciones y aplicaciones de **${tema}** dentro de **${blueprint.areaLabel}**, fortaleciendo la competencia **${resolvedCompetence}**.

II. MARCO CONCEPTUAL SINTÉTICO:
**${tema}** constituye un eje fundamental de aprendizaje en ${grado}. Su comprensión integra el análisis ordenado de hechos, modelos o principios de **${blueprint.areaLabel}**, permitiendo relacionar la teoría con problemáticas reales de nuestra institución educativa y comunidad (${contextoTipo}).

III. CUADRO SÍNTESIS DE ELEMENTOS CLAVE:

| Eje de Análisis | Ideas Fuerza | Aplicación Práctica en el Entorno |
| :--- | :--- | :--- |
| **1. ${c1}** | Definición central y componentes identificables de ${tema}. | Reconocimiento en casos cotidianos del aula o comunidad. |
| **2. ${c2}** | Procedimientos, pasos o relaciones causales clave. | Organización en esquemas, gráficos o tablas de análisis. |
| **3. ${c3}** | Argumentación y valoración crítica de sus implicancias. | Toma de decisiones informadas y comunicación fundamentada. |

IV. GLOSARIO FUNDAMENTAL:
- **Concepto Eje:** Noción principal que estructura el estudio de ${tema}.
- **Evidencia Observable:** Registro concreto que demuestra comprensión y manejo del tema.
- **Transferencia:** Aplicación autónoma de lo comprendido en situaciones nuevas.

V. VERIFICACIÓN DE LECTURA (NIVELES LITERAL, INFERENCIAL Y CRÍTICO):
1. [Nivel Literal] Según la ficha, ¿cuáles son los tres ejes que articulan la comprensión de ${tema}? ....................................................................................................
2. [Nivel Inferencial] ¿Por qué es necesario conectar la teoría de ${tema} con situaciones reales de tu entorno? ....................................................................................................
3. [Nivel Crítico] Propón una acción o ejemplo concreto donde aplicarías ${tema} para beneficiar a tu institución educativa: ....................................................................................................
\`\`\`

Puedes exportar esta **Ficha Informativa** en **Word (.docx)** o **PDF** lista para repartir en clase.`;
  }

  // Caso 2: Ficha Práctica (1 columna o 2 columnas)
  const isWorksheetOnly =
    q === '3' ||
    (/\b(ficha|pr[aá]ctica|ejercicios|cuestionario|banco|wilson|balotario|examen)\b/i.test(q) && !/\bsesi[oó]n\b/i.test(q));
  if (isWorksheetOnly) {
    const wants2Col = !isPrimaria && (/2\s*col|dos\s*col|preuni/i.test(query) || /\balternativas?\b|\ba,\s*b,\s*c\b/i.test(query));
    if (wants2Col) {
      return `Estimado(a) colega **${docente}**: Aquí tienes la **Práctica Dirigida a 2 Columnas** para **${tema}** (${grado}):

\`\`\`document
PRÁCTICA DIRIGIDA: ${tema.toUpperCase()}
TEMA: ${tema}
INSTITUCIÓN EDUCATIVA: ${colegio}
ÁREA: ${blueprint.areaLabel} | GRADO: ${grado}

1. Respecto a los fundamentos centrales de ${tema}, determina la proposición correcta:
A) Solo I   B) Solo II   C) I y II   D) II y III   E) Todas

2. Analiza el primer caso práctico aplicado sobre ${tema} y selecciona la alternativa adecuada:
A) Opción A   B) Opción B   C) Opción C   D) Opción D   E) Opción E

3. Aplica el procedimiento principal de ${tema} en el contexto escolar propuesto e indica el resultado:
A) 2   B) 4   C) 6   D) 8   E) 10

4. Identifica el elemento o variable determinante que interviene en ${tema}:
A) Elemento inicial   B) Variable central   C) Relación inversa   D) Factor neutro   E) Ninguno

5. En una situación problemática cotidiana sobre ${tema}, ¿qué estrategia permite verificar la validez de la respuesta?
A) Ensayo sin contraste   B) Modelación y verificación   C) Omisión de datos   D) Aproximación libre   E) Repetición mecánica

6. Completa adecuadamente la relación conceptual correspondiente a ${tema}:
A) Relación directa   B) Equivalencia parcial   C) Propiedad inversa   D) Síntesis deductiva   E) N.A.

CLAVE DE RESPUESTAS: 1-C | 2-B | 3-D | 4-B | 5-B | 6-A
\`\`\`

Puedes exportar esta ficha directamente a **Word (.docx)** o **PDF** en formato de doble columna.`;
    }

    return `Estimado(a) colega **${docente}**: Aquí tienes la **Ficha de Aprendizaje para el Estudiante (1 Columna)** y el protocolo de retroalimentación sobre **${tema}** (${grado}):

\`\`\`document
FICHA DE APRENDIZAJE: ${tema.toUpperCase()}

| DATOS DEL ESTUDIANTE | DETALLES |
| :--- | :--- |
| **Institución Educativa** | ${colegio} |
| **Área Curricular** | ${blueprint.areaLabel} |
| **Grado y Sección** | ${grado} |
| **Docente** | ${docente} |
| **Apellidos y Nombres** | __________________________________________________ |

I. SITUACIÓN RETADORA:
En nuestra comunidad educativa se ha planteado investigar y aplicar **${tema}** para responder de forma práctica y fundamentada a un desafío de la vida cotidiana (${contextoTipo}). Lee con atención cada indicación y desarrolla tus respuestas con orden y claridad.

II. ACTIVIDADES DE DESARROLLO Y APLICACIÓN:
${blueprint.anexoItems(tema)}

III. AUTOEVALUACIÓN FORMATIVA (MIS APRENDIZAJES - RVM 094):

| Criterios de Evaluación | Lo logré | Estoy en proceso | ¿Qué puedo hacer para mejorar? |
| :--- | :---: | :---: | :--- |
| Identifiqué y organicé ideas clave sobre ${tema}. | | | |
| Apliqué estrategias ordenadas para resolver la actividad. | | | |
| Argumenté mis respuestas con claridad y sustento. | | | |

IV. RETROALIMENTACIÓN (ESCALERA DE WILSON):
1. Clarificar: ¿Qué parte de la actividad sobre ${tema} comprendiste con mayor rapidez y cuál requirió mayor revisión?
2. Valorar: Reconoce un logro concreto que alcanzaste al organizar tus ideas en esta ficha.
3. Expresar inquietudes: ¿Qué pasaría si cambiáramos una condición del problema o texto analizado?
4. Sugerencias: Revisa paso a paso tu procedimiento y compáralo con los criterios propuestos antes de entregar tu evidencia.
\`\`\`

Puedes editar cualquier actividad antes de descargarla en **Word (.docx)** o **PDF**.`;
  }

  // Caso 3 (Por Defecto): SESIÓN DE APRENDIZAJE COMPLETA CNEB 2026
  const [c1, c2, c3] = blueprint.criteriaBase;
  const capBullets = resolvedCapacitiesList.map((c) => `• ${c}`).join('<br>');
  const duaSection = hasDuaFocus
    ? `\n\nV. ADAPTACIONES DE ATENCIÓN A LA DIVERSIDAD (DUA):\n- **Compromiso (El Porqué):** Roles rotativos en equipo y retos graduales.\n- **Representación (El Qué):** Tarjetas visuales, material concreto y consignas segmentadas (${tagDua || 'múltiples formatos'}).\n- **Acción y Expresión (El Cómo):** El estudiante puede demostrar su evidencia de forma oral, gráfica o escrita.`
    : '';
  const ticRowExtra = hasTicFocus
    ? `\n| **Competencia Transversal TIC** | Se desenvuelve en entornos virtuales generados por las TIC | Gestiona información y crea objetos virtuales | Uso ético de herramientas digitales interactivas para explorar ${tema}. |`
    : '';

  return `Colega **${docente}**, he estructurado tu **Sesión de Aprendizaje Oficial CNEB** para **${blueprint.areaLabel}** (${grado}) sobre **${tema}**, alineada al Currículo Nacional y a la **RVM N° 094-2020-MINEDU**.

\`\`\`document
TÍTULO DE LA SESIÓN: "${tema.toUpperCase()}"

I. DATOS INFORMATIVOS:

| DATOS INFORMATIVOS | DETALLES OFICIALES DE LA INSTITUCIÓN |
| :--- | :--- |
| **DRE / UGEL** | ${dreUgel} |
| **Institución Educativa** | ${colegio} |
| **Nivel y Grado** | ${grado}${periodo} |
| **Área Curricular** | ${blueprint.areaLabel} |
| **Duración de la Sesión** | 90 minutos (2 horas pedagógicas) |
| **Enfoque Transversal** | ${resolvedEnfoque} |
| **Docente Responsable** | ${docente} |
| **Fecha de Aplicación** | ${todayFormatted} |
| **Modalidad y Contexto** | ${contextoTipo} |

II. PROPÓSITOS Y EVIDENCIAS DE APRENDIZAJE (CNEB & RVM 094-2020):

| Competencia y Capacidades | Desempeño Precisado | Criterios de Evaluación | Evidencia de Aprendizaje | Instrumento de Evaluación |
| :--- | :--- | :--- | :--- | :--- |
| **${resolvedCompetence}**<br>${capBullets} | Analiza, modela y fundamenta situaciones vinculadas a **${tema}** aplicando estrategias pertinentes para ${grado} y su contexto escolar (${effectiveContext === 'rural_2' ? 'MSE Rural' : effectiveContext === 'rural_1' ? 'JER Rural 1' : 'JEC con TIC'}). | 1. **${c1}:** Identifica y organiza información clave sobre ${tema}.<br>2. **${c2}:** Ejecuta procedimientos con orden y coherencia.<br>3. **${c3}:** Sustenta conclusiones con lenguaje del área. | ${blueprint.evidencia} | Rúbrica Analítica Formativa (AD, A, B, C) |${ticRowExtra}

III. SECUENCIA DIDÁCTICA (MOMENTOS PEDAGÓGICOS - 90 MINUTOS):

| Momento | Procesos Pedagógicos y Didácticos | Actividades y Estrategias Metodológicas | Recursos / Materiales | Tiempo |
| :---: | :--- | :--- | :--- | :---: |
| **INICIO** | Motivación, Saberes Previos, Conflicto Cognitivo y Propósito | ${blueprint.inicioHook(tema, levelLabel)}${ctxAdapt.inicioExtra} | ${ctxAdapt.recursosInicio} | 15 min |
| **DESARROLLO** | **${blueprint.methodologyName}** | ${blueprint.desarrolloSteps(tema, grado)}${ctxAdapt.desarrolloExtra} | ${ctxAdapt.recursosDesarrollo} | 60 min |
| **CIERRE** | Metacognición y Evaluación Formativa | • **Metacognición:** ¿Qué aprendí hoy sobre ${tema}? ¿Qué estrategia me ayudó más? ¿Cómo puedo aplicarlo fuera del aula?<br>• **Evaluación Formativa:** Retroalimentación reflexiva (Escalera de Wilson) y cierre de evidencias. | Ficha de autoevaluación y rúbrica | 15 min |

IV. RÚBRICA ANALÍTICA DE EVALUACIÓN FORMATIVA (RVM 094-2020-MINEDU):

| Criterios de Evaluación | En Inicio (C) | En Proceso (B) | Logro Esperado (A) | Logro Destacado (AD) |
| :--- | :--- | :--- | :--- | :--- |
| **${c1}** | Tiene dificultad para reconocer los elementos iniciales en torno a ${tema}. | Identifica datos principales de ${tema}, pero requiere apoyo guiado para organizarlos. | Organiza y analiza correctamente situaciones y evidencias vinculadas a ${tema}. | Analiza con rigor integral ${tema} y establece conexiones transferibles a nuevos contextos. |
| **${c2}** | Procede sin estrategia coherente ni secuencia lógica clara. | Aplica procedimientos básicos con omisiones o errores parciales de coherencia. | Ejecuta estrategias pertinentes de forma ordenada y completa en las actividades propuestas. | Selecciona y combina estrategias creativas y eficientes demostrando autonomía. |
| **${c3}** | No logra sustentar sus respuestas ni responder preguntas reflexivas. | Explica sus ideas de manera intuitiva con escaso respaldo en criterios del área. | Fundamenta sus resultados con coherencia empleando conceptos propios del área. | Argumenta con solidez crítica, evalúa posibles limitaciones y propone soluciones nuevas. |

V. ANEXO: ACTIVIDADES PARA EL ESTUDIANTE:
${blueprint.anexoItems(tema)}${duaSection}

____________________________                ____________________________
    Profesor(a) del Área                        Director(a) de la I.E.
\`\`\`

Puedes editar el membrete o contenido con el botón **Personalizar**, o descargar directamente en **Word (.docx)** y **PDF**.`;
}
