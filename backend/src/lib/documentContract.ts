/**
 * Contrato de Salida Estricta y Validador Normalizador — SKULL
 * Inspirado en BAML (BoundaryML) y Structured Outputs
 *
 * Garantiza que la respuesta del modelo hacia el motor de exportación a Word y PDF
 * nunca contenga tablas rotas, etiquetas sin cerrar o filas desalineadas,
 * incluso cuando se utilicen modelos compactos gratuitos.
 */

import { extractStructuredExamJson, validateAndNormalizeStructuredExamV2 } from './examSchema';
import { extractStructuredSessionJson, validateAndNormalizeStructuredSessionV2 } from './sessionSchema';

export interface MultipleChoiceExercise {
  numero: number;
  enunciado: string;
  opciones: string[]; // a, b, c, d, (e)
  recursoGrafico?: string;
}

export interface DocumentContractReport {
  isValid: boolean;
  hasDocumentBlock: boolean;
  tableCount: number;
  exerciseCount: number;
  hasAnswerKey: boolean;
  fixesApplied: string[];
  cleanOutput: string;
}

export interface ExamValidationResult {
  isExam: boolean;
  declaredTotal: number;
  computedSectionSum: number | null;
  computedItemSum: number | null;
  scoreValid: boolean;
  questionNumbers: number[];
  keyNumbers: number[];
  missingKeys: number[];
  extraKeys: number[];
  keysValid: boolean;
  issues: string[];
}

/**
 * Valida por código que un examen calificado sobre 20 puntos sume exactamente 20
 * y que cada ítem del solucionario corresponda 1:1 a una pregunta numerada del examen.
 */
export function validateExamScoresAndKeys(content: string): ExamValidationResult {
  const issues: string[] = [];
  const isExam = /(?:EXAMEN|EVALUACI[OÓ]N\s+(?:BIMESTRAL|TRIMESTRAL|ESCRITA|DIAGN[OÓ]STICA|SUMATIVA|DE\s+UNIDAD)|PRUEBA\s+(?:ESCRITA|OBJETIVA))/i.test(
    content.slice(0, 800)
  );

  // Separar cuerpo del estudiante del solucionario/matriz para no duplicar conteos
  const splitIdx = content.search(
    /^(?:#{1,3}\s*)?(?:SOLUCIONARIO|CLAVE\s+DE\s+RESPUESTAS?|MATRIZ\s+DE\s+ESPECIFICACIONES)\b/im
  );
  const studentBody = splitIdx >= 0 ? content.slice(0, splitIdx) : content;
  const teacherBody = splitIdx >= 0 ? content.slice(splitIdx) : '';

  // Detectar escala declarada (por defecto 20 en EBR Perú)
  const scaleMatch = content.match(/(?:puntaje\s*(?:total|m[aá]ximo)|nota\s*m[aá]xima|calificaci[oó]n)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(?:pts?|puntos?)/i);
  const declaredTotal = scaleMatch ? Number(scaleMatch[1]) : 20;

  // Sumar puntajes por sección: "I. COMPRENSIÓN ... (8 pts)" o "(8 puntos)"
  const sectionScoreRegex = /^(?:#{1,3}\s*)?(?:[IVX]{1,4}\.\s+[^\n]*?)\((\d+(?:\.\d+)?)\s*(?:pts?|puntos?)\)/gim;
  let sectionSum = 0;
  let sectionCount = 0;
  for (const m of studentBody.matchAll(sectionScoreRegex)) {
    sectionSum += Number(m[1]);
    sectionCount += 1;
  }
  const computedSectionSum = sectionCount > 0 ? Math.round(sectionSum * 100) / 100 : null;

  // Sumar puntajes por ítem: "1. ... (1 pto.)" o "(2 pts)"
  const itemScoreRegex = /^\s*\d{1,2}\.\s+[^\n]*?\((\d+(?:\.\d+)?)\s*(?:ptos?\.?|pts?\.?|puntos?)\)/gim;
  let itemSum = 0;
  let itemCount = 0;
  for (const m of studentBody.matchAll(itemScoreRegex)) {
    itemSum += Number(m[1]);
    itemCount += 1;
  }
  const computedItemSum = itemCount > 0 ? Math.round(itemSum * 100) / 100 : null;

  let scoreValid = true;
  if (isExam && declaredTotal === 20) {
    if (computedSectionSum !== null && Math.abs(computedSectionSum - 20) > 0.01) {
      scoreValid = false;
      issues.push(`La suma de puntajes por sección es ${computedSectionSum} y debe ser exactamente 20.`);
    }
    if (computedItemSum !== null && Math.abs(computedItemSum - 20) > 0.01) {
      scoreValid = false;
      issues.push(`La suma de puntajes por ítem es ${computedItemSum} y debe ser exactamente 20.`);
    }
  }

  // Extraer números de preguntas del cuerpo del estudiante
  const questionNumbers = Array.from(
    new Set(
      Array.from(studentBody.matchAll(/^\s*(\d{1,2})\.\s+\S/gm)).map((m) => Number(m[1]))
    )
  ).sort((a, b) => a - b);

  // Verificar continuidad 1..N
  for (let i = 0; i < questionNumbers.length; i++) {
    if (questionNumbers[i] !== i + 1) {
      issues.push(`Numeración discontinua en preguntas: se esperaba ${i + 1} y apareció ${questionNumbers[i]}.`);
      break;
    }
  }

  // Extraer números de ítems en clave/solucionario (detecta también sub-ítems erróneos tipo 14a)
  const keyNumbers: number[] = [];
  const subKeyMatches = Array.from(teacherBody.matchAll(/^\s*(\d{1,2}[a-z])\s*[\.\:\)\-]/gim)).map((m) => m[1]);
  if (subKeyMatches.length > 0) {
    issues.push(`La clave contiene sub-ítems (${subKeyMatches.join(', ')}) que no corresponden a la numeración continua del examen.`);
  }
  for (const m of teacherBody.matchAll(/^\s*(?:\*{0,2})(\d{1,2})(?:\*{0,2})\s*[\.\:\)\-]\s*[A-Ea-eVvFf\d]/gm)) {
    const n = Number(m[1]);
    if (!keyNumbers.includes(n)) keyNumbers.push(n);
  }
  keyNumbers.sort((a, b) => a - b);

  const missingKeys = teacherBody
    ? questionNumbers.filter((q) => !keyNumbers.includes(q))
    : [];
  const extraKeys = teacherBody
    ? keyNumbers.filter((k) => !questionNumbers.includes(k))
    : [];

  if (missingKeys.length > 0) {
    issues.push(`Faltan claves para las preguntas: ${missingKeys.join(', ')}.`);
  }
  if (extraKeys.length > 0) {
    issues.push(`La clave incluye ítems inexistentes en el examen: ${extraKeys.join(', ')}.`);
  }

  const keysValid = subKeyMatches.length === 0 && missingKeys.length === 0 && extraKeys.length === 0;

  return {
    isExam,
    declaredTotal,
    computedSectionSum,
    computedItemSum,
    scoreValid,
    questionNumbers,
    keyNumbers,
    missingKeys,
    extraKeys,
    keysValid,
    issues,
  };
}

/**
 * Normaliza y repara deterministicamente el texto de salida para Word / PDF
 */
export interface DocumentOutputOptions {
  expectedMinutes?: number;
  expectedQuestions?: number;
  vigesimal?: boolean;
}

export function validateAndNormalizeDocumentOutput(raw: string, options: DocumentOutputOptions = {}): DocumentContractReport {
  const fixes: string[] = [];
  let content = raw || '';

  // 0. Fast-path para Examen Estructurado JSON V2 (Capa 1)
  const structuredJson = extractStructuredExamJson(content);
  if (structuredJson) {
    const v2Report = validateAndNormalizeStructuredExamV2(structuredJson, {
      expectedQuestions: options.expectedQuestions,
      vigesimalTotal: options.vigesimal ? 20 : undefined,
    });
    if (v2Report.normalized) {
      const normalizedJson = JSON.stringify(v2Report.normalized, null, 2);
      const cleanOutput = `\`\`\`document\n${normalizedJson}\n\`\`\``;
      if (!v2Report.valid) {
        fixes.push(...v2Report.errors);
      } else {
        fixes.push('Examen JSON V2 validado y numerado programáticamente.');
      }
      return {
        isValid: v2Report.valid,
        hasDocumentBlock: true,
        tableCount: 0,
        exerciseCount: v2Report.questionCount,
        hasAnswerKey: (v2Report.normalized.clave_respuestas || []).length > 0,
        fixesApplied: fixes,
        cleanOutput,
      };
    }
  }

  // 0b. Fast-path para Sesión de Aprendizaje JSON V2
  const structuredSession = extractStructuredSessionJson(content);
  if (structuredSession) {
    const sReport = validateAndNormalizeStructuredSessionV2(structuredSession, { expectedMinutes: options.expectedMinutes });
    if (sReport.normalized) {
      const normalizedJson = JSON.stringify(sReport.normalized, null, 2);
      const cleanOutput = `\`\`\`document\n${normalizedJson}\n\`\`\``;
      fixes.push(
        sReport.valid
          ? `Sesión JSON V2 validada (${sReport.totalMinutes} min exactos).`
          : sReport.errors.join('; ')
      );
      return {
        isValid: sReport.valid,
        hasDocumentBlock: true,
        tableCount: 3,
        exerciseCount: (sReport.normalized.lista_cotejo || []).length,
        hasAnswerKey: false,
        fixesApplied: fixes,
        cleanOutput,
      };
    }
  }

  // 1. Limpieza de bloques de código internos anidados dentro de ```document (preservando ```svg, ```mermaid y ```chart)
  if (content.includes('```document')) {
    const docStart = content.indexOf('```document');
    const docEnd = content.lastIndexOf('```');
    if (docEnd > docStart + 11) {
      const before = content.slice(0, docStart + 11);
      const inner = content.slice(docStart + 11, docEnd);
      const after = content.slice(docEnd);

      const innerLines = inner.split(/\r?\n/);
      const sanitizedInnerLines: string[] = [];
      let inVisualBlock = false;
      let strippedNested = false;

      for (const rawLine of innerLines) {
        const trimmedLine = rawLine.trim();
        if (!inVisualBlock) {
          if (/^```(?:svg|mermaid|chart)\b/i.test(trimmedLine)) {
            inVisualBlock = true;
            sanitizedInnerLines.push(rawLine);
          } else if (/^```(?:markdown|table|text|code)?\s*$/i.test(trimmedLine)) {
            strippedNested = true;
          } else {
            sanitizedInnerLines.push(rawLine);
          }
        } else {
          sanitizedInnerLines.push(rawLine);
          if (trimmedLine === '```') {
            inVisualBlock = false;
          }
        }
      }

      if (inVisualBlock) {
        sanitizedInnerLines.push('```');
        strippedNested = true;
      }

      const cleanedInner = sanitizedInnerLines.join('\n');
      if (strippedNested || cleanedInner !== inner) {
        content = before + cleanedInner + after;
        fixes.push('Se eliminaron bloques de código redundantes dentro de ```document preservando gráficos SVG/Mermaid/Chart.');
      }
    }
  }

  // 2. Asegurar que las etiquetas de bloque ```document estén balanceadas correctamente
  let hasDocumentBlock = false;
  const rawLinesForFenceCheck = content.split(/\r?\n/);
  const fenceLines = rawLinesForFenceCheck.filter((l) => /^```/.test(l.trim()));
  if (fenceLines.length > 0 || /```(?:document|markdown)?/i.test(content)) {
    hasDocumentBlock = true;
    if (fenceLines.length % 2 !== 0) {
      content += '\n```';
      fixes.push('Se cerró automáticamente el bloque ```document que quedó truncado.');
    }
  }

  // 3. Limpieza de caracteres residuales de terminal o cajas ASCII (┌ ─ │ └ etc)
  const hadAsciiArt = /[\u2500-\u257F\u2580-\u25FF]/.test(content);
  if (hadAsciiArt) {
    content = content.replace(/[\u2500-\u257F\u2580-\u25FF]/g, ' ');
    fixes.push('Se eliminaron caracteres gráficos ASCII art incompatibles con Word.');
  }

  // 4. Limpieza de secuencias de barras invertidas o barras escapadas (\_\_\_ o \\\\\\ o ///////)
  // Protegiendo bloques visuales (svg/mermaid/chart) y fórmulas LaTeX ($...$ y $$...$$) para no destruir sintaxis.
  const mathPlaceholders: string[] = [];
  content = content.replace(/```(?:svg|mermaid|chart)\b[\s\S]*?\r?\n```|\$\$[\s\S]+?\$\$|\$[^$\n]+?\$/gi, (protectedBlock) => {
    const token = `__SKULL_MATH_TOKEN_${mathPlaceholders.length}__`;
    mathPlaceholders.push(protectedBlock);
    return token;
  });

  const hadSlashesOrEscapes = /(?:\\_){2,}|\\{2,}|\/{4,}|[a-eA-E]\)\s*\\+/.test(content);
  if (hadSlashesOrEscapes) {
    content = content
      .replace(/([a-eA-E]\)\s*)\\+\s*/g, '$1_____ ')
      .replace(/(?:\\_){2,}/g, '____________________')
      .replace(/\\{2,}/g, '____________________')
      .replace(/\/{4,}/g, '____________________')
      .replace(/\\+/g, '');
    fixes.push('Se normalizaron barras invertidas y guiones escapados a líneas de respuesta limpias.');
  }

  if (mathPlaceholders.length > 0) {
    content = content.replace(/__SKULL_MATH_TOKEN_(\d+)__/g, (_m, idx) => mathPlaceholders[Number(idx)] ?? '');
  }

  // 3. Normalización de tablas Markdown
  const lines = content.split(/\r?\n/);
  const normalizedLines: string[] = [];
  let inTable = false;
  let tableHeaderCols = 0;
  let tableCount = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Detección de fila de tabla
    if (trimmed.startsWith('|') && trimmed.includes('|', 1)) {
      if (!inTable) {
        inTable = true;
        tableCount++;
        // Contar columnas esperadas
        const rawCells = trimmed.split('|').filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);
        tableHeaderCols = Math.max(rawCells.length, 1);
      }

      // Asegurar que comience y termine con pipe
      let fixedLine = trimmed;
      if (!fixedLine.startsWith('|')) fixedLine = '| ' + fixedLine;
      if (!fixedLine.endsWith('|')) fixedLine = fixedLine + ' |';

      // Si es la fila separadora (|---|---|), normalizarla
      if (/^\|?[\s\-:|]+\|?$/.test(fixedLine) && fixedLine.includes('-')) {
        const sepParts = Array(tableHeaderCols).fill('---');
        fixedLine = `| ${sepParts.join(' | ')} |`;
      } else {
        // Limpiar asteriscos markdown en las celdas de tablas (| **Dato:** | -> | Dato: |)
        const cellParts = fixedLine.split('|').map((part, pIdx, arr) => {
          if (pIdx === 0 || pIdx === arr.length - 1) return part;
          const cleanPart = part
            .replace(/\*{3}([^*]+)\*{3}/g, '$1')
            .replace(/\*{2}([^*]+)\*{2}/g, '$1')
            .replace(/\*([^*]+)\*/g, '$1')
            .replace(/\*+/g, '')
            .trim();
          return ` ${cleanPart} `;
        });
        fixedLine = cellParts.join('|');
      }

      normalizedLines.push(fixedLine);
    } else {
      // Limpiar asteriscos huérfanos al inicio de notas o párrafos (ej. "*Nota pedagógica:" -> "Nota pedagógica:")
      const cleanLine = line.replace(/^\s*\*{1,2}([A-ZÁÉÍÓÚÑ])/i, '$1');
      // Si estábamos en una tabla y la línea no empieza con pipe pero tiene continuación
      if (inTable) {
        // Si es una línea vacía o encabezado, la tabla terminó
        if (!trimmed || /^#{1,4}\s/.test(trimmed) || /^[A-Z0-9\.\s]{3,}:/i.test(trimmed)) {
          inTable = false;
          tableHeaderCols = 0;
          normalizedLines.push(cleanLine);
        } else if (trimmed.startsWith('•') || trimmed.startsWith('-')) {
          // Si era una viñeta dentro de una celda que el LLM partió en nueva línea,
          // fusionarla con la última celda de la fila anterior mediante <br>
          if (normalizedLines.length > 0 && normalizedLines[normalizedLines.length - 1].endsWith('|')) {
            const lastIdx = normalizedLines.length - 1;
            const prevRow = normalizedLines[lastIdx];
            const lastPipeIdx = prevRow.lastIndexOf('|', prevRow.length - 2);
            if (lastPipeIdx !== -1) {
              const cellContent = prevRow.substring(lastPipeIdx + 1, prevRow.length - 1).trim();
              const newCellContent = cellContent ? `${cellContent}<br>${trimmed}` : trimmed;
              normalizedLines[lastIdx] = prevRow.substring(0, lastPipeIdx + 1) + ` ${newCellContent} |`;
              fixes.push('Se fusionó una viñeta multilínea partida dentro de la celda de la tabla usando <br>.');
              continue;
            }
          }
          inTable = false;
          normalizedLines.push(cleanLine);
        } else {
          inTable = false;
          normalizedLines.push(cleanLine);
        }
      } else {
        normalizedLines.push(cleanLine);
      }
    }
  }

  content = normalizedLines.join('\n');

  // 5. Reordenamiento canónico de secciones pedagógicas CNEB si el modelo generó anexos en desorden
  if (/(?:SESI[ÓO]N\s+DE\s+APRENDIZAJE|DATOS\s+INFORMATIVOS|MOMENTOS\s+DE\s+LA\s+SESI[ÓO]N|SECUENCIA\s+DID[AÁ]CTICA)/i.test(content)) {
    const sectionDelimiter = /(?=(?:^|\n)(?:#{1,3}\s*)?(?:ANEXO\s+[12]|ANEXOS?\b|LISTA\s+DE\s+COTEJO|R[UÚ]BRICA|MATERIALES\s+Y\s*(?:\/?O\s*)?RECURSOS|RECURSOS\s+Y\s+MATERIALES|FICHA\s+DE\s+TRABAJO|FICHA\s+DE\s+ACTIVIDAD))/i;
    const match = content.search(sectionDelimiter);
    if (match !== -1) {
      const mainBody = content.slice(0, match).trim();
      const tail = content.slice(match);
      const rawChunks = tail.split(/(?=(?:^|\n)(?:#{1,3}\s*)?(?:ANEXO\s+[12]|ANEXOS?\b|LISTA\s+DE\s+COTEJO|R[UÚ]BRICA|MATERIALES\s+Y\s*(?:\/?O\s*)?RECURSOS|RECURSOS\s+Y\s+MATERIALES|FICHA\s+DE\s+TRABAJO|FICHA\s+DE\s+ACTIVIDAD))/i);
      const chunks = rawChunks.map(c => c.trim()).filter(Boolean);

      if (chunks.length > 1) {
        const materialesChunks: string[] = [];
        const fichaChunks: string[] = [];
        const instrumentoChunks: string[] = [];
        const otherChunks: string[] = [];
        let foundDisorder = false;
        let seenAnexo = false;

        for (const chunk of chunks) {
          const firstLine = chunk.split('\n')[0].toUpperCase();
          if (/MATERIALES|RECURSOS/i.test(firstLine)) {
            if (seenAnexo) foundDisorder = true;
            materialesChunks.push(chunk);
          } else if (/ANEXO\s*1|FICHA\s+DE\s+(?:TRABAJO|ACTIVIDAD|APRENDIZAJE)/i.test(firstLine)) {
            seenAnexo = true;
            fichaChunks.push(chunk);
          } else if (/ANEXO\s*2|LISTA\s+DE\s+COTEJO|R[UÚ]BRICA|INSTRUMENTO/i.test(firstLine)) {
            if (fichaChunks.length === 0) foundDisorder = true;
            seenAnexo = true;
            instrumentoChunks.push(chunk);
          } else {
            otherChunks.push(chunk);
          }
        }

        if (foundDisorder) {
          const ordered: string[] = [mainBody];
          if (materialesChunks.length > 0) ordered.push(...materialesChunks);
          if (otherChunks.length > 0) ordered.push(...otherChunks);
          if (fichaChunks.length > 0) ordered.push(...fichaChunks);
          if (instrumentoChunks.length > 0) ordered.push(...instrumentoChunks);
          content = ordered.filter(Boolean).join('\n\n---\n\n');
          fixes.push('Se normalizó el orden cronológico de secciones CNEB (Materiales antes de Anexos, Anexo 1 antes de Anexo 2).');
        }
      }
    }
  }

  // 6. Limpieza de fragmentos residuales de código JSON suelto en enunciados
  if (/\{\s*"type"\s*:\s*"(?:line|bar|pie)"/i.test(content) && !/```chart\b/i.test(content)) {
    content = content.replace(/(?:```chart\b|\bchart\s*\{)[\s\S]*?\}\s*(?:```)?/gi, '');
    content = content.replace(/\{\s*"type"\s*:\s*"(?:line|bar|pie)"[\s\S]*?\}/gi, '');
    fixes.push('Se eliminaron fragmentos residuales de código JSON en texto de actividades.');
  }

  // 7. Separación determinista de encabezados de sección pegados al final de una línea (ej. "...así que II. EJERCICIOS PRÁCTICOS:")
  const gluedSectionRegex =
    /([^\n|])\s+((?:[IVX]{1,4}\.\s+(?:EJERCICIOS|PREGUNTAS|COMPRENSI[ÓO]N|APLICACI[ÓO]N|RAZONAMIENTO|AUTOEVALUACI[ÓO]N|RETO\s+EXTRA|DATOS\s+INFORMATIVOS|PROP[ÓO]SITOS?|SECUENCIA|MATERIALES)[^\n|]{0,70})|(?:RECOMENDACIONES\s+PEDAG[ÓO]GICAS\s*:|SOLUCIONARIO(?:\s+Y\s+MATRIZ)?\s*:?))/gi;
  if (gluedSectionRegex.test(content)) {
    content = content.replace(gluedSectionRegex, '$1\n\n## $2');
    fixes.push('Se separaron encabezados de sección que estaban pegados al final de una oración.');
  }

  // 8. Limpieza editorial: erratas, fugas de chat/IA, atribución falsa CC-MINEDU y casillas reales
  const beforeEditorial = content;
  content = content
    .replace(/\bVERDERO\s+O\s+FALSO\b/gi, 'VERDADERO O FALSO')
    .replace(/\bTIPO\s*\(\s*\)/gi, 'TIPO')
    .replace(/\[\s*\]/g, '☐')
    .replace(/^[ \t]*¿Necesitas\s+(?:ajustar|que|agregar|alg[uú]n|otro)[^\n]*$/gim, '')
    .replace(/^[ \t]*Versi[oó]n\s+imprimible\s+optimizada[^\n]*$/gim, '')
    .replace(/\[Texto\s+de\s+\d+\s+palabras[^\]]*\]/gi, '')
    .replace(/^[ \t]*Nota\s*:\s*Texto\s+argumentativo\s+completo\s+incluido\s+al\s+dorso[^\n]*$/gim, '')
    .replace(/^[ \t]*Material\s+desarrollado\s+bajo\s+licencia\s+Creative\s+Commons[^\n]*$/gim, '')
    .replace(/\bAdministrador\s+Principal\b/gi, '____________________')
    .replace(/\bDIRECTORA\s+DOCENTE\s+DEL\s+[AÁ]REA\b/gi, 'DOCENTE DEL ÁREA')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (content !== beforeEditorial) {
    fixes.push('Se eliminaron fugas de chat/IA, erratas editoriales y atribuciones falsas, y se estandarizaron casillas (☐).');
  }

  // 4. Conteo de ejercicios y verificación de clave de respuestas
  const exerciseMatches = content.match(/^\s*\d{1,2}\.\s+[^\n]+/gm) || [];
  const exerciseCount = exerciseMatches.length;

  const hasAnswerKey = /(?:CLAVE\s+DE\s+RESPUESTAS?|RESPUESTAS?|SOLUCIONARIO)\s*:/i.test(content);

  return {
    isValid: true,
    hasDocumentBlock,
    tableCount,
    exerciseCount,
    hasAnswerKey,
    fixesApplied: fixes,
    cleanOutput: content,
  };
}

