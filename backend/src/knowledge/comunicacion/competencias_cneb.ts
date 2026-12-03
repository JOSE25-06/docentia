/**
 * Competencias Oficiales de Comunicación — CNEB (MINEDU · Perú)
 * Ciclos VI y VII (Secundaria) y Ciclos III, IV y V (Primaria)
 */

export interface CompetenciaComunicacion {
  id: string;
  nombre: string;
  capacidades: string[];
  descripcionEnfoque: string;
  estandarCicloVII: string;
}

export const COMPETENCIAS_COMUNICACION_CNEB: CompetenciaComunicacion[] = [
  {
    id: 'oral',
    nombre: 'Se comunica oralmente en su lengua materna',
    capacidades: [
      'Obtiene información del texto oral.',
      'Infiere e interpreta información del texto oral.',
      'Adecúa, organiza y desarrolla las ideas de forma coherente y cohesionada.',
      'Utiliza recursos no verbales y paraverbales de forma estratégica.',
      'Interactúa estratégicamente con distintos interlocutores.',
      'Reflexiona y evalúa la forma, el contenido y contexto del texto oral.',
    ],
    descripcionEnfoque: 'Uso reflexivo de la oralidad en debates, asambleas, ponencias y entrevistas para construir consensos y argumentar posturas.',
    estandarCicloVII: 'Se comunica oralmente mediante diversos tipos de textos; infiere el tema, propósito, hechos y conclusiones a partir de información explícita e implícita, e interpreta la intención del interlocutor en discursos que contienen ironías y sesgos.',
  },
  {
    id: 'lectura',
    nombre: 'Lee diversos tipos de textos escritos en su lengua materna',
    capacidades: [
      'Obtiene información del texto escrito.',
      'Infiere e interpreta información del texto.',
      'Reflexiona y evalúa la forma, el contenido y contexto del texto.',
    ],
    descripcionEnfoque: 'Lectura crítica e intertextual: contraste de posturas, identificación de sesgos, falacias y presuposiciones en textos continuos y discontinuos.',
    estandarCicloVII: 'Lee críticamente diversos tipos de textos complejos con vocabulario especializado. Integra información contrapuesta en distintas partes del texto. Evalúa la eficacia de los recursos estilísticos y la validez de los argumentos.',
  },
  {
    id: 'escritura',
    nombre: 'Escribe diversos tipos de textos en su lengua materna',
    capacidades: [
      'Adecúa el texto a la situación comunicativa.',
      'Organiza y desarrolla las ideas de forma coherente y cohesionada.',
      'Utiliza convenciones del lenguaje escrito de forma pertinente.',
      'Reflexiona y evalúa la forma, el contenido y contexto del texto escrito.',
    ],
    descripcionEnfoque: 'Producción textual como proceso recursivo (planificación, textualización, revisión) para publicar ensayos, cartas abiertas, artículos de opinión y manifiestos.',
    estandarCicloVII: 'Escribe diversos tipos de textos de forma reflexiva. Adecúa su texto al destinatario, registro formal y propósito. Desarrolla sus ideas en torno a un tema evitando contradicciones, digresiones o vacíos de información. Emplea conectores y referentes con precisión.',
  },
];

