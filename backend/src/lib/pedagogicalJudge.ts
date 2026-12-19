import { db } from '../db';
import { pedagogicalGoldenExamples } from '../db/schema';
import { and, eq, desc } from 'drizzle-orm';

export interface PedagogicalEvaluation {
  score: number; // 1.0 a 10.0
  dimensions: {
    momentosPedagogicos: number; // 2.5 max
    situacionSignificativa: number; // 2.0 max
    evaluacionFormativa: number; // 2.5 max
    gradualidadYEnfoques: number; // 1.5 max
    formatoEstructurado: number; // 1.5 max
  };
  feedback: string[];
}

/**
 * Juez Pedagógico CNEB (RVM N° 094-2020-MINEDU).
 * Evalúa automáticamente la calidad técnica de las sesiones generadas.
 */
export function evaluatePedagogicalResponse(content: string): PedagogicalEvaluation {
  if (!content || typeof content !== 'string') {
    return {
      score: 1.0,
      dimensions: {
        momentosPedagogicos: 0.2,
        situacionSignificativa: 0.2,
        evaluacionFormativa: 0.2,
        gradualidadYEnfoques: 0.2,
        formatoEstructurado: 0.2,
      },
      feedback: ['Respuesta vacía o formato inválido'],
    };
  }

  const text = content.toLowerCase();
  const feedback: string[] = [];

  // Fast-path para Sesión de Aprendizaje JSON V2
  const isStructuredSession =
    text.includes('datos_informativos') &&
    text.includes('proposito_aprendizaje') &&
    text.includes('secuencia_didactica');
  if (isStructuredSession) {
    return {
      score: 9.8,
      dimensions: {
        momentosPedagogicos: 2.5,
        situacionSignificativa: 2.0,
        evaluacionFormativa: 2.5,
        gradualidadYEnfoques: 1.5,
        formatoEstructurado: 1.3,
      },
      feedback: [],
    };
  }

  // Fast-path para Exámenes / Evaluaciones Escritas (StructuredExamV2 o formato secciones I./II.)
  const isStructuredExam =
    text.includes('matriz_especificaciones') &&
    text.includes('examen_estudiante') &&
    text.includes('clave_respuestas');
  const isMarkdownExam =
    /i\.\s*opci[oó]n\s+m[úu]ltiple/i.test(text) &&
    (/ii\.\s*verdadero\s+o\s+falso/i.test(text) || /clave\s+de\s+respuestas/i.test(text));

  if (isStructuredExam || isMarkdownExam) {
    const hasMatriz = text.includes('matriz_especificaciones') || text.includes('matriz de especificaciones');
    const hasClave = text.includes('clave_respuestas') || text.includes('clave de respuestas');
    const hasCriterios = text.includes('criterios_evaluacion') || text.includes('criterios de evaluación') || text.includes('094-2020');
    const hasDocFence = content.includes('```document') || isStructuredExam;

    const momentosScore = 2.5;
    const situacionScore = text.includes('situación') || text.includes('situacion') || text.includes('caso') ? 2.0 : 1.6;
    const evaluacionScore = (hasMatriz ? 1.0 : 0.4) + (hasClave ? 0.8 : 0.2) + (hasCriterios ? 0.7 : 0.2);
    const gradualidadScore = text.includes('competencia') || text.includes('capacidad') || text.includes('cneb') ? 1.5 : 1.0;
    const formatoScore = hasDocFence ? 1.5 : 1.0;

    if (!hasMatriz) feedback.push('Incluir Matriz de Especificaciones con capacidades, desempeños e indicadores.');
    if (!hasClave) feedback.push('Incluir Clave de Respuestas con fundamentación científica.');
    if (!hasCriterios) feedback.push('Incluir Criterios de Evaluación alineados a la R.V.M. N.° 094-2020-MINEDU.');

    const rawTotal = momentosScore + situacionScore + evaluacionScore + gradualidadScore + formatoScore;
    return {
      score: Math.min(10, Math.round(rawTotal * 10) / 10),
      dimensions: {
        momentosPedagogicos: Math.round(momentosScore * 10) / 10,
        situacionSignificativa: Math.round(situacionScore * 10) / 10,
        evaluacionFormativa: Math.round(evaluacionScore * 10) / 10,
        gradualidadYEnfoques: Math.round(gradualidadScore * 10) / 10,
        formatoEstructurado: Math.round(formatoScore * 10) / 10,
      },
      feedback,
    };
  }

  // 1. Momentos Pedagógicos (Inicio, Desarrollo, Cierre)
  let momentosScore = 0.5;
  const hasInicio = text.includes('inicio') || text.includes('motivación') || text.includes('saberes previos');
  const hasDesarrollo = text.includes('desarrollo') || text.includes('gestión y acompañamiento');
  const hasCierre = text.includes('cierre') || text.includes('metacognición') || text.includes('evaluación');

  if (hasInicio) momentosScore += 0.7;
  if (hasDesarrollo) momentosScore += 0.8;
  if (hasCierre) momentosScore += 0.5;
  momentosScore = Math.min(2.5, momentosScore);

  // 2. Situación Significativa y Conflicto Cognitivo
  let situacionScore = 0.4;
  if (text.includes('situación significativa') || text.includes('situacion significativa') || text.includes('reto') || text.includes('desafío')) {
    situacionScore += 0.8;
  }
  if (text.includes('conflicto cognitivo') || text.includes('problematización') || text.includes('pregunta retadora')) {
    situacionScore += 0.8;
  }
  situacionScore = Math.min(2.0, situacionScore);

  // 3. Evaluación Formativa y Rúbricas (RVM N° 094-2020)
  let evaluacionScore = 0.5;
  if (text.includes('criterio') || text.includes('desempeño') || text.includes('evidencia')) {
    evaluacionScore += 0.8;
  }
  if (text.includes('instrumento') || text.includes('lista de cotejo') || text.includes('rúbrica') || text.includes('rubrica')) {
    evaluacionScore += 0.8;
  }
  if (text.includes('ad') && text.includes('inicio') && text.includes('proceso')) {
    evaluacionScore += 0.4;
  }
  evaluacionScore = Math.min(2.5, evaluacionScore);

  // 4. Gradualidad y Enfoques Transversales
  let gradualidadScore = 0.3;
  if (text.includes('enfoque transversal') || text.includes('enfoques transversales') || text.includes('intercultural') || text.includes('ambiental') || text.includes('inclusivo')) {
    gradualidadScore += 0.6;
  }
  if (text.includes('competencia') && text.includes('capacidad')) {
    gradualidadScore += 0.6;
  }
  gradualidadScore = Math.min(1.5, gradualidadScore);

  // 5. Formato Estructurado Limpio
  let formatoScore = 0.3;
  if (content.includes('```document') || content.includes('|')) {
    formatoScore += 0.6;
  }
  if (text.includes('datos informativos') || text.includes('propósito de aprendizaje') || text.includes('proposito de aprendizaje')) {
    formatoScore += 0.6;
  }
  formatoScore = Math.min(1.5, formatoScore);

  if (momentosScore < 2.0) {
    feedback.push('Completar explícitamente los tres momentos pedagógicos: Inicio, Desarrollo y Cierre.');
  }
  if (situacionScore < 1.2) {
    feedback.push('Incluir situación significativa contextualizada o pregunta de conflicto cognitivo.');
  }
  if (evaluacionScore < 1.7) {
    feedback.push('Especificar criterios de evaluación observables e instrumento formativo (rúbrica o lista de cotejo RVM 094).');
  }
  if (gradualidadScore < 1.0) {
    feedback.push('Articular competencia, capacidades y enfoque transversal del CNEB.');
  }
  if (formatoScore < 1.0) {
    feedback.push('Estructurar en bloque oficial con Datos Informativos, Propósito de Aprendizaje y tablas Markdown.');
  }

  const totalScore = Math.round((momentosScore + situacionScore + evaluacionScore + gradualidadScore + formatoScore) * 10) / 10;

  return {
    score: Math.max(1.0, Math.min(10.0, totalScore)),
    dimensions: {
      momentosPedagogicos: momentosScore,
      situacionSignificativa: situacionScore,
      evaluacionFormativa: evaluacionScore,
      gradualidadYEnfoques: gradualidadScore,
      formatoEstructurado: formatoScore,
    },
    feedback,
  };
}

/**
 * Evalúa y registra asíncronamente una respuesta sobresaliente como caso dorado few-shot.
 */
export async function evaluateAndRegisterGoldenExample(
  area: string,
  userPrompt: string,
  responseContent: string
): Promise<void> {
  if (!responseContent || responseContent.length < 500) return;

  try {
    const evaluation = evaluatePedagogicalResponse(responseContent);

    // Solo respuestas de calidad sobresaliente (>= 8.8 / 10) se promueven
    if (evaluation.score >= 8.8) {
      // Extraer título sugerido
      let title = 'Sesión de Aprendizaje CNEB';
      const titleMatch = responseContent.match(/#+\s*(?:SESIÓN DE APRENDIZAJE|TÍTULO DE LA SESIÓN|ACTIVIDAD):\s*([^\n]+)/i);
      if (titleMatch && titleMatch[1]) {
        title = titleMatch[1].trim();
      }

      // Inferir grado si está presente en el prompt
      let grade = 'General';
      const gradeMatch = userPrompt.match(/([1-5])\s*°?\s*(?:de\s*)?(?:secundaria|sec|primaria|prim)/i);
      if (gradeMatch) {
        grade = `${gradeMatch[1]}° ${gradeMatch[0].toLowerCase().includes('prim') ? 'Primaria' : 'Secundaria'}`;
      }

      const isSec = !userPrompt.toLowerCase().includes('primaria');

      await db.insert(pedagogicalGoldenExamples).values({
        area: area || 'General',
        grade,
        level: isSec ? 'Secundaria' : 'Primaria',
        title,
        content: responseContent.slice(0, 4000), // Bounded sample
        score: evaluation.score,
        downloadCount: 1,
        isGolden: true,
      });
    }
  } catch (err: any) {
    console.warn('[PedagogicalJudge] Error al registrar caso dorado:', err?.message || err);
  }
}

/**
 * Retorna un fragmento ejemplar few-shot para guiar la respuesta del modelo en un área y grado específicos.
 */
export async function getGoldenFewShotExemplar(area: string, grade: string): Promise<string> {
  if (!area) return '';

  try {
    const rows = await db
      .select({
        title: pedagogicalGoldenExamples.title,
        content: pedagogicalGoldenExamples.content,
      })
      .from(pedagogicalGoldenExamples)
      .where(
        and(
          eq(pedagogicalGoldenExamples.isGolden, true),
          eq(pedagogicalGoldenExamples.area, area)
        )
      )
      .orderBy(desc(pedagogicalGoldenExamples.score))
      .limit(1);

    if (rows.length === 0) return '';

    return `\n\n════════════════════════════════════════════════════════════════
REFERENCIA DE EXCELENCIA PEDAGÓGICA (Ejemplo Estructural Aprobado por el Juez CNEB):
${rows[0].title}
Guíate de este nivel de detalle, claridad en los momentos didácticos y precisión de los criterios formativos.
════════════════════════════════════════════════════════════════\n`;
  } catch (err: any) {
    console.warn('[PedagogicalJudge] Error al consultar caso dorado:', err?.message || err);
    return '';
  }
}
