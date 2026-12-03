/**
 * Motor de Taxonomía Curricular Programática — SKULL CNEB 2026
 * Inspirado en la metodología InstructLab (IBM / Red Hat)
 *
 * En lugar de inyectar PDFs masivos o prompts monolíticos de 12,000 caracteres,
 * este módulo extrae una rebanada (slice) exacta de ~150-250 tokens del árbol
 * taxonómico correspondiente al grado, materia y habilidad consultada.
 */

import fs from 'fs';
import path from 'path';

export interface TaxonomyNode {
  id: string;
  competencia_codigo: string;
  competencia_nombre: string;
  capacidad: string;
  grados: string[];
  ciclos: string[];
  keywords: string[];
  desempeno_precisado: string;
  criterios_evaluacion: string[];
  evidencia_modelo: string;
}

export interface TaxonomyTree {
  area: string;
  descripcion: string;
  enfoque: string;
  procesos_didacticos: string[] | Record<string, string[]>;
  nodos: TaxonomyNode[];
}

const TAXONOMY_CACHE: Record<string, TaxonomyTree> = {};

function loadTaxonomy(area: string): TaxonomyTree | null {
  const normArea = (area || '').toLowerCase().trim();
  if (TAXONOMY_CACHE[normArea]) return TAXONOMY_CACHE[normArea];

  let fileKey = normArea;
  if (normArea === 'carmen' || normArea === 'comunicacion' || normArea === 'carmen_comunicacion') fileKey = 'comunicacion';
  if (normArea === 'mateo' || normArea === 'matematica' || normArea === 'mateo_matematica') fileKey = 'matematica';
  if (normArea === 'diego' || normArea === 'diego_cyt' || normArea === 'ciencia_tecnologia' || normArea === 'cyt') fileKey = 'ciencia_tecnologia';
  if (normArea === 'rosa' || normArea === 'rosa_sociales' || normArea === 'ciencias_sociales' || normArea === 'sociales' || normArea === 'dpcc') fileKey = 'ciencias_sociales';
  if (normArea === 'carlos' || normArea === 'carlos_ept' || normArea === 'ept') fileKey = 'ept';
  if (normArea === 'lucia' || normArea === 'lucia_primaria' || normArea === 'primaria' || normArea === 'primaria_integral') fileKey = 'primaria';
  if (normArea === 'patricia' || normArea === 'patricia_evaluacion' || normArea === 'evaluacion' || normArea === 'evaluacion_formativa') fileKey = 'evaluacion';
  if (normArea === 'andres' || normArea === 'andres_tutoria' || normArea === 'tutoria') fileKey = 'tutoria';

  const filePath = path.resolve(__dirname, `${fileKey}_taxonomy.json`);
  if (!fs.existsSync(filePath)) return null;

  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const tree = JSON.parse(raw) as TaxonomyTree;
    TAXONOMY_CACHE[normArea] = tree;
    return tree;
  } catch (err) {
    console.warn(`[Taxonomy] Error al cargar taxonomía para ${area}:`, err);
    return null;
  }
}

/**
 * Extrae la rebanada (slice) curricular exacta para el docente según su consulta
 */
export function getTaxonomySlice(
  areaOrAgentId: string,
  userMessage: string,
  gradeContext?: any
): { slice: string; matchedNodeId?: string } {
  const tree = loadTaxonomy(areaOrAgentId);
  if (!tree || !tree.nodos || tree.nodos.length === 0) {
    return { slice: '' };
  }

  const queryLower = (userMessage || '').toLowerCase();

  // Extraer cadena de texto de grado de forma segura (sea string u object)
  let gradeStr = '';
  if (typeof gradeContext === 'string') {
    gradeStr = gradeContext;
  } else if (gradeContext && typeof gradeContext === 'object') {
    gradeStr = String(gradeContext.grade || gradeContext.level || gradeContext.name || '');
  }

  // Detectar número de grado (ej. "3°", "3", "tercero")
  let targetGrade = '';
  if (gradeStr) {
    const m = gradeStr.match(/\b([1-6])(?:°|º)?\b/);
    if (m) targetGrade = m[1];
  }
  if (!targetGrade) {
    const m = queryLower.match(/\b([1-5])(?:°|º)?\s*(?:grado|secundaria|primaria|año)?\b/);
    if (m) targetGrade = m[1];
  }

  // Puntuación de nodos por coincidencia de palabras clave y grado
  let bestNode: TaxonomyNode | null = null;
  let bestScore = -1;

  for (const node of tree.nodos) {
    let score = 0;
    for (const kw of node.keywords) {
      if (queryLower.includes(kw.toLowerCase())) {
        score += kw.length > 5 ? 3 : 2;
      }
    }
    if (targetGrade && node.grados.includes(targetGrade)) {
      score += 2;
    }

    if (score > bestScore) {
      bestScore = score;
      bestNode = node;
    }
  }

  // Si no hay coincidencia exacta de keywords pero hay nodos, tomar el primero si coincide el área
  if (!bestNode || bestScore <= 0) {
    bestNode = tree.nodos[0];
  }

  // Generar rebanada compacta y de máxima densidad técnica (~150 a 250 tokens)
  const criteriosText = bestNode.criterios_evaluacion.map((c, i) => `  ${i + 1}. ${c}`).join('\n');

  let procesosStr = '';
  if (Array.isArray(tree.procesos_didacticos)) {
    procesosStr = tree.procesos_didacticos.join(' → ');
  } else if (typeof tree.procesos_didacticos === 'object') {
    procesosStr = Object.entries(tree.procesos_didacticos)
      .map(([k, v]) => `${k.toUpperCase()}: ${v.join(' → ')}`)
      .join(' | ');
  }

  const slice = `════════════════════════════════════════════════════════════════
🎯 REBANADA TAXONÓMICA CNEB OFICIAL (INSTRUCTLAB SLICE — ${tree.area.toUpperCase()}):
════════════════════════════════════════════════════════════════
• Competencia Priorizada: ${bestNode.competencia_codigo} - ${bestNode.competencia_nombre}
• Capacidad Articulada: ${bestNode.capacidad}
• Desempeño Precisado Obligatorio:
  "${bestNode.desempeno_precisado}"
• Criterios de Evaluación Observables (Graduación RVM 094-2020):
${criteriosText}
• Evidencia Modelo Esperada: ${bestNode.evidencia_modelo}
• Enfoque de Especialidad: ${tree.enfoque}
• Secuencia de Procesos Didácticos: ${procesosStr}
════════════════════════════════════════════════════════════════`;

  return { slice, matchedNodeId: bestNode.id };
}

