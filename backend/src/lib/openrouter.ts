import dotenv from 'dotenv';

dotenv.config();

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface StreamCallbacks {
  onChunk: (chunk: string) => void;
  onDone?: () => void;
  onError?: (err: any) => void;
}

export type OpenRouterErrorCode =
  | 'MISSING_API_KEY'
  | 'INVALID_API_KEY'
  | 'INSUFFICIENT_CREDITS'
  | 'RATE_LIMITED'
  | 'MODEL_UNAVAILABLE'
  | 'TIMEOUT'
  | 'UPSTREAM_ERROR'
  | 'EMPTY_RESPONSE'
  | 'STREAM_INTERRUPTED'
  | 'ABORTED';

export class OpenRouterError extends Error {
  public readonly status: number;
  public readonly code: OpenRouterErrorCode;
  public readonly retryable: boolean;

  constructor(
    message: string,
    status: number,
    code: OpenRouterErrorCode,
    retryable = false
  ) {
    super(message);
    this.name = 'OpenRouterError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

export interface OpenRouterCompletionOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
  timeoutMs?: number;
  maxRetries?: number;
  includeReasoning?: boolean;
  signal?: AbortSignal;
  onChunk?: (chunk: string) => void;
}

export interface OpenRouterCompletionResult {
  content: string;
  model: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new OpenRouterError('Solicitud cancelada por el cliente.', 499, 'ABORTED', false));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new OpenRouterError('Solicitud cancelada por el cliente.', 499, 'ABORTED', false));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function readChunkWithTimeout(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  timeoutMs: number
): Promise<{ done: boolean; value?: Uint8Array }> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      reader.read(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new OpenRouterError('Tiempo de espera agotado al recibir datos de OpenRouter.', 504, 'TIMEOUT', true));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function classifyHttpError(status: number, rawBody: string): OpenRouterError {
  const safeBody = (rawBody || '').slice(0, 300);
  if (status === 401) {
    return new OpenRouterError(
      'API Key de OpenRouter inválida o revocada.',
      401,
      'INVALID_API_KEY',
      false
    );
  }
  if (status === 402) {
    return new OpenRouterError(
      'Saldo insuficiente en la cuenta de OpenRouter.',
      402,
      'INSUFFICIENT_CREDITS',
      false
    );
  }
  if (status === 429) {
    return new OpenRouterError(
      'Límite de solicitudes de OpenRouter alcanzado temporalmente.',
      429,
      'RATE_LIMITED',
      true
    );
  }
  if (status === 404) {
    return new OpenRouterError(
      `Modelo no disponible en OpenRouter: ${safeBody}`,
      404,
      'MODEL_UNAVAILABLE',
      false
    );
  }
  if (status === 502 || status === 503 || status >= 500) {
    return new OpenRouterError(
      `Error temporal del proveedor OpenRouter (HTTP ${status}).`,
      status,
      'UPSTREAM_ERROR',
      true
    );
  }
  return new OpenRouterError(
    `Error en OpenRouter (HTTP ${status}): ${safeBody || 'Solicitud rechazada'}`,
    status,
    'UPSTREAM_ERROR',
    false
  );
}

export class OpenRouterService {
  public getApiKey(): string {
    return (process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_KEY || '').trim();
  }

  public getBaseUrl(): string {
    return (process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1').trim().replace(/\/+$/, '');
  }

  public getDefaultModel(): string {
    return (process.env.OPENROUTER_MODEL || 'anthropic/claude-haiku-5.5').trim();
  }

  public getDefaultTimeoutMs(): number {
    const parsed = parseInt(process.env.OPENROUTER_TIMEOUT_MS || '90000', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 90000;
  }

  public hasApiKey(): boolean {
    const key = this.getApiKey();
    return Boolean(key && key.length > 5);
  }

  /**
   * Ejecuta una solicitud centralizada a OpenRouter (streaming o estándar)
   * con manejo de timeouts, reintentos controlados, cancelación y clasificación de errores.
   */
  public async chatCompletion(
    messages: ChatMessage[],
    options: OpenRouterCompletionOptions = {}
  ): Promise<OpenRouterCompletionResult> {
    const apiKey = this.getApiKey();
    if (!apiKey || apiKey.length <= 5) {
      throw new OpenRouterError(
        'OPENROUTER_API_KEY no está configurada en las variables de entorno del backend.',
        503,
        'MISSING_API_KEY',
        false
      );
    }

    const model = options.model || this.getDefaultModel();
    const temperature = options.temperature ?? 0.2;
    const maxTokens = options.maxTokens ?? 4096;
    const stream = options.stream ?? false;
    const timeoutMs = options.timeoutMs ?? this.getDefaultTimeoutMs();
    const maxRetries = Math.min(Math.max(options.maxRetries ?? 1, 0), 3);
    const endpoint = `${this.getBaseUrl()}/chat/completions`;

    let lastError: OpenRouterError | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (options.signal?.aborted) {
        throw new OpenRouterError('Solicitud cancelada por el cliente.', 499, 'ABORTED', false);
      }

      const requestController = new AbortController();
      let timedOut = false;
      const timeoutId = setTimeout(() => {
        timedOut = true;
        requestController.abort();
      }, timeoutMs);

      const onExternalAbort = () => requestController.abort();
      options.signal?.addEventListener('abort', onExternalAbort, { once: true });

      let emittedChunks = false;

      try {
        const bodyPayload: Record<string, any> = {
          model,
          messages,
          temperature,
          max_tokens: maxTokens,
          stream,
        };
        if (options.includeReasoning !== undefined) {
          bodyPayload.include_reasoning = options.includeReasoning;
          if (options.includeReasoning === false) {
            // Desactivar explícitamente tokens de razonamiento oculto en modelos thinking (ej. Claude Haiku)
            // para evitar que consuman todo el presupuesto de max_tokens y trunquen el examen.
            bodyPayload.reasoning = { enabled: false, exclude: true };
          }
        }

        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': process.env.FRONTEND_URL || 'https://docentia.lat',
            'X-Title': 'Docentia - IA Pedagógica CNEB',
          },
          body: JSON.stringify(bodyPayload),
          signal: requestController.signal,
        });

        if (!response.ok) {
          const errorText = await response.text().catch(() => '');
          const classified = classifyHttpError(response.status, errorText);
          if (classified.retryable && attempt < maxRetries) {
            lastError = classified;
            await sleep(500 * (attempt + 1), options.signal);
            continue;
          }
          throw classified;
        }

        if (!stream) {
          const data: any = await response.json();
          if (data?.error) {
            throw new OpenRouterError(
              data.error?.message || 'Error en respuesta de OpenRouter.',
              502,
              'UPSTREAM_ERROR',
              false
            );
          }
          const content = data?.choices?.[0]?.message?.content || '';
          if (!content) {
            throw new OpenRouterError(
              'OpenRouter devolvió una respuesta vacía.',
              502,
              'EMPTY_RESPONSE',
              false
            );
          }
          return {
            content,
            model: data?.model || model,
            usage: data?.usage
              ? {
                  promptTokens: data.usage.prompt_tokens,
                  completionTokens: data.usage.completion_tokens,
                  totalTokens: data.usage.total_tokens,
                }
              : undefined,
          };
        }

        if (!response.body) {
          throw new OpenRouterError(
            'La respuesta de OpenRouter no contiene un stream legible.',
            502,
            'STREAM_INTERRUPTED',
            false
          );
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let fullText = '';
        let buffer = '';
        let usage: OpenRouterCompletionResult['usage'];

        try {
          while (true) {
            if (options.signal?.aborted) {
              throw new OpenRouterError('Solicitud cancelada por el cliente.', 499, 'ABORTED', false);
            }
            const { done, value } = await readChunkWithTimeout(reader, Math.min(timeoutMs, 45000));
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed || trimmed === ': ping') continue;
              if (trimmed === 'data: [DONE]') {
                if (!fullText) {
                  throw new OpenRouterError('Stream finalizado sin contenido.', 502, 'EMPTY_RESPONSE', false);
                }
                return { content: fullText, model, usage };
              }

              if (trimmed.startsWith('data:')) {
                const jsonStr = trimmed.replace(/^data:\s*/, '');
                try {
                  const data = JSON.parse(jsonStr);
                  if (data?.error) {
                    throw new OpenRouterError(
                      data.error?.message || 'Error en stream SSE de OpenRouter.',
                      502,
                      'STREAM_INTERRUPTED',
                      false
                    );
                  }
                  if (data?.usage) {
                    usage = {
                      promptTokens: data.usage.prompt_tokens,
                      completionTokens: data.usage.completion_tokens,
                      totalTokens: data.usage.total_tokens,
                    };
                  }
                  const chunk = data?.choices?.[0]?.delta?.content || '';
                  if (chunk) {
                    emittedChunks = true;
                    fullText += chunk;
                    options.onChunk?.(chunk);
                  }
                } catch (parseErr: any) {
                  if (parseErr instanceof OpenRouterError) throw parseErr;
                  // Ignorar fragmentos JSON parciales
                }
              }
            }
          }
        } finally {
          reader.releaseLock?.();
        }

        if (!fullText) {
          throw new OpenRouterError(
            'El stream de OpenRouter finalizó sin emitir texto.',
            502,
            'EMPTY_RESPONSE',
            false
          );
        }

        return { content: fullText, model, usage };
      } catch (err: any) {
        if (err instanceof OpenRouterError) {
          if (err.retryable && !emittedChunks && attempt < maxRetries) {
            lastError = err;
            await sleep(500 * (attempt + 1), options.signal);
            continue;
          }
          throw err;
        }
        if (options.signal?.aborted) {
          throw new OpenRouterError('Solicitud cancelada por el cliente.', 499, 'ABORTED', false);
        }
        if (timedOut || err?.name === 'AbortError') {
          const timeoutErr = new OpenRouterError(
            `Tiempo de espera agotado (${timeoutMs}ms) conectando con OpenRouter.`,
            504,
            'TIMEOUT',
            true
          );
          if (!emittedChunks && attempt < maxRetries) {
            lastError = timeoutErr;
            await sleep(500 * (attempt + 1), options.signal);
            continue;
          }
          throw timeoutErr;
        }
        const netErr = new OpenRouterError(
          `Error de conexión con OpenRouter: ${err?.message || 'Error desconocido'}`,
          502,
          'UPSTREAM_ERROR',
          true
        );
        if (!emittedChunks && attempt < maxRetries) {
          lastError = netErr;
          await sleep(500 * (attempt + 1), options.signal);
          continue;
        }
        throw netErr;
      } finally {
        clearTimeout(timeoutId);
        options.signal?.removeEventListener('abort', onExternalAbort);
      }
    }

    throw lastError || new OpenRouterError('No se pudo completar la solicitud a OpenRouter.', 502, 'UPSTREAM_ERROR', false);
  }

  /**
   * Método compatible para llamadas con Streaming SSE a OpenRouter.
   */
  public async streamCompletion(
    messages: ChatMessage[],
    callbacks: StreamCallbacks,
    options: {
      model?: string;
      temperature?: number;
      maxTokens?: number;
      signal?: AbortSignal;
    } = {}
  ): Promise<string> {
    try {
      const result = await this.chatCompletion(messages, {
        ...options,
        stream: true,
        onChunk: callbacks.onChunk,
      });
      callbacks.onDone?.();
      return result.content;
    } catch (err) {
      callbacks.onError?.(err);
      throw err;
    }
  }
}

export const openRouter = new OpenRouterService();
