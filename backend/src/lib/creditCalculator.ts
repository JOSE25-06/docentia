/**
 * ═══════════════════════════════════════════════════════════════════════════
 * SKULL IA Pedagógica — Calculador Dinámico de Créditos (Arquitectura Hardman)
 * ═══════════════════════════════════════════════════════════════════════════
 * Matriz de consumo:
 *  - 1 Crédito:  Consulta Pedagógica / Duda rápida / Orientación CNEB
 *  - 2 Créditos: Batería de Ejercicios / Práctica / Lista de Cotejo / Rúbrica
 *  - 3 Créditos: Sesión de Aprendizaje CNEB Completa (90 min, Pólya, 3 momentos)
 *  - 5 Créditos: Material con Imágenes / Ilustraciones / Láminas Didácticas IA
 *  - 8 Créditos: Unidad Didáctica / Proyecto de Aprendizaje / Planificación Anual
 */

export type CreditActionType =
  | 'chat'
  | 'practice_exercises'
  | 'learning_session'
  | 'illustrated_material'
  | 'unit_project';

export interface CreditCostCalculation {
  credits: number;
  actionType: CreditActionType;
  description: string;
}

export function calculatePromptCreditCost(
  userMessage: string,
  assistantResponse?: string
): CreditCostCalculation {
  const text = (userMessage || '').toLowerCase();
  const resp = (assistantResponse || '').toLowerCase();

  // 1. Unidad Didáctica / Proyecto de Aprendizaje / Programación Anual (8 créditos)
  if (
    /(?:unidad\s+did[aá]ctica|proyecto\s+de\s+aprendizaje|programaci[oó]n\s+anual|plan\s+anual|planificaci[oó]n\s+curricular|matriz\s+de\s+unidad)/i.test(
      text
    )
  ) {
    return {
      credits: 8,
      actionType: 'unit_project',
      description: 'Unidad Didáctica / Proyecto Curricular (8 créditos)',
    };
  }

  // 2. Material con Ilustraciones / Láminas Didácticas con IA (5 créditos)
  if (
    /(?:im[aá]gen|ilustra|dibujo|l[aá]mina|colorear|pictograma|gr[aá]fico\s+con\s+dibujo)/i.test(
      text
    )
  ) {
    return {
      credits: 5,
      actionType: 'illustrated_material',
      description: 'Lámina / Material Ilustrado con IA (5 créditos)',
    };
  }

  // 3. Sesión de Aprendizaje CNEB Completa (3 créditos)
  if (
    /(?:sesi[oó]n\s+(?:de\s+)?aprendizaje|sesi[oó]n\s+completa|dise[ñn]a\s+(?:una\s+)?sesi[oó]n|plan\s+de\s+clase|desarrollo\s+de\s+clase|momento\s+de\s+inicio)/i.test(
      text
    ) ||
    (/(?:inicio|desarrollo|cierre)/i.test(resp) && /(?:p[oó]lya|cneb|prop[oó]sito\s+de\s+aprendizaje|criterios?\s+de\s+evaluaci[oó]n)/i.test(resp))
  ) {
    return {
      credits: 3,
      actionType: 'learning_session',
      description: 'Sesión de Aprendizaje CNEB Completa (3 créditos)',
    };
  }

  // 4. Batería de Ejercicios / Práctica / Rúbrica / Ficha de Trabajo / Evaluación (2 créditos)
  if (
    /(?:ejercicios?|problemas?|pr[aá]ctica|banco\s+de\s+preguntas|lista\s+de\s+cotejo|r[uú]brica|evaluaci[oó]n|cuestionario|ficha\s+de\s+trabajo)/i.test(
      text
    )
  ) {
    return {
      credits: 2,
      actionType: 'practice_exercises',
      description: 'Batería de Ejercicios / Rúbrica Evaluativa (2 créditos)',
    };
  }

  // 5. Consulta Pedagógica / Duda rápida (1 crédito)
  return {
    credits: 1,
    actionType: 'chat',
    description: 'Consulta Pedagógica CNEB (1 crédito)',
  };
}

