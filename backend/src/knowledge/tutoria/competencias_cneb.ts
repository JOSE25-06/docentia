/**
 * Dimensiones y Líneas de Acción de la Tutoría y Orientación Educativa (TOE)
 * R.M. N° 212-2020-MINEDU / D.S. N° 004-2018-MINEDU (Convivencia Escolar)
 */

export interface DimensionTutoria {
  id: string;
  nombre: string;
  descripcion: string;
  ejesTematicos: string[];
}

export const DIMENSIONES_TUTORIA_CNEB: DimensionTutoria[] = [
  {
    id: 'personal',
    nombre: 'Dimensión Personal',
    descripcion: 'Fortalecimiento de la identidad, autoestima, autorregulación emocional, proyecto de vida y valores éticos.',
    ejesTematicos: ['Autoconcepto y autoestima', 'Manejo del estrés y la ansiedad', 'Toma de decisiones responsable', 'Sexualidad integral y afectividad'],
  },
  {
    id: 'social',
    nombre: 'Dimensión Social',
    descripcion: 'Desarrollo de habilidades interpersonales, prevención de la violencia escolar (bullying/ciberacoso), equidad de género y ciudadanía.',
    ejesTematicos: ['Convivencia democrática e inclusiva', 'Prevención del bullying y protocolos SíseVe', 'Prevención del consumo de drogas', 'Liderazgo y participación estudiantil (Municipio Escolar)'],
  },
  {
    id: 'aprendizajes',
    nombre: 'Dimensión de los Aprendizajes',
    descripcion: 'Orientación en hábitos de estudio, estilos de aprendizaje, autorregulación del tiempo y orientación vocacional.',
    ejesTematicos: ['Técnicas y hábitos de estudio', 'Metacognición y superación de dificultades académicas', 'Orientación vocacional y profesional'],
  },
];

