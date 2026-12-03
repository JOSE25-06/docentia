/**
 * Competencias Oficiales de Ciencia y Tecnología — CNEB (MINEDU · Perú)
 */

export interface CompetenciaCiencia {
  id: string;
  nombre: string;
  capacidades: string[];
  enfoque: string;
  estandarCicloVII: string;
}

export const COMPETENCIAS_CIENCIA_CNEB: CompetenciaCiencia[] = [
  {
    id: 'indaga',
    nombre: 'Indaga mediante métodos científicos para construir sus conocimientos',
    capacidades: [
      'Problematiza situaciones para hacer indagación.',
      'Diseña estrategias para hacer indagación.',
      'Genera y registra datos e información.',
      'Analiza datos e información.',
      'Evalúa y comunica el proceso y resultados de su indagación.',
    ],
    enfoque: 'Indagación científica experimental: formulación de preguntas investigables, hipótesis causales, control de variables y conclusiones validadas empíricamente.',
    estandarCicloVII: 'Indaga a partir de preguntas y plantea hipótesis con base en conocimientos científicos. Diseña un plan de recojo de datos cualitativos o cuantitativos controlando variables. Analiza tendencias, contrasta con su hipótesis y emite conclusiones sustentadas.',
  },
  {
    id: 'explica',
    nombre: 'Explica el mundo físico basándose en conocimientos sobre los seres vivos, materia y energía, biodiversidad, Tierra y universo',
    capacidades: [
      'Comprende y usa conocimientos sobre los seres vivos, materia y energía, biodiversidad, Tierra y universo.',
      'Evalúa las implicancias del saber y del quehacer científico y tecnológico.',
    ],
    enfoque: 'Alfabetización científica y pensamiento crítico frente a dilemas sociocientíficos (transgénicos, energía nuclear, cambio climático).',
    estandarCicloVII: 'Explica, con base en evidencias con respaldo científico, las relaciones cualitativas y las cuantificables entre: la estructura microscópica de un material y su reactividad, los mecanismos de regulación celular y la homeostasis, o el impacto del desarrollo tecnológico en la sociedad.',
  },
  {
    id: 'disena',
    nombre: 'Diseña y construye soluciones tecnológicas para resolver problemas de su entorno',
    capacidades: [
      'Determina una alternativa de solución tecnológica.',
      'Diseña la alternativa de solución tecnológica.',
      'Implementa y valida la alternativa de solución tecnológica.',
      'Evalúa y comunica el funcionamiento y los impactos de su alternativa de solución tecnológica.',
    ],
    enfoque: 'Ingeniería y diseño tecnológico escolar: prototipado, selección de materiales sostenibles, pruebas de eficiencia y análisis de impacto ambiental.',
    estandarCicloVII: 'Diseña y construye soluciones tecnológicas al justificar el alcance del problema tecnológico, determinar los requerimientos y diseñar la alternativa con dibujos a escala. Construye el prototipo, detecta fallas y evalúa su impacto en el ecosistema.',
  },
];

