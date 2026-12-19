import { describe, it, expect } from 'vitest';
import {
  validateAndNormalizeStructuredSessionV2,
  scaleToTotal,
  type StructuredSessionV2,
} from '../lib/sessionSchema';
import {
  validateAndNormalizeStructuredExamV2,
  balanceAnswerPositions,
  type StructuredExamV2,
} from '../lib/examSchema';
import { buildStructuredSessionJsonDirective, detectRequestedDuration } from '../lib/sessionJsonDirective';
import { buildOfficialExamDirective, detectRequestedQuestionCount, detectVigesimalRequest } from '../lib/sessionPromptDirectives';
import { improveStructuredDocument, auditStructuredDocument } from '../lib/documentRepair';
import { validateAndNormalizeDocumentOutput } from '../lib/documentContract';

const longText = (n: number) => 'Texto pedagógico concreto con datos reales. '.repeat(n);

function goodSession(): StructuredSessionV2 {
  const paso = (titulo: string, minutos: number) => ({
    titulo,
    minutos,
    docente: 'El docente pega el afiche "Arroz 3 kg por S/ 12,60" y pregunta: ¿cuál oferta conviene más para mi familia?',
    estudiantes: 'En parejas calculan el precio de 1 kg en cada oferta y anotan su hipótesis en el cuaderno.',
    preguntas_guia: ['¿Qué dato necesitamos?'],
  });
  return {
    nivel: 'Secundaria',
    datos_informativos: { titulo: 'Comparamos ofertas', area: 'Matemática', grado_seccion: '2.° A', duracion_total_min: 90 },
    proposito_aprendizaje: {
      competencia_cneb: 'Resuelve problemas de cantidad',
      capacidades: ['Traduce cantidades a expresiones numéricas'],
      desempeno_oficial_cneb: 'Establece relaciones entre datos y las transforma en expresiones numéricas.',
      desempeno_precisado: 'Compara ofertas usando razones.',
      criterios_evaluacion: ['Calcula la razón unitaria', 'Justifica su elección'],
      evidencia_aprendizaje: 'Ficha resuelta',
      enfoque_transversal: 'Búsqueda de la excelencia',
    },
    situacion_significativa: longText(10),
    preguntas_retadoras: ['¿Cuál conviene?', '¿Cómo lo comprobamos?'],
    secuencia_didactica: {
      inicio: { duracion_min: 14, procesos_pedagogicos: ['Motivación'], actividades_docente_estudiante: [], pasos: [paso('A', 5), paso('B', 5), paso('C', 4)] },
      desarrollo: { duracion_min: 62, procesos_pedagogicos: ['Búsqueda de estrategias'], actividades_docente_estudiante: [], pasos: [paso('D', 10), paso('E', 20), paso('F', 20), paso('G', 12)] },
      cierre: { duracion_min: 12, procesos_pedagogicos: ['Metacognición'], actividades_docente_estudiante: [], pasos: [paso('H', 6), paso('I', 6)] },
    },
    ficha_estudiante: {
      titulo: 'Ficha',
      actividades: [
        { titulo: 'Exploro', consigna: 'Resuelve', items: ['Calcula 12,60 ÷ 3', 'Calcula 20 ÷ 5'], clave_docente: ['4,20', '4,00'] },
        { titulo: 'Practico', consigna: 'Resuelve', items: ['Compara 2 kg a S/ 9 y 5 kg a S/ 21', 'Calcula la razón 3/5'], clave_docente: ['4,50 vs 4,20', '0,6'] },
        { titulo: 'Reto', consigna: 'Resuelve', items: ['Diseña una oferta mejor', 'Explica'], clave_docente: ['Respuesta abierta', 'Respuesta abierta'] },
      ],
    },
    lista_cotejo: [{ criterio: 'a' }, { criterio: 'b' }, { criterio: 'c' }],
    atencion_diversidad: { dua: ['Representación gráfica'] },
  } as StructuredSessionV2;
}

describe('Sesión V3', () => {
  it('scaleToTotal reparte exacto', () => {
    expect(scaleToTotal([15, 60, 15], 45, 5).reduce((a, b) => a + b, 0)).toBe(45);
    expect(scaleToTotal([1, 1, 1], 10, 1).reduce((a, b) => a + b, 0)).toBe(10);
  });

  it('reescala momentos y pasos a la duración pedida y deriva actividades legacy', () => {
    const r = validateAndNormalizeStructuredSessionV2(goodSession(), { expectedMinutes: 45 });
    expect(r.valid).toBe(true);
    expect(r.totalMinutes).toBe(45);
    const seq = r.normalized!.secuencia_didactica;
    for (const m of [seq.inicio, seq.desarrollo, seq.cierre]) {
      expect(m.pasos!.reduce((a, p) => a + p.minutos, 0)).toBe(m.duracion_min);
      expect(m.actividades_docente_estudiante.length).toBeGreaterThan(0);
    }
    expect(r.qualityIssues).toEqual([]);
  });

  it('detecta contenido genérico / de plantilla y pasos pobres', () => {
    const s = goodSession();
    s.secuencia_didactica.inicio.pasos = [{ titulo: 'x', minutos: 5, docente: 'Presentación del reto', estudiantes: '[Completar]' }];
    s.ficha_estudiante = null;
    const r = validateAndNormalizeStructuredSessionV2(s);
    expect(r.valid).toBe(true);
    expect(r.qualityIssues.join(' ')).toMatch(/INICIO: se esperan al menos 3 pasos/);
    expect(r.qualityIssues.join(' ')).toMatch(/ficha_estudiante/);
    expect(r.qualityIssues.join(' ')).toMatch(/plantilla|relleno/);
  });

  it('la directiva exige JSON concreto con tiempos exactos y procesos del área', () => {
    const d = buildStructuredSessionJsonDirective({ durationMin: 90, areaHint: 'mateo matemática proporcionalidad' });
    expect(d).toContain('INICIO 14 + DESARROLLO 62 + CIERRE 14'.replace('14 + DESARROLLO 62', '14 + DESARROLLO 62'));
    expect(d).toContain('Familiarización con el problema');
    expect(d).toContain('ficha_estudiante');
    expect(d).toContain('clave_docente');
    expect(detectRequestedDuration('sesión de 2 horas pedagógicas')).toBe(90);
    expect(detectRequestedDuration('sesión de 45 minutos')).toBe(45);
    expect(detectRequestedDuration('hazme una sesión')).toBeUndefined();
  });

  it('el contrato conserva el JSON y aplica la duración esperada', () => {
    const raw = '```document\n' + JSON.stringify(goodSession()) + '\n```';
    const rep = validateAndNormalizeDocumentOutput(raw, { expectedMinutes: 60 });
    expect(rep.isValid).toBe(true);
    expect(JSON.parse(rep.cleanOutput.replace(/```document\n|\n```/g, '')).datos_informativos.duracion_total_min).toBe(60);
  });
});

function goodExam(): StructuredExamV2 {
  const mcq = (n: number) => ({
    id: `q${n}`,
    tipo: 'opcion_multiple' as const,
    enunciado: `Una familia compra ${n + 1} kg de arroz a S/ 4,20 el kilo. ¿Cuánto paga en total?`,
    opciones: ['S/ 8,40', 'S/ 12,60', 'S/ 16,80', 'S/ 21,00'],
  });
  const ids = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'];
  return {
    matriz_especificaciones: {
      titulo: 'M', area: 'Matemática', grado_seccion: '2.°', duracion_minutos: 45, competencia_cneb: 'c',
      filas: ids.map((id, i) => ({ id, capacidad: 'c', desempeno_precisado: 'd', indicador: 'i', dificultad: 'Intermedio', evidencia: 'e', nivel_cognitivo: i < 3 ? 'Comprender' : 'Aplicar' })),
    },
    examen_estudiante: {
      titulo: 'E', area: 'Matemática', grado_seccion: '2.°', duracion_minutos: 45, tipo_evaluacion: 'vigesimal', instrucciones: [],
      secciones: [
        { titulo: 'I', preguntas: ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7'].map((id, i) => mcq(i + 1)).map((q, i) => ({ ...q, id: `q${i + 1}` })) },
        { titulo: 'II', preguntas: [{ id: 'q8', tipo: 'abierta' as const, enunciado: 'Resuelve y justifica tu procedimiento con tres pasos claros.', lineas_respuesta: 6 }] },
      ],
    },
    clave_respuestas: ids.map((id, i) => ({
      id,
      respuesta_correcta: id === 'q8' ? 'Modelo' : 'B) S/ 12,60',
      fundamentacion_cientifica: 'Multiplicar cantidad por precio unitario aplicando propiedades.',
      criterio_evaluacion: 'c',
      ...(id === 'q8' ? { procedimiento: 'Paso 1... Paso 2... Paso 3...' } : {}),
    })),
    criterios_evaluacion: { norma_referencia: 'R.V.M. N.° 094-2020-MINEDU', descriptores_minedu: [], rubrica: [] },
  } as StructuredExamV2;
}

describe('Examen V2 calidad', () => {
  it('redistribuye puntos a 20 exactos en modo vigesimal', () => {
    const r = validateAndNormalizeStructuredExamV2(goodExam());
    expect(r.valid).toBe(true);
    expect(r.computedTotalPoints).toBe(20);
    expect(r.normalized!.examen_estudiante.puntaje_total).toBe(20);
  });

  it('equilibra la posición de la alternativa correcta y mantiene la clave coherente', () => {
    const exam = goodExam();
    balanceAnswerPositions(exam);
    const letters = new Set<string>();
    for (const q of exam.examen_estudiante.secciones[0].preguntas as any[]) {
      const key = exam.clave_respuestas.find((k) => k.id === q.id)!;
      const letter = key.respuesta_correcta[0];
      letters.add(letter);
      const idx = 'ABCDE'.indexOf(letter);
      expect(q.opciones[idx]).toBe('S/ 12,60');
    }
    expect(letters.size).toBeGreaterThanOrEqual(3);
  });

  it('marca como problema las alternativas "todas las anteriores" y el exceso de ítems de bajo nivel', () => {
    const exam = goodExam();
    (exam.examen_estudiante.secciones[0].preguntas[0] as any).opciones[3] = 'Todas las anteriores';
    exam.matriz_especificaciones.filas.forEach((f) => (f.nivel_cognitivo = 'Recordar'));
    const r = validateAndNormalizeStructuredExamV2(exam, { expectedQuestions: 12 });
    expect(r.qualityIssues.join(' ')).toMatch(/todas\/ninguna/);
    expect(r.qualityIssues.join(' ')).toMatch(/30%/);
    expect(r.qualityIssues.join(' ')).toMatch(/pidió 12 preguntas/);
  });

  it('la directiva respeta cantidad pedida, calificación y reglas del área', () => {
    expect(detectRequestedQuestionCount('examen de 15 preguntas de fracciones')).toBe(15);
    expect(detectVigesimalRequest('examen sobre 20 puntos')).toBe(true);
    const d = buildOfficialExamDirective({ numQuestions: 15, vigesimal: true, areaHint: 'mateo matemática' });
    expect(d).toContain('EXACTAMENTE 15 preguntas');
    expect(d).toContain('EXACTAMENTE 20');
    expect(d).toContain('procedimiento');
    expect(d).toContain('MATEMÁTICA');
  });
});

describe('Autocorrección', () => {
  it('reintenta una vez y conserva la mejor versión; nunca pierde la original', async () => {
    const bad = JSON.parse(JSON.stringify(goodSession()));
    bad.ficha_estudiante = null;
    const badText = '```document\n' + JSON.stringify(bad) + '\n```';
    const goodText = '```document\n' + JSON.stringify(goodSession()) + '\n```';

    let calls = 0;
    const ok = await improveStructuredDocument(badText, [], { kind: 'session' }, { complete: async (m) => { calls++; expect(m[m.length - 1].content).toContain('ficha_estudiante'); return goodText; } });
    expect(calls).toBe(1);
    expect(ok.repaired).toBe(true);
    expect(auditStructuredDocument(ok.text, { kind: 'session' }).issues).toEqual([]);

    const failed = await improveStructuredDocument(badText, [], { kind: 'session' }, { complete: async () => 'basura' });
    expect(failed.repaired).toBe(false);
    expect(failed.text).toBe(badText);

    const clean = await improveStructuredDocument(goodText, [], { kind: 'session' }, { complete: async () => { throw new Error('no debe llamarse'); } });
    expect(clean.repaired).toBe(false);
  });
});
