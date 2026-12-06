import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  getRagContext,
  searchLocalKnowledgeChunks,
  getHybridRagContext,
  verifyResponseGrounding,
} from '../lib/ragEngine';
import { getPedagogicalGrounding } from '../lib/pedagogicalEngine';
import { generatePedagogicalFallbackResponse } from '../lib/pedagogicalFallback';

describe('RAG Engine & Pedagogical Grounding Module', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  describe('getRagContext', () => {
    it('returns null if RAG_ENABLED is set to "false"', async () => {
      process.env.RAG_ENABLED = 'false';
      process.env.DATABASE_URL = 'postgresql://dummy';
      process.env.GEMINI_API_KEY = 'dummy-key';

      const result = await getRagContext('mateo', '¿Cómo desarrollar la competencia de cantidad en 1° de secundaria?');
      expect(result).toBeNull();
    });

    it('returns null if GEMINI_API_KEY and GOOGLE_API_KEY are missing', async () => {
      process.env.RAG_ENABLED = 'true';
      delete process.env.GEMINI_API_KEY;
      delete process.env.GOOGLE_API_KEY;
      process.env.DATABASE_URL = 'postgresql://dummy';

      const result = await getRagContext('mateo', '¿Cómo desarrollar la competencia de cantidad en 1° de secundaria?');
      expect(result).toBeNull();
    });

    it('returns null for very short queries under 20 chars', async () => {
      process.env.RAG_ENABLED = 'true';
      process.env.GEMINI_API_KEY = 'test-key';
      process.env.DATABASE_URL = 'postgresql://dummy';

      const result = await getRagContext('mateo', 'hola');
      expect(result).toBeNull();
    });
  });

  describe('Hybrid Local RAG & Anti-Hallucination Grounding', () => {
    it('retrieves relevant local CNEB chunks for matematica fractions query without DB', async () => {
      delete process.env.DATABASE_URL;
      const chunks = searchLocalKnowledgeChunks('mateo', 'sesión de aprendizaje sobre fracciones equivalentes para cuarto grado', 3);
      expect(chunks.length).toBeGreaterThan(0);
      expect(chunks[0].content.toLowerCase()).toMatch(/matem|cantidad|fraccion|competencia/);
    });

    it('builds hybrid RAG context with strict anti-hallucination directives even without DATABASE_URL', async () => {
      delete process.env.DATABASE_URL;
      process.env.RAG_ENABLED = 'true';
      const ctx = await getHybridRagContext('carmen', 'comprensión lectora nivel inferencial en secundaria', '2° Secundaria');
      expect(ctx).not.toBeNull();
      expect(ctx).toContain('CORPUS VERIFICADO CNEB');
      expect(ctx).toContain('REGLAS ESTRICTAS ANTI-ALUCINACIÓN');
    });

    it('flags unresolved placeholders and unverified MINEDU norms in verifyResponseGrounding', () => {
      const badOutput = 'Según la R.V.M. N° 999-2029-MINEDU, el docente [Insertar Nombre del Docente] debe aplicar...';
      const check = verifyResponseGrounding(badOutput, 'mateo');
      expect(check.isGrounded).toBe(false);
      expect(check.warnings.length).toBeGreaterThanOrEqual(2);
    });

    it('passes verifyResponseGrounding for clean grounded CNEB response', () => {
      const goodOutput = 'De acuerdo con el CNEB (R.M. N° 281-2016-MINEDU) y la R.V.M. N° 094-2020-MINEDU, evaluamos la competencia Resuelve problemas de cantidad.';
      const check = verifyResponseGrounding(goodOutput, 'mateo');
      expect(check.isGrounded).toBe(true);
      expect(check.groundingScore).toBe(1);
    });
  });

  describe('getPedagogicalGrounding Fallback', () => {
    it('returns CNEB grounding context for Mateo on mathematics query', () => {
      const grounding = getPedagogicalGrounding('mateo', 'cómo planificar una sesión de resolución de problemas con números enteros');
      expect(grounding).toContain('MATEMÁTICA');
      expect(grounding).toContain('CNEB');
    });

    it('returns CNEB grounding context for Carmen on reading comprehension query', () => {
      const grounding = getPedagogicalGrounding('carmen', 'cómo evaluar la comprensión lectora en estudiantes de secundaria');
      expect(grounding).toContain('COMUNICACIÓN');
      expect(grounding).toContain('CNEB');
    });

    it('returns CNEB grounding context for Diego on science query', () => {
      const grounding = getPedagogicalGrounding('diego', 'estrategias para el método científico e indagación');
      expect(grounding).toContain('CIENCIA Y TECNOLOGÍA');
      expect(grounding).toContain('CNEB');
    });

    it('returns CNEB grounding context for Rosa on social sciences query', () => {
      const grounding = getPedagogicalGrounding('rosa', 'estrategias para analizar fuentes históricas y ciudadanía democrática');
      expect(grounding).toContain('CIENCIAS SOCIALES');
      expect(grounding).toContain('CNEB');
    });
  });

  describe('generatePedagogicalFallbackResponse (3 Educational Contexts)', () => {
    it('generates Rural 2 session with MSE Rural, biohuerto and 12-knot cord when educationalContext is rural_2', () => {
      const output = generatePedagogicalFallbackResponse({
        agentId: 'mateo',
        query: 'diseña una sesión de aprendizaje sobre el teorema de pitágoras',
        educationalContext: 'rural_2',
      });

      expect(output).toContain('MSE Rural');
      expect(output).toMatch(/cuerda andina/i);
      expect(output).toContain('biohuerto');
      expect(output).toContain('RVM N° 094-2020-MINEDU');
    });

    it('generates Rural 1 session with JER, papelografos, and feria distrital when educationalContext is rural_1', () => {
      const output = generatePedagogicalFallbackResponse({
        agentId: 'mateo',
        query: 'diseña una sesión de aprendizaje sobre el teorema de pitágoras',
        educationalContext: 'rural_1',
      });

      expect(output).toContain('Rural 1');
      expect(output).toContain('feria distrital');
      expect(output).toContain('Papelógrafos');
      expect(output).toContain('RVM N° 094-2020-MINEDU');
    });

    it('generates Urban session with JEC, GeoGebra, and TIC tools when educationalContext is urbano', () => {
      const output = generatePedagogicalFallbackResponse({
        agentId: 'mateo',
        query: 'diseña una sesión de aprendizaje sobre el teorema de pitágoras',
        educationalContext: 'urbano',
      });

      expect(output).toContain('Jornada Escolar Completa / JEC');
      expect(output).toContain('GeoGebra');
      expect(output).toContain('TIC');
      expect(output).toContain('RVM N° 094-2020-MINEDU');
    });
  });

  describe('Peruvian Education Legal & Normative RAG', () => {
    it('retrieves D.S. 004-2018-MINEDU and Ley 30403 for convivencia escolar and bullying queries', () => {
      const chunks = searchLocalKnowledgeChunks(
        'andres',
        'protocolo de convivencia escolar frente a casos de acoso escolar bullying y disciplina positiva',
        4
      );
      expect(chunks.some((c) => c.id === 'norm-ds-004-2018-convivencia')).toBe(true);
    });

    it('retrieves DUA and Ley 29973 normative chunks for inclusion and NEE queries', () => {
      const chunks = searchLocalKnowledgeChunks(
        'lucia',
        'adaptaciones curriculares con diseño universal para el aprendizaje DUA y NEE',
        4
      );
      expect(chunks.some((c) => c.id === 'norm-inclusion-dua-29973')).toBe(true);
    });

    it('includes at least one Peruvian normative anchor in getHybridRagContext', async () => {
      delete process.env.DATABASE_URL;
      process.env.RAG_ENABLED = 'true';
      const ctx = await getHybridRagContext(
        'mateo',
        'sesión de aprendizaje sobre ecuaciones lineales con evaluación formativa',
        '1° Secundaria'
      );
      expect(ctx).not.toBeNull();
      expect(ctx).toMatch(/Ley N° 28044|R\.V\.M\. N° 094-2020-MINEDU|R\.M\. N° 281-2016-MINEDU/);
    });

    it('validates newly added official MINEDU norms (045-2022, 212-2020, 0547-2012) in verifyResponseGrounding', () => {
      const output =
        'En cumplimiento de la R.V.M. N° 045-2022-MINEDU sobre DUA, la R.V.M. N° 212-2020-MINEDU de TOE y la R.M. N° 0547-2012-ED del MBDD.';
      const check = verifyResponseGrounding(output, 'andres');
      expect(check.isGrounded).toBe(true);
      expect(check.groundingScore).toBe(1);
    });
  });
});
