export interface CnebCompetencyItem {
  id: string;
  name: string;
  capacities: string[];
}

export interface CnebEnfoqueTransversal {
  id: string;
  name: string;
  values: string[];
  attitude: string;
}

export interface DuaPrincipleItem {
  id: 'compromiso' | 'representacion' | 'accion_expresion';
  title: string;
  subtitle: string;
  promptHint: string;
}

export interface EvaluationInstrumentOption {
  id: 'rubrica' | 'cotejo' | 'guia_observacion' | 'escala_valoracion';
  label: string;
  shortDesc: string;
}

export type PrepTrack = 'ascenso' | 'nombramiento' | 'directivos';
export type PrepFocus = 'casuistica' | 'lectura' | 'razonamiento';

export interface MineduPrepQuestion {
  id: string;
  track: PrepTrack;
  focus: PrepFocus;
  area: string;
  competenceTag: string;
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  pedagogicalRationale: string;
  normRef: string;
}

export const CNEB_AREAS: Record<string, CnebCompetencyItem[]> = {
  matematica: [
    {
      id: 'mat_cantidad',
      name: 'Resuelve problemas de cantidad',
      capacities: [
        'Traduce cantidades a expresiones numéricas',
        'Comunica su comprensión sobre los números y las operaciones',
        'Usa estrategias y procedimientos de estimación y cálculo',
        'Argumenta afirmaciones sobre las relaciones numéricas y las operaciones',
      ],
    },
    {
      id: 'mat_regularidad',
      name: 'Resuelve problemas de regularidad, equivalencia y cambio',
      capacities: [
        'Traduce datos y condiciones a expresiones algebraicas y gráficas',
        'Comunica su comprensión sobre las relaciones algebraicas',
        'Usa estrategias y procedimientos para encontrar equivalencias y reglas generales',
        'Argumenta afirmaciones sobre relaciones de cambio y equivalencia',
      ],
    },
    {
      id: 'mat_forma',
      name: 'Resuelve problemas de forma, movimiento y localización',
      capacities: [
        'Modela objetos con formas geométricas y sus transformaciones',
        'Comunica su comprensión sobre las formas y relaciones geométricas',
        'Usa estrategias y procedimientos para orientarse en el espacio',
        'Argumenta afirmaciones sobre relaciones geométricas',
      ],
    },
    {
      id: 'mat_datos',
      name: 'Resuelve problemas de gestión de datos e incertidumbre',
      capacities: [
        'Representa datos con gráficos y medidas estadísticas o probabilísticas',
        'Comunica su comprensión de los conceptos estadísticos y probabilísticos',
        'Usa estrategias y procedimientos para recopilar y procesar datos',
        'Sustenta conclusiones o decisiones con base en la información obtenida',
      ],
    },
  ],
  comunicacion: [
    {
      id: 'com_oral',
      name: 'Se comunica oralmente en su lengua materna',
      capacities: [
        'Obtiene información del texto oral',
        'Infiere e interpreta información del texto oral',
        'Adecúa, organiza y desarrolla las ideas de forma coherente y cohesionada',
        'Utiliza recursos no verbales y paraverbales de forma estratégica',
        'Interactúa estratégicamente con distintos interlocutores',
        'Reflexiona y evalúa la forma, el contenido y contexto del texto oral',
      ],
    },
    {
      id: 'com_lee',
      name: 'Lee diversos tipos de textos en su lengua materna',
      capacities: [
        'Obtiene información del texto escrito',
        'Infiere e interpreta información del texto',
        'Reflexiona y evalúa la forma, el contenido y contexto del texto',
      ],
    },
    {
      id: 'com_escribe',
      name: 'Escribe diversos tipos de textos en su lengua materna',
      capacities: [
        'Adecúa el texto a la situación comunicativa',
        'Organiza y desarrolla las ideas de forma coherente y cohesionada',
        'Utiliza convenciones del lenguaje escrito de forma pertinente',
        'Reflexiona y evalúa la forma, el contenido y contexto del texto escrito',
      ],
    },
  ],
  ciencia_tecnologia: [
    {
      id: 'cyt_indaga',
      name: 'Indaga mediante métodos científicos para construir sus conocimientos',
      capacities: [
        'Problematiza situaciones para hacer indagación',
        'Diseña estrategias para hacer indagación',
        'Genera y registra datos e información',
        'Analiza datos e información',
        'Evalúa y comunica el proceso y resultados de su indagación',
      ],
    },
    {
      id: 'cyt_explica',
      name: 'Explica el mundo físico basándose en conocimientos sobre los seres vivos, materia y energía, biodiversidad, Tierra y universo',
      capacities: [
        'Comprende y usa conocimientos sobre los seres vivos, materia y energía, biodiversidad, Tierra y universo',
        'Evalúa las implicancias del saber y del quehacer científico y tecnológico',
      ],
    },
    {
      id: 'cyt_disena',
      name: 'Diseña y construye soluciones tecnológicas para resolver problemas de su entorno',
      capacities: [
        'Determina una alternativa de solución tecnológica',
        'Diseña la alternativa de solución tecnológica',
        'Implementa y valida la alternativa de solución tecnológica',
        'Evalúa y comunica el funcionamiento y los impactos de su alternativa de solución tecnológica',
      ],
    },
  ],
  ciencias_sociales: [
    {
      id: 'ccss_historia',
      name: 'Construye interpretaciones históricas',
      capacities: [
        'Interpreta críticamente fuentes diversas',
        'Comprende el tiempo histórico',
        'Elabora explicaciones sobre procesos históricos',
      ],
    },
    {
      id: 'ccss_ambiente',
      name: 'Gestiona responsablemente el espacio y el ambiente',
      capacities: [
        'Comprende las relaciones entre los elementos naturales y sociales',
        'Maneja fuentes de información para comprender el espacio geográfico y el ambiente',
        'Genera acciones para conservar el ambiente local y global',
      ],
    },
    {
      id: 'ccss_economia',
      name: 'Gestiona responsablemente los recursos económicos',
      capacities: [
        'Comprende las relaciones entre los elementos del sistema económico y financiero',
        'Toma decisiones económicas y financieras',
      ],
    },
  ],
  dpcc: [
    {
      id: 'dpcc_identidad',
      name: 'Construye su identidad',
      capacities: [
        'Se valora a sí mismo',
        'Autorregula sus emociones',
        'Reflexiona y argumenta éticamente',
        'Vive su sexualidad de manera integral y responsable',
      ],
    },
    {
      id: 'dpcc_convive',
      name: 'Convive y participa democráticamente en la búsqueda del bien común',
      capacities: [
        'Interactúa con todas las personas',
        'Construye normas y asume acuerdos y leyes',
        'Maneja conflictos de manera constructiva',
        'Delibera sobre asuntos públicos',
        'Participa en acciones que promueven el bienestar común',
      ],
    },
  ],
  ept: [
    {
      id: 'ept_proyectos',
      name: 'Gestiona proyectos de emprendimiento económico o social',
      capacities: [
        'Crea propuestas de valor',
        'Aplica habilidades técnicas',
        'Trabaja cooperativamente para lograr objetivos y metas',
        'Evalúa los resultados del proyecto de emprendimiento',
      ],
    },
  ],
  primaria: [
    {
      id: 'prim_personal',
      name: 'Construye su identidad y convive democráticamente (Personal Social)',
      capacities: [
        'Se valora a sí mismo',
        'Autorregula sus emociones',
        'Participa en acciones democráticas',
      ],
    },
    {
      id: 'prim_comunicacion',
      name: 'Lee y escribe diversos tipos de textos en su lengua materna',
      capacities: [
        'Obtiene información del texto escrito',
        'Infiere e interpreta información',
        'Adecúa y organiza ideas de forma coherente',
      ],
    },
    {
      id: 'prim_matematica',
      name: 'Resuelve problemas de cantidad, regularidad y forma',
      capacities: [
        'Traduce cantidades a expresiones numéricas',
        'Comunica su comprensión con material concreto y gráfico',
        'Usa estrategias y procedimientos de cálculo',
      ],
    },
    {
      id: 'prim_cyt',
      name: 'Indaga mediante métodos científicos',
      capacities: [
        'Problematiza situaciones',
        'Diseña estrategias de observación',
        'Registra y analiza datos sensoriales',
      ],
    },
  ],
  evaluacion: [
    {
      id: 'eval_formativa',
      name: 'Evaluación para el Aprendizaje (RVM N° 094-2020-MINEDU)',
      capacities: [
        'Formulación de criterios de evaluación precisados desde el estándar',
        'Construcción de descriptores progresivos (AD, A, B, C)',
        'Mediación y retroalimentación reflexiva (Escalera de Wilson)',
      ],
    },
  ],
  tutoria: [
    {
      id: 'toe_bienestar',
      name: 'Acompañamiento Socioafectivo y Convivencia Escolar (TOE)',
      capacities: [
        'Dimensión Personal: Autoestima, autorregulación emocional y proyecto de vida',
        'Dimensión Social: Convivencia pacífica, empatía y prevención (SíseVe)',
        'Dimensión de los Aprendizajes: Gestión autónoma y hábitos de estudio',
      ],
    },
  ],
};

export function getCnebAreaCompetencies(skillId: string): CnebCompetencyItem[] {
  const key = (skillId || '').toLowerCase().trim();
  if (CNEB_AREAS[key]) return CNEB_AREAS[key];
  const alias: Record<string, string> = {
    mateo: 'matematica',
    carmen: 'comunicacion',
    diego: 'ciencia_tecnologia',
    rosa: 'ciencias_sociales',
    sociales: 'ciencias_sociales',
    ccss: 'ciencias_sociales',
    hugo: 'dpcc',
    hugo_dpcc: 'dpcc',
    dpcc: 'dpcc',
    desarrollo_personal: 'dpcc',
    carlos: 'ept',
    lucia: 'primaria',
    patricia: 'evaluacion',
    andres: 'tutoria',
  };
  return CNEB_AREAS[alias[key] || 'comunicacion'] || CNEB_AREAS.comunicacion;
}

export const CNEB_TRANSVERSAL_COMPETENCIES: CnebCompetencyItem[] = [
  {
    id: 'trans_tic',
    name: 'Se desenvuelve en entornos virtuales generados por las TIC',
    capacities: [
      'Personaliza entornos virtuales',
      'Gestiona información del entorno virtual',
      'Interactúa en entornos virtuales',
      'Crea objetos virtuales en diversos formatos',
    ],
  },
  {
    id: 'trans_autonomia',
    name: 'Gestiona su aprendizaje de manera autónoma',
    capacities: [
      'Define metas de aprendizaje',
      'Organiza acciones estratégicas para alcanzar sus metas',
      'Monitorea y ajusta su desempeño durante el proceso',
    ],
  },
];

export const CNEB_ENFOQUES_TRANSVERSALES: CnebEnfoqueTransversal[] = [
  {
    id: 'derechos',
    name: 'Enfoque de Derechos',
    values: ['Conciencia de derechos', 'Libertad y responsabilidad', 'Diálogo y concertación'],
    attitude: 'Disposición a conocer, reconocer y valorar los derechos individuales y colectivos.',
  },
  {
    id: 'inclusivo',
    name: 'Enfoque Inclusivo o de Atención a la Diversidad',
    values: ['Respeto por las diferencias', 'Equidad en la enseñanza', 'Confianza en la persona'],
    attitude: 'Equidad brindando condiciones diferenciadas para que cada estudiante alcance logros.',
  },
  {
    id: 'intercultural',
    name: 'Enfoque Intercultural',
    values: ['Respeto a la identidad cultural', 'Justicia', 'Diálogo intercultural'],
    attitude: 'Valoración de las identidades culturales diversas y saberes locales de la comunidad.',
  },
  {
    id: 'genero',
    name: 'Enfoque Igualdad de Género',
    values: ['Igualdad y Dignidad', 'Justicia', 'Empatía'],
    attitude: 'Reconocimiento de la igualdad de oportunidades más allá de estereotipos de género.',
  },
  {
    id: 'ambiental',
    name: 'Enfoque Ambiental',
    values: ['Solidaridad planetaria y equidad intergeneracional', 'Justicia y solidaridad', 'Respeto a toda forma de vida'],
    attitude: 'Cuidado responsable del entorno natural, gestión del riesgo y sostenibilidad escolar.',
  },
  {
    id: 'bien_comun',
    name: 'Enfoque Orientación al Bien Común',
    values: ['Equidad y justicia', 'Solidaridad', 'Empatía', 'Responsabilidad'],
    attitude: 'Protección y uso compartido de los bienes y normas comunes en el aula y comunidad.',
  },
  {
    id: 'excelencia',
    name: 'Enfoque Búsqueda de la Excelencia',
    values: ['Flexibilidad y apertura', 'Superación personal'],
    attitude: 'Apertura al esfuerzo continuo y autorregulación frente a retos complejos.',
  },
];

export const DUA_PRINCIPLES: DuaPrincipleItem[] = [
  {
    id: 'compromiso',
    title: 'Múltiples formas de Compromiso (El Porqué)',
    subtitle: 'Motivación, autonomía, retos progresivos y autorregulación',
    promptHint: 'Ofrecer opciones de elección, contextualización relevante y clima de confianza sin punitivismo.',
  },
  {
    id: 'representacion',
    title: 'Múltiples formas de Representación (El Qué)',
    subtitle: 'Visual, auditivo, concreto, pictogramas o lectura graduada',
    promptHint: 'Presentar la información mediante apoyo gráfico, material concreto, organizadores y audiodescripción.',
  },
  {
    id: 'accion_expresion',
    title: 'Múltiples formas de Acción y Expresión (El Cómo)',
    subtitle: 'Exposición oral, maqueta, infografía, texto escrito o TIC',
    promptHint: 'Permitir que los estudiantes demuestren su competencia mediante distintos formatos de evidencia.',
  },
];

export const EVALUATION_INSTRUMENTS: EvaluationInstrumentOption[] = [
  {
    id: 'rubrica',
    label: 'Rúbrica Analítica (AD, A, B, C)',
    shortDesc: 'Descriptores detallados en 4 niveles por cada criterio RVM 094',
  },
  {
    id: 'cotejo',
    label: 'Lista de Cotejo (Sí / No)',
    shortDesc: 'Verificación dicotómica rápida de criterios observables + registro',
  },
  {
    id: 'guia_observacion',
    label: 'Guía de Observación',
    shortDesc: 'Indicadores de desempeño en vivo con descripción cualitativa en aula',
  },
  {
    id: 'escala_valoracion',
    label: 'Escala de Valoración',
    shortDesc: 'Frecuencia graduada (Nunca / A veces / Casi siempre / Siempre)',
  },
];

export const MINEDU_PREP_BANK: MineduPrepQuestion[] = [
  {
    id: 'prep_1',
    track: 'ascenso',
    focus: 'casuistica',
    area: 'Evaluación Formativa',
    competenceTag: 'Retroalimentación por descubrimiento',
    question:
      'Durante la resolución de un problema sobre áreas en 2° de secundaria, la docente nota que un estudiante sumó los lados en lugar de multiplicar base por altura. Ella le dice: "Tu respuesta es incorrecta porque debes aplicar la fórmula A = b × h; corrígelo así". Según el enfoque formativo de la RVM N° 094-2020-MINEDU, ¿qué tipo de retroalimentación realizó la docente y qué debería hacer para mejorarla?',
    options: [
      'A) Realizó retroalimentación descriptiva; debería entregarle una ficha resuelta para que compare su operación.',
      'B) Realizó retroalimentación elemental / descriptiva directa; debería formular preguntas reflexivas para que el estudiante compare longitud del contorno vs. cobertura de superficie y descubra el error.',
      'C) Realizó retroalimentación por descubrimiento; debería asignar una calificación B hasta que memorice la fórmula.',
    ],
    correctIndex: 1,
    pedagogicalRationale:
      'Señalar directamente dónde falló y darle la fórmula constituye retroalimentación descriptiva (cercana a elemental cuando solo indica el error). La retroalimentación por descubrimiento (RVM 094 y Escalera de Wilson) exige repreguntar y generar conflicto cognitivo para que el estudiante construya el sentido geométrico del área frente al perímetro.',
    normRef: 'RVM N° 094-2020-MINEDU / Rubro: Retroalimentación Reflexiva',
  },
  {
    id: 'prep_2',
    track: 'ascenso',
    focus: 'casuistica',
    area: 'Ciencia y Tecnología',
    competenceTag: 'Indagación y formulación de variables',
    question:
      'En una sesión de indagación en 5° de primaria, los estudiantes quieren comprobar si la cantidad de agua influye en el crecimiento de semillas de lenteja. Un equipo sugiere usar tierra fértil en un vaso y arena en otro, variando además la luz solar. ¿Cuál es la intervención pedagógica más pertinente de la docente?',
    options: [
      'A) Permitir que continúen con su diseño porque cada equipo tiene autonomía para elegir sus materiales.',
      'B) Indicarles exactamente qué vasos usar, cuánta agua echar y colocar ambos en la ventana para evitar que el experimento falle.',
      'C) Preguntarles cómo sabrán con seguridad si el cambio en el crecimiento se debió al agua y no al tipo de suelo o la luz, guiándolos a mantener constantes las variables intervinientes.',
    ],
    correctIndex: 2,
    pedagogicalRationale:
      'En el enfoque de indagación científica del CNEB ("Diseña estrategias para hacer indagación"), la docente media mediante andamiaje para que el estudiante comprenda la necesidad del control de variables intervinientes (ensayo justo) sin sustituir su razonamiento.',
    normRef: 'CNEB — Competencia: Indaga mediante métodos científicos',
  },
  {
    id: 'prep_3',
    track: 'nombramiento',
    focus: 'casuistica',
    area: 'Comunicación',
    competenceTag: 'Niveles de comprensión lectora',
    question:
      'Luego de leer una crónica sobre la escasez de agua en una comunidad andina, la docente pregunta a sus estudiantes: "¿A partir de los testimonios presentados, por qué crees que los pobladores decidieron organizarse en turnos de riego nocturno aunque la temperatura descienda bajo cero?". ¿Qué capacidad lectora busca desarrollar principalmente?',
    options: [
      'A) Obtiene información explícita del texto escrito.',
      'B) Infiere e interpreta información estableciendo relaciones causales no explícitas en el texto.',
      'C) Adecúa el texto escrito a la situación comunicativa.',
    ],
    correctIndex: 1,
    pedagogicalRationale:
      'La pregunta demanda deducir motivaciones y relaciones causa-efecto a partir de pistas implícitas en los testimonios del texto, lo cual corresponde al nivel inferencial de la capacidad "Infiere e interpreta información del texto".',
    normRef: 'CNEB — Área Comunicación: Lee diversos tipos de textos',
  },
  {
    id: 'prep_4',
    track: 'nombramiento',
    focus: 'casuistica',
    area: 'Matemática',
    competenceTag: 'Conflicto cognitivo y noción de fracción',
    question:
      'Un estudiante de 4° de primaria afirma convencido: "1/4 es mayor que 1/2 porque 4 es un número más grande que 2". Para generar conflicto cognitivo y ayudarlo a construir la comparación de fracciones, ¿qué acción es más recomendable?',
    options: [
      'A) Explicarle la regla del producto cruzado en la pizarra (1×2 < 4×1) y pedirle repetir cinco ejemplos similares.',
      'B) Entregarle dos tiras de papel idénticas para que divida una en 2 partes iguales y la otra en 4 partes iguales, comparando directamente 1/2 frente a 1/4.',
      'C) Decirle que memorice que en las fracciones el denominador grande significa un número pequeño.',
    ],
    correctIndex: 1,
    pedagogicalRationale:
      'Según la didáctica de la Matemática en el CNEB (tránsito concreto-gráfico-simbólico), manipular representaciones equivalentes concretas permite cuestionar la hipótesis errónea del estudiante (conflicto cognitivo genuino) y construir la relación inversa entre denominador y tamaño de la parte.',
    normRef: 'CNEB — Procesos Pedagógicos y Didácticos de Matemática',
  },
  {
    id: 'prep_5',
    track: 'nombramiento',
    focus: 'casuistica',
    area: 'DPCC / Tutoría',
    competenceTag: 'Manejo constructivo de conflictos',
    question:
      'Durante un trabajo en equipo, dos estudiantes discuten acaloradamente porque uno acusa al otro de no haber traído los materiales acordados. Uno de ellos alza la voz e insulta a su compañero. ¿Cuál debe ser la primera intervención pertinente del docente para promover la convivencia democrática?',
    options: [
      'A) Detener inmediatamente la agresión verbal, invitar a ambos a calmarse en un espacio adecuado y luego facilitar que cada uno exprese cómo se sintió y qué necesidades tuvieron antes de buscar acuerdos.',
      'B) Sancionar al estudiante que insultó restándole puntos en conducta y separarlo permanentemente de su grupo para dar ejemplo.',
      'C) Ignorar el incidente asumiendo que los adolescentes deben resolver solos sus desacuerdos sin mediación adulta.',
    ],
    correctIndex: 0,
    pedagogicalRationale:
      'El manejo constructivo de conflictos exige frenar cualquier agresión de inmediato, promover la regulación emocional y luego facilitar el diálogo restaurativo donde ambas partes escuchen perspectivas y acuerden compromisos reparadores (Lineamientos de Gestión de la Convivencia Escolar DS N° 004-2018-MINEDU).',
    normRef: 'DS N° 004-2018-MINEDU / Competencia: Convive y participa democráticamente',
  },
  {
    id: 'prep_6',
    track: 'ascenso',
    focus: 'casuistica',
    area: 'Planificación Curricular / DUA',
    competenceTag: 'Atención a la diversidad e inclusión',
    question:
      'En un aula de 3° de secundaria asiste un estudiante con baja visión y otro con trastorno por déficit de atención (TDAH). Al planificar la unidad didáctica bajo el Diseño Universal para el Aprendizaje (DUA), ¿qué decisión curricular es la más coherente?',
    options: [
      'A) Elaborar una sesión paralela con aprendizajes mínimos excluidos de los estándares del ciclo para evitar sobrecargarlos.',
      'B) Mantener la competencia y propósitos comunes ajustando apoyos múltiples: textos con alto contraste y audio, consignas secuenciadas breves y opciones flexibles para presentar evidencias.',
      'C) Exonerarlos de las actividades grupales y evaluarlos únicamente mediante listas de asistencia y buena disposición.',
    ],
    correctIndex: 1,
    pedagogicalRationale:
      'El Enfoque Inclusivo del CNEB y el DUA buscan brindar altas expectativas para todos mediante múltiples formas de representación, acción y motivación sin segregar ni reducir arbitrariamente el derecho a desarrollar las competencias.',
    normRef: 'CNEB — Enfoque Inclusivo / Resolución Ministerial N° 587-2023-MINEDU',
  },
  {
    id: 'prep_7',
    track: 'directivos',
    focus: 'casuistica',
    area: 'Gestión Escolar / CGE',
    competenceTag: 'Monitoreo y acompañamiento pedagógico',
    question:
      'Al visitar el aula de un docente, el subdirector observa que este desarrolla una clase expositiva durante 70 minutos sin verificar si los estudiantes comprenden, limitándose a dictar definiciones de la pizarra. Al finalizar, en la reunión de reflexión pedagógica, ¿cuál es la estrategia de diálogo reflexivo más eficaz para el directivo?',
    options: [
      'A) Entregarle la ficha de observación con puntaje desaprobatorio indicando las debilidades observadas y exigirle cambiar para la siguiente visita.',
      'B) Plantear preguntas abiertas sobre el propósito de la sesión y las reacciones observables de los estudiantes durante el desarrollo, favoreciendo que el docente identifique oportunidades de participación activa.',
      'C) Modelar frente a los estudiantes cómo debe dictarse el tema interrumpiendo la secuencia del docente para garantizar el aprendizaje.',
    ],
    correctIndex: 1,
    pedagogicalRationale:
      'En el Marco de Buen Desempeño del Directivo y los Compromisos de Gestión Escolar (CGE 4), el acompañamiento pedagógico crítico-reflexivo se basa en evidencias observadas y preguntas problematizadoras para impulsar la autonomía docente, evitando el enfoque punitivo o fiscalizador.',
    normRef: 'RVM N° 052-2021-MINEDU / Compromiso de Gestión Escolar 4',
  },
  {
    id: 'prep_8',
    track: 'directivos',
    focus: 'casuistica',
    area: 'Gestión de la Convivencia (CGE 5)',
    competenceTag: 'Protocolos SíseVe ante violencia escolar',
    question:
      'Una madre de familia informa a la dirección que su hija está siendo hostigada reiteradamente por mensajes en un grupo de chat escolar fuera del horario de clases, presentándole capturas de pantalla. ¿Qué debe priorizar el equipo directivo?',
    options: [
      'A) Indicar a la madre que el hecho ocurrió fuera del colegio y en horario nocturno, recomendándole acudir directamente a la comisaría sin intervención escolar.',
      'B) Activar el protocolo de atención correspondiente (Ciberacoso / SíseVe), registrar el caso en el portal oficial, garantizar medidas de protección inmediatas a la estudiante y orientar el acompañamiento socioemocional y familiar.',
      'C) Reunir de inmediato en la dirección a la estudiante afectada junto con los presuntos agresores para un careo conciliatorio.',
    ],
    correctIndex: 1,
    pedagogicalRationale:
      'Los protocolos del DS N° 004-2018-MINEDU prohíben estrictamente la revictimización o careos entre agresor y víctima, e imponen el registro en el portal SíseVe, medidas de protección y derivación/soporte aun cuando el ciberacoso ocurra fuera del horario escolar entre estudiantes de la I.E.',
    normRef: 'DS N° 004-2018-MINEDU — Protocolos de Atención de la Violencia Escolar',
  },
  {
    id: 'prep_9',
    track: 'ascenso',
    focus: 'lectura',
    area: 'Comprensión Lectora Docente',
    competenceTag: 'Idea central e intención comunicativa',
    question:
      'Texto breve: "Aunque las tecnologías digitales multiplican el acceso a contenidos educativos, diversos estudios latinoamericanos evidencian que una tableta sin mediación pedagógica intencionada apenas eleva la comprensión lectora; el salto cualitativo emerge cuando el docente convierte el recurso digital en un detonante para el diálogo, la indagación y el pensamiento crítico". ¿Cuál es la tesis central del autor?',
    options: [
      'A) Las tabletas digitales deben sustituirse por textos impresos para no afectar la lectura crítica.',
      'B) El impacto formativo de los recursos digitales depende decisivamente de la mediación pedagógica del docente orientando al diálogo e indagación.',
      'C) Los estudios latinoamericanos demuestran que los estudiantes rechazan las herramientas digitales sin internet.',
    ],
    correctIndex: 1,
    pedagogicalRationale:
      'La tesis contrasta la mera provisión instrumental de tecnología ("una tableta sin mediación...") frente a su condición determinante de éxito ("cuando el docente convierte el recurso digital en un detonante para el diálogo, la indagación y el pensamiento crítico").',
    normRef: 'Evaluación Docente MINEDU — Subprueba de Comprensión Lectora',
  },
  {
    id: 'prep_10',
    track: 'nombramiento',
    focus: 'lectura',
    area: 'Comprensión Lectora Docente',
    competenceTag: 'Inferencia contextual de términos',
    question:
      'Texto breve: "Evaluar por competencias no equivale a acumular promedios aritméticos cada viernes. Al concluir un ciclo, observar solo una calificación numérica fragmentada oblitera la historia del progreso cualitativo y los matices de aquello que el estudiante ya domina frente a lo que aún requiere mediación". En el contexto del fragmento, ¿qué significa el término "oblitera"?',
    options: [
      'A) Destaca y ordena estadísticamente.',
      'B) Borra, oculta o anula de la vista.',
      'C) Certifica formalmente ante la UGEL.',
    ],
    correctIndex: 1,
    pedagogicalRationale:
      'Por contexto semántico ("solo una calificación fragmentada oblitera la historia del progreso y los matices..."), "oblitera" alude a ocultar o borrar la riqueza cualitativa del proceso de aprendizaje.',
    normRef: 'Evaluación Docente MINEDU — Subprueba de Comprensión Lectora',
  },
  {
    id: 'prep_11',
    track: 'ascenso',
    focus: 'razonamiento',
    area: 'Razonamiento Lógico',
    competenceTag: 'Deducción lógica e inferencia',
    question:
      'En una institución educativa se establecen las siguientes premisas verdaderas: (1) Todos los docentes que coordinan el comité de tutoría participan en el taller de convivencia. (2) Algunos docentes de Matemática coordinan el comité de tutoría. ¿Qué conclusión se deduce necesariamente?',
    options: [
      'A) Todos los docentes de Matemática participan en el taller de convivencia.',
      'B) Algunos docentes de Matemática participan en el taller de convivencia.',
      'C) Quienes participan en el taller de convivencia son únicamente coordinadores de tutoría.',
    ],
    correctIndex: 1,
    pedagogicalRationale:
      'Si todo M perteneciente al subconjunto C (coordinadores de tutoría) pertenece a T (taller de convivencia), y existe al menos un docente de Matemática dentro de C, necesariamente existe algún docente de Matemática dentro de T (silogismo válido Darapti/Darii).',
    normRef: 'Evaluación Docente MINEDU — Razonamiento Lógico',
  },
  {
    id: 'prep_12',
    track: 'directivos',
    focus: 'razonamiento',
    area: 'Razonamiento Lógico',
    competenceTag: 'Ordenamiento de información',
    question:
      'Cuatro áreas curriculares presentan sus informes bimestrales en días consecutivos de lunes a jueves. Se sabe que: Matemática entrega exactamente un día antes que Comunicación; Ciencia y Tecnología no entrega ni el primer ni el último día; y Ciencias Sociales entrega después de Comunicación. ¿Qué área entrega el día martes?',
    options: [
      'A) Ciencia y Tecnología.',
      'B) Matemática.',
      'C) Comunicación.',
    ],
    correctIndex: 1,
    pedagogicalRationale:
      'Con cuatro días (L, Ma, Mi, J): CyT solo puede ir en Ma o Mi. Como Comunicación va después que Matemática y antes que Ciencias Sociales, deben ir en orden Mat -> Com -> CC.SS., dejando exactamente un espacio entre Mat y Com? No: Mat va justo un día antes que Com (bloque [Mat, Com]), seguido después por CC.SS., por lo que CC.SS. ocupa Jueves, Com Miércoles y Mat Martes, o bien Mat Lunes y Com Martes si CyT es Miércoles. Analizando ambas: [Mat=Lu, Com=Ma, CyT=Mi, CCSS=Jue] O [CyT=Ma? No, entonces Mat=Mi, Com=Jue y no cabe CCSS después]. Por lo tanto, Mat entrega Lunes y Comunicación entrega Martes... ¡Un momento! Verifiquemos: si Mat va Lunes, Com Martes, CyT Miércoles (no es primero ni último) y CC.SS. Jueves -> Martes entrega Comunicación (C). Veamos el caso contrario: si Mat fuera Martes, Com Miércoles, CCSS Jueves, entonces CyT sería Lunes (contradice "no el primero"). Conclusión única: L=Matemática, Ma=Comunicación, Mi=Ciencia y Tecnología, J=Ciencias Sociales.',
    normRef: 'Evaluación Docente MINEDU — Razonamiento Lógico (Ordenamiento)',
  },
];

// Corregimos el correctIndex de prep_12 a 2 (C: Comunicación), verificado lógicamente paso a paso arriba.
MINEDU_PREP_BANK[MINEDU_PREP_BANK.length - 1].correctIndex = 2;

