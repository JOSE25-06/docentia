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

export class OpenRouterService {
  private apiKey: string;
  private defaultModel: string;

  constructor() {
    this.apiKey = (process.env.OPENROUTER_API_KEY || '').trim();
    this.defaultModel = process.env.OPENROUTER_MODEL || 'deepseek/deepseek-chat';
  }

  public hasApiKey(): boolean {
    return Boolean(this.apiKey && this.apiKey.length > 5);
  }

  /**
   * Ejecuta llamada con Streaming SSE a OpenRouter compatible con OpenAI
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
    if (!this.hasApiKey()) {
      throw new Error('OPENROUTER_API_KEY no está configurada en las variables de entorno del backend.');
    }

    const model = options.model || this.defaultModel;
    const temperature = options.temperature ?? 0.3;
    const maxTokens = options.maxTokens ?? 4096;

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': (process.env.FRONTEND_URL || 'https://www.docentia.lat').split(',')[0].trim(),
        'X-Title': 'Docentia - IA para Docentes del Peru',
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        stream: true,
      }),
      signal: options.signal,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error en OpenRouter API (${response.status}): ${errorText}`);
    }

    if (!response.body) {
      throw new Error('La respuesta de OpenRouter no tiene stream de datos legible.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let fullText = '';
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed === ': ping') continue;
          if (trimmed === 'data: [DONE]') {
            callbacks.onDone?.();
            return fullText;
          }

          if (trimmed.startsWith('data: ')) {
            try {
              const data = JSON.parse(trimmed.slice(6));
              const chunk = data.choices?.[0]?.delta?.content || '';
              if (chunk) {
                fullText += chunk;
                callbacks.onChunk(chunk);
              }
            } catch {
              // Fragmento JSON incompleto o no JSON, continúa al siguiente
            }
          }
        }
      }
    } catch (err) {
      callbacks.onError?.(err);
      throw err;
    }

    callbacks.onDone?.();
    return fullText;
  }
}

export const openRouter = new OpenRouterService();
