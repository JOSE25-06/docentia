/**
 * Competencias Oficiales de Ciencias Sociales y DPCC — CNEB (MINEDU · Perú)
 */

export interface CompetenciaCCSS {
  id: string;
  area: 'CIENCIAS SOCIALES' | 'DPCC';
  nombre: string;
  capacidades: string[];
  enfoque: string;
}

export const COMPETENCIAS_CCSS_CNEB: CompetenciaCCSS[] = [
  {
    id: 'historia',
    area: 'CIENCIAS SOCIALES',
    nombre: 'Construye interpretaciones históricas',
    capacidades: [
      'Interpreta críticamente fuentes diversas.',
      'Comprende el tiempo histórico.',
      'Elabora explicaciones sobre procesos históricos.',
    ],
    enfoque: 'Pensamiento histórico: contraste de testimonios primarios y secundarios, multicausalidad, simultaneidad, cambios y continuidades.',
  },
  {
    id: 'espacio_ambiente',
    area: 'CIENCIAS SOCIALES',
    nombre: 'Gestiona responsablemente el espacio y el ambiente',
    capacidades: [
      'Comprende las relaciones entre los elementos naturales y sociales.',
      'Maneja fuentes de información para comprender el espacio geográfico y el ambiente.',
      'Genera acciones para conservar el ambiente local y global.',
    ],
    enfoque: 'Gestión del riesgo de desastres, ordenamiento territorial, cambio climático y desarrollo sostenible.',
  },
  {
    id: 'economia',
    area: 'CIENCIAS SOCIALES',
    nombre: 'Gestiona responsablemente los recursos económicos',
    capacidades: [
      'Comprende las relaciones entre los elementos del sistema económico y financiero.',
      'Toma decisiones económicas y financieras.',
    ],
    enfoque: 'Educación financiera: presupuesto familiar, consumo responsable, ahorro, inversión y derechos del consumidor.',
  },
  {
    id: 'identidad',
    area: 'DPCC',
    nombre: 'Construye su identidad',
    capacidades: [
      'Se valora a sí mismo.',
      'Autorregula sus emociones.',
      'Reflexiona y argumenta éticamente.',
      'Vive su sexualidad de manera integral y responsable de acuerdo a su etapa de desarrollo y madurez.',
    ],
    enfoque: 'Desarrollo personal, ética cívica, autoconcepto, autoestima y sentido de pertenencia intercultural.',
  },
  {
    id: 'convivencia',
    area: 'DPCC',
    nombre: 'Convive y participa democráticamente en la búsqueda del bien común',
    capacidades: [
      'Interactúa con todas las personas.',
      'Construye normas y asume acuerdos y leyes.',
      'Maneja conflictos de manera constructiva.',
      'Delibera sobre asuntos públicos.',
      'Participa en acciones que promueven el bienestar común.',
    ],
    enfoque: 'Ciudadanía activa, deliberación fundamentada, cultura de paz y mecanismos de participación democrática.',
  },
];

