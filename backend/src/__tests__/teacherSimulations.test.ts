import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getHybridRagContext, searchLocalKnowledgeChunks, verifyResponseGrounding } from '../lib/ragEngine';
import { getPedagogicalGrounding } from '../lib/pedagogicalEngine';
import { generatePedagogicalFallbackResponse } from '../lib/pedagogicalFallback';
import { evaluatePedagogicalResponse } from '../lib/pedagogicalJudge';
import { PEDAGOGICAL_BASE_INSTRUCTIONS, AGENT_PROMPTS } from '../prompts/agents';

describe('Simulaciones Integrales del Cliente Docente Peruano Ideal (Cero Omisiones)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.DATABASE_URL;
    process.env.RAG_ENABLED = 'true';
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  const teacherScenarios = [
    {
      name: 'Docente Urbana Secundaria Matemática (JEC + Pólya)',
      agentId: 'mateo',
      grade: '2° Secundaria',
      query: 'Elabora una sesión de aprendizaje sobre ecuaciones lineales y presupuesto familiar con los 5 procesos de Pólya',
      expectedTokens: ['MATEMÁTICA', 'Resuelve problemas de regularidad', 'CNEB'],
    },
    {
      name: 'Docente Rural Multigrado / MSE Rural (Calendario Comunal)',
      agentId: 'lucia',
      grade: '3° y 4° Primaria Multigrado',
      query: 'Sesión de aprendizaje para aula multigrado rural sobre siembra y cosecha en el biohuerto escolar',
      expectedTokens: ['CNEB', 'R.M. N° 519-2018-MINEDU'],
    },
    {
      name: 'Docente de Educación Inicial (Ciclo II - 4 años)',
      agentId: 'lucia',
      grade: '4 años Inicial',
      query: 'Planifica una sesión de educación inicial para niños de 4 años sobre agrupación de objetos y juego simbólico',
      expectedTokens: ['EDUCACIÓN INICIAL', 'Juego Libre'],
    },
    {
      name: 'Docente de Inglés como Lengua Extranjera',
      agentId: 'carmen',
      grade: '3° Secundaria',
      query: 'Sesión de aprendizaje de Inglés sobre rutinas diarias (Daily Routines) con Speaking y Writing',
      expectedTokens: ['INGLÉS COMO LENGUA EXTRANJERA', 'Se comunica oralmente en inglés'],
    },
    {
      name: 'Docente de Educación Física',
      agentId: 'andres',
      grade: '5° Primaria',
      query: 'Diseña una sesión de Educación Física para desarrollar habilidades sociomotrices y vida saludable',
      expectedTokens: ['EDUCACIÓN FÍSICA', 'Asume una vida saludable'],
    },
    {
      name: 'Docente de Arte y Cultura',
      agentId: 'carmen',
      grade: '1° Secundaria',
      query: 'Sesión de Arte y Cultura para crear proyectos artísticos con danzas tradicionales del Perú',
      expectedTokens: ['ARTE Y CULTURA', 'Crea proyectos desde los lenguajes artísticos'],
    },
    {
      name: 'Docente de Educación Religiosa',
      agentId: 'hugo',
      grade: '4° Secundaria',
      query: 'Planifica una sesión de Educación Religiosa sobre solidaridad comunitaria aplicando Ver, Juzgar y Actuar',
      expectedTokens: ['EDUCACIÓN RELIGIOSA', 'Construye su identidad como persona humana'],
    },
    {
      name: 'Evaluación Formativa, SIAGIE y Registro Auxiliar (RVM 094-2020)',
      agentId: 'patricia',
      grade: '2° Secundaria',
      query: 'Elabora conclusiones descriptivas SIAGIE y rúbrica analítica con escala AD, A, B, C según RVM 094-2020',
      expectedTokens: ['094-2020', 'AD', 'CNEB'],
    },
    {
      name: 'Inclusión DUA y Plan Educativo Personalizado (Ley 29973)',
      agentId: 'patricia',
      grade: '4° Primaria',
      query: 'Adapta la sesión con Diseño Universal para el Aprendizaje DUA y ajustes razonables para un estudiante con NEE',
      expectedTokens: ['29973', '045-2022', 'DUA'],
    },
    {
      name: 'Tutoría, Convivencia Escolar y Protocolo SíseVe (D.S. 004-2018)',
      agentId: 'andres',
      grade: '2° Secundaria',
      query: 'Protocolo de convivencia escolar frente a acoso escolar bullying y medidas formativas sin castigo físico',
      expectedTokens: ['004-2018', '30403', 'SíseVe'],
    },
    {
      name: 'Gestión Escolar: PCA, Refuerzo Escolar e Informe UGEL (R.M. 587-2023)',
      agentId: 'mateo',
      grade: '1° Secundaria',
      query: 'Elabora un Plan de Refuerzo Escolar e Informe Técnico-Pedagógico bimestral para Dirección y UGEL',
      expectedTokens: ['587-2023', 'CNEB'],
    },
  ];

  it.each(teacherScenarios)(
    'resuelve el escenario "$name" con grounding curricular + RAG normativo peruano',
    async ({ agentId, grade, query, expectedTokens }) => {
      const grounding = getPedagogicalGrounding(agentId, query, grade);
      const hybridRag = await getHybridRagContext(agentId, query, grade);
      const combined = `${grounding}\n${hybridRag || ''}`;

      expect(hybridRag).not.toBeNull();
      for (const token of expectedTokens) {
        expect(combined).toContain(token);
      }
    }
  );

  it('evita columnas rotas y guiones fantasma (- "-") cuando classroom viene sin salón registrado', () => {
    const output = generatePedagogicalFallbackResponse({
      agentId: 'carmen',
      query: 'Elabora una sesión de aprendizaje sobre comprensión inferencial',
      classroom: {
        name: 'Mi Salón',
        grade: '-',
        section: '-',
        level: 'secundaria',
        period: '2° Bimestre',
      },
    });

    expect(output).not.toContain('- "-"');
    expect(output).not.toContain('| Periodo:');
    expect(output).toContain('2° de Secundaria · Periodo: 2° Bimestre');
  });

  it('genera sesiones completas evaluables con puntaje aprobatorio (>= 7.5) para todas las áreas principales', () => {
    const coreAgents = ['mateo', 'carmen', 'diego', 'rosa', 'carlos', 'lucia', 'patricia', 'andres'];
    for (const agentId of coreAgents) {
      const output = generatePedagogicalFallbackResponse({
        agentId,
        query: 'Diseña una sesión de aprendizaje completa sobre el tema principal del bimestre',
        classroom: { grade: '3°', section: 'A', level: 'secundaria', period: '2° Bimestre' },
      });

      const audit = evaluatePedagogicalResponse(output);
      const groundingCheck = verifyResponseGrounding(output, agentId);

      expect(audit.score).toBeGreaterThanOrEqual(7.5);
      expect(groundingCheck.isGrounded).toBe(true);
    }
  });

  it('incluye reglas explícitas de Cero Omisiones y Alternativas Pedagógicas en las instrucciones base', () => {
    expect(PEDAGOGICAL_BASE_INSTRUCTIONS).toContain('PROPUESTA DE ALTERNATIVAS PEDAGÓGICAS');
    expect(PEDAGOGICAL_BASE_INSTRUCTIONS).toContain('REGLA SUPREMA DE CERO OMISIONES');
    expect(AGENT_PROMPTS.mateo_matematica).toContain('REGLA SUPREMA DE CERO OMISIONES');
    expect(AGENT_PROMPTS.carmen_comunicacion).toContain('REGLA SUPREMA DE CERO OMISIONES');
  });

  it('recupera normativa de protección de datos de menores (Ley 29733) y ética docente (Ley 27815)', () => {
    const chunks = searchLocalKnowledgeChunks(
      'andres',
      'protección de datos personales de estudiantes menores DNI confidencialidad informe psicopedagógico',
      4
    );
    expect(chunks.some((c) => c.id === 'norm-etica-datos-27815-29733')).toBe(true);
  });
});
