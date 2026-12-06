/**
 * Pedagogical Grounding Engine — SKULL AI
 *
 * Motor de fundamentación curricular y pedagógica oficial para docentes del Perú.
 * Basado en el Currículo Nacional de la Educación Básica (CNEB - MINEDU)
 * y la R.V.M. N° 094-2020-MINEDU (Evaluación Formativa).
 */

import { MINEDU_CURRICULUM, AreaCurricularInfo, ENFOQUES_TRANSVERSALES_CNEB } from '../prompts/mineduCurriculum';
import { PREBUILT_CURRICULUM_CLASSES, SeedClass } from '../data/curriculumSeed';
import { getAgentKnowledgeMemory } from '../knowledge';

const AGENT_TO_AREA: Record<string, string> = {
  mateo: 'matematica',
  mateo_matematica: 'matematica',
  matematica: 'matematica',
  carmen: 'comunicacion',
  carmen_comunicacion: 'comunicacion',
  comunicacion: 'comunicacion',
  diego: 'ciencia_tecnologia',
  diego_cyt: 'ciencia_tecnologia',
  ciencia_tecnologia: 'ciencia_tecnologia',
  cyt: 'ciencia_tecnologia',
  rosa: 'ciencias_sociales',
  rosa_sociales: 'ciencias_sociales',
  ciencias_sociales: 'ciencias_sociales',
  sociales: 'ciencias_sociales',
  dpcc: 'dpcc',
  arte: 'arte_cultura',
  arte_cultura: 'arte_cultura',
  carlos: 'ept',
  carlos_ept: 'ept',
  ept: 'ept',
  lucia: 'primaria_integral',
  lucia_primaria: 'primaria_integral',
  primaria: 'primaria_integral',
  primaria_integral: 'primaria_integral',
  patricia: 'evaluacion_formativa',
  patricia_evaluacion: 'evaluacion_formativa',
  evaluacion: 'evaluacion_formativa',
  evaluacion_formativa: 'evaluacion_formativa',
  andres: 'tutoria',
  andres_tutoria: 'tutoria',
  tutoria: 'tutoria',
};

export interface PedagogicalCompendiumItem {
  code: string;
  area: string;
  grade: string;
  title: string;
  competence: string;
}

export function getPedagogicalGrounding(agentId: string, query: string, gradeContext?: string): string {
  if (!query || query.trim().length < 5) return '';

  const q = query.toLowerCase();
  const normKey = (agentId || '').toLowerCase().trim();
  let areaKey = AGENT_TO_AREA[normKey] || 'matematica';
  if (/\barte\s+y\s+cultura\b|\barte\b/i.test(q) && MINEDU_CURRICULUM.arte_cultura) {
    areaKey = 'arte_cultura';
  } else if (/\bingl[eé]s\b|\benglish\b/i.test(q) && MINEDU_CURRICULUM.ingles) {
    areaKey = 'ingles';
  } else if (/\beducaci[oó]n\s+f[ií]sica\b|\bmotricidad\b|\bed\.?\s*f[ií]sica\b/i.test(q) && MINEDU_CURRICULUM.educacion_fisica) {
    areaKey = 'educacion_fisica';
  } else if (/\beducaci[oó]n\s+religiosa\b|\breligi[oó]n\b/i.test(q) && MINEDU_CURRICULUM.educacion_religiosa) {
    areaKey = 'educacion_religiosa';
  } else if (/\beducaci[oó]n\s+inicial\b|\b[345]\s*a[ñn]os\b|\bciclo\s*(?:i|ii)\b/i.test(q) && MINEDU_CURRICULUM.educacion_inicial) {
    areaKey = 'educacion_inicial';
  }
  const areaInfo: AreaCurricularInfo | undefined = MINEDU_CURRICULUM[areaKey];

  // Detección automática del grado y nivel a partir del aula activa o del query
  let effectiveGrade = gradeContext || '';
  if (!effectiveGrade) {
    const gradeMatch = q.match(/\b([1-6])(?:°|º)?(?:\s*(?:grado|de\s*primaria|de\s*secundaria|sec|prim))?\b/);
    if (gradeMatch) {
      const num = gradeMatch[1];
      const isSec = q.includes('sec') || q.includes('secundaria');
      const isPrim = q.includes('prim') || q.includes('primaria');
      effectiveGrade = `${num}° ${isSec ? 'Secundaria' : (isPrim ? 'Primaria' : '')}`.trim();
    }
  }

  const matchedClasses: SeedClass[] = PREBUILT_CURRICULUM_CLASSES.filter((c) => {
    if (c.area === areaKey) return true;
    if (q.includes(c.grade) || q.includes(c.level)) return true;
    return false;
  }).slice(0, 2);

  const lines: string[] = [];
  lines.push('════════════════════════════════════════════════════════════════');
  lines.push('FUNDAMENTACIÓN PEDAGÓGICA Y CURRICULAR CNEB (MINEDU - PERÚ)');
  lines.push('════════════════════════════════════════════════════════════════');

  if (areaInfo) {
    lines.push(`ÁREA CURRICULAR: ${areaInfo.nombre.toUpperCase()}`);
    if (areaInfo.enfoque) {
      lines.push(`ENFOQUE DEL ÁREA: ${areaInfo.enfoque}`);
    }
    lines.push('PROCESOS DIDÁCTICOS DEL ÁREA:');
    areaInfo.procesosDidacticos.forEach((p) => lines.push(`  • ${p}`));
    lines.push('');
    lines.push('COMPETENCIAS Y CAPACIDADES PRIORIZADAS:');
    areaInfo.competencias.forEach((comp) => {
      lines.push(`  - Competencia: "${comp.nombre}"`);
      lines.push(`    Capacidades: ${comp.capacidades.join('; ')}`);
    });
  }

  if (matchedClasses.length > 0) {
    lines.push('');
    lines.push('REFERENCIA DE PLANIFICACIÓN MODELO:');
    matchedClasses.forEach((mc) => {
      lines.push(`  [${mc.code}] ${mc.sessionTitle} (${mc.level.toUpperCase()} - ${mc.grade})`);
      lines.push(`  - Competencia: ${mc.competence}`);
      lines.push(`  - Criterio de Evaluación: ${mc.evaluationCriteria}`);
      lines.push(`  - Instrumento: ${mc.evaluationInstrument}`);
    });
  }

  const agentMemory = getAgentKnowledgeMemory(agentId, { grade: effectiveGrade });
  if (agentMemory) {
    lines.push('');
    lines.push(agentMemory);
  }

  const matchedEnfoques = ENFOQUES_TRANSVERSALES_CNEB.filter((e) =>
    q.includes(e.nombre.toLowerCase().replace('enfoque ', '')) ||
    e.valores.some(v => q.includes(v.toLowerCase()))
  );
  if (matchedEnfoques.length > 0) {
    lines.push('');
    lines.push('ENFOQUES TRANSVERSALES ARTICULADOS:');
    matchedEnfoques.forEach(e => {
      lines.push(`  • ${e.nombre} (Valores: ${e.valores.join(', ')})`);
      lines.push(`    Actitud observable: ${e.actitudObservable}`);
    });
  }

  lines.push('════════════════════════════════════════════════════════════════');
  return lines.join('\n');
}

export function getCurriculumCompendium(agentId?: string) {
  const areaKey = agentId ? AGENT_TO_AREA[agentId] : undefined;
  const filtered = areaKey
    ? PREBUILT_CURRICULUM_CLASSES.filter((c) => c.area === areaKey)
    : PREBUILT_CURRICULUM_CLASSES;

  return {
    status: 'active',
    framework: 'Currículo Nacional de la Educación Básica (CNEB - MINEDU Perú 2026)',
    normative: 'R.M. N° 281-2016-MINEDU / R.V.M. N° 094-2020-MINEDU',
    classesCount: filtered.length,
    classes: filtered.map((c) => ({
      code: c.code,
      area: c.area,
      level: c.level,
      grade: c.grade,
      sessionTitle: c.sessionTitle,
      competence: c.competence,
      evaluationInstrument: c.evaluationInstrument,
    })),
  };
}
