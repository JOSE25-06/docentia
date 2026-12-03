process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';
import { describe, it, expect } from 'vitest';
import { extractPedagogicalLearnings } from '../lib/memoryExtractor';
import { evaluatePedagogicalResponse } from '../lib/pedagogicalJudge';

describe('Evolutionary Pedagogical Memory Engine', () => {
  it('extracts collaborative didactic preference from teacher chat message', () => {
    const prompt = 'Para esta clase de 2° de secundaria prefiero que los alumnos trabajen en grupos pequeños de 4.';
    const learnings = extractPedagogicalLearnings(prompt);
    expect(learnings.length).toBeGreaterThan(0);
    const didactic = learnings.find((l) => l.category === 'didactica');
    expect(didactic).toBeDefined();
    expect(didactic?.insight).toContain('equipos');
  });

  it('extracts rural and concrete context from teacher chat message', () => {
    const prompt = 'Mis estudiantes son de una comunidad rural en Cusco, incluye ejemplos del calendario comunal.';
    const learnings = extractPedagogicalLearnings(prompt);
    expect(learnings.length).toBeGreaterThan(0);
    const contextItem = learnings.find((l) => l.category === 'contexto_estudiantes');
    expect(contextItem).toBeDefined();
    expect(contextItem?.insight).toContain('rural');
  });

  it('extracts analytical rubric preference under RVM 094-2020', () => {
    const prompt = 'Quiero que la rúbrica sea analítica con criterios precisados y escala AD, A, B y C.';
    const learnings = extractPedagogicalLearnings(prompt);
    expect(learnings.length).toBeGreaterThan(0);
    const rubricItem = learnings.find((l) => l.category === 'estilo_evaluacion');
    expect(rubricItem).toBeDefined();
    expect(rubricItem?.insight).toContain('rúbricas analíticas');
  });

  it('evaluates pedagogical response and gives high score to complete CNEB session', () => {
    const sampleSession = `
# SESIÓN DE APRENDIZAJE: RESOLVEMOS PROBLEMAS CON NÚMEROS ENTEROS EN EL COMERCIO LOCAL

## DATOS INFORMATIVOS
- Grado y Sección: 2° "A" de Secundaria
- Área: Matemática
- Propósito de Aprendizaje: Resuelve problemas de cantidad empleando números enteros.

## COMPETENCIAS Y CAPACIDADES
- Competencia: Resuelve problemas de cantidad.
- Criterios precisados: Emplea estrategias y procedimientos de cálculo con números enteros en situaciones comerciales.

## SECUENCIA DIDÁCTICA
### MOMENTO DE INICIO (15 min)
- Motivación: Presentación de un caso real de comercio en la feria local.
- Saberes previos: Preguntas guiadas sobre deudas y ganancias.
- Conflicto cognitivo: Pregunta retadora ¿Cómo representamos matemáticamente una pérdida económica?

### MOMENTO DE DESARROLLO (60 min)
- Gestión y acompañamiento: Aplicación de los 4 pasos de George Pólya en equipos de trabajo.
- Trabajo en grupos con material concreto y recta numérica.

### MOMENTO DE CIERRE (15 min)
- Metacognición y evaluación formativa.

## INSTRUMENTO DE EVALUACIÓN
### RÚBRICA ANALÍTICA DE EVALUACIÓN FORMATIVA
| Criterio | En Inicio (C) | En Proceso (B) | Logro Esperado (A) | Logro Destacado (AD) |
|---|---|---|---|---|
| Comprensión del problema | No identifica datos | Identifica datos parciales | Modela situaciones con enteros | Justifica generalizaciones |
`;
    const evalResult = evaluatePedagogicalResponse(sampleSession);
    expect(evalResult.score).toBeGreaterThanOrEqual(8.5);
    expect(evalResult.dimensions.momentosPedagogicos).toBeGreaterThan(1.5);
    expect(evalResult.dimensions.evaluacionFormativa).toBeGreaterThan(1.5);
  });
});
