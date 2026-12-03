/**
 * Competencia Oficial de Educación para el Trabajo (EPT) — CNEB (MINEDU · Perú)
 */

export interface CompetenciaEPT {
  id: string;
  nombre: string;
  capacidades: string[];
  enfoque: string;
  estandarCicloVII: string;
}

export const COMPETENCIA_EPT_CNEB: CompetenciaEPT = {
  id: 'emprendimiento',
  nombre: 'Gestiona proyectos de emprendimiento económico o social',
  capacidades: [
    'Crea propuestas de valor.',
    'Aplica habilidades técnicas.',
    'Trabaja cooperativamente para lograr objetivos y metas.',
    'Evalúa los resultados del proyecto de emprendimiento.',
  ],
  enfoque: 'Pedagogía Emprendedora: Design Thinking, Lean Canvas escolar, prototipado ágil, modelos de negocio social y triple impacto (económico, social y ambiental).',
  estandarCicloVII: 'Gestiona proyectos de emprendimiento económico o social cuando integra activamente información sobre una necesidad o problema de su comunidad. Diseña alternativas de propuesta de valor sostenibles y viables. Emplea habilidades técnicas pertinentes, organiza equipos ágiles y evalúa el impacto financiero y socioambiental.',
};

