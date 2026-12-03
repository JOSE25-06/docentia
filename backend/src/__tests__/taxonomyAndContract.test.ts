import { describe, it, expect } from 'vitest';
import { getTaxonomySlice } from '../knowledge/taxonomy';
import { validateAndNormalizeDocumentOutput } from '../lib/documentContract';
import { generatePedagogicalFallbackResponse, stripInternalDirectives } from '../lib/pedagogicalFallback';
import { evaluatePedagogicalResponse } from '../lib/pedagogicalJudge';
import { suggestAgentTransfer } from '../routes/agentRouter';

describe('Taxonomía Curricular Programática (InstructLab Style)', () => {
  it('extrae la rebanada taxonómica exacta para Carmen (Comunicación - Determinantes)', () => {
    const { slice, matchedNodeId } = getTaxonomySlice('carmen', 'Dame 10 ejercicios de determinantes para 3° de secundaria');
    expect(matchedNodeId).toBe('com_sec_determinantes');
    expect(slice).toContain('C03 - Escribe diversos tipos de textos');
    expect(slice).toContain('determinantes');
    expect(slice).toContain('Criterios de Evaluación');
  });

  it('extrae la rebanada taxonómica exacta para Mateo (Matemática - Pitágoras)', () => {
    const { slice, matchedNodeId } = getTaxonomySlice('mateo', 'Sesión de aprendizaje sobre Teorema de Pitágoras para 2° sec');
    expect(matchedNodeId).toBe('mat_sec_pitagoras_geometria');
    expect(slice).toContain('C25 - Resuelve problemas de forma, movimiento y localización');
    expect(slice).toContain('Teorema de Pitágoras');
    expect(slice).toContain('5. Planteamiento de otros problemas');
  });

  it('extrae el nodo por defecto si el tema es general de la especialidad', () => {
    const { slice } = getTaxonomySlice('carmen', 'Hola profesora Carmen, ¿cómo planifico una sesión?');
    expect(slice).toContain('INSTRUCTLAB SLICE — COMUNICACION');
  });

  it('maneja de forma segura gradeContext cuando es un objeto classroom { grade: "2°", level: "Secundaria" }', () => {
    const classroomObj = { grade: '2°', level: 'Secundaria', section: 'A' };
    const { slice } = getTaxonomySlice('carmen', 'Dame una sesión sobre los verbos para segundo de secundaria', classroomObj);
    expect(slice).toContain('INSTRUCTLAB SLICE — COMUNICACION');
  });
});

describe('Contrato de Salida Estricto (BAML / Zod Style)', () => {
  it('cierra automáticamente un bloque ```document que quedó truncado', () => {
    const raw = '```document\n# TÍTULO DE LA SESIÓN\nTexto de la sesión...';
    const result = validateAndNormalizeDocumentOutput(raw);
    expect(result.cleanOutput).toContain('```');
    expect(result.fixesApplied.length).toBeGreaterThan(0);
  });

  it('elimina caracteres corruptos de ASCII art en tablas o membretes', () => {
    const raw = '```document\n┌─────────────────┐\n│ TABLA DE DATOS  │\n└─────────────────┘\n```';
    const result = validateAndNormalizeDocumentOutput(raw);
    expect(result.cleanOutput).not.toContain('┌');
    expect(result.cleanOutput).not.toContain('└');
  });

  it('fusiona viñetas partidas dentro de celdas de tablas con <br>', () => {
    const raw = `\`\`\`document
| Momento | Secuencia Didáctica |
| Inicio | Se presentan los saberes previos |
• Viñeta partida por el LLM fuera de la tabla
| Desarrollo | Explicación teórica |
\`\`\``;
    const result = validateAndNormalizeDocumentOutput(raw);
    expect(result.cleanOutput).toContain('<br>• Viñeta partida por el LLM fuera de la tabla');
  });

  it('detecta ejercicios y clave de respuestas', () => {
    const raw = `\`\`\`document
1. Enunciado del problema uno
a) Op 1   b) Op 2   c) Op 3   d) Op 4   e) Op 5
2. Enunciado del problema dos
a) Op 1   b) Op 2   c) Op 3   d) Op 4   e) Op 5
CLAVE DE RESPUESTAS: 1-a | 2-b
\`\`\``;
    const result = validateAndNormalizeDocumentOutput(raw);
    expect(result.exerciseCount).toBe(2);
    expect(result.hasAnswerKey).toBe(true);
  });

  it('normaliza barras invertidas y guiones escapados a líneas de respuesta limpias', () => {
    const raw = `\`\`\`document
5. Género del sustantivo:
a) \\\\\\\\ artista
6. Número del sustantivo:
a) Ají: \\\\\\\\\\\\\\\\\\\\\\\\
8. Reescritura: \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\
\`\`\``;
    const result = validateAndNormalizeDocumentOutput(raw);
    expect(result.cleanOutput).not.toContain('\\\\');
    expect(result.cleanOutput).toContain('a) _____ artista');
    expect(result.cleanOutput).toContain('Ají: ____________________');
    expect(result.cleanOutput).toContain('Reescritura: ____________________');
    expect(result.fixesApplied).toContain('Se normalizaron barras invertidas y guiones escapados a líneas de respuesta limpias.');
  });

  it('preserva fórmulas matemáticas LaTeX (\\frac, \\sqrt, \\rightarrow, matrices \\\\) sin destruirlas', () => {
    const raw = `\`\`\`document
TÍTULO DE LA SESIÓN: "ECUACIONES Y TEOREMA DE PITÁGORAS"

1. Resuelve la ecuación: $\\frac{3x}{4} + \\sqrt{16} = 10 \\rightarrow x = 8$.
2. Matriz de coeficientes: $$\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}$$
3. Completa el espacio: ____________________
\`\`\``;
    const result = validateAndNormalizeDocumentOutput(raw);
    expect(result.cleanOutput).toContain('$\\frac{3x}{4} + \\sqrt{16} = 10 \\rightarrow x = 8$');
    expect(result.cleanOutput).toContain('$$\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}$$');
  });
});

describe('Resiliencia Curricular Multi-Área, Sanitización de Directivas y Enrutamiento', () => {
  it('elimina completamente directivas internas con corchetes anidados [ ] y registro multilínea', () => {
    const injected = `Diseña una ficha de fracciones

[DIRECTIVA DE FORMATO OBLIGATORIA: Genera una FICHA DE APLICACIÓN a 1 Columna (Primaria).
- Marcar con casillas '[ ]', líneas punteadas.
- NO uses formato preuniversitario].

[CONTEXTO PEDAGÓGICO DOCENTIA: Nivel: Primaria, Grado: 5°, Área Curricular: Matemática. Adapta con rigor el nivel cognitivo a este grado escolar peruano.]

[REGISTRO DE AVANCE CURRICULAR EN ESTE SALÓN (5° "A" Primaria)]:
- Última sesión desarrollada: "Sesión 01: Fracciones homogéneas" (Matemática)
- DIRECTIVA DE CONTINUIDAD: Si el docente solicita continuar no repitas los contenidos ya evaluados.`;

    const cleaned = stripInternalDirectives(injected);
    expect(cleaned).toBe('Diseña una ficha de fracciones');
    expect(cleaned).not.toContain('DIRECTIVA');
    expect(cleaned).not.toContain('CONTEXTO PEDAGÓGICO');
    expect(cleaned).not.toContain('Última sesión desarrollada');
  });

  it('genera sesiones específicas por área, grado de primaria/secundaria, tema y docente evaluadas >= 8.0 en CNEB', () => {
    const sessionCom = generatePedagogicalFallbackResponse({
      agentId: 'comunicacion',
      query: 'Elabora una sesión de aprendizaje sobre La noticia escolar',
      classroom: { grade: '6°', section: 'B', level: 'primaria', schoolName: 'I.E. 2048' },
      teacherName: 'Prof. Elena Quispe',
    });

    expect(sessionCom).toContain('Comunicación');
    expect(sessionCom).toContain('6° "B" de Primaria');
    expect(sessionCom).toContain('I.E. 2048');
    expect(sessionCom).toContain('Prof. Elena Quispe');
    expect(sessionCom.toUpperCase()).toContain('LA NOTICIA ESCOLAR');

    const audit = evaluatePedagogicalResponse(sessionCom);
    expect(audit.score).toBeGreaterThanOrEqual(8.0);
  });

  it('enruta correctamente usando IDs canónicos CNEB y IDs heredados', () => {
    const transfer = suggestAgentTransfer('comunicacion', 'Necesito una sesion de ecuaciones y algebra con metodo polya');
    expect(transfer).not.toBeNull();
    expect(transfer?.agentId).toBe('mateo');

    const staySame = suggestAgentTransfer('matematica', 'Dame problemas de fracciones para 2do');
    expect(staySame).toBeNull();
  });

  it('preserva bloques ```svg y ```mermaid anidados dentro de ```document sin eliminar su cierre', () => {
    const rawWithSvg = `\`\`\`document
ACTIVIDAD LÚDICA: PUPILETRAS

\`\`\`svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#FFFFFF"/></svg>
\`\`\`

CLAVE: A1
\`\`\``;
    const result = validateAndNormalizeDocumentOutput(rawWithSvg);
    const fenceLines = result.cleanOutput.split(/\r?\n/).filter((l) => /^```/.test(l.trim()));
    expect(fenceLines.length).toBe(4);
    expect(result.cleanOutput).toContain('```svg');
    expect(result.cleanOutput).toContain('</svg>\n```');
  });

  it('genera Unidad Didáctica, 4 instrumentos diferenciados, Ficha Informativa, Simulacro y Pupiletras SVG completos', () => {
    const unidad = generatePedagogicalFallbackResponse({
      agentId: 'matematica',
      query: 'Elabora una unidad didáctica sobre Fracciones en la vida diaria [DURACION_SEMANAS: 4 semanas]',
      classroom: { grade: '2°', section: 'A', level: 'secundaria', schoolName: 'I.E. 1234' },
      teacherName: 'Prof. Luis',
    });
    expect(unidad).toContain('UNIDAD DIDÁCTICA');
    expect(unidad).toContain('SECUENCIA DE SESIONES');
    expect(evaluatePedagogicalResponse(unidad).score).toBeGreaterThanOrEqual(8.0);

    const guia = generatePedagogicalFallbackResponse({
      agentId: 'evaluacion',
      query: 'Elabora una guía de observación para exposición oral',
    });
    expect(guia).toContain('GUÍA DE OBSERVACIÓN FORMATIVA');
    expect(guia).toContain('Conductas y Evidencias Esperadas');

    const escala = generatePedagogicalFallbackResponse({
      agentId: 'evaluacion',
      query: 'Diseña una escala de valoración para debate argumentativo',
    });
    expect(escala).toContain('ESCALA DE VALORACIÓN FORMATIVA');
    expect(escala).toContain('Casi siempre (A)');

    const cotejo = generatePedagogicalFallbackResponse({
      agentId: 'evaluacion',
      query: 'Elabora una lista de cotejo para resolución de problemas',
    });
    expect(cotejo).toContain('LISTA DE COTEJO FORMATIVA');
    expect(cotejo).toContain('| Sí | No |');

    const informativa = generatePedagogicalFallbackResponse({
      agentId: 'ciencia_tecnologia',
      query: 'Genera una ficha informativa sobre La célula eucariota',
    });
    expect(informativa).toContain('FICHA INFORMATIVA');
    expect(informativa).toContain('MARCO CONCEPTUAL SINTÉTICO');

    const simulacro = generatePedagogicalFallbackResponse({
      agentId: 'evaluacion',
      query: 'Genera un simulacro MINEDU de ascenso de escala con casuística pedagógica',
    });
    expect(simulacro).toContain('SIMULACRO MINEDU');
    expect(simulacro).toContain('CLAVE DE RESPUESTAS Y SUSTENTO PEDAGÓGICO');

    const pupiletras = generatePedagogicalFallbackResponse({
      agentId: 'ciencia_tecnologia',
      query: 'Crea un pupiletras sobre Ecosistemas [PALABRAS_PUPILETRAS: celula, biosfera, habitat, oxigeno, energia]',
    });
    expect(pupiletras).toContain('PUPILETRAS SOBRE');
    expect(pupiletras).toContain('```svg');
    expect(pupiletras).toContain('<svg');
    const validatedPupi = validateAndNormalizeDocumentOutput(pupiletras);
    expect(validatedPupi.cleanOutput).toContain('</svg>\n```');

    const sesionBuilder = generatePedagogicalFallbackResponse({
      agentId: 'matematica',
      query: 'Diseña una sesión de aprendizaje oficial alineada al CNEB (90 minutos, con inicio motivador, procesos didácticos del área en el desarrollo y cierre metacognitivo) sobre: "Ecuaciones lineales de primer grado". Incluye además una breve actividad de aplicación para el estudiante.',
    });
    expect(sesionBuilder.toUpperCase()).toContain('ECUACIONES LINEALES DE PRIMER GRADO');
    expect(sesionBuilder.toUpperCase()).not.toContain('APRENDIZAJE OFICIAL ALINEADA AL CNEB.DOCX');
  });
});

