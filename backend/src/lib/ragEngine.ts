/**
 * RAG Engine — SKULL Pedagogical AI
 *
 * Retrieval-Augmented Generation para el sistema pedagógico y curricular CNEB (MINEDU).
 * Usa Gemini text-embedding-004 (768 dims) + pgvector en Neon PostgreSQL.
 *
 * Flujo:
 * 1. generateEmbedding(query)          → vector[768] via Gemini API
 * 2. searchSimilarChunks(vector, ...)  → top-K chunks del pgvector store
 * 3. getRagContext(agentId, query)     → bloque de texto verificado para el prompt
 */

import fs from 'fs';
import path from 'path';
import { neon } from '@neondatabase/serverless';
import { MINEDU_CURRICULUM, ENFOQUES_TRANSVERSALES_CNEB } from '../prompts/mineduCurriculum';
import { PREBUILT_CURRICULUM_CLASSES } from '../data/curriculumSeed';
import { PERU_EDUCATION_NORMATIVE_CORPUS } from '../knowledge/normativa_peru';

// ─── Tipos ────────────────────────────────────────────────────────────────────

export interface PedagogicalChunk {
  id: string;
  specialistId: string;
  sourceCode: string;
  section: string | null;
  articles: string | null;
  content: string;
  similarity: number;
}
export type LegalChunk = PedagogicalChunk;

// ─── Constantes ───────────────────────────────────────────────────────────────

// Gemini text-embedding-004 produces 768-dimensional vectors
const EMBEDDING_DIMENSIONS = 768;

// Number of most-similar chunks to retrieve per query
const TOP_K = 5;

// Minimum cosine similarity threshold (0 = no filter, 1 = exact match)
// 0.55 captures relevant articles while filtering unrelated ones
const MIN_SIMILARITY = 0.55;

// Max characters of context to inject into the prompt (to stay within token budget)
const MAX_CONTEXT_CHARS = 6000;

// ─── Embedding Cache (prevents duplicate API calls for same query in session) ─

const embeddingCache = new Map<string, { vector: number[]; expiresAt: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const AGENT_ALIAS_GROUPS: string[][] = [
  ['mateo', 'matematica', 'mateo_matematica'],
  ['carmen', 'comunicacion', 'carmen_comunicacion'],
  ['diego', 'ciencia_tecnologia', 'cyt', 'diego_cyt'],
  ['rosa', 'ciencias_sociales', 'sociales', 'dpcc', 'rosa_sociales'],
  ['carlos', 'ept', 'carlos_ept'],
  ['lucia', 'primaria', 'primaria_integral', 'lucia_primaria'],
  ['patricia', 'evaluacion', 'evaluacion_formativa', 'patricia_evaluacion'],
  ['andres', 'tutoria', 'andres_tutoria'],
];

function expandSpecialistAliases(specialistId: string | null): string[] | null {
  if (!specialistId || specialistId === 'all') return null;
  const norm = specialistId.toLowerCase().trim();
  const group = AGENT_ALIAS_GROUPS.find((g) => g.includes(norm));
  const merged = group ? [...group, 'all'] : [norm, 'all'];
  return Array.from(new Set(merged));
}

function getCachedEmbedding(text: string): number[] | null {
  const key = text.slice(0, 200); // key by first 200 chars
  const cached = embeddingCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.vector;
  if (cached) embeddingCache.delete(key);
  return null;
}

function setCachedEmbedding(text: string, vector: number[]): void {
  const key = text.slice(0, 200);
  if (embeddingCache.size >= 200) {
    const now = Date.now();
    for (const [k, v] of embeddingCache.entries()) {
      if (v.expiresAt <= now) embeddingCache.delete(k);
    }
    if (embeddingCache.size >= 200) {
      const firstKey = embeddingCache.keys().next().value;
      if (firstKey) embeddingCache.delete(firstKey);
    }
  }
  embeddingCache.set(key, { vector, expiresAt: Date.now() + CACHE_TTL_MS });
}

interface EmbeddingModelCandidate {
  endpoint: string;
  model: string;
  hasOutputDims: boolean;
}

const CANDIDATE_MODELS: EmbeddingModelCandidate[] = [
  // 1. Current state-of-the-art embedding model
  {
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent',
    model: 'models/gemini-embedding-001',
    hasOutputDims: true,
  },
  // 2. v1 endpoint for text-embedding-004
  {
    endpoint: 'https://generativelanguage.googleapis.com/v1/models/text-embedding-004:embedContent',
    model: 'models/text-embedding-004',
    hasOutputDims: false,
  },
  // 3. v1beta endpoint for text-embedding-004
  {
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent',
    model: 'models/text-embedding-004',
    hasOutputDims: false,
  },
  // 4. Legacy embedding-001
  {
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/embedding-001:embedContent',
    model: 'models/embedding-001',
    hasOutputDims: false,
  },
];

// Cache the index of the first working candidate model to avoid repeated fail-and-fallback roundtrips
let cachedWorkingModelIndex = 0;

async function requestGeminiEmbedding(
  cleanText: string,
  taskType: 'RETRIEVAL_QUERY' | 'RETRIEVAL_DOCUMENT',
  geminiKey: string
): Promise<number[]> {
  const errors: string[] = [];

  const order = [
    cachedWorkingModelIndex,
    ...CANDIDATE_MODELS.map((_, i) => i).filter((i) => i !== cachedWorkingModelIndex),
  ];

  for (const idx of order) {
    const candidate = CANDIDATE_MODELS[idx];
    const url = `${candidate.endpoint}?key=${geminiKey}`;

    const body: Record<string, any> = {
      model: candidate.model,
      content: { parts: [{ text: cleanText }] },
      taskType,
    };

    if (candidate.hasOutputDims) {
      body.outputDimensionality = EMBEDDING_DIMENSIONS;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      let response: Response;
      try {
        response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      if (!response.ok) {
        const errText = await response.text();
        errors.push(`[${candidate.model} @ ${response.status}]: ${errText.slice(0, 150)}`);
        continue;
      }

      const data = (await response.json()) as { embedding?: { values?: number[] } };
      let vector: number[] = data?.embedding?.values ?? [];

      if (!Array.isArray(vector) || vector.length === 0) {
        errors.push(`[${candidate.model}]: vector vacío`);
        continue;
      }

      // If dimensions exceed target (e.g. model returned 3072 or 1536), apply Matryoshka truncation + L2 normalization
      if (vector.length > EMBEDDING_DIMENSIONS) {
        const sliced = vector.slice(0, EMBEDDING_DIMENSIONS);
        const norm = Math.sqrt(sliced.reduce((sum, v) => sum + v * v, 0));
        vector = norm > 0 ? sliced.map((v) => v / norm) : sliced;
      }

      if (vector.length === EMBEDDING_DIMENSIONS) {
        cachedWorkingModelIndex = idx;
        return vector;
      }

      errors.push(`[${candidate.model}]: dimensión inesperada ${vector.length}`);
    } catch (err: any) {
      errors.push(`[${candidate.model}]: ${err.message}`);
    }
  }

  throw new Error(`[RAG] Fallaron todos los modelos de embedding de Gemini: ${errors.join(' | ')}`);
}

// ─── Core Functions ───────────────────────────────────────────────────────────

/**
 * Generates a 768-dimensional embedding vector for the given text
 * using Gemini embeddings via REST API with multi-model fallback.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const cached = getCachedEmbedding(text);
  if (cached) return cached;

  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!geminiKey) {
    throw new Error('[RAG] GEMINI_API_KEY no configurada — no se puede generar embedding.');
  }

  const cleanText = text.slice(0, 8000).trim();
  const vector = await requestGeminiEmbedding(cleanText, 'RETRIEVAL_QUERY', geminiKey);

  setCachedEmbedding(text, vector);
  return vector;
}

/**
 * Generates an embedding for a legal document chunk (for ingest-time).
 * Uses RETRIEVAL_DOCUMENT task type instead of RETRIEVAL_QUERY.
 */
export async function generateDocumentEmbedding(text: string): Promise<number[]> {
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!geminiKey) throw new Error('[RAG] GEMINI_API_KEY no configurada.');

  const cleanText = text.slice(0, 8000).trim();
  return requestGeminiEmbedding(cleanText, 'RETRIEVAL_DOCUMENT', geminiKey);
}

/**
 * Performs a vector similarity search in Neon pgvector.
 * Returns up to TOP_K chunks ordered by cosine similarity (highest first).
 *
 * @param queryVector  - 768-dim embedding of the user's query
 * @param specialistId - filter by specialist (e.g. 'diego', 'sebastian') or null for all
 * @param topK         - number of results to return
 */
export async function searchSimilarChunks(
  queryVector: number[],
  specialistId: string | null,
  topK: number = TOP_K
): Promise<LegalChunk[]> {
  if (!process.env.DATABASE_URL) {
    throw new Error('[RAG] DATABASE_URL no configurada.');
  }

  const sql = neon(process.env.DATABASE_URL);
  const vectorStr = `[${queryVector.join(',')}]`;
  const specialistAliases = expandSpecialistAliases(specialistId);

  // Use cosine distance (<=> operator) — lower value = more similar
  // We convert to similarity = 1 - distance for readability
  let rows: any[] = [];
  try {
    if (specialistAliases) {
      rows = await sql`
        SELECT
          id,
          specialist_id as "specialistId",
          source_code as "sourceCode",
          section,
          articles,
          content,
          1 - (embedding <=> ${vectorStr}::vector) as similarity
        FROM legal_chunks
        WHERE specialist_id = ANY(${specialistAliases}::text[])
        ORDER BY embedding <=> ${vectorStr}::vector
        LIMIT ${topK}
      `;
    } else {
      rows = await sql`
        SELECT
          id,
          specialist_id as "specialistId",
          source_code as "sourceCode",
          section,
          articles,
          content,
          1 - (embedding <=> ${vectorStr}::vector) as similarity
        FROM legal_chunks
        ORDER BY embedding <=> ${vectorStr}::vector
        LIMIT ${topK}
      `;
    }
  } catch (dbErr: any) {
    // Si la tabla aún no contiene datos o pgvector está inicializando, retornar vacío para fallback inmediato a pedagogicalEngine
    return [];
  }

  return rows
    .filter((r: any) => parseFloat(r.similarity) >= MIN_SIMILARITY)
    .map((r: any) => ({
      id: r.id,
      specialistId: r.specialistId,
      sourceCode: r.sourceCode,
      section: r.section,
      articles: r.articles,
      content: r.content,
      similarity: parseFloat(r.similarity),
    }));
}

// ─── Native PostgreSQL Text Search (Zero external API dependencies) ─────────

const STOPWORDS = new Set([
  'para', 'como', 'cuando', 'donde', 'segun', 'sobre', 'este', 'esta',
  'estos', 'estas', 'cual', 'cuales', 'tiene', 'tienen', 'puede', 'pueden',
  'debe', 'deben', 'hacer', 'saber', 'decir', 'pero', 'porque', 'entre',
  'desde', 'hasta', 'hacia', 'contra', 'ante', 'bajo', 'mediante', 'ellos',
  'ellas', 'usted', 'ustedes', 'nosotros', 'hola', 'buenas', 'buenos', 'dias',
  'tardes', 'noches', 'favor', 'ayuda', 'asesoria', 'docente', 'profesor', 'profesora', 'consulta',
  'quiero', 'informacion', 'explica', 'explicar', 'detalle', 'necesito',
  'sesion', 'sesiones', 'aprendizaje', 'ficha', 'fichas', 'rubrica', 'rubricas',
  'unidad', 'didactica', 'clase', 'grado', 'primaria', 'secundaria', 'inicial',
  'dame', 'hazme', 'elabora', 'redacta', 'crea', 'disena', 'disenar', 'prepara',
  'tema', 'area', 'competencia', 'estudiantes', 'alumnos', 'trabajo', 'practica'
]);

function normalizeForSearch(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSearchKeywords(query: string): string[] {
  const words = normalizeForSearch(query)
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  return Array.from(new Set(words));
}

/**
 * Búsqueda textual directa en Neon PostgreSQL.
 * No requiere Gemini ni APIs externas. Funciona 100% con OpenRouter.
 */
export async function searchChunksByText(
  queryText: string,
  specialistId: string | null,
  topK: number = TOP_K
): Promise<LegalChunk[]> {
  if (!process.env.DATABASE_URL) return [];

  const keywords = extractSearchKeywords(queryText).slice(0, 6);
  if (keywords.length === 0) return [];

  const sql = neon(process.env.DATABASE_URL);
  const k1 = keywords[0];
  const k2 = keywords[1] || k1;
  const k3 = keywords[2] || k2;
  const k4 = keywords[3] || k3;
  const k5 = keywords[4] || k4;
  const k6 = keywords[5] || k5;

  const specialistAliases = expandSpecialistAliases(specialistId);

  try {
    const rows = await sql`
      SELECT
        id,
        specialist_id as "specialistId",
        source_code as "sourceCode",
        section,
        articles,
        content
      FROM legal_chunks
      WHERE (
        ${specialistAliases}::text[] IS NULL
        OR specialist_id = ANY(${specialistAliases}::text[])
      )
      AND (
        content ILIKE ${'%' + k1 + '%'}
        OR content ILIKE ${'%' + k2 + '%'}
        OR content ILIKE ${'%' + k3 + '%'}
        OR content ILIKE ${'%' + k4 + '%'}
        OR content ILIKE ${'%' + k5 + '%'}
        OR content ILIKE ${'%' + k6 + '%'}
        OR articles ILIKE ${'%' + k1 + '%'}
        OR section ILIKE ${'%' + k1 + '%'}
      )
      ORDER BY (
        (CASE WHEN specialist_id = ${specialistId || ''} THEN 20 ELSE 0 END) +
        (CASE WHEN articles ILIKE ${'%' + k1 + '%'} THEN 15 ELSE 0 END) +
        (CASE WHEN section ILIKE ${'%' + k1 + '%'} THEN 12 ELSE 0 END) +
        (CASE WHEN content ILIKE ${'%' + k1 + '%'} THEN 8 ELSE 0 END) +
        (CASE WHEN content ILIKE ${'%' + k2 + '%'} THEN 6 ELSE 0 END) +
        (CASE WHEN content ILIKE ${'%' + k3 + '%'} THEN 5 ELSE 0 END) +
        (CASE WHEN content ILIKE ${'%' + k4 + '%'} THEN 4 ELSE 0 END) +
        (CASE WHEN content ILIKE ${'%' + k5 + '%'} THEN 3 ELSE 0 END) +
        (CASE WHEN content ILIKE ${'%' + k6 + '%'} THEN 2 ELSE 0 END)
      ) DESC
      LIMIT ${topK}
    `;

    return rows.map((r: any) => ({
      id: r.id,
      specialistId: r.specialistId,
      sourceCode: r.sourceCode,
      section: r.section,
      articles: r.articles,
      content: r.content,
      similarity: 0.9,
    }));
  } catch (err: any) {
    return [];
  }
}

/**
 * Main RAG function — called from chat.ts before each AI response.
 *
 * Returns a formatted string block of verified legal articles to inject
 * into the system prompt, or null if no relevant chunks were found.
 *
 * @param agentId      - the specialist's ID (e.g. 'diego', 'camila')
 * @param userQuery    - the user's latest message
 */
export async function getRagContext(
  agentId: string,
  userQuery: string
): Promise<string | null> {
  // Skip RAG if disabled via env flag
  if (process.env.RAG_ENABLED === 'false') return null;

  // Skip RAG if no DB configured
  if (!process.env.DATABASE_URL) {
    return null;
  }

  // Handle messages with large attached files/expedientes:
  // Isolate the user's actual question if attached to an extracted document
  let queryToEmbed = userQuery.trim();
  if (queryToEmbed.includes('--- FIN DEL DOCUMENTO ---')) {
    const parts = queryToEmbed.split('--- FIN DEL DOCUMENTO ---');
    const userInstruction = parts[parts.length - 1].trim();
    if (userInstruction.length >= 10) {
      queryToEmbed = userInstruction;
    }
  }
  queryToEmbed = queryToEmbed
    .replace(/--- CONTENIDO EXTRAÍDO DEL DOCUMENTO ---[\s\S]*?--- FIN DEL DOCUMENTO ---\n\n?/gi, '')
    .trim();

  // If user only uploaded the document without prompt, use the first 1000 chars of document content
  if (queryToEmbed.length < 15) {
    queryToEmbed = userQuery.replace(/\[Documento adjunto:[^\]]*\]/gi, '').slice(0, 1000).trim();
  }

  // Skip short queries that don't need RAG (greetings, simple questions)
  if (queryToEmbed.length < 15) return null;

  try {
    let chunks: LegalChunk[] = [];

    // 1. Si hay clave de Gemini/Google, intentar búsqueda vectorial semántica
    const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
    if (hasGeminiKey) {
      try {
        const queryVector = await generateEmbedding(queryToEmbed);
        chunks = await searchSimilarChunks(queryVector, agentId, TOP_K);
      } catch (embErr: any) {
        console.warn('[RAG] Búsqueda vectorial Gemini omitida, usando búsqueda nativa en DB:', embErr?.message);
      }
    }

    // 2. Búsqueda directa por texto en Neon PostgreSQL (100% compatible con OpenRouter, Zero Gemini)
    if (chunks.length === 0) {
      chunks = await searchChunksByText(queryToEmbed, agentId, TOP_K);
    }

    if (chunks.length === 0) return null;

    // 3. Format the chunks as a verified pedagogical context block
    let contextBlock = `\n\n════════════════════════════════════════\n`;
    contextBlock += `📚 REFERENCIAS CURRICULARES CNEB Y BANCO DOCLING (NEON PGVECTOR)\n`;
    contextBlock += `(Fragmentos verificados del corpus pedagógico MINEDU / Docling. Cítalos y adáptalos al grado activo.)\n`;
    contextBlock += `════════════════════════════════════════\n\n`;

    let totalChars = contextBlock.length;

    for (const chunk of chunks) {
      const header = `📌 ${chunk.sourceCode}${chunk.articles ? ` — ${chunk.articles}` : ''}${chunk.section ? ` [${chunk.section}]` : ''}\n`;
      const body = chunk.content + '\n\n';
      const entry = header + body;

      if (totalChars + entry.length > MAX_CONTEXT_CHARS) break;

      contextBlock += entry;
      totalChars += entry.length;
    }

    contextBlock += `════════════════════════════════════════\n`;
    contextBlock += `INSTRUCCIÓN RAG: Usa las referencias curriculares y ejercicios modelo anteriores como base verificada. `;
    contextBlock += `Articula competencias, capacidades y criterios del CNEB / R.V.M. N° 094-2020-MINEDU. `;
    contextBlock += `Si el requerimiento exige un grado o tema distinto, complementa manteniendo estricto rigor MINEDU.\n`;
    contextBlock += `════════════════════════════════════════\n`;

    return contextBlock;
  } catch (error: any) {
    // RAG is non-blocking: if it fails, the system falls back to pedagogicalEngine
    console.warn('[RAG] Error en getRagContext (fallback a pedagogicalEngine):', error?.message || error);
    return null;
  }
}

// ─── Local Hybrid Knowledge RAG (Anti-Hallucination Grounding) ────────────────

interface LocalCorpusEntry {
  id: string;
  specialistId: string;
  sourceCode: string;
  section: string | null;
  articles: string | null;
  content: string;
  normalizedTokens: Set<string>;
}

let cachedLocalCorpus: LocalCorpusEntry[] | null = null;

function tokenizeForLocalRag(text: string): Set<string> {
  const tokens = normalizeForSearch(text)
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
  return new Set(tokens);
}

function buildLocalCorpus(): LocalCorpusEntry[] {
  if (cachedLocalCorpus) return cachedLocalCorpus;

  const entries: LocalCorpusEntry[] = [];

  // 1. Indexar Matriz Curricular Oficial CNEB
  for (const [areaKey, areaInfo] of Object.entries(MINEDU_CURRICULUM)) {
    for (const comp of areaInfo.competencias) {
      const content = [
        `Área: ${areaInfo.nombre}`,
        `Competencia oficial CNEB: ${comp.nombre}`,
        `Capacidades: ${comp.capacidades.join('; ')}`,
        `Procesos didácticos: ${areaInfo.procesosDidacticos.join(' → ')}`,
        comp.estandarCicloVI ? `Estándar Ciclo VI: ${comp.estandarCicloVI}` : '',
        comp.estandarCicloVII ? `Estándar Ciclo VII: ${comp.estandarCicloVII}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      entries.push({
        id: `cneb-${areaKey}-${entries.length}`,
        specialistId: areaKey,
        sourceCode: 'CNEB - R.M. N° 281-2016-MINEDU',
        section: areaInfo.nombre,
        articles: comp.nombre,
        content,
        normalizedTokens: tokenizeForLocalRag(content),
      });
    }
  }

  // 2. Indexar Clases Modelo Verificadas
  for (const seed of PREBUILT_CURRICULUM_CLASSES) {
    const content = [
      `[${seed.code}] ${seed.sessionTitle} (${seed.level} - ${seed.grade})`,
      `Competencia: ${seed.competence}`,
      `Criterio de Evaluación: ${seed.evaluationCriteria}`,
      `Instrumento: ${seed.evaluationInstrument}`,
    ].join('\n');

    entries.push({
      id: `seed-${seed.code}`,
      specialistId: seed.area,
      sourceCode: `MODELO CNEB ${seed.code}`,
      section: `${seed.area} (${seed.grade})`,
      articles: seed.competence,
      content,
      normalizedTokens: tokenizeForLocalRag(content),
    });
  }

  // 3. Indexar Enfoques Transversales CNEB
  for (const enf of ENFOQUES_TRANSVERSALES_CNEB) {
    const content = `${enf.nombre} — Valores: ${enf.valores.join(', ')}. Actitud observable: ${enf.actitudObservable}`;
    entries.push({
      id: `enfoque-${entries.length}`,
      specialistId: 'all',
      sourceCode: 'CNEB - Enfoques Transversales',
      section: enf.nombre,
      articles: enf.valores.join(', '),
      content,
      normalizedTokens: tokenizeForLocalRag(content),
    });
  }

  // 3.5. Indexar Corpus Legal y Normativo de la Educación Peruana (MINEDU / Leyes)
  for (const norm of PERU_EDUCATION_NORMATIVE_CORPUS) {
    const searchable = `${norm.sourceCode} ${norm.section} ${norm.articles} ${norm.keywords.join(' ')} ${norm.content}`;
    entries.push({
      id: norm.id,
      specialistId: 'all',
      sourceCode: norm.sourceCode,
      section: norm.section,
      articles: norm.articles,
      content: norm.content,
      normalizedTokens: tokenizeForLocalRag(searchable),
    });
  }

  // 4. Indexar archivos JSON de taxonomía y bancos Docling locales si existen
  const knowledgeDir = path.resolve(__dirname, '../knowledge');
  const taxonomyDir = path.join(knowledgeDir, 'taxonomy');
  if (fs.existsSync(taxonomyDir)) {
    try {
      const files = fs.readdirSync(taxonomyDir).filter((f) => f.endsWith('_taxonomy.json'));
      for (const file of files) {
        const areaName = file.replace('_taxonomy.json', '');
        const raw = fs.readFileSync(path.join(taxonomyDir, file), 'utf-8');
        const tree = JSON.parse(raw);
        if (Array.isArray(tree?.nodos)) {
          for (const nodo of tree.nodos) {
            const content = [
              `Competencia (${nodo.competencia_codigo || ''}): ${nodo.competencia_nombre}`,
              `Capacidad: ${nodo.capacidad}`,
              `Grados: ${(nodo.grados || []).join(', ')}`,
              `Desempeño precisado: ${nodo.desempeno_precisado}`,
              `Criterios: ${(nodo.criterios_evaluacion || []).join(' | ')}`,
              `Evidencia modelo: ${nodo.evidencia_modelo}`,
            ].join('\n');

            entries.push({
              id: `tax-${areaName}-${nodo.id || entries.length}`,
              specialistId: areaName,
              sourceCode: `Taxonomía CNEB (${areaName})`,
              section: nodo.competencia_nombre || areaName,
              articles: (nodo.keywords || []).slice(0, 5).join(', '),
              content,
              normalizedTokens: tokenizeForLocalRag(content + ' ' + (nodo.keywords || []).join(' ')),
            });
          }
        }
      }
    } catch {
      // Silencioso si no hay taxonomías en entorno de test empaquetado
    }
  }

  cachedLocalCorpus = entries;
  return entries;
}

/**
 * Búsqueda híbrida local sobre el corpus verificado CNEB + Taxonomía + Docling.
 * Garantiza grounding anti-alucinaciones incluso sin conexión a pgvector o cuando DB no tiene el tema.
 */
export function searchLocalKnowledgeChunks(
  agentId: string | null,
  queryText: string,
  topK: number = TOP_K
): PedagogicalChunk[] {
  const keywords = extractSearchKeywords(queryText);
  if (keywords.length === 0) return [];

  const corpus = buildLocalCorpus();
  const aliases = expandSpecialistAliases(agentId);
  const queryTokens = new Set(keywords);

  const scored: Array<{ entry: LocalCorpusEntry; score: number }> = [];

  for (const entry of corpus) {
    const isAreaMatch = !aliases || aliases.includes(entry.specialistId.toLowerCase());
    let overlap = 0;
    for (const qt of queryTokens) {
      if (entry.normalizedTokens.has(qt)) {
        overlap += qt.length >= 7 ? 2.2 : 1.5;
      } else {
        for (const et of entry.normalizedTokens) {
          if (
            et.includes(qt) ||
            qt.includes(et) ||
            (qt.length >= 6 && et.length >= 6 && qt.slice(0, 5) === et.slice(0, 5))
          ) {
            overlap += 1.1;
            break;
          }
        }
      }
    }

    if (overlap <= 0) continue;

    // Penalizar fuerte si no pertenece al área solicitada (evita contaminación cruzada entre materias)
    const areaMultiplier = isAreaMatch ? 1.6 : 0.35;
    const rawScore = (overlap / Math.max(1.5, Math.sqrt(queryTokens.size))) * areaMultiplier;
    const normalizedSim = Math.min(0.99, Math.max(0.1, rawScore / 3.0));

    if (normalizedSim >= 0.28) {
      scored.push({ entry, score: normalizedSim });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  if (scored.length === 0 && aliases) {
    const areaBaseline = corpus
      .filter((e) => e.id.startsWith('cneb-') && aliases.includes(e.specialistId.toLowerCase()))
      .slice(0, topK);
    return areaBaseline.map((e) => ({
      id: e.id,
      specialistId: e.specialistId,
      sourceCode: e.sourceCode,
      section: e.section,
      articles: e.articles,
      content: e.content,
      similarity: 0.5,
    }));
  }

  return scored.slice(0, topK).map((s) => ({
    id: s.entry.id,
    specialistId: s.entry.specialistId,
    sourceCode: s.entry.sourceCode,
    section: s.entry.section,
    articles: s.entry.articles,
    content: s.entry.content,
    similarity: Number(s.score.toFixed(3)),
  }));
}

/**
 * Contexto RAG Híbrido (DB Vectorial/Textual + Corpus Local Verificado CNEB).
 * Reduce alucinaciones anclando competencias, capacidades, normativas y ejemplos reales.
 */
export async function getHybridRagContext(
  agentId: string,
  userQuery: string,
  gradeContext?: string
): Promise<string | null> {
  if (process.env.RAG_ENABLED === 'false') return null;

  const cleanQuery = (userQuery || '').trim();
  if (cleanQuery.length < 10) return null;

  const dbBlock = await getRagContext(agentId, cleanQuery).catch(() => null);
  const localQuery = gradeContext ? `${cleanQuery} ${gradeContext}` : cleanQuery;
  const localChunks = searchLocalKnowledgeChunks(agentId, localQuery, 5);

  // Asegurar al menos una referencia normativa peruana (Ley 28044 / CNEB / RVM 094-2020)
  // cuando los chunks recuperados sean únicamente de contenido temático.
  const hasNormativeChunk = localChunks.some((c) => c.id.startsWith('norm-'));
  if (!hasNormativeChunk) {
    const normMatch = searchLocalKnowledgeChunks('all', `${localQuery} evaluacion cneb ley educacion`, 2)
      .find((c) => c.id.startsWith('norm-'));
    if (normMatch) {
      localChunks.push(normMatch);
    }
  }

  if (!dbBlock && localChunks.length === 0) {
    return null;
  }

  const parts: string[] = [];
  if (dbBlock) {
    parts.push(dbBlock);
  }

  if (localChunks.length > 0) {
    parts.push('\n════════════════════════════════════════');
    parts.push('🛡️ CORPUS VERIFICADO CNEB — ANCLAJE ANTI-ALUCINACIONES (RAG LOCAL)');
    parts.push('════════════════════════════════════════');
    let chars = 0;
    for (const chunk of localChunks) {
      const entry = `📌 [${chunk.sourceCode}]${chunk.section ? ` (${chunk.section})` : ''} [relevancia: ${(chunk.similarity * 100).toFixed(0)}%]\n${chunk.content}\n\n`;
      if (chars + entry.length > 3500) break;
      parts.push(entry);
      chars += entry.length;
    }
    parts.push('REGLAS ESTRICTAS ANTI-ALUCINACIÓN:');
    parts.push('1. Cita EXCLUSIVAMENTE competencias, capacidades y normas verificadas en este contexto o en el CNEB oficial.');
    parts.push('2. NUNCA inventes nombres de competencias, números de Resoluciones Ministeriales/Viceministeriales ni estadísticas inexistentes.');
    parts.push('3. Si el docente adjuntó un documento, basa tu análisis estrictamente en su contenido real sin fabricar datos ausentes.');
    parts.push('════════════════════════════════════════\n');
  }

  return parts.join('\n');
}

export interface GroundingVerificationResult {
  isGrounded: boolean;
  groundingScore: number; // 0.0 a 1.0
  warnings: string[];
}

const VERIFIED_MINEDU_NORMS = new Set([
  // CNEB y Currículo
  '281-2016',
  '159-2017',
  '649-2016',
  // Evaluación Formativa y Planificación
  '094-2020',
  '093-2020',
  '193-2020',
  '222-2021',
  '474-2022',
  '587-2023',
  '048-2024',
  '556-2024',
  // Tutoría, Inclusión, DUA, Convivencia, EIB y MBDD
  '0547-2012',
  '004-2013',
  '004-2018',
  '519-2018',
  '212-2020',
  '007-2021',
  '062-2021',
  '045-2022',
  // Leyes Generales y Reglamentos
  '28044',
  '011-2012',
  '29944',
  '29973',
  '30403',
  '27815',
  '29733',
]);

/**
 * Auditoría determinista post-generación para detectar posibles alucinaciones,
 * marcadores sin completar o normativas apócrifas en la respuesta de la IA.
 */
export function verifyResponseGrounding(
  responseContent: string,
  _agentId?: string
): GroundingVerificationResult {
  if (!responseContent || typeof responseContent !== 'string') {
    return { isGrounded: false, groundingScore: 0, warnings: ['Respuesta vacía'] };
  }

  const warnings: string[] = [];
  let penalty = 0;

  // 1. Detectar marcadores de plantilla sin rellenar (alucinación estructural)
  const placeholderMatches = responseContent.match(
    /\[(?:Insertar|Completar|Escribir|Nombre\s+del|Indicar\s+aquí|Colocar|Tu\s+nombre|Recuadro\s+ilustrativo|Dibujo)[^\]]{0,60}\]/gi
  );
  if (placeholderMatches && placeholderMatches.length > 0) {
    warnings.push(`Contiene ${placeholderMatches.length} marcador(es) sin completar (${placeholderMatches[0]}).`);
    penalty += Math.min(0.35, placeholderMatches.length * 0.12);
  }

  // 2. Detectar posibles caracteres corruptos o idiomas mezclados (CJK)
  if (/[\u4E00-\u9FFF\u3040-\u309F\u30A0-\u30FF]/.test(responseContent)) {
    warnings.push('Contiene caracteres no latinos/CJK inesperados.');
    penalty += 0.3;
  }

  // 3. Verificar citas de resoluciones MINEDU para detectar números inventados
  const normMatches = responseContent.matchAll(/R\.?V?\.?M\.?\s*N[°º]?\s*(\d{2,4}-\d{4})-MINEDU/gi);
  for (const m of normMatches) {
    const code = m[1];
    if (code && !VERIFIED_MINEDU_NORMS.has(code)) {
      warnings.push(`Norma citada no verificada en corpus oficial: ${m[0]}`);
      penalty += 0.2;
    }
  }

  // 4. Verificar bloque ```document sin cerrar
  const fenceCount = (responseContent.match(/^```/gm) || []).length;
  if (fenceCount % 2 !== 0) {
    warnings.push('Bloque de código/documento sin cerrar.');
    penalty += 0.15;
  }

  // 5. Detectar estadísticas o cifras porcentuales atribuidas a instituciones sin respaldo verificable
  const unverifiedStatRegex =
    /(?:seg[uú]n\s+(?:la\s+|el\s+)?(?:UNESCO|MINEDU|PUCP|Stanford|Defensor[ií]a\s+del\s+Pueblo|OMS|UNICEF|INEI|Universidad\s+de\s+Lima)\b[^.\n]{0,100}\b\d{1,3}(?:\.\d+)?\s*%|\b(?:UNESCO|MINEDU|PUCP|Stanford|Defensor[ií]a\s+del\s+Pueblo|OMS|UNICEF)\s*(?:\(\s*20\d{2}\s*\)|20\d{2})?[^.\n]{0,60}\b\d{1,3}(?:\.\d+)?\s*%)/gi;
  const statMatches = Array.from(responseContent.matchAll(unverifiedStatRegex)).filter(
    (m) => !/\(\s*(?:caso\s+ficticio|ejemplo|referencial)\s*\)/i.test(m[0])
  );
  if (statMatches.length > 0) {
    warnings.push(
      `Cita estadística no verificada (${statMatches.length}): "${statMatches[0][0].slice(0, 80)}". Rotular como "(caso ficticio)" si es un ejemplo.`
    );
    penalty += Math.min(0.6, statMatches.length * 0.35);
  }

  const groundingScore = Math.max(0, Math.round((1 - penalty) * 100) / 100);
  return {
    isGrounded: groundingScore >= 0.7 && warnings.length <= 1,
    groundingScore,
    warnings,
  };
}
