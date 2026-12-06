/**
 * Corpus Normativo y Legal de la Educación Peruana (MINEDU / Estado Peruano)
 *
 * Fuente verificada para el motor RAG híbrido de SKULL / Docentia.
 * Garantiza que toda planificación, sesión, evaluación, tutoría y orientación
 * docente cumpla estrictamente con la legislación educativa vigente en el Perú.
 */

export interface NormativeEntry {
  id: string;
  sourceCode: string;
  section: string;
  articles: string;
  keywords: string[];
  content: string;
}

export const PERU_EDUCATION_NORMATIVE_CORPUS: NormativeEntry[] = [
  {
    id: 'norm-ley-28044',
    sourceCode: 'Ley N° 28044 — Ley General de Educación',
    section: 'Principios, Fines y Estructura del Sistema Educativo Peruano',
    articles: 'Arts. 8, 9, 36, 56',
    keywords: [
      'ley general educacion', '28044', 'principios', 'fines', 'ebr', 'equidad',
      'inclusion', 'interculturalidad', 'calidad', 'etica', 'democracia', 'rol docente',
    ],
    content: [
      'Ley N° 28044 (Ley General de Educación):',
      '- Principios (Art. 8): Ética, equidad, inclusión, calidad, democracia, interculturalidad, conciencia ambiental, creatividad e innovación.',
      '- Fines (Art. 9): Formar personas capaces de lograr su realización ética, intelectual, artística, cultural, afectiva, física, espiritual y religiosa, promoviendo la formación ciudadana y el desarrollo sostenible.',
      '- Educación Básica Regular (Art. 36): Comprende los niveles Inicial, Primaria y Secundaria, organizados en ciclos I al VII.',
      '- El Profesor (Art. 56): Es agente fundamental del proceso educativo; planifica, desarrolla y evalúa actividades que aseguren el logro del aprendizaje, con respeto irrestricto a los derechos del estudiante.',
    ].join('\n'),
  },
  {
    id: 'norm-cneb-281-2016',
    sourceCode: 'R.M. N° 281-2016-MINEDU y R.M. N° 159-2017-MINEDU — CNEB',
    section: 'Currículo Nacional de la Educación Básica (Enfoque por Competencias)',
    articles: 'Perfil de Egreso, 7 Enfoques Transversales, Ciclos I-VII',
    keywords: [
      'cneb', 'curriculo nacional', '281-2016', '159-2017', 'competencias',
      'capacidades', 'estandares', 'desempenos', 'enfoque por competencias', 'perfil egreso',
    ],
    content: [
      'Currículo Nacional de la Educación Básica (CNEB — R.M. N° 281-2016-MINEDU):',
      '- Enfoque por Competencias: Facultad de combinar un conjunto de capacidades a fin de lograr un propósito específico en una situación determinada, actuando de manera pertinente y con sentido ético.',
      '- Definiciones clave: (1) Competencias, (2) Capacidades (recursos: conocimientos, habilidades y actitudes), (3) Estándares de aprendizaje (descripciones holísticas por ciclo), (4) Desempeños (descripciones específicas observables por grado).',
      '- Los 7 Enfoques Transversales: De Derechos, Inclusivo o de Atención a la Diversidad, Intercultural, Igualdad de Género, Ambiental, Orientación al Bien Común, y Búsqueda de la Excelencia.',
      '- Prohibición pedagógica: No se planifica ni evalúa por contenidos aislados memorísticos; siempre se articulan competencias, capacidades y desempeños contextualizados.',
    ].join('\n'),
  },
  {
    id: 'norm-rvm-094-2020',
    sourceCode: 'R.V.M. N° 094-2020-MINEDU — Evaluación Formativa',
    section: 'Norma que regula la Evaluación de las Competencias de los Estudiantes de la EBR',
    articles: 'Escala AD/A/B/C, Retroalimentación Formativa, Criterios y Evidencias',
    keywords: [
      '094-2020', 'rvm 094', 'evaluacion formativa', 'escala calificacion', 'ad', 'rubrica',
      'lista de cotejo', 'retroalimentacion', 'criterios evaluacion', 'evidencia', 'promocion',
    ],
    content: [
      'R.V.M. N° 094-2020-MINEDU (Evaluación Formativa de Competencias):',
      '- Escala de calificación literal en EBR: AD (Logro destacado), A (Logro esperado), B (En proceso), C (En inicio). No usar escalas vigesimales (0-20) para calificar competencias.',
      '- Criterios de evaluación: Se formulan a partir de los estándares y desempeños del grado, comunicándose explícitamente al estudiante desde el inicio de la sesión o experiencia.',
      '- Evidencias de aprendizaje: Producciones o actuaciones tangibles que permiten valorar el nivel de desarrollo de la competencia mediante instrumentos pertinentes (rúbrica analítica/holística, lista de cotejo, guía de observación).',
      '- Retroalimentación formativa: Descriptiva y oportuna (devolución reflexiva sobre logros, brechas y pasos de mejora), nunca punitiva ni reducida a una calificación numérica.',
    ].join('\n'),
  },
  {
    id: 'norm-ley-29944-mbdd',
    sourceCode: 'Ley N° 29944 y R.M. N° 0547-2012-ED — Reforma Magisterial y MBDD',
    section: 'Marco de Buen Desempeño Docente y Deberes del Profesor',
    articles: 'Dominios 1-4 MBDD, Art. 40 Ley 29944',
    keywords: [
      '29944', 'reforma magisterial', 'mbdd', 'buen desempeno docente', '0547-2012',
      'deberes docente', 'planificacion', 'etica docente', '004-2013',
    ],
    content: [
      'Ley de Reforma Magisterial (N° 29944, D.S. N° 004-2013-ED) y Marco de Buen Desempeño Docente (R.M. N° 0547-2012-ED):',
      '- Dominio 1 (Preparación para el aprendizaje): Conocimiento del estudiante, planificación curricular contextualizada, selección de estrategias y diseño de evaluación.',
      '- Dominio 2 (Enseñanza para el aprendizaje): Clima propicio, conducción de procesos pedagógicos y didácticos, evaluación permanente y retroalimentación.',
      '- Deberes docentes (Art. 40 Ley 29944): Respetar los derechos de los estudiantes y padres de familia; orientar con equidad, sin discriminación ni trato humillante; cumplir con eficacia la planificación y evaluación.',
    ].join('\n'),
  },
  {
    id: 'norm-ds-004-2018-convivencia',
    sourceCode: 'D.S. N° 004-2018-MINEDU y Ley N° 30403 — Convivencia Escolar',
    section: 'Gestión de la Convivencia Escolar y Prevención de la Violencia',
    articles: 'Protocolos SíseVe, Prohibición de Castigo Físico y Humillante',
    keywords: [
      '004-2018', 'convivencia escolar', 'bullying', 'acoso escolar', 'siseve', 'violencia',
      '30403', 'castigo fisico', 'disciplina positiva', 'acuerdos convivencia',
    ],
    content: [
      'D.S. N° 004-2018-MINEDU (Convivencia Escolar) y Ley N° 30403:',
      '- Disciplina con enfoque de derechos: Queda prohibido todo castigo físico o trato humillante contra niñas, niños y adolescentes en el ámbito escolar.',
      '- Normas de convivencia del aula: Se construyen de forma participativa, en positivo y con medidas reparadoras formativas (nunca punitivas ni excluyentes).',
      '- Atención frente a violencia escolar: Activar los Protocolos de Atención del portal SíseVe, priorizando la protección integral de la víctima, confidencialidad y derivación oportuna a DEMUNA / CEM / Fiscalía según corresponda.',
    ].join('\n'),
  },
  {
    id: 'norm-inclusion-dua-29973',
    sourceCode: 'Ley N° 29973, D.S. N° 007-2021-MINEDU y R.V.M. N° 045-2022-MINEDU — Inclusión y DUA',
    section: 'Educación Inclusiva, Diseño Universal para el Aprendizaje (DUA) y Ajustes Razonables',
    articles: 'DUA, PEP, NEE, Ajustes Razonables',
    keywords: [
      'inclusion', 'dua', 'diseno universal', 'nee', 'necesidades educativas especiales',
      'discapacidad', '29973', '007-2021', '045-2022', 'ajustes razonables', 'pep', 'saanee',
    ],
    content: [
      'Educación Inclusiva y Diseño Universal para el Aprendizaje (Ley N° 29973, D.S. N° 007-2021-MINEDU, R.V.M. N° 045-2022-MINEDU):',
      '- Principio DUA: Ofrecer múltiples formas de representación (visual, auditiva, concreta), múltiples formas de acción y expresión, y múltiples formas de implicación/motivación desde el diseño inicial de la sesión.',
      '- Ajustes razonables y PEP: Para estudiantes con discapacidad o NEE asociadas o no a discapacidad, precisar apoyos, tiempos, formatos accesibles y criterios adaptados sin rebajar la expectativa de derecho a aprender.',
      '- Apoyo SAANEE: Articular con el Servicio de Apoyo y Asesoramiento para la Atención de las Necesidades Educativas Especiales cuando corresponda.',
    ].join('\n'),
  },
  {
    id: 'norm-rvm-212-2020-toe',
    sourceCode: 'R.V.M. N° 212-2020-MINEDU — Tutoría y Orientación Educativa (TOE)',
    section: 'Lineamientos de Tutoría y Orientación Educativa para la Educación Básica',
    articles: 'Dimensiones Personal, Social y de los Aprendizajes',
    keywords: [
      '212-2020', 'tutoria', 'toe', 'orientacion educativa', 'socioemocional',
      'tutoria grupal', 'tutoria individual', 'familias', 'proyecto de vida',
    ],
    content: [
      'R.V.M. N° 212-2020-MINEDU (Tutoría y Orientación Educativa — TOE):',
      '- Dimensiones de la TOE: (1) Dimensión personal (autoconocimiento, autorregulación emocional, proyecto de vida), (2) Dimensión social (convivencia democrática, empatía, prevención de riesgos), (3) Dimensión de los aprendizajes (hábitos y metacognición).',
      '- Modalidades: Tutoría grupal (hora de tutoría), tutoría individual (acompañamiento personalizado), espacios de participación estudiantil y orientación a las familias.',
      '- Enfoque: Preventivo, formativo, inclusivo e intercultural; prohíbe diagnósticos clínicos por parte del docente (derivar casos especializados).',
    ].join('\n'),
  },
  {
    id: 'norm-planificacion-587-556',
    sourceCode: 'R.M. N° 587-2023-MINEDU, R.M. N° 556-2024-MINEDU y R.M. N° 474-2022-MINEDU',
    section: 'Lineamientos para la Prestación del Servicio Educativo y Planificación Escolar',
    articles: 'Planificación Anual, Unidades/Proyectos de Aprendizaje, Sesiones',
    keywords: [
      '587-2023', '556-2024', '474-2022', 'planificacion anual', 'unidad aprendizaje',
      'proyecto aprendizaje', 'experiencia aprendizaje', 'eda', 'sesion aprendizaje', 'calendarizacion',
    ],
    content: [
      'Lineamientos de Planificación y Prestación del Servicio Educativo EBR (R.M. N° 474-2022-MINEDU, R.M. N° 587-2023-MINEDU, R.M. N° 556-2024-MINEDU):',
      '- Niveles de planificación curricular: Planificación Anual, Unidades Didácticas (Unidades de Aprendizaje o Proyectos de Aprendizaje / Experiencias de Aprendizaje) y Sesiones de Aprendizaje.',
      '- Toda sesión debe guardar coherencia vertical y horizontal: Situación significativa → Propósito → Competencia/Capacidades/Desempeño precisado → Secuencia didáctica (Inicio, Proceso, Cierre) → Criterios, evidencia e instrumento de evaluación.',
      '- Gestión centrada en el bienestar socioemocional, continuidad educativa y uso pedagógico de los recursos del entorno.',
    ].join('\n'),
  },
  {
    id: 'norm-eib-rural-519-062',
    sourceCode: 'R.M. N° 519-2018-MINEDU, R.V.M. N° 062-2021-MINEDU y R.V.M. N° 193-2020-MINEDU',
    section: 'Educación Intercultural Bilingüe (EIB) y Modelos de Servicio Educativo Rural (MSE)',
    articles: 'MSE Rural, CRFA, Secundaria Tutorial, Multigrado y Calendario Comunal',
    keywords: [
      'eib', 'rural', 'mse rural', 'multigrado', 'crfa', 'alternancia', 'tutorial',
      'calendario comunal', 'intercultural', '519-2018', '062-2021', '193-2020',
    ],
    content: [
      'Normativa EIB y MSE Rural (R.M. N° 519-2018-MINEDU, R.V.M. N° 062-2021-MINEDU, R.V.M. N° 193-2020-MINEDU):',
      '- Contextualización territorial: Articular situaciones significativas al calendario comunal, actividades productivas, saberes locales y lengua originaria/castellano según escenario lingüístico.',
      '- Aulas multigrado y MSE Rural (CRFA, Secundaria Tutorial, Residencia): Diseñar actividades diferenciadas por ciclo/grado con atención simultánea y diferenciada.',
    ].join('\n'),
  },
  {
    id: 'norm-etica-datos-27815-29733',
    sourceCode: 'Ley N° 27815 (Ética Pública) y Ley N° 29733 (Protección de Datos Personales)',
    section: 'Integridad Docente y Protección de Datos de Estudiantes Menores de Edad',
    articles: 'Confidencialidad, Anonimización de Menores, Probidad',
    keywords: [
      '27815', '29733', 'proteccion datos', 'privacidad', 'menores', 'dni', 'etica publica',
      'confidencialidad', 'datos personales', 'informe psicopedagogico',
    ],
    content: [
      'Ley N° 27815 (Código de Ética de la Función Pública) y Ley N° 29733 (Protección de Datos Personales):',
      '- Protección de menores: Nunca solicitar ni exponer datos personales sensibles reales de estudiantes (DNI, dirección, diagnósticos médicos privados, casos de violencia) en ejemplos públicos o fichas abiertas; usar nombres ficticios o iniciales en modelos.',
      '- Integridad pedagógica: Respetar autoría, veracidad normativa y neutralidad institucional en toda documentación oficial dirigida a UGEL o Dirección.',
    ].join('\n'),
  },
];
