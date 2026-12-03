export interface PlacedWord {
  word: string;
  clue: string;
  row: number; // 0-based
  col: number; // 0-based
  direction: 'Horizontal' | 'Vertical' | 'Diagonal';
}

export interface PupiletrasData {
  topic: string;
  size: number;
  grid: string[][];
  placedWords: PlacedWord[];
  svg: string;
}

const DEFAULT_WORD_BANKS: Record<string, Array<{ word: string; clue: string }>> = {
  matematica: [
    { word: 'FRACCION', clue: 'Expresión que representa partes de una unidad (numerador y denominador).' },
    { word: 'ECUACION', clue: 'Igualdad matemática entre dos expresiones que contiene al menos una incógnita.' },
    { word: 'POLIGONO', clue: 'Figura plana cerrada delimitada por segmentos de recta consecutivos.' },
    { word: 'ANGULO', clue: 'Abertura comprendida entre dos rayos que comparten un vértice común.' },
    { word: 'PROMEDIO', clue: 'Medida de tendencia central obtenida al sumar datos y dividir entre el total.' },
    { word: 'PITAGORAS', clue: 'Teorema que relaciona los catetos y la hipotenusa en todo triángulo rectángulo.' },
    { word: 'PERIMETRO', clue: 'Suma total de las longitudes del contorno de una figura geométrica.' },
    { word: 'PORCENTAJE', clue: 'Razón matemática que expresa una proporción respecto a cien unidades.' },
  ],
  comunicacion: [
    { word: 'METAFORA', clue: 'Figura literaria que identifica un término real con otro imaginario.' },
    { word: 'COHESION', clue: 'Propiedad textual que enlaza oraciones mediante conectores y referentes.' },
    { word: 'INFERENCIA', clue: 'Deducción lógica de ideas implícitas a partir de pistas del texto.' },
    { word: 'SINONIMO', clue: 'Palabra que comparte un significado similar o equivalente con otra.' },
    { word: 'NARRADOR', clue: 'Voz ficticia encargada de relatar los acontecimientos de una historia.' },
    { word: 'SUMILLADO', clue: 'Estrategia de síntesis breve anotada al margen de cada párrafo.' },
    { word: 'ARGUMENTO', clue: 'Razonamiento o evidencia que respalda la tesis de un texto persuasivo.' },
    { word: 'DISCURSO', clue: 'Exposición oral o escrita estructurada para comunicar ideas con propósito.' },
  ],
  ciencia_tecnologia: [
    { word: 'HIPOTESIS', clue: 'Posible respuesta explicativa que se pone a prueba en una indagación.' },
    { word: 'VARIABLE', clue: 'Factor o característica medible que puede cambiar en un experimento.' },
    { word: 'CELULA', clue: 'Unidad anatómica, funcional y genética fundamental de todo ser vivo.' },
    { word: 'ECOSISTEMA', clue: 'Sistema natural formado por seres vivos y el medio físico que habitan.' },
    { word: 'ATOMO', clue: 'Partícula básica de la materia compuesta por núcleo y electrones.' },
    { word: 'ENERGIA', clue: 'Capacidad física de un sistema para realizar trabajo o producir cambios.' },
    { word: 'OXIGENO', clue: 'Elemento químico indispensable para la respiración celular aeróbica.' },
    { word: 'PROTOTIPO', clue: 'Modelo inicial funcional construido para validar una solución tecnológica.' },
  ],
  ciencias_sociales: [
    { word: 'FUENTES', clue: 'Testimonios, objetos o documentos que permiten reconstruir el pasado.' },
    { word: 'HISTORIA', clue: 'Ciencia social que estudia los procesos de cambio y permanencia humana.' },
    { word: 'TERRITORIO', clue: 'Espacio geográfico construido históricamente por la relación sociedad-ambiente.' },
    { word: 'CULTURA', clue: 'Conjunto de saberes, lenguas, prácticas y valores de una comunidad.' },
    { word: 'ECONOMIA', clue: 'Gestión responsable de recursos limitados para satisfacer necesidades.' },
    { word: 'SOCIEDAD', clue: 'Conjunto de personas que conviven bajo normas comunes y tradiciones.' },
  ],
  dpcc: [
    { word: 'IDENTIDAD', clue: 'Conjunto de rasgos y valores propios que definen a cada persona.' },
    { word: 'AUTOESTIMA', clue: 'Valoración positiva y respetuosa que una persona tiene sobre sí misma.' },
    { word: 'EMPATIA', clue: 'Capacidad de ponerse en el lugar del otro y comprender sus emociones.' },
    { word: 'ASERTIVIDAD', clue: 'Habilidad de expresar opiniones y defender derechos con respeto.' },
    { word: 'CONVIVENCIA', clue: 'Relación armónica basada en normas consensuadas y respeto mutuo.' },
    { word: 'DILEMA', clue: 'Situación que confronta valores éticos y exige deliberación moral.' },
    { word: 'CIUDADANIA', clue: 'Ejercicio responsable de derechos y deberes para el bien común.' },
    { word: 'DEMOCRACIA', clue: 'Sistema social y de gobierno basado en derechos y participación.' },
  ],
  ept: [
    { word: 'EMPATIZAR', clue: 'Primera fase del Design Thinking centrada en observar al usuario.' },
    { word: 'PROTOTIPO', clue: 'Versión tangible y económica para validar una propuesta innovadora.' },
    { word: 'USUARIO', clue: 'Persona o segmento real a quien busca beneficiar un emprendimiento.' },
    { word: 'PROPUESTA', clue: 'Valor diferencial que resuelve un problema concreto mejor que otras opciones.' },
    { word: 'INNOVAR', clue: 'Transformar ideas creativas en productos o servicios útiles para la comunidad.' },
    { word: 'MERCADO', clue: 'Espacio físico o digital donde interactúan oferta y demanda.' },
    { word: 'COSTOS', clue: 'Valor monetario de los insumos y procesos necesarios para producir.' },
    { word: 'EQUIPO', clue: 'Grupo colaborativo que articula roles hacia metas emprendedoras.' },
  ],
  primaria: [
    { word: 'FAMILIA', clue: 'Primer espacio de afecto, cuidado y convivencia de los niños.' },
    { word: 'RESPETO', clue: 'Trato amable que reconoce el valor de cada compañero del aula.' },
    { word: 'NATURALEZA', clue: 'Entorno de plantas, animales, agua y aire que debemos cuidar juntos.' },
    { word: 'LECTURA', clue: 'Aventura de comprender cuentos, afiches y mensajes escritos.' },
    { word: 'NUMEROS', clue: 'Símbolos que usamos para contar, medir, ordenar y repartir.' },
    { word: 'JUEGO', clue: 'Actividad divertida con reglas que nos ayuda a aprender en equipo.' },
    { word: 'AMISTAD', clue: 'Vínculo de apoyo mutuo, alegría y solidaridad entre compañeros.' },
    { word: 'SALUD', clue: 'Bienestar integral logrado mediante alimentación nutritiva e higiene.' },
  ],
  evaluacion: [
    { word: 'CRITERIO', clue: 'Referente específico que describe lo observable en una evidencia.' },
    { word: 'RUBRICA', clue: 'Instrumento con niveles graduados de desempeño (C, B, A, AD).' },
    { word: 'EVIDENCIA', clue: 'Producción o actuación del estudiante que demuestra su competencia.' },
    { word: 'WILSON', clue: 'Escalera formativa con 4 pasos para retroalimentar por descubrimiento.' },
    { word: 'COTEJO', clue: 'Lista de verificación binaria de presencia o ausencia de indicadores.' },
    { word: 'ESTANDAR', clue: 'Descripción holística del desarrollo esperado al concluir un ciclo CNEB.' },
    { word: 'LOGRO', clue: 'Nivel alcanzado por el estudiante respecto al propósito planteado.' },
    { word: 'MEJORA', clue: 'Acción reflexiva orientada a superar dificultades de aprendizaje.' },
  ],
  tutoria: [
    { word: 'EMPATIA', clue: 'Capacidad de ponerse en el lugar emocional de otra persona.' },
    { word: 'ASERTIVO', clue: 'Estilo de comunicación que expresa ideas con firmeza y respeto.' },
    { word: 'CONVIVENCIA', clue: 'Forma armoniosa y democrática de compartir el espacio escolar.' },
    { word: 'IDENTIDAD', clue: 'Valoración consciente de quiénes somos, nuestras raíces y metas.' },
    { word: 'DIALOGO', clue: 'Conversación abierta que permite resolver diferencias sin violencia.' },
    { word: 'CUIDADO', clue: 'Actitud preventiva de protección hacia el bienestar propio y ajeno.' },
    { word: 'RESILIENCIA', clue: 'Fortaleza emocional para aprender y sobreponerse a la adversidad.' },
    { word: 'METAS', clue: 'Objetivos claros que orientan nuestro proyecto de vida personal.' },
  ],
};

function normalizeWord(raw: string): string {
  return raw
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, (m) => (m === '\u0303' ? '\u0303' : '')) // preserve Ñ tilde check below
    .replace(/[^A-Z]/g, '');
}

function sanitizeSpanishWord(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[ÁÀÄ]/g, 'A')
    .replace(/[ÉÈË]/g, 'E')
    .replace(/[ÍÌÏ]/g, 'I')
    .replace(/[ÓÒÖ]/g, 'O')
    .replace(/[ÚÙÜ]/g, 'U')
    .replace(/[^A-ZÑ]/g, '');
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr: string) {
  let state = hashSeed(seedStr) || 123456789;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function selectWordBankForTopic(
  skillId: string,
  topic: string,
  customWordsRaw?: string
): Array<{ word: string; clue: string }> {
  const cleanCustom = (customWordsRaw || '')
    .split(/[,;\n]+/)
    .map((w) => w.trim())
    .filter(Boolean);

  if (cleanCustom.length >= 3) {
    const valid = cleanCustom
      .map((raw) => ({
        word: sanitizeSpanishWord(raw),
        clue: `Concepto clave asociado a "${topic || 'la sesión'}" (${raw}).`,
      }))
      .filter((w) => w.word.length >= 3 && w.word.length <= 12)
      .slice(0, 10);
    if (valid.length >= 3) return valid;
  }

  const normalizedKey = (skillId || 'comunicacion').toLowerCase().trim();
  const alias: Record<string, string> = {
    mateo: 'matematica',
    carmen: 'comunicacion',
    diego: 'ciencia_tecnologia',
    rosa: 'ciencias_sociales',
    sociales: 'ciencias_sociales',
    hugo: 'dpcc',
    dpcc: 'dpcc',
    carlos: 'ept',
    lucia: 'primaria',
    patricia: 'evaluacion',
    andres: 'tutoria',
  };
  const areaKey = alias[normalizedKey] || normalizedKey;
  const bank = DEFAULT_WORD_BANKS[areaKey] || DEFAULT_WORD_BANKS.comunicacion;

  // Si el tópico incluye palabras distintivas >=5 letras, incorporamos hasta 2 palabras del tópico al inicio
  const topicWords = (topic || '')
    .split(/\s+/)
    .map((w) => sanitizeSpanishWord(w))
    .filter((w) => w.length >= 5 && w.length <= 12 && !/^(SOBRE|PARA|CLASE|SESION|TEMA|GRADO)$/.test(w));

  const merged: Array<{ word: string; clue: string }> = [];
  const seen = new Set<string>();

  for (const tw of topicWords.slice(0, 2)) {
    if (!seen.has(tw)) {
      seen.add(tw);
      merged.push({
        word: tw,
        clue: `Término central del tema trabajado en clase: "${topic}".`,
      });
    }
  }
  for (const item of bank) {
    const clean = sanitizeSpanishWord(item.word);
    if (clean && !seen.has(clean) && merged.length < 8) {
      seen.add(clean);
      merged.push({ word: clean, clue: item.clue });
    }
  }
  return merged;
}

export function generatePupiletrasData(
  topic: string,
  skillId: string,
  customWordsRaw?: string
): PupiletrasData {
  const words = selectWordBankForTopic(skillId, topic, customWordsRaw);
  const longestWord = words.reduce((acc, w) => Math.max(acc, w.word.length), 8);
  const size = longestWord > 11 ? 14 : 12;

  const rng = createRng(`${topic}|${skillId}|${words.map((w) => w.word).join(',')}`);
  const grid: string[][] = Array.from({ length: size }, () => Array(size).fill(''));

  const dirs: Array<{ dr: number; dc: number; label: PlacedWord['direction'] }> = [
    { dr: 0, dc: 1, label: 'Horizontal' },
    { dr: 1, dc: 0, label: 'Vertical' },
    { dr: 1, dc: 1, label: 'Diagonal' },
  ];

  const placedWords: PlacedWord[] = [];
  const sortedWords = [...words].sort((a, b) => b.word.length - a.word.length);

  for (const item of sortedWords) {
    const word = item.word;
    if (word.length > size) continue;

    let placed = false;
    for (let attempt = 0; attempt < 180; attempt++) {
      const dir = dirs[Math.floor(rng() * dirs.length)];
      const maxR = dir.dr === 0 ? size - 1 : size - word.length;
      const maxC = dir.dc === 0 ? size - 1 : size - word.length;
      if (maxR < 0 || maxC < 0) continue;

      const r0 = Math.floor(rng() * (maxR + 1));
      const c0 = Math.floor(rng() * (maxC + 1));

      let fits = true;
      for (let k = 0; k < word.length; k++) {
        const rr = r0 + dir.dr * k;
        const cc = c0 + dir.dc * k;
        const cell = grid[rr][cc];
        if (cell !== '' && cell !== word[k]) {
          fits = false;
          break;
        }
      }

      if (fits) {
        for (let k = 0; k < word.length; k++) {
          grid[r0 + dir.dr * k][c0 + dir.dc * k] = word[k];
        }
        placedWords.push({
          word,
          clue: item.clue,
          row: r0,
          col: c0,
          direction: dir.label,
        });
        placed = true;
        break;
      }
    }

    if (!placed) {
      // Fallback determinista garantizado recorriendo filas/columnas
      outer: for (const dir of dirs) {
        for (let r0 = 0; r0 < size; r0++) {
          for (let c0 = 0; c0 < size; c0++) {
            const endR = r0 + dir.dr * (word.length - 1);
            const endC = c0 + dir.dc * (word.length - 1);
            if (endR >= size || endC >= size) continue;
            let fits = true;
            for (let k = 0; k < word.length; k++) {
              const cell = grid[r0 + dir.dr * k][c0 + dir.dc * k];
              if (cell !== '' && cell !== word[k]) {
                fits = false;
                break;
              }
            }
            if (fits) {
              for (let k = 0; k < word.length; k++) {
                grid[r0 + dir.dr * k][c0 + dir.dc * k] = word[k];
              }
              placedWords.push({
                word,
                clue: item.clue,
                row: r0,
                col: c0,
                direction: dir.label,
              });
              break outer;
            }
          }
        }
      }
    }
  }

  const alphabet = 'ABCDEEFGHIIJLMNOPQRSTUVXYZ';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!grid[r][c]) {
        grid[r][c] = alphabet[Math.floor(rng() * alphabet.length)];
      }
    }
  }

  const svg = renderPupiletrasSvg(topic, grid, placedWords);
  return { topic, size, grid, placedWords, svg };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderPupiletrasSvg(
  topic: string,
  grid: string[][],
  placedWords: PlacedWord[]
): string {
  const size = grid.length;
  const cell = size >= 14 ? 30 : 34;
  const startX = 48;
  const startY = 58;
  const gridWidth = size * cell;
  const rightPanelX = startX + gridWidth + 24;
  const totalWidth = rightPanelX + 205;
  const gridBottom = startY + size * cell;
  const totalHeight = Math.max(gridBottom + 28, 490);

  const colHeaders = Array.from({ length: size }, (_, i) => {
    const cx = startX + i * cell + cell / 2;
    return `<text x="${cx}" y="${startY - 10}" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="#1E3A8A">${i + 1}</text>`;
  }).join('');

  const rowHeaders = Array.from({ length: size }, (_, i) => {
    const cy = startY + i * cell + cell / 2 + 4;
    const letter = String.fromCharCode(65 + i);
    return `<text x="${startX - 16}" y="${cy}" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="#1E3A8A">${letter}</text>`;
  }).join('');

  const cellsSvg: string[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const x = startX + c * cell;
      const y = startY + r * cell;
      cellsSvg.push(
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1"/>` +
          `<text x="${x + cell / 2}" y="${y + cell / 2 + 5}" text-anchor="middle" font-family="Consolas, monospace" font-size="${size >= 14 ? 14 : 15}" font-weight="bold" fill="#0F172A">${escapeXml(grid[r][c])}</text>`
      );
    }
  }

  const wordRowsSvg = placedWords
    .map((pw, idx) => {
      const y = startY + 46 + idx * 32;
      return (
        `<rect x="${rightPanelX + 10}" y="${y - 14}" width="13" height="13" rx="3" fill="#FFFFFF" stroke="#1E3A8A" stroke-width="1.4"/>` +
        `<text x="${rightPanelX + 30}" y="${y - 3}" font-family="Arial, sans-serif" font-size="12" font-weight="bold" fill="#0F172A">${escapeXml(pw.word)}</text>`
      );
    })
    .join('');

  const safeTopic = escapeXml((topic || 'Actividad Lúdica CNEB').slice(0, 48).toUpperCase());

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${totalHeight}" width="${totalWidth}" height="${totalHeight}" style="background:#FFFFFF">
  <rect x="0" y="0" width="${totalWidth}" height="${totalHeight}" fill="#FFFFFF" stroke="#1E3A8A" stroke-width="2" rx="10"/>
  <rect x="0" y="0" width="${totalWidth}" height="38" fill="#1E3A8A" rx="8"/>
  <text x="18" y="24" font-family="Arial, sans-serif" font-size="13" font-weight="bold" fill="#FFFFFF">PUPILETRAS PEDAGÓGICO: ${safeTopic}</text>
  ${colHeaders}
  ${rowHeaders}
  <rect x="${startX}" y="${startY}" width="${gridWidth}" height="${gridWidth}" fill="none" stroke="#1E3A8A" stroke-width="2"/>
  ${cellsSvg.join('')}
  <rect x="${rightPanelX}" y="${startY}" width="185" height="${Math.min(gridWidth, Math.max(220, placedWords.length * 34 + 54))}" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.2" rx="8"/>
  <text x="${rightPanelX + 12}" y="${startY + 22}" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="#1E3A8A">PALABRAS A ENCONTRAR</text>
  <line x1="${rightPanelX + 10}" y1="${startY + 30}" x2="${rightPanelX + 175}" y2="${startY + 30}" stroke="#CBD5E1" stroke-width="1"/>
  ${wordRowsSvg}
</svg>`;
}

export function buildPupiletrasDocumentMarkdown(params: {
  topic: string;
  skillId: string;
  areaLabel: string;
  gradeLabel: string;
  schoolName?: string;
  teacherName?: string;
  customWordsRaw?: string;
}): string {
  const {
    topic,
    skillId,
    areaLabel,
    gradeLabel,
    schoolName = 'Institución Educativa',
    teacherName = 'Prof. Docente Especialista',
    customWordsRaw,
  } = params;

  const cleanTopic = (topic || 'Conceptos fundamentales del área').trim();
  const data = generatePupiletrasData(cleanTopic, skillId, customWordsRaw);

  const clueRows = data.placedWords
    .map((pw, idx) => `| 0${idx + 1} | ${pw.word} | ${pw.clue} |`)
    .join('\n');

  const keySummary = data.placedWords
    .map((pw) => {
      const rowLetter = String.fromCharCode(65 + pw.row);
      return `${pw.word} (${rowLetter}${pw.col + 1}, ${pw.direction})`;
    })
    .join(' | ');

  return `Colega **${teacherName}**, he generado tu **Actividad Lúdica: Pupiletras Pedagógico Imprimible** sobre **${cleanTopic}** para **${areaLabel}** (${gradeLabel}), con grilla vectorial lista para exportar a Word y PDF:

\`\`\`document
ACTIVIDAD LÚDICA DE CONSOLIDACIÓN: PUPILETRAS SOBRE ${cleanTopic.toUpperCase()}

I. DATOS DEL ESTUDIANTE:

| DATOS INFORMATIVOS | DETALLES |
| :--- | :--- |
| Institución Educativa | ${schoolName} |
| Área Curricular | ${areaLabel} |
| Grado y Sección | ${gradeLabel} |
| Docente | ${teacherName} |
| Apellidos y Nombres | __________________________________________________ |

II. CONSIGNA DE APRENDIZAJE:
Observa atentamente el tablero e identifica de manera horizontal, vertical o diagonal las ${data.placedWords.length} palabras clave vinculadas a **${cleanTopic}**. Luego, lee el banco de definiciones y relaciona cada concepto con una breve explicación o ejemplo propio.

\`\`\`svg
${data.svg}
\`\`\`

III. BANCO DE DEFINICIONES Y PISTAS CONCEPTUALES:

| N° | TÉRMINO CLAVE | PISTA O DEFINICIÓN PEDAGÓGICA |
| :---: | :--- | :--- |
${clueRows}

IV. RETO DE TRANSFERENCIA Y METACOGNICIÓN:
1. Elige dos palabras encontradas en el pupiletras sobre ${cleanTopic} y redacta con ellas una explicación breve aplicada a tu entorno: ....................................................................................................
2. Metacognición: ¿Qué término te resultó más fácil de explicar y cuál necesitas reforzar en clase? ....................................................................................................

CLAVE DE UBICACIÓN (DOCENTE): ${keySummary}
\`\`\`

Puedes imprimir directamente esta hoja o descargarla en **Word (.docx)** y **PDF** con la grilla vectorial incluida.`;
}

