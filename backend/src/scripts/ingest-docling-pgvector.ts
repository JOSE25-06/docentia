import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { neon } from '@neondatabase/serverless';
import { generateDocumentEmbedding } from '../lib/ragEngine';
import { resolveKnowledgeAssetUrl } from '../knowledge';

const FOLDER_TO_SPECIALIST: Record<string, string> = {
  matematica: 'mateo',
  comunicacion: 'carmen',
  ciencia_tecnologia: 'diego',
  ciencias_sociales: 'rosa',
  ept: 'carlos',
  primaria: 'lucia',
  evaluacion: 'patricia',
  tutoria: 'andres',
};

export interface DoclingIngestChunk {
  specialistId: string;
  sourceCode: string;
  section: string;
  articles: string | null;
  content: string;
}

export function buildDoclingChunksFromDisk(knowledgeRoot: string): DoclingIngestChunk[] {
  const chunks: DoclingIngestChunk[] = [];
  if (!fs.existsSync(knowledgeRoot)) return chunks;

  const entries = fs.readdirSync(knowledgeRoot, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const subfolder = entry.name;
    const specialistId = FOLDER_TO_SPECIALIST[subfolder];
    if (!specialistId) continue;

    const folderPath = path.join(knowledgeRoot, subfolder);
    const sourceCode = `DOCLING_${subfolder.toUpperCase()}`;

    // 1. Ingestar ejercicios/lecturas de banco_problemas_docling.json
    const jsonPath = path.join(folderPath, 'banco_problemas_docling.json');
    if (fs.existsSync(jsonPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
        const exercises = Array.isArray(parsed?.exercises) ? parsed.exercises : [];
        exercises.forEach((ex: any, idx: number) => {
          const rawStmt = typeof ex?.statement === 'string' ? ex.statement : '';
          const cleanStmt = rawStmt.replace(/<!--\s*image\s*-->/gi, '').replace(/\n{3,}/g, '\n\n').trim();
          if (cleanStmt.length < 25) return;

          const metaLabel = [ex.nivel, ex.grado ? `${ex.grado}°` : null, ex.ciclo ? `Ciclo ${ex.ciclo}` : null]
            .filter(Boolean)
            .join(' · ');
          const imageLine =
            typeof ex.diagram_image === 'string' && ex.diagram_image.trim()
              ? `\nRecurso Gráfico: ${resolveKnowledgeAssetUrl(subfolder, ex.diagram_image)}`
              : '';
          const optionsLine =
            Array.isArray(ex.options) && ex.options.length > 0
              ? `\nAlternativas: ${ex.options.join(' | ')}`
              : '';

          chunks.push({
            specialistId,
            sourceCode,
            section: ex.source_file ? String(ex.source_file) : `banco_ejercicios_${idx + 1}`,
            articles: metaLabel || `Ejercicio ${idx + 1}`,
            content: `${cleanStmt.slice(0, 2200)}${imageLine}${optionsLine}`,
          });
        });
      } catch (jsonErr: any) {
        console.warn(`[Ingest Docling] Error leyendo ${jsonPath}:`, jsonErr?.message || jsonErr);
      }
    }

    // 2. Ingestar secciones de documento_base_docling.md en fragmentos ~1,800 chars
    const mdPath = path.join(folderPath, 'documento_base_docling.md');
    if (fs.existsSync(mdPath)) {
      const mdRaw = fs.readFileSync(mdPath, 'utf-8');
      const sections = mdRaw.split('<!-- ORIGEN: ');
      sections.forEach((sec, secIdx) => {
        const cleaned = sec
          .replace(/<!--\s*image\s*-->/gi, '')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
        if (cleaned.length < 80) return;

        const firstLine = cleaned.split('\n')[0]?.replace(/-->.*$/, '').trim() || `Sección ${secIdx + 1}`;
        const sectionTitle = firstLine.slice(0, 120);

        const CHUNK_SIZE = 1800;
        const OVERLAP = 200;
        let offset = 0;
        let part = 1;
        while (offset < cleaned.length) {
          const slice = cleaned.slice(offset, offset + CHUNK_SIZE).trim();
          if (slice.length >= 60) {
            chunks.push({
              specialistId,
              sourceCode,
              section: sectionTitle,
              articles: `Fragmento ${part}`,
              content: slice,
            });
          }
          if (offset + CHUNK_SIZE >= cleaned.length) break;
          offset += CHUNK_SIZE - OVERLAP;
          part++;
        }
      });
    }
  }

  return chunks;
}

async function run() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const refresh = args.includes('--refresh');

  const knowledgeRoot = path.resolve(__dirname, '../knowledge');
  const chunks = buildDoclingChunksFromDisk(knowledgeRoot);
  console.log(`[Ingest Docling] ${chunks.length} chunks pedagógicos preparados desde ${knowledgeRoot}.`);

  if (dryRun) {
    const bySource = chunks.reduce<Record<string, number>>((acc, c) => {
      acc[c.sourceCode] = (acc[c.sourceCode] || 0) + 1;
      return acc;
    }, {});
    console.log('[Ingest Docling] Modo --dry-run activo. Resumen:', bySource);
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL no está configurada.');
  }
  if (!geminiKey) {
    throw new Error('GEMINI_API_KEY o GOOGLE_API_KEY es requerida para generar embeddings de 768 dimensiones.');
  }

  const sql = neon(databaseUrl);
  await sql`CREATE EXTENSION IF NOT EXISTS vector`;

  const touchedSources = Array.from(new Set(chunks.map((c) => c.sourceCode)));
  if (refresh && touchedSources.length > 0) {
    console.log('[Ingest Docling] Modo --refresh: limpiando registros previos para', touchedSources.join(', '));
    await sql`DELETE FROM legal_chunks WHERE source_code = ANY(${touchedSources}::text[])`;
  }

  let inserted = 0;
  let skipped = 0;

  for (const source of touchedSources) {
    if (!refresh) {
      const existingCountRows = await sql`SELECT count(*)::int as cnt FROM legal_chunks WHERE source_code = ${source}`;
      const existingCount = Number(existingCountRows[0]?.cnt || 0);
      if (existingCount > 0) {
        console.log(`[Ingest Docling] ${source} ya tiene ${existingCount} vectores en Neon (usa --refresh para reindexar).`);
        skipped += chunks.filter((c) => c.sourceCode === source).length;
        continue;
      }
    }

    const sourceChunks = chunks.filter((c) => c.sourceCode === source);
    for (let i = 0; i < sourceChunks.length; i++) {
      const ch = sourceChunks[i];
      const vector = await generateDocumentEmbedding(`${ch.section || ''} ${ch.articles || ''}\n${ch.content}`);
      const vectorStr = `[${vector.join(',')}]`;
      await sql`
        INSERT INTO legal_chunks (specialist_id, source_code, section, articles, content, embedding)
        VALUES (${ch.specialistId}, ${ch.sourceCode}, ${ch.section}, ${ch.articles}, ${ch.content}, ${vectorStr}::vector)
      `;
      inserted++;
      if ((i + 1) % 10 === 0 || i + 1 === sourceChunks.length) {
        console.log(`[Ingest Docling] ${source}: ${i + 1}/${sourceChunks.length} vectores indexados.`);
      }
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  console.log(`✅ Ingesta Docling completada. Insertados: ${inserted} | Omitidos: ${skipped}.`);
}

if (require.main === module) {
  run().catch((err) => {
    console.error('[Ingest Docling] Error fatal:', err);
    process.exit(1);
  });
}

