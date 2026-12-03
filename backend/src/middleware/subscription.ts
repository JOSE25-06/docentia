import { Response, NextFunction } from 'express';
import { db } from '../db';
import { subscriptions, conversations, questionUsageLogs } from '../db/schema';
import { eq, and, gt, sql } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { AuthRequest } from './auth';
import {
  getOrEnsureDemoSandboxSession,
  hasDemoSandboxSession,
  isDatabaseConfigured,
  isDemoSandboxRequest,
  recordDemoSandboxUsage,
} from '../lib/demoSandbox';

interface CachedSubscription {
  plan: string;
  status: string;
  periodStartIso: string;
  expiresAt: number;
}

interface CachedUsage {
  count: number;
  periodStartIso: string;
  expiresAt: number;
}

const MAX_CACHE_SIZE = 3000;
const subCache = new Map<string, CachedSubscription>();
const usageCache = new Map<string, CachedUsage>();

function pruneCache<T extends { expiresAt: number }>(cache: Map<string, T>) {
  const now = Date.now();
  for (const [key, val] of cache.entries()) {
    if (val.expiresAt <= now) {
      cache.delete(key);
    }
  }
  if (cache.size > MAX_CACHE_SIZE) {
    const keysToDelete = Array.from(cache.keys()).slice(0, cache.size - MAX_CACHE_SIZE);
    for (const k of keysToDelete) {
      cache.delete(k);
    }
  }
}

export function invalidateUserSubscriptionCache(userId: string) {
  subCache.delete(userId);
  usageCache.delete(userId);
}

export function incrementUserUsageCache(userId: string, credits: number = 1) {
  const cached = usageCache.get(userId);
  if (cached) {
    cached.count += credits;
  }
}

export async function recordQuestionUsage(
  userId: string,
  credits: number = 1,
  actionType: string = 'chat'
) {
  if (
    process.env.NODE_ENV !== 'production' &&
    (!isDatabaseConfigured() || hasDemoSandboxSession(userId))
  ) {
    recordDemoSandboxUsage(userId, credits);
    incrementUserUsageCache(userId, credits);
    return;
  }

  const nowDate = new Date();
  const monthKey = `${nowDate.getFullYear()}-${nowDate.getMonth()}`;
  try {
    await db.insert(questionUsageLogs).values({
      id: uuidv4(),
      userId,
      monthKey,
      credits,
      actionType,
    });
  } catch (err) {
    console.error('[Usage] Error grabando log inmutable de créditos:', err);
  }
  incrementUserUsageCache(userId, credits);
}

export const requireSubscription = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  // Admins always have unlimited access
  if (req.isAdmin) {
    return next();
  }

  if (isDemoSandboxRequest(req)) {
    const session = getOrEnsureDemoSandboxSession(req.userId!);
    req.userPlan = session.plan;
    const LIMIT = parseInt(process.env.JUNIOR_CREDIT_LIMIT || process.env.JUNIOR_QUESTION_LIMIT || '250', 10);
    if (session.creditsUsed >= LIMIT) {
      return res.status(403).json({
        error: `Has alcanzado el límite de ${LIMIT} créditos en el modo de exploración. Solicita tu suscripción institucional para continuar.`,
        code: 'LIMIT_REACHED',
        creditsUsed: session.creditsUsed,
        creditsRemaining: 0,
        questionsUsed: session.creditsUsed,
        limit: LIMIT,
        plan: session.plan,
      });
    }
    return next();
  }

  const userId = req.userId!;
  const nowMs = Date.now();

  // 1. Revisar caché de suscripción (TTL 60s)
  let cachedSub = subCache.get(userId);
  let plan = cachedSub && cachedSub.expiresAt > nowMs ? cachedSub.plan : null;
  let periodStartIso = cachedSub && cachedSub.expiresAt > nowMs ? cachedSub.periodStartIso : '';

  if (!plan || !periodStartIso) {
    let sub = await db.query.subscriptions.findFirst({
      where: and(
        eq(subscriptions.userId, userId),
        eq(subscriptions.status, 'active'),
        gt(subscriptions.currentPeriodEnd, new Date())
      ),
    });

    // If user has no subscription record yet, grant first month trial for founders
    if (!sub) {
      const existingSub = await db.query.subscriptions.findFirst({
        where: eq(subscriptions.userId, userId),
      });

      if (!existingSub) {
        try {
          const now = new Date();
          const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
          await db.insert(subscriptions).values({
            id: uuidv4(),
            userId,
            status: 'active',
            plan: 'junior',
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
          });
          sub = {
            id: uuidv4(),
            userId,
            status: 'active',
            plan: 'junior',
            hotmartTransaction: null,
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
            createdAt: now,
            updatedAt: now,
          };
        } catch (err) {
          console.error('Error creating founder-trial subscription:', err);
        }
      } else {
        return res.status(403).json({ error: 'Suscripción inactiva o expirada', code: 'NO_SUBSCRIPTION' });
      }
    }

    plan = sub?.plan || 'junior';
    const periodStartDate = sub?.currentPeriodStart
      ? new Date(sub.currentPeriodStart)
      : sub?.currentPeriodEnd
      ? new Date(new Date(sub.currentPeriodEnd).getTime() - 30 * 24 * 60 * 60 * 1000)
      : sub?.createdAt
      ? new Date(sub.createdAt)
      : new Date(nowMs - 30 * 24 * 60 * 60 * 1000);

    periodStartIso = periodStartDate.toISOString();

    pruneCache(subCache);
    subCache.set(userId, {
      plan,
      status: sub?.status || 'active',
      periodStartIso,
      expiresAt: nowMs + 60 * 1000, // 60s TTL
    });
  }

  req.userPlan = plan;

  // Plan Junior: 250 créditos / mes | Plan Senior: 500 créditos / mes (Arquitectura Hardman)
  const isJunior = plan === 'junior' || plan === 'normal';
  const LIMIT = isJunior
    ? parseInt(process.env.JUNIOR_CREDIT_LIMIT || process.env.JUNIOR_QUESTION_LIMIT || '250', 10)
    : parseInt(process.env.SENIOR_CREDIT_LIMIT || process.env.SENIOR_QUESTION_LIMIT || '500', 10);

  // 2. Revisar caché de conteo del periodo de suscripción (TTL 60s)
  let cycleCredits: number;
  const cachedUsage = usageCache.get(userId);

  if (cachedUsage && cachedUsage.periodStartIso === periodStartIso && cachedUsage.expiresAt > nowMs) {
    cycleCredits = cachedUsage.count;
  } else {
    const periodStartDate = new Date(periodStartIso);
    // 1. Consultar suma de créditos desde la tabla de logs inmutables filtrado por el inicio del periodo de facturación
    const logCountResult = await db
      .select({ count: sql<number>`COALESCE(sum(${questionUsageLogs.credits}), count(*))` })
      .from(questionUsageLogs)
      .where(
        and(
          eq(questionUsageLogs.userId, userId),
          sql`${questionUsageLogs.createdAt} >= ${periodStartDate.toISOString()}`
        )
      );

    let loggedCount = Number(logCountResult[0]?.count || 0);

    if (loggedCount > 0) {
      cycleCredits = loggedCount;
    } else {
      // Fallback: conteo histórico de conversaciones si aún no hay logs registrados para este periodo
      const userConversations = await db.query.conversations.findMany({
        where: eq(conversations.userId, userId),
        columns: { messages: true, createdAt: true },
        limit: 200,
      });

      cycleCredits = 0;
      for (const conv of userConversations) {
        if (Array.isArray(conv.messages)) {
          for (const m of conv.messages as any[]) {
            if (m.role === 'user') {
              const msgDate = m.timestamp ? new Date(m.timestamp) : null;
              if (msgDate) {
                if (msgDate >= periodStartDate) cycleCredits++;
              } else if (conv.createdAt && conv.createdAt >= periodStartDate) {
                cycleCredits++;
              }
            }
          }
        }
      }
    }

    pruneCache(usageCache);
    usageCache.set(userId, {
      count: cycleCredits,
      periodStartIso,
      expiresAt: nowMs + 60 * 1000, // 60s TTL
    });
  }

  if (cycleCredits >= LIMIT) {
    const errorMsg = isJunior
      ? `Has alcanzado el límite de ${LIMIT} créditos de tu periodo en el Plan Junior. Actualiza a Plan Senior (S/ 69/mes) para obtener 500 créditos y soporte prioritario por WhatsApp.`
      : `Has alcanzado el límite de ${LIMIT} créditos de tu periodo en el Plan Senior. Tus créditos se reiniciarán al renovar tu ciclo de facturación.`;

    return res.status(403).json({
      error: errorMsg,
      code: 'LIMIT_REACHED',
      creditsUsed: cycleCredits,
      creditsRemaining: 0,
      questionsUsed: cycleCredits,
      limit: LIMIT,
      plan: isJunior ? 'junior' : 'senior',
    });
  }

  next();
};

