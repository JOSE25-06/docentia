import 'dotenv/config';
import express from 'express';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import { authRouter } from './routes/auth';
import { chatRouter } from './routes/chat';
import { conversationsRouter } from './routes/conversations';
import { accountRouter } from './routes/account';
import { webhooksRouter } from './routes/webhooks';
import { adminRouter } from './routes/admin';
import { filesRouter } from './routes/files';
import { documentsRouter } from './routes/documents';
import { sharedRouter } from './routes/shared';
import { savedRouter } from './routes/saved';
import { memoryRouter } from './routes/memory';
import { classroomMemoryRouter } from './routes/classroomMemory';
import { initNewTables } from './db/init';
import { db } from './db';
import { sql } from 'drizzle-orm';
import { isDatabaseConfigured } from './lib/demoSandbox';
import { openRouter } from './lib/openrouter';
import { startKeepAlive, getKeepAliveStatus } from './lib/keepAlive';
import { securityShieldMiddleware } from './middleware/securityShield';

const app = express();
const PORT = process.env.PORT || 3001;

// Habilitar trust proxy para que Render y proxies inversos pasen la IP real del cliente (para rate limiting)
app.set('trust proxy', 1);

// ISO/IEC 27001 Information Security & ISO/IEC 25010 Performance Headers
app.use(
  helmet({
    contentSecurityPolicy: false, // Managed per route for optimal API performance
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' }, // Permite a la SPA frontend leer respuestas cross-origin
    crossOriginOpenerPolicy: false,
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
  })
);

// Standard ISO/IEC Security & Confidentiality Headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=()');
  res.setHeader('X-Legal-Confidentiality-Policy', 'ISO-27701-Compliant; Professional-Privilege-Guaranteed');
  res.setHeader('X-Pedagogical-Confidentiality-Policy', 'CNEB-MINEDU-AES256GCM-Strict');
  res.setHeader('X-Software-Engineering-Standard', 'ISO-IEC-25010-SQuaRE; OWASP-LLM-2025');
  next();
});

const defaultAllowedOrigins = [
  'https://docentia.lat',
  'https://www.docentia.lat',
  'https://skull.pe',
  'https://www.skull.pe',
  'http://localhost:5173',
  'http://localhost:3000',
];

const envOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const allowedOrigins = Array.from(new Set([...defaultAllowedOrigins, ...envOrigins]));

// 1. Rutas públicas con CORS abierto para enlaces compartidos y recursos gráficos educativos
app.use('/shared', sharedRouter);
app.use(
  '/assets/knowledge',
  (req, res, next) => {
    if (!/\.(png|jpe?g|webp|gif)$/i.test(req.path)) {
      return res.status(403).json({ error: 'Acceso restringido a recursos gráficos autorizados.' });
    }
    next();
  },
  express.static(path.resolve(__dirname, 'knowledge'), {
    maxAge: '7d',
    index: false,
    dotfiles: 'ignore',
  })
);

// 2. Middleware de CORS estricto para rutas protegidas y autenticadas
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);

      const isLocalhost = origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:');
      const isDocentiaDomain = /^https:\/\/([a-zA-Z0-9-]+\.)?docentia\.lat$/.test(origin);
      const isSkullDomain = /^https:\/\/([a-zA-Z0-9-]+\.)?skull\.pe$/.test(origin);
      const isVercelDomain = /^https:\/\/([a-zA-Z0-9-]+\.)?vercel\.app$/.test(origin);
      const isRenderDomain = /^https:\/\/([a-zA-Z0-9-]+\.)?onrender\.com$/.test(origin);

      if (
        allowedOrigins.includes(origin) ||
        isDocentiaDomain ||
        isSkullDomain ||
        isVercelDomain ||
        isRenderDomain ||
        (process.env.NODE_ENV !== 'production' && isLocalhost)
      ) {
        callback(null, true);
      } else {
        console.warn('[CORS Bloqueado]:', origin);
        callback(new Error('Origen no permitido por la política CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
  })
);

app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Escudo Perimetral de Ciberseguridad, WAF, Anti-Penetración y Bloqueo de Escáneres
app.use(securityShieldMiddleware);

app.use('/auth', authRouter);
app.use('/chat', chatRouter);
app.use('/conversations', conversationsRouter);
app.use('/account', accountRouter);
app.use('/webhooks', webhooksRouter);
app.use('/admin', adminRouter);
app.use('/files', filesRouter);
app.use('/documents', documentsRouter);
app.use('/saved', savedRouter);
app.use('/memory', memoryRouter);
app.use('/classroom-memory', classroomMemoryRouter);

app.get('/health', async (_, res) => {
  const mem = process.memoryUsage();
  let dbStatus: 'ok' | 'unconfigured' | 'error' = isDatabaseConfigured() ? 'ok' : 'unconfigured';
  if (dbStatus === 'ok') {
    try {
      await db.execute(sql`SELECT 1`);
    } catch {
      dbStatus = 'error';
    }
  }

  res.json({
    status: dbStatus === 'error' ? 'degraded' : 'ok',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: dbStatus,
    ai: {
      openrouterConfigured: openRouter.hasApiKey(),
      defaultModel: openRouter.getDefaultModel(),
    },
    keepAlive: getKeepAliveStatus(),
    memory: {
      rssMB: Math.round(mem.rss / 1024 / 1024),
      heapUsedMB: Math.round(mem.heapUsed / 1024 / 1024),
      heapTotalMB: Math.round(mem.heapTotal / 1024 / 1024),
    },
    nodeVersion: process.version,
  });
});

// Ruta no encontrada (404 JSON estandarizado)
app.use((req, res) => {
  res.status(404).json({
    error: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
    code: 'NOT_FOUND',
  });
});

// Manejador global de errores para evitar fugas de stack traces o rutas internas
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) {
    return next(err);
  }
  const isCorsError = err?.message?.includes('CORS');
  const status = isCorsError ? 403 : (typeof err?.status === 'number' ? err.status : 500);

  console.error('[Error de API]:', err?.message || err);

  res.status(status).json({
    error: status === 500 ? 'Ocurrió un error interno en el servidor.' : (err?.message || 'Solicitud inválida'),
    code: isCorsError ? 'CORS_ERROR' : 'INTERNAL_SERVER_ERROR',
  });
});

initNewTables()
  .then(() => console.log('DB tables verified'))
  .catch((err) => console.error('DB init error:', err));

const server = app.listen(PORT, () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
  const groqK = Boolean(process.env.GROQ_API_KEY);
  const oaiK = Boolean(process.env.OPENAI_API_KEY);
  const dsK = Boolean(process.env.DEEPSEEK_API_KEY);
  const anthK = Boolean(process.env.ANTHROPIC_API_KEY);
  const orK = Boolean(process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_KEY);
  const gemK = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
  const gemCount = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').split(',').filter(Boolean).length;
  console.log(`[AI Engine] Proveedores configurados: Groq=${groqK}, OpenAI=${oaiK}, DeepSeek=${dsK}, Anthropic=${anthK}, OpenRouter=${orK}, Gemini=${gemK} (${gemCount} clave/s)`);
  startKeepAlive();
});

server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

// Graceful shutdown & process resilience for high concurrency
process.on('uncaughtException', (err) => {
  console.error('[CRITICAL] Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('[CRITICAL] Unhandled Rejection at:', promise, 'reason:', reason);
});

const gracefulShutdown = (signal: string) => {
  console.log(`[SHUTDOWN] Señal ${signal} recibida. Cerrando conexiones HTTP...`);
  server.close(() => {
    console.log('[SHUTDOWN] Servidor cerrado ordenadamente.');
    process.exit(0);
  });
  // Force exit after 10s if connections hang
  setTimeout(() => {
    console.error('[SHUTDOWN] Forzando salida tras timeout.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
