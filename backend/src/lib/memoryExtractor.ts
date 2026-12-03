import { db } from '../db';
import { classroomMemories } from '../db/schema';
import { eq, and, desc } from 'drizzle-orm';

interface CachedMemories {
  memories: string[];
  expiresAt: number;
}

const memoryCache = new Map<string, CachedMemories>();
const MAX_CACHE_ENTRIES = 1000;

function getCacheKey(userId: string, classroomId: string): string {
  return `${userId}:${classroomId}`;
}

export function invalidateClassroomMemoryCache(userId: string, classroomId: string): void {
  memoryCache.delete(getCacheKey(userId, classroomId));
}

function pruneCache() {
  if (memoryCache.size > MAX_CACHE_ENTRIES) {
    const now = Date.now();
    for (const [key, val] of memoryCache.entries()) {
      if (val.expiresAt < now) {
        memoryCache.delete(key);
      }
    }
  }
}

/**
 * Heurísticas para extraer aprendizajes didácticos y preferencias reales
 * del docente durante la interacción conversacional.
 */
export function extractPedagogicalLearnings(userMessage: string): Array<{ category: string; insight: string }> {
  if (!userMessage || typeof userMessage !== 'string') return [];
  const text = userMessage.trim();
  const lower = text.toLowerCase();
  const results: Array<{ category: string; insight: string }> = [];

  // 1. Directivas de didáctica y momentos pedagógicos
  if (
    lower.includes('en las sesiones incluye') ||
    lower.includes('para esta clase usa') ||
    lower.includes('mis clases son de') ||
    lower.includes('trabajamos con') ||
    lower.includes('utiliza siempre') ||
    lower.includes('prefiero que')
  ) {
    // Detectar patrones específicos
    if (lower.includes('grupo') || lower.includes('equipos') || lower.includes('pares')) {
      results.push({
        category: 'didactica',
        insight: 'Priorizar dinámicas de trabajo colaborativo en equipos pequeños durante el Desarrollo.',
      });
    }
    if (lower.includes('concreto') || lower.includes('manipulativo') || lower.includes('material')) {
      results.push({
        category: 'didactica',
        insight: 'Integrar uso de material concreto y recursos tangibles en las actividades.',
      });
    }
    if (lower.includes('polya') || lower.includes('pólya') || lower.includes('4 pasos')) {
      results.push({
        category: 'didactica',
        insight: 'Estructurar la resolución de problemas bajo los 4 pasos de George Pólya.',
      });
    }
    if (lower.includes('socrátic') || lower.includes('preguntas') || lower.includes('conflicto')) {
      results.push({
        category: 'didactica',
        insight: 'Activar el conflicto cognitivo con preguntas abiertas de alta demanda reflexiva.',
      });
    }
  }

  // 2. Contexto de los estudiantes y realidad del aula
  if (
    lower.includes('mis alumnos') ||
    lower.includes('mis estudiantes') ||
    lower.includes('en mi aula') ||
    lower.includes('en mi colegio') ||
    lower.includes('dificultad') ||
    lower.includes('contexto') ||
    lower.includes('rural') ||
    lower.includes('urbano')
  ) {
    if (lower.includes('rural') || lower.includes('campo') || lower.includes('comunidad') || lower.includes('quechua')) {
      results.push({
        category: 'contexto_estudiantes',
        insight: 'Contexto rural / comunitario: contextualizar ejemplos a labores agrícolas, comunales y recursos locales.',
      });
    }
    if (lower.includes('comprensión') || lower.includes('comprensi') || lower.includes('lectura')) {
      results.push({
        category: 'contexto_estudiantes',
        insight: 'Reforzar niveles de comprensión lectora con andamiaje guiado paso a paso.',
      });
    }
    if (lower.includes('ritmo') || lower.includes('lento') || lower.includes('apoyo')) {
      results.push({
        category: 'contexto_estudiantes',
        insight: 'Incluir adaptaciones pedagógicas con instrucciones breves y modelado explícito.',
      });
    }
    if (lower.includes('avanzad') || lower.includes('rápido') || lower.includes('reto')) {
      results.push({
        category: 'contexto_estudiantes',
        insight: 'Proponer actividades de extensión y retos de mayor complejidad para estudiantes destacados.',
      });
    }
  }

  // 3. Preferencias de evaluación formativa y rúbricas
  if (
    lower.includes('rúbrica') ||
    lower.includes('rubrica') ||
    lower.includes('lista de cotejo') ||
    lower.includes('evalua') ||
    lower.includes('criterio') ||
    lower.includes('escala')
  ) {
    if (lower.includes('analítica') || lower.includes('analitica')) {
      results.push({
        category: 'estilo_evaluacion',
        insight: 'Diseñar rúbricas analíticas detalladas con descriptores AD, A, B y C precisados.',
      });
    }
    if (lower.includes('cotejo')) {
      results.push({
        category: 'estilo_evaluacion',
        insight: 'Acompañar la evidencia de una lista de cotejo dicotómica (Sí / No con observaciones).',
      });
    }
    if (lower.includes('wilson') || lower.includes('retroalimentación') || lower.includes('formativa')) {
      results.push({
        category: 'estilo_evaluacion',
        insight: 'Aplicar la Escalera de Wilson para la retroalimentación reflexiva.',
      });
    }
  }

  // 4. Formato y estructura de entregables
  if (lower.includes('formato') || lower.includes('a4') || lower.includes('ficha') || lower.includes('anexo')) {
    if (lower.includes('ficha') || lower.includes('ejercicios')) {
      results.push({
        category: 'formato',
        insight: 'Incluir siempre ficha práctica de trabajo con espacio para el nombre y fecha del estudiante.',
      });
    }
    if (lower.includes('tabla') || lower.includes('cuadro')) {
      results.push({
        category: 'formato',
        insight: 'Presentar los momentos de la sesión en formato de tabla clara y organizada.',
      });
    }
  }

  return results;
}

/**
 * Guarda o actualiza recuerdos de aula de manera asíncrona (no bloquea el chat).
 */
export async function extractClassroomMemoryAsync(
  userId: string,
  classroomId: string | null | undefined,
  userMessage: string,
  _assistantResponse: string
): Promise<void> {
  if (!userId || !userMessage) return;
  const targetClassroomId = classroomId?.trim() || 'global';

  try {
    const learnings = extractPedagogicalLearnings(userMessage);
    if (learnings.length === 0) return;

    for (const item of learnings) {
      // Verificar si ya existe un recuerdo similar para este salón
      const existing = await db
        .select()
        .from(classroomMemories)
        .where(
          and(
            eq(classroomMemories.userId, userId),
            eq(classroomMemories.classroomId, targetClassroomId),
            eq(classroomMemories.category, item.category),
            eq(classroomMemories.insight, item.insight)
          )
        )
        .limit(1);

      if (existing.length > 0) {
        // Refuerzo de confianza
        await db
          .update(classroomMemories)
          .set({
            confidence: (existing[0].confidence || 1) + 1,
            updatedAt: new Date(),
          })
          .where(eq(classroomMemories.id, existing[0].id));
      } else {
        // Nuevo aprendizaje
        await db.insert(classroomMemories).values({
          userId,
          classroomId: targetClassroomId,
          category: item.category,
          insight: item.insight,
          confidence: 1,
        });
      }
    }

    invalidateClassroomMemoryCache(userId, targetClassroomId);
  } catch (err: any) {
    console.warn('[EvolutionaryMemory] Error al persistir recuerdo de aula:', err?.message || err);
  }
}

/**
 * Retorna el bloque estructurado de memoria pedagógica para inyectar al prompt de la IA.
 */
export async function getClassroomMemoriesBlock(
  userId: string,
  classroomId: string | null | undefined
): Promise<string> {
  if (!userId) return '';
  const targetClassroomId = classroomId?.trim() || 'global';
  const cacheKey = getCacheKey(userId, targetClassroomId);

  pruneCache();
  const cached = memoryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    if (cached.memories.length === 0) return '';
    return formatMemoryBlock(cached.memories);
  }

  try {
    const rows = await db
      .select({
        category: classroomMemories.category,
        insight: classroomMemories.insight,
        confidence: classroomMemories.confidence,
      })
      .from(classroomMemories)
      .where(
        and(
          eq(classroomMemories.userId, userId),
          eq(classroomMemories.classroomId, targetClassroomId)
        )
      )
      .orderBy(desc(classroomMemories.confidence))
      .limit(6);

    const formattedList = rows.map((r) => `• [${r.category.toUpperCase()}]: ${r.insight}`);

    memoryCache.set(cacheKey, {
      memories: formattedList,
      expiresAt: Date.now() + 10 * 60 * 1000, // 10 min TTL
    });

    if (formattedList.length === 0) return '';
    return formatMemoryBlock(formattedList);
  } catch (err: any) {
    console.warn('[EvolutionaryMemory] Error al leer recuerdos de aula:', err?.message || err);
    return '';
  }
}

function formatMemoryBlock(memories: string[]): string {
  return `\n\n════════════════════════════════════════════════════════════════
MEMORIA CONTINUA DE AULA (Aprendizajes consolidados de este docente):
SKULL recuerda y aplica automáticamente estas preferencias pedagógicas:
${memories.join('\n')}
Aplica estas pautas de manera natural para que tu respuesta sea óptima, personalizada y de máxima pertinencia curricular.
════════════════════════════════════════════════════════════════\n`;
}

