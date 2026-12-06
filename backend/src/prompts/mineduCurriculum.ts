/**
 * Matriz Curricular Oficial CNEB - MINEDU (Perú)
 * Competencias, Capacidades, Procesos Didácticos y Estándares Oficiales por Área
 */

export interface AreaCurricularInfo {
  id: string;
  nombre: string;
  nivel: 'primaria' | 'secundaria' | 'ambos';
  enfoque?: string;
  procesosDidacticos: string[];
  competencias: {
    nombre: string;
    capacidades: string[];
    estandarCicloVI?: string;
    estandarCicloVII?: string;
  }[];
}

export interface EnfoqueTransversalCNEB {
  nombre: string;
  valores: string[];
  actitudObservable: string;
}

export const ENFOQUES_TRANSVERSALES_CNEB: EnfoqueTransversalCNEB[] = [
  {
    nombre: 'Enfoque de Derechos',
    valores: ['Conciencia de derechos', 'Libertad y responsabilidad', 'Diálogo y concertación'],
    actitudObservable: 'Disposición a conocer, reconocer y valorar los derechos individuales y colectivos que tenemos las personas en el ámbito público y privado.',
  },
  {
    nombre: 'Enfoque Inclusivo o de Atención a la Diversidad',
    valores: ['Respeto por las diferencias', 'Equidad en la enseñanza', 'Confianza en la persona'],
    actitudObservable: 'Disposición a enseñar ofreciendo a los estudiantes las condiciones y oportunidades que cada uno necesita para lograr los mismos resultados.',
  },
  {
    nombre: 'Enfoque Intercultural',
    valores: ['Respeto a la identidad cultural', 'Justicia', 'Diálogo intercultural'],
    actitudObservable: 'Reconocimiento al valor de las diversas identidades culturales y relaciones de pertenencia de los estudiantes, fomentando el diálogo armónico.',
  },
  {
    nombre: 'Enfoque Igualdad de Género',
    valores: ['Igualdad y Dignidad', 'Justicia', 'Empatía'],
    actitudObservable: 'Reconocimiento al valor inherente de cada persona, por encima de cualquier diferencia de género.',
  },
  {
    nombre: 'Enfoque Ambiental',
    valores: ['Solidaridad planetaria y equidad intergeneracional', 'Justicia y solidaridad', 'Respeto a toda forma de vida'],
    actitudObservable: 'Disposición para colaborar con el bienestar y la calidad de vida de las generaciones presentes y futuras, así como con la naturaleza.',
  },
  {
    nombre: 'Enfoque Orientación al Bien Común',
    valores: ['Equidad y justicia', 'Solidaridad', 'Empatía', 'Responsabilidad'],
    actitudObservable: 'Disposición a valorar y proteger los bienes comunes y compartidos de un colectivo (escuela, comunidad, nación).',
  },
  {
    nombre: 'Enfoque Búsqueda de la Excelencia',
    valores: ['Flexibilidad y apertura', 'Superación personal'],
    actitudObservable: 'Disposición para adaptarse a los cambios, modificando si fuera necesario la propia conducta para alcanzar determinados objetivos.',
  },
];

export const MINEDU_CURRICULUM: Record<string, AreaCurricularInfo> = {
  matematica: {
    id: 'matematica',
    nombre: 'Matemática',
    nivel: 'ambos',
    enfoque: 'Centrado en la Resolución de Problemas (George Pólya y Guy Brousseau)',
    procesosDidacticos: [
      '1. Familiarización y comprensión del problema (identificación de datos, incógnitas y condiciones del reto)',
      '2. Búsqueda y ejecución de estrategias (ensayo-error, diagramas heurísticos, descomposición en subproblemas)',
      '3. Socialización de representaciones (tránsito vivencial: material concreto -> gráfico/pictórico -> simbólico/formal)',
      '4. Formalización y reflexión (institucionalización del concepto o teorema matemático y metacognición del error constructivo)',
      '5. Planteamiento de otros problemas (transferencia y aplicación a situaciones cotidianas, laborales o comunales)',
    ],
    competencias: [
      {
        nombre: 'Resuelve problemas de cantidad',
        capacidades: [
          'Traduce cantidades a expresiones numéricas',
          'Comunica su comprensión sobre los números y las operaciones',
          'Usa estrategias y procedimientos de estimación y cálculo',
          'Argumenta afirmaciones sobre las relaciones numéricas y las operaciones',
        ],
        estandarCicloVI: 'Resuelve problemas referidos a las relaciones entre cantidades muy grandes o muy pequeñas, magnitudes o intercambios financieros, traduciéndolas a expresiones numéricas con racionales y notación científica.',
        estandarCicloVII: 'Resuelve problemas referidos a las relaciones entre cantidades muy grandes o muy pequeñas, magnitudes o intercambios financieros complejos, traduciéndolas a expresiones numéricas y operativas con números reales y modelos financieros.',
      },
      {
        nombre: 'Resuelve problemas de regularidad, equivalencia y cambio',
        capacidades: [
          'Traduce datos y condiciones a expresiones algebraicas y gráficas',
          'Comunica su comprensión sobre las relaciones algebraicas',
          'Usa estrategias y procedimientos para encontrar equivalencias y reglas generales',
          'Argumenta afirmaciones sobre relaciones de cambio y equivalencia',
        ],
        estandarCicloVI: 'Resuelve problemas referidos a interpretar cambios constantes o regularidades, traduciéndolos a patrones geométricos, progresiones aritméticas, ecuaciones e inecuaciones lineales.',
        estandarCicloVII: 'Resuelve problemas referidos a regularidades, relaciones de cambio entre magnitudes o equivalencias, traduciéndolas a ecuaciones cuadráticas, sistemas de ecuaciones lineales y funciones periódicas.',
      },
      {
        nombre: 'Resuelve problemas de forma, movimiento y localización',
        capacidades: [
          'Modela objetos con formas geométricas y sus transformaciones',
          'Comunica su comprensión sobre las formas y relaciones geométricas',
          'Usa estrategias y procedimientos para orientarse en el espacio',
          'Argumenta afirmaciones sobre relaciones geométricas',
        ],
        estandarCicloVI: 'Resuelve problemas en los que modela características de objetos con formas bidimensionales y tridimensionales, propiedades de polígonos, triángulos y Teorema de Pitágoras.',
        estandarCicloVII: 'Resuelve problemas en los que modela formas geométricas compuestas, razones trigonométricas, transformaciones geométricas en el plano cartesiano y cálculos en cuerpos de revolución.',
      },
      {
        nombre: 'Resuelve problemas de gestión de datos e incertidumbre',
        capacidades: [
          'Representa datos con gráficos y medidas estadísticas o probabilísticas',
          'Comunica su comprensión de los conceptos estadísticos y probabilísticos',
          'Usa estrategias y procedimientos para recopilar y procesar datos',
          'Sustenta conclusiones o decisiones con base en la información obtenida',
        ],
        estandarCicloVI: 'Resuelve problemas en los que recopila datos de variables cualitativas o cuantitativas discretas, representándolos mediante histogramas, polígonos de frecuencia y medidas de tendencia central.',
        estandarCicloVII: 'Resuelve problemas referidos a situaciones de incertidumbre mediante distribuciones bidimensionales, medidas de dispersión (desviación estándar) y probabilidad condicional.',
      },
    ],
  },

  comunicacion: {
    id: 'comunicacion',
    nombre: 'Comunicación',
    nivel: 'ambos',
    enfoque: 'Enfoque Comunicativo y Sociocultural — Prácticas Sociales del Lenguaje',
    procesosDidacticos: [
      'Lectura: Antes de la lectura (anticipaciones, paratexto), Durante la lectura (inferencias, sumillado), Después de la lectura (juicio crítico, organizadores)',
      'Escritura: Planificación (propósito, registro), Textualización (redacción de borradores), Revisión (cohesión, adecuación y edición final)',
      'Oralidad: Antes del discurso (guion), Durante el discurso (entonación y recursos paraverbales), Después del discurso (evaluación metacognitiva)',
    ],
    competencias: [
      {
        nombre: 'Se comunica oralmente en su lengua materna',
        capacidades: [
          'Obtiene información del texto oral',
          'Infiere e interpreta información del texto oral',
          'Adecúa, organiza y desarrolla las ideas de forma coherente y cohesionada',
          'Utiliza recursos no verbales y paraverbales de forma estratégica',
          'Interactúa estratégicamente con distintos interlocutores',
          'Reflexiona y evalúa la forma, el contenido y contexto del texto oral',
        ],
        estandarCicloVII: 'Se comunica oralmente mediante diversos tipos de textos; infiere información implícita, deduce relaciones de causa-efecto, evalúa la eficacia de recursos no verbales y posturas en debates.',
      },
      {
        nombre: 'Lee diversos tipos de textos en su lengua materna',
        capacidades: [
          'Obtiene información del texto escrito',
          'Infiere e interpreta información del texto',
          'Reflexiona y evalúa la forma, el contenido y contexto del texto',
        ],
        estandarCicloVII: 'Lee críticamente diversos tipos de textos complejos con vocabulario especializado; integra información contrapuesta en distintas partes del texto y evalúa la intención de los autores.',
      },
      {
        nombre: 'Escribe diversos tipos de textos en su lengua materna',
        capacidades: [
          'Adecúa el texto a la situación comunicativa',
          'Organiza y desarrolla las ideas de forma coherente y cohesionada',
          'Utiliza convenciones del lenguaje escrito de forma pertinente',
          'Reflexiona y evalúa la forma, el contenido y contexto del texto escrito',
        ],
        estandarCicloVII: 'Escribe de forma reflexiva textos argumentativos, ensayos y crónicas; adecúa el registro formal, cohesiona con variedad de conectores y referentes y revisa ortografía con rigurosidad.',
      },
    ],
  },

  ciencia_tecnologia: {
    id: 'ciencia_tecnologia',
    nombre: 'Ciencia y Tecnología',
    nivel: 'ambos',
    enfoque: 'Indagación Científica y Alfabetización Científica y Tecnológica',
    procesosDidacticos: [
      '1. Planteamiento del problema (pregunta investigable con variables)',
      '2. Planteamiento de hipótesis causales y variables (independiente, dependiente e intervinientes)',
      '3. Elaboración y ejecución del plan de acción experimental (control de variables, ensayo justo)',
      '4. Recojo y registro de datos cualitativos y cuantitativos en tablas y gráficos',
      '5. Análisis de datos, contrastación con teorías científicas y elaboración de conclusiones',
      '6. Evaluación del proceso, identificación de errores y comunicación de hallazgos',
    ],
    competencias: [
      {
        nombre: 'Indaga mediante métodos científicos para construir sus conocimientos',
        capacidades: [
          'Problematiza situaciones para hacer indagación',
          'Diseña estrategias para hacer indagación',
          'Genera y registra datos e información',
          'Analiza datos e información',
          'Evalúa y comunica el proceso y resultados de su indagación',
        ],
        estandarCicloVII: 'Indaga a partir de preguntas complejas y formula hipótesis fundamentadas científicamente; diseña planes experimentales controlando variables con rigor instrumental y sustenta conclusiones.',
      },
      {
        nombre: 'Explica el mundo físico basándose en conocimientos sobre los seres vivos, materia y energía, biodiversidad, Tierra y universo',
        capacidades: [
          'Comprende y usa conocimientos sobre los seres vivos, materia y energía, biodiversidad, Tierra y universo',
          'Evalúa las implicancias del saber y del quehacer científico y tecnológico',
        ],
        estandarCicloVII: 'Explica con base en evidencias científicas las relaciones cualitativas y cuantitativas de la estructura molecular, termodinámica, evolución biológica y el impacto de la biotecnología.',
      },
      {
        nombre: 'Diseña y construye soluciones tecnológicas para resolver problemas de su entorno',
        capacidades: [
          'Determina una alternativa de solución tecnológica',
          'Diseña la alternativa de solución tecnológica',
          'Implementa y valida la alternativa de solución tecnológica',
          'Evalúa y comunica el funcionamiento y los impactos de su alternativa de solución tecnológica',
        ],
        estandarCicloVII: 'Diseña y construye soluciones tecnológicas complejas justificando los requerimientos técnicos; dibuja a escala, programa o construye prototipos y mide su eficiencia e impacto socioambiental.',
      },
    ],
  },

  ciencias_sociales: {
    id: 'ciencias_sociales',
    nombre: 'Ciencias Sociales',
    nivel: 'secundaria',
    enfoque: 'Ciudadanía Activa, Pensamiento Histórico y Crítica de Fuentes',
    procesosDidacticos: [
      '1. Problematización a partir de una situación histórica, geográfica o económica controvertida',
      '2. Búsqueda, contraste y análisis crítico de fuentes primarias y secundarias',
      '3. Análisis multicausal, sincrónico y diacrónico de los hechos sociales',
      '4. Formulación de posturas fundamentadas y acciones de compromiso ciudadano',
    ],
    competencias: [
      {
        nombre: 'Construye interpretaciones históricas',
        capacidades: [
          'Interpreta críticamente fuentes diversas',
          'Comprende el tiempo histórico',
          'Elabora explicaciones sobre procesos históricos',
        ],
        estandarCicloVII: 'Construye explicaciones sobre procesos históricos del Perú y el mundo; contrasta fuentes primarias reconociendo la cosmovisión del autor y explica cambios y continuidades estructurales.',
      },
      {
        nombre: 'Gestiona responsablemente el espacio y el ambiente',
        capacidades: [
          'Comprende las relaciones entre los elementos naturales y sociales',
          'Maneja fuentes de información para comprender el espacio geográfico y el ambiente',
          'Genera acciones para conservar el ambiente local y global',
        ],
        estandarCicloVII: 'Evalúa problemáticas ambientales y territoriales (deforestación, huaicos, cambio climático) utilizando herramientas cartográficas y propone planes de gestión del riesgo de desastres.',
      },
      {
        nombre: 'Gestiona responsablemente los recursos económicos',
        capacidades: [
          'Comprende las relaciones entre los elementos del sistema económico y financiero',
          'Toma decisiones económicas y financieras',
        ],
        estandarCicloVII: 'Analiza el funcionamiento del mercado, la política tributaria y monetaria, y toma decisiones de consumo y ahorro responsable evaluando riesgos financieros.',
      },
    ],
  },

  dpcc: {
    id: 'dpcc',
    nombre: 'Desarrollo Personal, Ciudadanía y Cívica',
    nivel: 'secundaria',
    enfoque: 'Desarrollo Personal y Ciudadanía Activa basada en Derechos Humanos',
    procesosDidacticos: [
      '1. Vivencia y problematización de dilemas morales y asuntos públicos',
      '2. Diálogo reflexivo a partir de principios éticos, constitucionales e interculturales',
      '3. Deliberación democrática y transferencia a compromisos éticos personales y colectivos',
    ],
    competencias: [
      {
        nombre: 'Construye su identidad',
        capacidades: [
          'Se valora a sí mismo',
          'Autorregula sus emociones',
          'Reflexiona y argumenta éticamente',
          'Vive su sexualidad de manera integral y responsable de acuerdo a su etapa de desarrollo y madurez',
        ],
        estandarCicloVII: 'Expresa afirmación de su identidad reflexionando éticamente sobre sus actos; autorregula sus emociones en situaciones de presión social y asume una sexualidad responsable.',
      },
      {
        nombre: 'Convive y participa democráticamente en la búsqueda del bien común',
        capacidades: [
          'Interactúa con todas las personas',
          'Construye normas y asume acuerdos y leyes',
          'Maneja conflictos de manera constructiva',
          'Delibera sobre asuntos públicos',
          'Participa en acciones que promueven el bienestar común',
        ],
        estandarCicloVII: 'Delibera sobre asuntos públicos sustentándose en la Constitución y tratados de derechos humanos; rechaza toda forma de violencia o discriminación y promueve la justicia social.',
      },
    ],
  },

  ept: {
    id: 'ept',
    nombre: 'Educación para el Trabajo (EPT)',
    nivel: 'secundaria',
    enfoque: 'Pedagogía Emprendedora, Design Thinking y Triple Impacto',
    procesosDidacticos: [
      '1. Empatizar (inmersión activa en las necesidades y dolores de los usuarios de la comunidad)',
      '2. Definir (formulación del Punto de Vista POV y pregunta retadora "¿Cómo podríamos nosotros?")',
      '3. Idear (lluvia de ideas, técnicas SCAMPER y selección de la solución innovadora)',
      '4. Prototipar (construcción ágil de modelos de baja y media fidelidad tangibles o digitales)',
      '5. Evaluar / Testear (aplicación de la malla receptora de información con usuarios reales e iteración)',
    ],
    competencias: [
      {
        nombre: 'Gestiona proyectos de emprendimiento económico o social',
        capacidades: [
          'Crea propuestas de valor',
          'Aplica habilidades técnicas',
          'Trabaja cooperativamente para lograr objetivos y metas',
          'Evalúa los resultados del proyecto de emprendimiento',
        ],
        estandarCicloVII: 'Gestiona proyectos de emprendimiento diseñando propuestas de valor viables y sostenibles con Lean Canvas; lidera equipos ágiles y calcula costos de producción y punto de equilibrio.',
      },
    ],
  },

  primaria_integral: {
    id: 'primaria_integral',
    nombre: 'Primaria Integral y Multigrado',
    nivel: 'primaria',
    enfoque: 'Enfoque Lúdico, Vivencial y de Atención Simultánea y Diferenciada',
    procesosDidacticos: [
      '1. Situación vivencial motivadora o juego guiado',
      '2. Manipulación intensiva de material concreto (Base Diez, letras móviles, regletas)',
      '3. Representación pictórica y gráfica',
      '4. Simbolización formal y metacognición en asamblea de aula',
    ],
    competencias: [
      {
        nombre: 'Construye su identidad y convive democráticamente (Personal Social)',
        capacidades: ['Se valora a sí mismo', 'Autorregula sus emociones', 'Participa en acciones democráticas'],
      },
      {
        nombre: 'Lee y escribe diversos tipos de textos en su lengua materna (Comunicación)',
        capacidades: ['Obtiene información', 'Infiere e interpreta', 'Adecúa y organiza ideas'],
      },
      {
        nombre: 'Resuelve problemas de cantidad, regularidad y forma (Matemática)',
        capacidades: ['Traduce cantidades', 'Comunica comprensión', 'Usa estrategias con material concreto'],
      },
      {
        nombre: 'Indaga mediante métodos científicos (Ciencia y Tecnología)',
        capacidades: ['Problematiza', 'Diseña estrategias de observación', 'Registra datos sensoriales'],
      },
    ],
  },

  evaluacion_formativa: {
    id: 'evaluacion_formativa',
    nombre: 'Evaluación Formativa y Rúbricas (RVM 094-2020)',
    nivel: 'ambos',
    enfoque: 'Evaluación Formativa Centrada en el Aprendizaje y Retroalimentación Reflexiva',
    procesosDidacticos: [
      '1. Clarificar los propósitos y criterios de evaluación desde el inicio',
      '2. Recoger evidencias auténticas y contextualizadas de actuación',
      '3. Contrastar la evidencia con los descriptores de la rúbrica analítica (C, B, A, AD)',
      '4. Brindar retroalimentación reflexiva mediante la Escalera de Wilson (Clarificar, Valorar, Inquietudes, Sugerencias)',
    ],
    competencias: [
      {
        nombre: 'Evaluación para el Aprendizaje CNEB',
        capacidades: [
          'Formulación de criterios de evaluación precisados a partir del estándar',
          'Construcción de matrices de rúbricas analíticas con progresión cualitativa',
          'Mediación y retroalimentación formativa por descubrimiento',
        ],
      },
    ],
  },

  tutoria: {
    id: 'tutoria',
    nombre: 'Tutoría y Convivencia Escolar (TOE)',
    nivel: 'ambos',
    enfoque: 'Acompañamiento Socioafectivo, Preventivo y de Convivencia Democrática',
    procesosDidacticos: [
      '1. Presentación y sensibilización (dinámica lúdica o caso detonante)',
      '2. Desarrollo (análisis reflexivo en equipos y plenario respetuoso)',
      '3. Cierre (conclusiones fuerza y formulación de compromisos personales)',
    ],
    competencias: [
      {
        nombre: 'Acompañamiento Socioafectivo y Habilidades para la Vida',
        capacidades: [
          'Dimensión Personal: Autoestima, autorregulación emocional y proyecto de vida',
          'Dimensión Social: Convivencia escolar pacífica, prevención del acoso (SíseVe) y empatía',
          'Dimensión de los Aprendizajes: Gestión autónoma del tiempo y hábitos de estudio',
        ],
      },
    ],
  },

  arte_cultura: {
    id: 'arte_cultura',
    nombre: 'Arte y Cultura',
    nivel: 'ambos',
    enfoque: 'Posmoderno, Multicultural e Interdisciplinario de las Artes',
    procesosDidacticos: [
      '1. Reacción inmediata y exploración sensorial (contacto vivo con la obra o lenguaje artístico)',
      '2. Descripción e indagación (observación de elementos, técnica, composición y materiales)',
      '3. Análisis e interpretación (significado expresivo, intención estética y mensaje)',
      '4. Contextualización cultural (vínculo con la historia, comunidad y tradiciones)',
      '5. Creación / Expresión y reflexión crítica (producción artística propia y evaluación formativa)',
    ],
    competencias: [
      {
        nombre: 'Aprecia de manera crítica manifestaciones artístico-culturales',
        capacidades: [
          'Percibe manifestaciones artístico-culturales',
          'Contextualiza manifestaciones artístico-culturales',
          'Reflexiona creativa y críticamente sobre manifestaciones artístico-culturales',
        ],
        estandarCicloVI: 'Aprecia de manera crítica manifestaciones artístico-culturales describiendo características de los lenguajes del arte, investigando su función social y evaluando el uso de técnicas e intenciones.',
        estandarCicloVII: 'Aprecia de manera crítica manifestaciones artístico-culturales interpretando códigos culturales, cualidades estéticas y el rol transformador del arte en la sociedad.',
      },
      {
        nombre: 'Crea proyectos desde los lenguajes artísticos',
        capacidades: [
          'Explora y experimenta los lenguajes artísticos',
          'Aplica procesos creativos',
          'Evalúa y comunica sus procesos y proyectos',
        ],
        estandarCicloVI: 'Crea proyectos artísticos individuales o colaborativos investigando medios, materiales y técnicas de distintos lenguajes artísticos para comunicar ideas con intención clara.',
        estandarCicloVII: 'Crea proyectos artísticos que comunican de manera efectiva ideas o situaciones significativas, combinando lenguajes, materiales y procesos de planificación y evaluación reflexiva.',
      },
    ],
  },

  ingles: {
    id: 'ingles',
    nombre: 'Inglés como Lengua Extranjera',
    nivel: 'ambos',
    enfoque: 'Enfoque Comunicativo con Prácticas Sociales del Lenguaje',
    procesosDidacticos: [
      '1. Warm-up / Lead-in (activación de saberes previos y vocabulario en contexto)',
      '2. Presentation / Listening & Reading Input (exposición significativa en inglés)',
      '3. Controlled & Guided Practice (andamiaje comunicativo en pares)',
      '4. Communicative Production (Speaking / Writing auténtico en situación real)',
      '5. Feedback & Wrap-up (retroalimentación formativa y metacognición)',
    ],
    competencias: [
      {
        nombre: 'Se comunica oralmente en inglés como lengua extranjera',
        capacidades: [
          'Obtiene información de textos orales',
          'Infiere e interpreta información de textos orales',
          'Adecúa, organiza y desarrolla las ideas de forma coherente y cohesionada',
          'Utiliza recursos no verbales y paraverbales de forma estratégica',
          'Interactúa estratégicamente con distintos interlocutores',
          'Reflexiona y evalúa la forma, el contenido y el contexto del texto oral',
        ],
      },
      {
        nombre: 'Lee diversos tipos de textos escritos en inglés como lengua extranjera',
        capacidades: [
          'Obtiene información del texto escrito',
          'Infiere e interpreta información del texto escrito',
          'Reflexiona y evalúa la forma, el contenido y contexto del texto escrito',
        ],
      },
      {
        nombre: 'Escribe diversos tipos de textos en inglés como lengua extranjera',
        capacidades: [
          'Adecúa el texto a la situación comunicativa',
          'Organiza y desarrolla las ideas de forma coherente y cohesionada',
          'Utiliza convenciones del lenguaje escrito de forma pertinente',
          'Reflexiona y evalúa la forma, el contenido y contexto del texto escrito',
        ],
      },
    ],
  },

  educacion_fisica: {
    id: 'educacion_fisica',
    nombre: 'Educación Física',
    nivel: 'ambos',
    enfoque: 'Enfoque de la Corporeidad',
    procesosDidacticos: [
      '1. Activación corporal / Calentamiento (movilidad articular, juego motor y prevención de lesiones)',
      '2. Desarrollo de la acción motriz y juegos sociomotores (exploración, cooperación y reglas)',
      '3. Vuelta a la calma, higiene y reflexión sobre el cuidado de la salud',
    ],
    competencias: [
      {
        nombre: 'Se desenvuelve de manera autónoma a través de su motricidad',
        capacidades: ['Comprende su cuerpo', 'Se expresa corporalmente'],
      },
      {
        nombre: 'Asume una vida saludable',
        capacidades: [
          'Comprende las relaciones entre la actividad física, alimentación, postura e higiene personal y del ambiente, y la salud',
          'Incorpora prácticas que mejoran su calidad de vida',
        ],
      },
      {
        nombre: 'Interactúa a través de sus habilidades sociomotrices',
        capacidades: [
          'Se relaciona utilizando sus habilidades sociomotrices',
          'Crea y aplica estrategias y tácticas de juego',
        ],
      },
    ],
  },

  educacion_religiosa: {
    id: 'educacion_religiosa',
    nombre: 'Educación Religiosa',
    nivel: 'ambos',
    enfoque: 'Humanista Cristiano, Cristocéntrico y Comunitario',
    procesosDidacticos: [
      '1. Ver (situación de vida real, testimonio o problemática humana)',
      '2. Juzgar (iluminación bíblica, valores del Evangelio y discernimiento ético)',
      '3. Actuar (compromiso personal y solidario en familia y comunidad)',
      '4. Celebrar / Evaluar (oración o reflexión comunitaria y metacognición)',
    ],
    competencias: [
      {
        nombre: 'Construye su identidad como persona humana, amada por Dios, digna, libre y trascendente, comprendiendo la doctrina de su propia religión, abierto al diálogo con las que le son cercanas',
        capacidades: [
          'Conoce a Dios y asume su identidad religiosa y espiritual como persona digna, libre y trascendente',
          'Cultiva y valora las manifestaciones religiosas de su entorno argumentando su fe de manera comprensible y respetuosa',
        ],
      },
      {
        nombre: 'Asume la experiencia del encuentro personal y comunitario con Dios en su proyecto de vida en coherencia con su creencia religiosa',
        capacidades: [
          'Transforma su entorno desde el encuentro personal y comunitario con Dios y desde la fe que profesa',
          'Actúa coherentemente en razón de su fe según los principios de su conciencia moral en situaciones concretas de la vida',
        ],
      },
    ],
  },

  educacion_inicial: {
    id: 'educacion_inicial',
    nombre: 'Educación Inicial (Ciclos I y II — 3, 4 y 5 años)',
    nivel: 'primaria',
    enfoque: 'Juego Libre, Exploración Activa, Respeto al Niño como Sujeto de Derechos y Desarrollo Integral',
    procesosDidacticos: [
      '1. Asamblea / Inicio (acuerdos, canción motivadora y rescate de saberes previos)',
      '2. Juego, exploración y vivenciación corporal con material concreto',
      '3. Representación gráfica o plástica (dibujo, modelado, juego simbólico)',
      '4. Socialización y metacognición amigable (¿Qué hicimos hoy? ¿Cómo nos sentimos?)',
    ],
    competencias: [
      {
        nombre: 'Construye su identidad',
        capacidades: ['Se valora a sí mismo', 'Autorregula sus emociones'],
      },
      {
        nombre: 'Se desenvuelve de manera autónoma a través de su motricidad',
        capacidades: ['Comprende su cuerpo', 'Se expresa corporalmente'],
      },
      {
        nombre: 'Se comunica oralmente en su lengua materna',
        capacidades: [
          'Obtiene información del texto oral',
          'Infiere e interpreta información del texto oral',
          'Interactúa estratégicamente con distintos interlocutores',
        ],
      },
      {
        nombre: 'Resuelve problemas de cantidad',
        capacidades: [
          'Traduce cantidades a expresiones numéricas',
          'Comunica su comprensión sobre los números y las operaciones',
          'Usa estrategias y procedimientos de estimación y cálculo',
        ],
      },
      {
        nombre: 'Indaga mediante métodos científicos para construir sus conocimientos',
        capacidades: [
          'Problematiza situaciones para hacer indagación',
          'Diseña estrategias para hacer indagación',
          'Genera y registra datos o información',
        ],
      },
    ],
  },

  competencias_transversales: {
    id: 'competencias_transversales',
    nombre: 'Competencias Transversales CNEB (TIC y Autonomía)',
    nivel: 'ambos',
    enfoque: 'Ciudadanía Digital y Aprendizaje Autónomo',
    procesosDidacticos: [
      '1. Planificación autónoma de metas de aprendizaje',
      '2. Uso ético, seguro y productivo de entornos virtuales (TIC)',
      '3. Monitoreo, ajuste y metacognición del propio desempeño',
    ],
    competencias: [
      {
        nombre: 'Se desenvuelve en entornos virtuales generados por las TIC',
        capacidades: [
          'Personaliza entornos virtuales',
          'Gestiona información del entorno virtual',
          'Interactúa en entornos virtuales',
          'Crea objetos virtuales en diversos formatos',
        ],
      },
      {
        nombre: 'Gestiona su aprendizaje de manera autónoma',
        capacidades: [
          'Define metas de aprendizaje',
          'Organiza acciones estratégicas para alcanzar sus metas de aprendizaje',
          'Monitorea y ajusta su desempeño durante el proceso de aprendizaje',
        ],
      },
    ],
  },
};
