/**
 * Auditoría y autocorrección de documentos estructurados (Sesión V3 / Examen V2).
 *
 * Flujo: el modelo genera → se audita de forma DETERMINISTA → si hay problemas de calidad se hace UN reintento
 * no-streaming con el feedback exacto → se conserva la mejor versión. Si el reintento falla, nunca se pierde
 * la respuesta original.
 */
import { extractStructuredExamJson, validateAndNormalizeStructuredExamV2 } from './examSchema';
import { extractStructuredSessionJson, validateAndNormalizeStructuredSessionV2 } from './sessionSchema';
import { buildSessionRetryFeedback } from './sessionJsonDirective';
import { buildExamRetryFeedback } from './sessionPromptDirectives';

export type StructuredKind = 'session' | 'exam';

export interface AuditContext {
  kind: StructuredKind;
  expectedMinutes?: number;
  expectedQuestions?: number;
  vigesimal?: boolean;
}

export interface AuditResult {
  parsed: boolean;
  issues: string[];
}

export function auditStructuredDocument(text: string, ctx: AuditContext): AuditResult {
  if (ctx.kind === 'session') {
    const json = extractStructuredSessionJson(text);
    if (!json) return { parsed: false, issues: ['No se pudo leer un JSON válido de sesión (revisa comas, comillas y que esté dentro de un solo bloque ```document).'] };
    const report = validateAndNormalizeStructuredSessionV2(json, { expectedMinutes: ctx.expectedMinutes });
    return { parsed: true, issues: [...report.errors, ...report.qualityIssues] };
  }
  const json = extractStructuredExamJson(text);
  if (!json) return { parsed: false, issues: ['No se pudo leer un JSON válido de examen con los 4 bloques (matriz_especificaciones, examen_estudiante, clave_respuestas, criterios_evaluacion).'] };
  const report = validateAndNormalizeStructuredExamV2(json, { expectedQuestions: ctx.expectedQuestions });
  return { parsed: true, issues: [...report.errors, ...report.qualityIssues] };
}

export interface RepairDeps {
  /** Llamada no-streaming al modelo: recibe los mensajes y devuelve el texto (o null si falla). */
  complete: (messages: Array<{ role: string; content: string }>) => Promise<string | null>;
}

/**
 * Devuelve la mejor versión entre la original y la reparada. `repaired` indica si se usó el reintento.
 */
export async function improveStructuredDocument(
  originalText: string,
  history: Array<{ role: string; content: string }>,
  ctx: AuditContext,
  deps: RepairDeps
): Promise<{ text: string; repaired: boolean; before: string[]; after: string[] }> {
  const before = auditStructuredDocument(originalText, ctx);
  // Solo se gasta un reintento cuando hay algo realmente corregible.
  if (before.issues.length === 0) return { text: originalText, repaired: false, before: [], after: [] };

  const feedback = ctx.kind === 'session' ? buildSessionRetryFeedback(before.issues) : buildExamRetryFeedback(before.issues);
  let candidate: string | null = null;
  try {
    candidate = await deps.complete([
      ...history,
      { role: 'assistant', content: originalText },
      { role: 'user', content: feedback },
    ]);
  } catch {
    candidate = null;
  }
  if (!candidate) return { text: originalText, repaired: false, before: before.issues, after: before.issues };

  const after = auditStructuredDocument(candidate, ctx);
  const better =
    (after.parsed && !before.parsed) ||
    (after.parsed === before.parsed && after.issues.length < before.issues.length);
  return better
    ? { text: candidate, repaired: true, before: before.issues, after: after.issues }
    : { text: originalText, repaired: false, before: before.issues, after: after.issues };
}
