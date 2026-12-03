import crypto from 'crypto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  encryptText,
  decryptText,
  encryptConversationMessages,
  decryptConversationMessages,
  decryptTitle,
} from '../lib/encryption';
import { verifyMercadoPagoSignature } from '../routes/webhooks';
import { evaluatePedagogicalResponse } from '../lib/pedagogicalJudge';
import { resolveKnowledgeAssetUrl } from '../knowledge';
import {
  isDatabaseConfigured,
  isDemoSandboxRequest,
  createDemoSandboxSession,
  recordDemoSandboxUsage,
  getOrEnsureDemoSandboxSession,
} from '../lib/demoSandbox';

describe('Core Security, Webhooks, Cryptography & CNEB Evaluation', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    process.env.ENCRYPTION_SECRET = 'test-encryption-secret-32-chars-min';
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('AES-256-GCM Conversation Encryption', () => {
    it('encrypts and decrypts user conversation payloads with cryptographic user isolation', () => {
      const userA = 'teacher-a-uuid';
      const userB = 'teacher-b-uuid';
      const plaintext = 'Sesión de Comunicación 2°A sobre comprensión lectora CNEB';

      const cipher = encryptText(plaintext, userA);
      expect(cipher.startsWith('enc:v1:')).toBe(true);
      expect(cipher).not.toContain(plaintext);

      expect(decryptText(cipher, userA)).toBe(plaintext);

      // Otro usuario no puede descifrar con su clave derivada distinta
      const wrongUserAttempt = decryptText(cipher, userB);
      expect(wrongUserAttempt).not.toBe(plaintext);
      expect(wrongUserAttempt).toBe(cipher);
    });

    it('preserves message structure during conversation encryption/decryption and sanitizes unreadable titles', () => {
      const userId = 'docente-001';
      const msgs = [
        { role: 'user', content: 'Crea una rúbrica RVM 094', timestamp: '2026-11-08T10:00:00Z' },
        { role: 'assistant', content: 'Aquí tienes la rúbrica oficial CNEB.', timestamp: '2026-11-08T10:00:05Z' },
      ];

      const encrypted = encryptConversationMessages(userId, msgs);
      expect(encrypted[0].content.startsWith('enc:v1:')).toBe(true);
      expect(encrypted[1].content.startsWith('enc:v1:')).toBe(true);

      const decrypted = decryptConversationMessages(userId, encrypted);
      expect(decrypted).toEqual(msgs);

      const unreadable = 'enc:v1:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA:AAAAAAAAAAAAAAAAAAAAAA==:AAAA';
      expect(decryptTitle(userId, unreadable)).toBe('Consulta Pedagógica CNEB');
    });
  });

  describe('Mercado Pago HMAC-SHA256 Webhook Verification', () => {
    const secret = 'mp-webhook-test-secret';

    it('accepts a valid x-signature manifest for data.id + request-id + ts', () => {
      const dataId = '1234567890';
      const requestId = 'req-abc-001';
      const ts = '1731100000';
      const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
      const v1 = crypto.createHmac('sha256', secret).update(manifest).digest('hex');

      const valid = verifyMercadoPagoSignature(
        {
          headers: {
            'x-signature': `ts=${ts},v1=${v1}`,
            'x-request-id': requestId,
          },
          query: { 'data.id': dataId },
          body: {},
        },
        secret
      );

      expect(valid).toBe(true);
    });

    it('rejects tampered data.id, wrong secret or malformed v1 signature', () => {
      const ts = '1731100000';
      const requestId = 'req-abc-002';
      const manifest = `id:999;request-id:${requestId};ts:${ts};`;
      const v1 = crypto.createHmac('sha256', secret).update(manifest).digest('hex');

      expect(
        verifyMercadoPagoSignature(
          {
            headers: {
              'x-signature': `ts=${ts},v1=${v1}`,
              'x-request-id': requestId,
            },
            query: { 'data.id': '1000' }, // ID alterado
            body: {},
          },
          secret
        )
      ).toBe(false);

      expect(
        verifyMercadoPagoSignature(
          {
            headers: { 'x-signature': 'ts=123,v1=not-hex' },
            query: { 'data.id': '999' },
            body: {},
          },
          secret
        )
      ).toBe(false);
    });
  });

  describe('Pedagogical Judge & Knowledge Assets Resolution', () => {
    it('scores complete CNEB session high (>= 8.0) and incomplete response low with feedback', () => {
      const strongSession = `
\`\`\`document
# SESIÓN DE APRENDIZAJE: Resolvemos ecuaciones lineales
## I. DATOS INFORMATIVOS
Área: Matemática | Competencia: Resuelve problemas de regularidad | Capacidad: Traduce datos
Enfoque transversal: Enfoque ambiental
## II. PROPÓSITO DE APRENDIZAJE
| Competencia | Criterio | Evidencia | Instrumento |
|---|---|---|---|
| Resuelve | Plantea ecuaciones | Ficha | Lista de cotejo (AD, A, B, C - Inicio, Proceso) |
## III. SECUENCIA DIDÁCTICA
Situación significativa y conflicto cognitivo: Reto comunitario.
### Inicio (Motivación y saberes previos)
### Desarrollo (Gestión y acompañamiento)
### Cierre (Metacognición y evaluación formativa con rúbrica)
\`\`\`
`;
      const highEval = evaluatePedagogicalResponse(strongSession);
      expect(highEval.score).toBeGreaterThanOrEqual(8.5);
      expect(highEval.feedback.length).toBe(0);

      const weakEval = evaluatePedagogicalResponse('Respuesta breve sin estructura');
      expect(weakEval.score).toBeLessThan(5.0);
      expect(weakEval.feedback.length).toBeGreaterThan(0);
    });

    it('resolves local and CDN knowledge asset URLs cleanly', () => {
      delete process.env.KNOWLEDGE_ASSETS_BASE_URL;
      delete process.env.RENDER_EXTERNAL_URL;
      delete process.env.BACKEND_URL;

      const localUrl = resolveKnowledgeAssetUrl(
        'comunicacion',
        'recursos_graficos/Comprension lectora 1 fig_1.png'
      );
      expect(localUrl).toBe(
        '/assets/knowledge/comunicacion/recursos_graficos/Comprension%20lectora%201%20fig_1.png'
      );

      process.env.KNOWLEDGE_ASSETS_BASE_URL = 'https://cdn.skull.pe/';
      const cdnUrl = resolveKnowledgeAssetUrl('matematica', 'recursos_graficos/fig_1.png');
      expect(cdnUrl).toBe(
        'https://cdn.skull.pe/assets/knowledge/matematica/recursos_graficos/fig_1.png'
      );
    });
  });

  describe('Local Demo Sandbox Isolation & Security Guards', () => {
    it('detects placeholder/local DATABASE_URL values vs real PostgreSQL/Neon URLs', () => {
      process.env.DATABASE_URL = '';
      expect(isDatabaseConfigured()).toBe(false);

      process.env.DATABASE_URL = 'postgresql://local:local@127.0.0.1:59999/skull';
      expect(isDatabaseConfigured()).toBe(false);

      process.env.DATABASE_URL = 'postgresql://user:tu_password@host/db';
      expect(isDatabaseConfigured()).toBe(false);

      process.env.DATABASE_URL = 'postgresql://neondb_owner:secret@ep-aged-sky.us-east-2.aws.neon.tech/neondb?sslmode=require';
      expect(isDatabaseConfigured()).toBe(true);
    });

    it('never activates demo sandbox in production or for admin requests', () => {
      process.env.DATABASE_URL = 'postgresql://local:local@127.0.0.1:59999/skull';
      process.env.NODE_ENV = 'development';
      const session = createDemoSandboxSession();
      expect(session.email).toMatch(/@docentia\.pe$/);
      expect(session.isAdmin).toBe(false);

      expect(
        isDemoSandboxRequest({ userId: session.id, isDemoSandbox: true, isAdmin: false })
      ).toBe(true);
      expect(
        isDemoSandboxRequest({ userId: session.id, isDemoSandbox: true, isAdmin: true })
      ).toBe(false);

      process.env.NODE_ENV = 'production';
      expect(
        isDemoSandboxRequest({ userId: session.id, isDemoSandbox: true, isAdmin: false })
      ).toBe(false);
    });

    it('tracks credits independently inside an isolated sandbox session', () => {
      process.env.NODE_ENV = 'development';
      process.env.DATABASE_URL = '';
      const session = createDemoSandboxSession();
      expect(session.creditsUsed).toBe(0);

      recordDemoSandboxUsage(session.id, 3);
      const updated = getOrEnsureDemoSandboxSession(session.id);
      expect(updated.creditsUsed).toBe(3);
    });
  });
});

