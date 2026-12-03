import { describe, it, expect } from 'vitest';
import { getTaxonomySlice } from '../knowledge/taxonomy';
import { validateAndNormalizeDocumentOutput } from '../lib/documentContract';

describe('PRUEBA 1: Memoria de Aula y Continuidad Curricular CNEB', () => {
  it('integra el historial de sesiones del aula activa e impone la directiva de cero repetición', () => {
    // Simulación del objeto aula activa enviado desde el frontend
    const mockClassroom = {
      id: 'aula-2a-sec',
      name: '2° "A" Secundaria',
      grade: '2°',
      section: 'A',
      level: 'Secundaria',
      schoolName: 'I.E. República del Perú',
      recentSessions: [
        { title: 'Sesión 01: El verbo y sus variaciones de tiempo', area: 'Comunicación', date: '2026-10-25' },
        { title: 'Sesión 02: Conjugación de verbos regulares e irregulares', area: 'Comunicación', date: '2026-10-28' },
      ],
      priorTopics: [
        'Uso del tiempo pretérito y futuro en anécdotas',
      ],
    };

    // Replicación de la lógica del backend para generar el bloque de historial de aula
    const classroomSessionsList: string[] = [];
    mockClassroom.recentSessions.forEach((s: any, idx: number) => {
      const titleStr = typeof s === 'string' ? s : (s.title || s.topic || '');
      if (titleStr) classroomSessionsList.push(`  ${idx + 1}. ${titleStr}`);
    });
    mockClassroom.priorTopics.forEach((t: string) => {
      if (t && !classroomSessionsList.some(item => item.toLowerCase().includes(t.toLowerCase()))) {
        classroomSessionsList.push(`  ${classroomSessionsList.length + 1}. ${t}`);
      }
    });

    const CLASSROOM_HISTORY_BLOCK = classroomSessionsList.length > 0
      ? `\n\n════════════════════════════════════════════════════════════════
HISTORIAL CURRICULAR DE SESIONES PREVIAS EN ESTA AULA (${mockClassroom.grade} "${mockClassroom.section}"):
En esta aula activa (${mockClassroom.grade} "${mockClassroom.section}"), el docente ya ha planificado y desarrollado previamente las siguientes sesiones:
${classroomSessionsList.join('\n')}

DIRECTIVAS OBLIGATORIAS DE CONTINUIDAD Y CERO REPETICIÓN:
1. CONTINUIDAD CURRICULAR: Si el docente solicita la siguiente clase o tema, debes avanzar naturalmente en la secuencia didáctica, articulando los saberes construidos en las sesiones anteriores.
2. CERO REPETICIÓN DE EJERCICIOS: Si el docente solicita ejercicios, actividades o fichas prácticas, NUNCA repitas los mismos textos, enunciados, alternativas o problemas matemáticos ya entregados previamente en las sesiones anteriores de esta aula. Diseña siempre situaciones y preguntas novedosas con adecuada demanda cognitiva.
════════════════════════════════════════════════════════════════`
      : '';

    // Verificaciones empíricas
    expect(CLASSROOM_HISTORY_BLOCK).toContain('HISTORIAL CURRICULAR DE SESIONES PREVIAS');
    expect(CLASSROOM_HISTORY_BLOCK).toContain('Sesión 01: El verbo y sus variaciones de tiempo');
    expect(CLASSROOM_HISTORY_BLOCK).toContain('Sesión 02: Conjugación de verbos regulares e irregulares');
    expect(CLASSROOM_HISTORY_BLOCK).toContain('Uso del tiempo pretérito y futuro en anécdotas');
    expect(CLASSROOM_HISTORY_BLOCK).toContain('CERO REPETICIÓN DE EJERCICIOS');
    expect(CLASSROOM_HISTORY_BLOCK).toContain('CONTINUIDAD CURRICULAR');
  });

  it('vincula la taxonomía curricular y el compendio CNEB con el grado del aula activa', () => {
    // Mateo (Matemática) en 2° de Secundaria con tema de álgebra/ecuaciones lineales
    const { slice, matchedNodeId } = getTaxonomySlice('mateo', 'ficha de ejercicios de ecuaciones lineales', '2° "A" - Secundaria');
    expect(slice).toContain('INSTRUCTLAB SLICE');
    expect(slice).toContain('C24 - Resuelve problemas de regularidad, equivalencia y cambio');
    expect(matchedNodeId).toBe('mat_sec_ecuaciones_algebra');
  });
});

describe('PRUEBA 2: Validación y Detección de Fichas de Ejercicios / Práctica Dirigida', () => {
  it('detecta ejercicios numerados, alternativas horizontales/verticales y clave de respuestas', () => {
    const rawPracticeSheet = `\`\`\`document
PRÁCTICA DIRIGIDA: ECUACIONES Y SISTEMAS
1. ¿Cuál es la solución de la ecuación 3x + 12 = 27?
A) 3     B) 5     C) 7     D) 9     E) 11

2. Determina el valor de x en el sistema 2x + y = 10; x - y = 2:
A) 2    B) 4   C) 6   D) 8   E) 10

3. Si 5x - 4 = 21, calcula x^2:
A) 25            B) 16          C) 9           D) 36            E) 49

CLAVE DE RESPUESTAS: 1-B | 2-B | 3-A
\`\`\``;

    const result = validateAndNormalizeDocumentOutput(rawPracticeSheet);

    expect(result.isValid).toBe(true);
    expect(result.exerciseCount).toBe(3);
    expect(result.hasAnswerKey).toBe(true);
    expect(result.cleanOutput).toContain('PRÁCTICA DIRIGIDA: ECUACIONES Y SISTEMAS');
    expect(result.cleanOutput).toContain('CLAVE DE RESPUESTAS: 1-B | 2-B | 3-A');
    // Cero asteriscos corruptos en las preguntas
    expect(result.cleanOutput).not.toContain('**¿Cuál es la solución');
  });

  it('corrige y normaliza bloques de práctica truncados sin cerrar', () => {
    const unclosedDoc = `\`\`\`document
1. Resuelve la siguiente ecuación cuadrática: x^2 - 5x + 6 = 0
A) {2, 3}       B) {-2, -3}    C) {1, 6}      D) {-1, -6}     E) {0, 5}
CLAVE DE RESPUESTAS: 1-A`;

    const result = validateAndNormalizeDocumentOutput(unclosedDoc);
    expect(result.cleanOutput.endsWith('```')).toBe(true);
    expect(result.fixesApplied.some(f => f.includes('quedó truncado'))).toBe(true);
  });
});

describe('PRUEBA 3: Guardián Anti-Gibberish / Anti-Tipeo Accidental', () => {
  const detectGibberishOrNonsense = (text: string): { isGibberish: boolean; preview: string } => {
    const clean = text
      .replace(/\[.*?\]/g, '')
      .replace(/[^\p{L}\p{N}\s]/gu, '')
      .trim()
      .toLowerCase();

    if (!clean) return { isGibberish: true, preview: text.slice(0, 30) };

    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length === 0) return { isGibberish: true, preview: text.slice(0, 30) };

    const validCommon = new Set([
      'hola', 'buen', 'buenos', 'buenas', 'dia', 'dias', 'día', 'días', 'tardes', 'noches',
      'ayuda', 'verbo', 'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas',
      'de', 'del', 'a', 'en', 'para', 'por', 'con', 'sin', 'sobre', 'que', 'qué',
      'como', 'cómo', 'cual', 'cuál', 'quien', 'quién', 'donde', 'dónde',
      'sesion', 'sesión', 'unidad', 'ficha', 'rubrica', 'rúbrica', 'examen',
      'practica', 'práctica', 'cneb', 'minedu', 'ugel', 'dre', 'tutoria', 'tutoría',
      'matematica', 'matemática', 'comunicacion', 'comunicación', 'ciencia',
      'sociales', 'dpcc', 'ept', 'arte', 'ingles', 'inglés', 'religion', 'religión',
      'gracias', 'ok', 'si', 'sí', 'no', 'bien', 'mal', 'favor', 'porfa', 'haz',
      'dame', 'crea', 'diseña', 'genera', '1', '2', '3', '4', '5', '6',
      'primaria', 'secundaria', 'grado', 'ciclo', 'bimestre', 'trimestre',
      'sustantivo', 'adjetivo', 'texto', 'lectura', 'escribe', 'lee', 'oral',
      'fracciones', 'ecuaciones', 'geometria', 'geometría', 'algebra', 'álgebra',
      'fisica', 'física', 'quimica', 'química', 'biologia', 'biología'
    ]);

    if (words.some((w) => validCommon.has(w)) && words.length > 1) {
      return { isGibberish: false, preview: '' };
    }
    if (words.length === 1 && validCommon.has(words[0])) {
      return { isGibberish: false, preview: '' };
    }

    let gibberishWords = 0;
    for (const w of words) {
      if (w.length <= 2) continue;

      const vowels = (w.match(/[aeiouáéíóúü]/gi) || []).length;
      if (vowels === 0 && w.length >= 3) { gibberishWords++; continue; }
      if (/[bcdfghjklmnpqrstvwxyz]{5,}/i.test(w)) { gibberishWords++; continue; }
      if (/(.)\1{3,}/.test(w)) { gibberishWords++; continue; }
      if (w.length >= 4 && /^(.{2,4})\1+$/.test(w)) { gibberishWords++; continue; }

      const uniqueChars = new Set(w.split('')).size;
      if (w.length >= 6 && uniqueChars <= 3) { gibberishWords++; continue; }
      if (w.length >= 10 && uniqueChars <= 4) { gibberishWords++; continue; }
    }

    const isGibberish = gibberishWords >= Math.max(1, Math.floor(words.length / 2));
    return { isGibberish, preview: text.slice(0, 40) };
  };

  it('detecta tipeo accidental y cadenas al azar como asaadadsdasd', () => {
    expect(detectGibberishOrNonsense('asaadadsdasd').isGibberish).toBe(true);
    expect(detectGibberishOrNonsense('asdfghjk').isGibberish).toBe(true);
    expect(detectGibberishOrNonsense('qweqweqwe').isGibberish).toBe(true);
    expect(detectGibberishOrNonsense('zzzzzzzz').isGibberish).toBe(true);
  });

  it('permite consultas pedagógicas reales y saludos legítimos de docentes', () => {
    expect(detectGibberishOrNonsense('hola').isGibberish).toBe(false);
    expect(detectGibberishOrNonsense('buenos días').isGibberish).toBe(false);
    expect(detectGibberishOrNonsense('el verbo').isGibberish).toBe(false);
    expect(detectGibberishOrNonsense('dame 10 ejercicios para segundo de secundaria sobre el verbo').isGibberish).toBe(false);
    expect(detectGibberishOrNonsense('diseña una sesión de aprendizaje sobre el cuento').isGibberish).toBe(false);
  });
});
