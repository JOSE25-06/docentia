import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { OpenRouterService, OpenRouterError } from '../lib/openrouter';

describe('Centralized OpenRouterService', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it('throws OpenRouterError(MISSING_API_KEY) when OPENROUTER_API_KEY is absent', async () => {
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_KEY;
    const svc = new OpenRouterService();

    expect(svc.hasApiKey()).toBe(false);
    await expect(
      svc.chatCompletion([{ role: 'user', content: 'Hola' }])
    ).rejects.toMatchObject({
      name: 'OpenRouterError',
      code: 'MISSING_API_KEY',
      status: 503,
    });
  });

  it('uses configurable OPENROUTER_BASE_URL and OPENROUTER_MODEL', async () => {
    process.env.OPENROUTER_API_KEY = 'sk-or-v1-secret-test-key';
    process.env.OPENROUTER_BASE_URL = 'https://custom-proxy.example.com/v1/';
    process.env.OPENROUTER_MODEL = 'google/gemini-2.5-flash';

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          model: 'google/gemini-2.5-flash',
          choices: [{ message: { content: 'Respuesta pedagógica verificada' } }],
          usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const svc = new OpenRouterService();
    const res = await svc.chatCompletion([{ role: 'user', content: 'Tema: fracciones' }]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('https://custom-proxy.example.com/v1/chat/completions');
    expect(res.content).toBe('Respuesta pedagógica verificada');
    expect(res.model).toBe('google/gemini-2.5-flash');
    expect(res.usage?.totalTokens).toBe(30);
  });

  it('classifies 401 and 402 without leaking the API key', async () => {
    process.env.OPENROUTER_API_KEY = 'sk-or-v1-super-secret-value';
    const svc = new OpenRouterService();

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('Unauthorized', { status: 401 })
    );

    try {
      await svc.chatCompletion([{ role: 'user', content: 'Hola' }], { maxRetries: 0 });
      expect.fail('Should have thrown');
    } catch (err: any) {
      expect(err).toBeInstanceOf(OpenRouterError);
      expect(err.code).toBe('INVALID_API_KEY');
      expect(err.message).not.toContain('sk-or-v1-super-secret-value');
    }

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('Insufficient credits', { status: 402 })
    );

    await expect(
      svc.chatCompletion([{ role: 'user', content: 'Hola' }], { maxRetries: 0 })
    ).rejects.toMatchObject({
      code: 'INSUFFICIENT_CREDITS',
      status: 402,
    });
  });

  it('retries once on transient 503 and succeeds on second attempt', async () => {
    process.env.OPENROUTER_API_KEY = 'sk-or-v1-retry-test';
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('Service Unavailable', { status: 503 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: 'Éxito tras reintento' } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const svc = new OpenRouterService();
    const res = await svc.chatCompletion([{ role: 'user', content: 'Prueba' }], { maxRetries: 1 });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.content).toBe('Éxito tras reintento');
  });

  it('streams SSE chunks and throws STREAM_INTERRUPTED on mid-stream json.error', async () => {
    process.env.OPENROUTER_API_KEY = 'sk-or-v1-stream-test';
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"Hola "}}]}\n\n'));
        controller.enqueue(encoder.encode('data: {"error":{"message":"Provider overloaded"}}\n\n'));
        controller.close();
      },
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(stream, { status: 200 }));

    const chunks: string[] = [];
    const svc = new OpenRouterService();

    await expect(
      svc.chatCompletion([{ role: 'user', content: 'Stream' }], {
        stream: true,
        maxRetries: 0,
        onChunk: (c) => chunks.push(c),
      })
    ).rejects.toMatchObject({
      code: 'STREAM_INTERRUPTED',
    });

    expect(chunks).toEqual(['Hola ']);
  });
});
