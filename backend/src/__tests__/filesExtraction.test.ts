import { describe, it, expect } from 'vitest';
import { extractPedagogicalMetadata } from '../lib/pedagogicalMetadata';

describe('Pedagogical Metadata Extraction', () => {
  it('extracts mathematics session and routes to Mateo', () => {
    const text = `
INSTITUCIÓN EDUCATIVA EMBLEMÁTICA ALFONSO UGARTE - UGEL 03
SESIÓN DE APRENDIZAJE: Resolvemos situaciones cotidianas con números enteros
Área: Matemática
Grado: 3° de secundaria
Competencia: Resuelve problemas de cantidad
Propósito: Emplear estrategias de cálculo con números positivos y negativos en balances comerciales.
`;

    const meta = extractPedagogicalMetadata(text);
    expect(meta.materia).toBe('Matemática');
    expect(meta.recommendedAgentId).toBe('mateo');
    expect(meta.tipoDocumento).toContain('Sesión');
    expect(meta.actionSteps.length).toBeGreaterThan(0);
  });

  it('extracts communication unit and routes to Carmen', () => {
    const text = `
I.E. VIRGEN DE GUADALUPE - UGEL 01
UNIDAD DE APRENDIZAJE N° 02
Área: Comunicación
Grado: 2° secundaria
Competencia: Lee diversos tipos de textos escritos en su lengua materna
Criterio: Infiere e interpreta información del texto discontinuo e infografías.
`;

    const meta = extractPedagogicalMetadata(text);
    expect(meta.materia).toBe('Comunicación');
    expect(meta.recommendedAgentId).toBe('carmen');
    expect(meta.tipoDocumento).toContain('Unidad');
  });

  it('extracts science rubric and routes to Diego', () => {
    const text = `
RÚBRICA DE EVALUACIÓN FORMATIVA
Área: Ciencia y Tecnología
Grado: 4to de secundaria
Competencia: Indaga mediante métodos científicos para construir conocimientos
Niveles de logro: En inicio (C), En proceso (B), Logro esperado (A), Logro destacado (AD)
`;

    const meta = extractPedagogicalMetadata(text);
    expect(meta.materia).toBe('Ciencia y Tecnología');
    expect(meta.recommendedAgentId).toBe('diego');
    expect(meta.tipoDocumento).toContain('Rúbrica');
  });

  it('extracts social sciences session and routes to Rosa', () => {
    const text = `
SESIÓN DE APRENDIZAJE: La Independencia del Perú y ciudadanía activa
Área: Ciencias Sociales / DPCC
Grado: 3° de secundaria
Competencia: Construye interpretaciones históricas
`;

    const meta = extractPedagogicalMetadata(text);
    expect(meta.recommendedAgentId).toBe('rosa');
    expect(meta.tipoDocumento).toContain('Sesión');
  });
});
