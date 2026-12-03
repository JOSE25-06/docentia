/**
 * Contrato de Salida Estricta y Validador Normalizador — SKULL
 * Inspirado en BAML (BoundaryML) y Structured Outputs
 *
 * Garantiza que la respuesta del modelo hacia el motor de exportación a Word y PDF
 * nunca contenga tablas rotas, etiquetas sin cerrar o filas desalineadas,
 * incluso cuando se utilicen modelos compactos gratuitos.
 */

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

/**
 * Normaliza y repara deterministicamente el texto de salida para Word / PDF
 */
export function validateAndNormalizeDocumentOutput(raw: string): DocumentContractReport {
  const fixes: string[] = [];
  let content = raw || '';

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

