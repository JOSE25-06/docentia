import { Router } from 'express';
import bcrypt from 'bcrypt';
import { db } from '../db';
import { users, subscriptions, questionUsageLogs, conversations, teacherWorkspaces } from '../db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { requireAuth } from '../middleware/auth';
import { AuthRequest } from '../middleware/auth';
import { invalidateUserSubscriptionCache } from '../middleware/subscription';
import { getOrEnsureDemoSandboxSession, isDemoSandboxRequest } from '../lib/demoSandbox';

export const accountRouter = Router();

const MAX_WORKSPACE_BYTES = 512 * 1024;

accountRouter.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (isDemoSandboxRequest(req)) {
      const session = getOrEnsureDemoSandboxSession(req.userId!);
      return res.json({
        user: {
          id: session.id,
          email: session.email,
          name: session.name,
          isAdmin: false,
        },
        subscription: {
          status: session.status,
          plan: session.plan,
          currentPeriodEnd: session.periodEnd,
        },
      });
    }

    const user = await db.query.users.findFirst({
      where: eq(users.id, req.userId!),
      columns: { id: true, email: true, name: true, isAdmin: true },
    });

    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

    const subscription = await db.query.subscriptions.findFirst({
      where: eq(subscriptions.userId, req.userId!),
      orderBy: (s, { desc }) => [desc(s.createdAt)],
    });

    res.json({
      user,
      subscription: subscription
        ? {
            status: subscription.status,
            plan: subscription.plan,
            currentPeriodEnd: subscription.currentPeriodEnd,
          }
        : null,
    });
  } catch (err) {
    console.error('[Account] Error al obtener perfil de usuario:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

accountRouter.get('/usage', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (isDemoSandboxRequest(req)) {
      const session = getOrEnsureDemoSandboxSession(req.userId!);
      const limit = parseInt(process.env.JUNIOR_CREDIT_LIMIT || process.env.JUNIOR_QUESTION_LIMIT || '250', 10);
      const creditsUsed = session.creditsUsed;
      const creditsRemaining = Math.max(0, limit - creditsUsed);
      return res.json({
        plan: session.plan,
        subscriptionStatus: session.status,
        isExpired: false,
        isActive: true,
        isUnlimited: false,
        currentPeriodEnd: session.periodEnd,
        creditsUsed,
        creditsRemaining,
        questionsUsed: creditsUsed,
        limit,
        isAdmin: false,
      });
    }

    const sub = await db.query.subscriptions.findFirst({
      where: eq(subscriptions.userId, req.userId!),
      orderBy: (s, { desc }) => [desc(s.createdAt)],
    });

    const now = new Date();
    const isExpired = sub?.currentPeriodEnd ? new Date(sub.currentPeriodEnd) < now : false;
    const isActive = Boolean(sub && sub.status === 'active' && !isExpired);

    const plan = sub?.plan || (req.isAdmin ? 'pro' : 'junior');
    const isJunior = plan === 'junior' || plan === 'normal';
    const isUnlimited = req.isAdmin || plan === 'pro' || plan === 'unlimited';
    const limit = isJunior
      ? parseInt(process.env.JUNIOR_CREDIT_LIMIT || process.env.JUNIOR_QUESTION_LIMIT || '250', 10)
      : parseInt(process.env.SENIOR_CREDIT_LIMIT || process.env.SENIOR_QUESTION_LIMIT || '500', 10);

    let creditsUsed = 0;

    // Usar la tabla de logs inmutables filtrada por el ciclo de 30 días de suscripción
    const periodStart = sub?.currentPeriodStart
      ? new Date(sub.currentPeriodStart)
      : sub?.currentPeriodEnd
      ? new Date(new Date(sub.currentPeriodEnd).getTime() - 30 * 24 * 60 * 60 * 1000)
      : sub?.createdAt
      ? new Date(sub.createdAt)
      : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    try {
      const logCountResult = await db
        .select({ count: sql<number>`COALESCE(sum(${questionUsageLogs.credits}), count(*))` })
        .from(questionUsageLogs)
        .where(
          and(
            eq(questionUsageLogs.userId, req.userId!),
            sql`${questionUsageLogs.createdAt} >= ${periodStart.toISOString()}`
          )
        );
      creditsUsed = Number(logCountResult[0]?.count || 0);
    } catch (logErr) {
      console.warn('[Account] question_usage_logs no disponible o error al consultar, aplicando fallback:', logErr);
      // Fallback: conteo histórico de mensajes de usuario en conversaciones del ciclo actual
      try {
        const userConversations = await db.query.conversations.findMany({
          where: eq(conversations.userId, req.userId!),
          columns: { messages: true, createdAt: true },
          limit: 200,
        });

        for (const conv of userConversations) {
          if (Array.isArray(conv.messages)) {
            for (const m of conv.messages as any[]) {
              if (m.role === 'user') {
                const msgDate = m.timestamp ? new Date(m.timestamp) : null;
                if (msgDate) {
                  if (msgDate >= periodStart) creditsUsed++;
                } else if (conv.createdAt && conv.createdAt >= periodStart) {
                  creditsUsed++;
                }
              }
            }
          }
        }
      } catch (fallbackErr) {
        console.error('[Account] Error en fallback de conteo:', fallbackErr);
      }
    }

    const creditsRemaining = Math.max(0, limit - creditsUsed);

    res.json({
      plan,
      subscriptionStatus: sub?.status || (req.isAdmin ? 'active' : 'inactive'),
      isExpired,
      isActive: req.isAdmin || isActive,
      isUnlimited,
      currentPeriodEnd: sub?.currentPeriodEnd || null,
      creditsUsed,
      creditsRemaining,
      questionsUsed: creditsUsed,
      limit,
      isAdmin: req.isAdmin || false,
    });
  } catch (err) {
    console.error('[Account] Error al obtener uso del usuario:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// Sincronización multi-navegador del workspace docente (aulas, membrete, contexto educativo)
accountRouter.get('/workspace', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (isDemoSandboxRequest(req)) {
      const session = getOrEnsureDemoSandboxSession(req.userId!);
      return res.json({
        data: session.workspaceData ?? null,
        updatedAt: session.workspaceUpdatedAt ?? null,
      });
    }

    const row = await db.query.teacherWorkspaces.findFirst({
      where: eq(teacherWorkspaces.userId, req.userId!),
    });
    res.json({
      data: row?.data ?? null,
      updatedAt: row?.updatedAt ?? null,
    });
  } catch (err) {
    console.error('[Account] Error cargando workspace docente:', err);
    res.status(500).json({ error: 'Error interno al recuperar el espacio de trabajo' });
  }
});

accountRouter.put('/workspace', requireAuth, async (req: AuthRequest, res) => {
  try {
    const payload = req.body?.data ?? req.body;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return res.status(400).json({ error: 'Se requiere un objeto JSON válido para sincronizar el workspace' });
    }
    const serialized = JSON.stringify(payload);
    if (Buffer.byteLength(serialized, 'utf8') > MAX_WORKSPACE_BYTES) {
      return res.status(413).json({ error: 'El espacio de trabajo excede el tamaño máximo permitido (512KB)' });
    }

    const now = new Date();
    if (isDemoSandboxRequest(req)) {
      const session = getOrEnsureDemoSandboxSession(req.userId!);
      const existingData =
        session.workspaceData && typeof session.workspaceData === 'object' && !Array.isArray(session.workspaceData)
          ? session.workspaceData
          : {};
      const mergedData = { ...existingData, ...payload };
      session.workspaceData = mergedData;
      session.workspaceUpdatedAt = now;
      return res.json({ success: true, data: mergedData, updatedAt: now.toISOString() });
    }

    const existingRow = await db.query.teacherWorkspaces.findFirst({
      where: eq(teacherWorkspaces.userId, req.userId!),
    });
    const existingData =
      existingRow?.data && typeof existingRow.data === 'object' && !Array.isArray(existingRow.data)
        ? existingRow.data
        : {};
    const mergedData = { ...existingData, ...payload };
    const mergedSerialized = JSON.stringify(mergedData);
    if (Buffer.byteLength(mergedSerialized, 'utf8') > MAX_WORKSPACE_BYTES) {
      return res.status(413).json({ error: 'El espacio de trabajo excede el tamaño máximo permitido (512KB)' });
    }

    await db
      .insert(teacherWorkspaces)
      .values({
        userId: req.userId!,
        data: mergedData,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: teacherWorkspaces.userId,
        set: {
          data: mergedData,
          updatedAt: now,
        },
      });

    res.json({ success: true, data: mergedData, updatedAt: now.toISOString() });
  } catch (err) {
    console.error('[Account] Error guardando workspace docente:', err);
    res.status(500).json({ error: 'Error interno al guardar el espacio de trabajo' });
  }
});

accountRouter.delete('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (isDemoSandboxRequest(req)) {
      return res.status(403).json({ error: 'Las sesiones de demostración no requieren eliminación manual.' });
    }

    const { password } = req.body || {};
    if (!password || typeof password !== 'string') {
      return res.status(400).json({ error: 'Debes confirmar tu contraseña para eliminar la cuenta.' });
    }

    const user = await db.query.users.findFirst({ where: eq(users.id, req.userId!) });
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Contraseña incorrecta.' });
    }

    await db.delete(users).where(eq(users.id, req.userId!));
    invalidateUserSubscriptionCache(req.userId!);

    res.json({ success: true, message: 'Tu cuenta y todos tus datos han sido eliminados permanentemente.' });
  } catch (err) {
    console.error('[Account] Error eliminando cuenta:', err);
    res.status(500).json({ error: 'Error interno al eliminar la cuenta.' });
  }
});
