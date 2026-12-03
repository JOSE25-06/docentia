import { Router } from 'express';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db';
import { subscriptions, users } from '../db/schema';
import { eq } from 'drizzle-orm';
import { sendWelcomeCredentialsEmail, sendSubscriptionUpdatedEmail } from '../lib/email';
import {
  sendTelegramPurchaseNotification,
  sendTelegramCancellationNotification,
  handleTelegramWebhookUpdate,
} from '../lib/telegram';
import { invalidateUserSubscriptionCache } from '../middleware/subscription';

export const webhooksRouter = Router();

// Whitelist de eventos Hotmart válidos que procesamos
const VALID_HOTMART_EVENTS = new Set([
  'PURCHASE_APPROVED',
  'PURCHASE_COMPLETE',
  'SUBSCRIPTION_REACTIVATED',
  'PURCHASE_CANCELLED',
  'SUBSCRIPTION_CANCELLATION',
  'PURCHASE_REFUNDED',
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

webhooksRouter.post('/hotmart', async (req, res) => {
  try {
    const body = req.body || {};
    let event = body.event;
    let data = body.data;

    // Soportar tanto Webhook 2.0 (estándar) como Webhook 1.0 (legacy plano)
    if (!event && body.status) {
      const statusMap: Record<string, string> = {
        approved: 'PURCHASE_APPROVED',
        complete: 'PURCHASE_COMPLETE',
        completed: 'PURCHASE_COMPLETE',
        refunded: 'PURCHASE_REFUNDED',
        canceled: 'PURCHASE_CANCELLED',
        cancelled: 'PURCHASE_CANCELLED',
      };
      event = statusMap[String(body.status).toLowerCase()] || String(body.status).toUpperCase();
      data = {
        buyer: {
          email: body.email,
          name: body.first_name ? `${body.first_name} ${body.last_name || ''}`.trim() : (body.name || null),
        },
        purchase: {
          transaction: body.transaction,
          price: { value: Number(body.price || 0) },
          offer: { code: body.off || body.offer || '' },
        },
        subscription: {
          plan: { name: body.plan_name || body.prod_name || '' },
        },
      };
    }

    const hottok = req.headers['x-hotmart-hottok'] || body?.hottok || data?.hottok;
    const secret = process.env.HOTMART_SECRET?.trim();

    if (!secret || typeof hottok !== 'string' || !hottok.trim()) {
      return res.status(401).json({ error: 'Webhook no autorizado o no configurado' });
    }

    const candidateHottok = hottok.trim();

    // Comparación en tiempo constante para prevenir timing attacks
    const trusted = Buffer.from(secret);
    const untrusted = Buffer.from(candidateHottok);

    if (trusted.length !== untrusted.length || !crypto.timingSafeEqual(trusted, untrusted)) {
      return res.status(401).json({ error: 'Token inválido' });
    }

    // Validar que el evento sea un tipo conocido
    if (typeof event !== 'string' || !VALID_HOTMART_EVENTS.has(event)) {
      // Responder 200 para no exponerle a Hotmart qué eventos ignoramos
      return res.json({ received: true, status: 'event_ignored' });
    }

    const rawEmail = data?.buyer?.email;
    if (typeof rawEmail !== 'string') {
      return res.status(400).json({ error: 'Email requerido' });
    }
    const email = rawEmail.toLowerCase().trim();
    if (!EMAIL_REGEX.test(email) || email.length > 255) {
      return res.status(400).json({ error: 'Email inválido' });
    }

    const rawTransaction = data?.purchase?.transaction;
    const transaction: string | null = typeof rawTransaction === 'string' && rawTransaction.trim()
      ? rawTransaction.trim().slice(0, 100)
      : null;

    if (transaction) {
      const existingSub = await db.query.subscriptions.findFirst({
        where: eq(subscriptions.hotmartTransaction, transaction),
      });
      if (existingSub) {
        return res.json({ received: true, status: 'already_processed' });
      }
    }

    let user = await db.query.users.findFirst({ where: eq(users.email, email) });

    if (event === 'PURCHASE_APPROVED' || event === 'PURCHASE_COMPLETE' || event === 'SUBSCRIPTION_REACTIVATED') {
      const periodEnd = new Date();
      periodEnd.setDate(periodEnd.getDate() + 30);

      // Detectar plan dinámicamente según código exacto de oferta Hotmart, nombre de plan o precio (Junior: S/39, Senior: S/69)
      const rawPlanName = String(data?.subscription?.plan?.name || '').toLowerCase().trim();
      const rawOffer = String(data?.purchase?.offer?.code || data?.purchase?.offer?.name || '').toLowerCase().trim();
      const priceVal = Number(data?.purchase?.price?.value ?? data?.purchase?.original_offer_price?.value ?? 0);

      // ayixxvun = Senior (S/ 69), hm1anfcw = Junior (S/ 39)
      const isSenior = rawOffer === 'ayixxvun' || rawPlanName.includes('senior') || rawOffer.includes('senior') || priceVal >= 60;
      const assignedPlan: 'junior' | 'senior' = isSenior ? 'senior' : 'junior';

      const rawBuyerName = data?.buyer?.name;
      const buyerName: string | null = typeof rawBuyerName === 'string'
        ? rawBuyerName.trim().slice(0, 100) || null
        : null;

      const rawPhone =
        data?.buyer?.checkout_phone ||
        data?.buyer?.phone ||
        data?.buyer?.phone_number ||
        data?.buyer?.cellphone ||
        body?.phone ||
        body?.phone_number ||
        (body?.phone_local_code ? `${body.phone_local_code}${body.phone_number || ''}` : null);
      const buyerPhone: string | null = typeof rawPhone === 'string' && rawPhone.trim() ? rawPhone.trim() : null;
      const currency = data?.purchase?.price?.currency_value || data?.purchase?.original_offer_price?.currency_value || 'S/';

      let generatedPassword = '';
      const isNewUser = !user;

      if (!user) {
        const userId = uuidv4();
        // Generación criptográficamente segura y 100% única por cada docente (ej: Skull-482915!)
        const uniquePin = crypto.randomInt(100000, 999999);
        generatedPassword = `Skull-${uniquePin}!`;
        const passwordHash = await bcrypt.hash(generatedPassword, 12);

        await db.insert(users).values({
          id: userId,
          email,
          passwordHash,
          name: buyerName,
          isAdmin: false,
        });

        user = { id: userId, email, passwordHash, name: buyerName, isAdmin: false, createdAt: new Date() };
        console.log(`[Hotmart] Usuario creado automáticamente: ${email} (Plan: ${assignedPlan})`);
      }

      await db
        .insert(subscriptions)
        .values({
          id: uuidv4(),
          userId: user.id,
          status: 'active',
          plan: assignedPlan,
          hotmartTransaction: transaction,
          currentPeriodStart: new Date(),
          currentPeriodEnd: periodEnd,
        })
        .onConflictDoUpdate({
          target: subscriptions.userId,
          set: {
            status: 'active',
            plan: assignedPlan,
            hotmartTransaction: transaction,
            currentPeriodStart: new Date(),
            currentPeriodEnd: periodEnd,
            updatedAt: new Date(),
          },
        });

      console.log(`[Hotmart] Suscripción ${assignedPlan.toUpperCase()} activada: ${email} (tx: ${transaction})`);

      // El nuevo currentPeriodStart registrado arriba inicia el ciclo fresco sin destruir historial contable
      invalidateUserSubscriptionCache(user.id);

      // Despachar correo electrónico con credenciales o confirmación
      const baseUrl = (process.env.FRONTEND_URL || 'https://www.docentia.lat').split(',')[0].trim().replace(/\/$/, '');
      const loginUrl = `${baseUrl}/login?email=${encodeURIComponent(email)}`;
      try {
        if (isNewUser) {
          await sendWelcomeCredentialsEmail({
            to: email,
            name: buyerName,
            plan: assignedPlan,
            password: generatedPassword,
            loginUrl,
          });
        } else {
          await sendSubscriptionUpdatedEmail({
            to: email,
            name: user.name,
            plan: assignedPlan,
            loginUrl,
          });
        }
      } catch (emailErr) {
        console.error('[Hotmart Webhook] Error al enviar email de bienvenida:', emailErr);
      }

      // Notificar a Telegram en tiempo real con credenciales y datos del cliente
      try {
        await sendTelegramPurchaseNotification({
          email,
          name: buyerName || user.name,
          plan: assignedPlan,
          password: isNewUser ? generatedPassword : null,
          isNewUser,
          price: priceVal,
          currency: String(currency),
          transaction,
          phone: buyerPhone,
          loginUrl,
          event,
        });
      } catch (tgErr) {
        console.error('[Hotmart Webhook] Error enviando notificación a Telegram:', tgErr);
      }
    }

    if (
      event === 'PURCHASE_CANCELLED' ||
      event === 'SUBSCRIPTION_CANCELLATION' ||
      event === 'PURCHASE_REFUNDED'
    ) {
      if (user) {
        await db
          .update(subscriptions)
          .set({ status: event === 'PURCHASE_REFUNDED' ? 'refunded' : 'cancelled', updatedAt: new Date() })
          .where(eq(subscriptions.userId, user.id));
        console.log(`[Hotmart] Suscripción ${event === 'PURCHASE_REFUNDED' ? 'reembolsada' : 'cancelada'}: ${email}`);

        // Notificar cancelación o reembolso a Telegram
        try {
          await sendTelegramCancellationNotification({
            email,
            name: user.name,
            event,
            transaction,
          });
        } catch (tgErr) {
          console.error('[Hotmart Webhook] Error notificando cancelación a Telegram:', tgErr);
        }
      }
    }

    res.json({ received: true });
  } catch (error) {
    console.error('[Hotmart Webhook] Error procesando webhook:', error);
    // No exponer detalles del error a Hotmart
    res.status(500).json({ error: 'Error procesando webhook' });
  }
});

export function verifyMercadoPagoSignature(req: {
  headers?: Record<string, any>;
  query?: Record<string, any>;
  body?: any;
}, secret: string): boolean {
  const xSignature = String(req.headers?.['x-signature'] || '').trim();
  if (!xSignature || !secret) return false;

  let ts = '';
  let v1 = '';
  for (const part of xSignature.split(',')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim().toLowerCase();
    const val = part.slice(eqIdx + 1).trim();
    if (key === 'ts') ts = val;
    if (key === 'v1') v1 = val;
  }

  if (!ts || !v1 || !/^[0-9a-f]{64}$/i.test(v1)) {
    return false;
  }

  const rawDataId = req.query?.['data.id'] ?? req.query?.id ?? req.body?.data?.id ?? req.body?.id ?? '';
  const dataId = rawDataId !== undefined && rawDataId !== null ? String(rawDataId).trim().toLowerCase() : '';
  const xRequestId = String(req.headers?.['x-request-id'] || '').trim();

  let manifest = '';
  if (dataId) manifest += `id:${dataId};`;
  if (xRequestId) manifest += `request-id:${xRequestId};`;
  if (ts) manifest += `ts:${ts};`;

  const expectedHex = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  const trusted = Buffer.from(expectedHex, 'utf8');
  const untrusted = Buffer.from(v1.toLowerCase(), 'utf8');
  if (trusted.length !== untrusted.length) return false;
  return crypto.timingSafeEqual(trusted, untrusted);
}

// Endpoint para recibir comandos e interactividad del Bot de Telegram (@skull_alertas_bot)
webhooksRouter.post('/telegram', async (req, res) => {
  const tgSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (tgSecret) {
    const incomingToken = String(req.headers['x-telegram-bot-api-secret-token'] || '').trim();
    const trusted = Buffer.from(tgSecret, 'utf8');
    const untrusted = Buffer.from(incomingToken, 'utf8');
    if (trusted.length !== untrusted.length || !crypto.timingSafeEqual(trusted, untrusted)) {
      return res.status(401).json({ error: 'Token de webhook Telegram no autorizado' });
    }
  }

  // Telegram requiere un 200 OK rápido para no reintentar envíos
  res.status(200).json({ ok: true });

  try {
    await handleTelegramWebhookUpdate(req.body);
  } catch (error) {
    console.error('[Telegram Webhook] Error procesando actualización:', error);
  }
});

// ============================================================
// WEBHOOK MERCADO PAGO - ALTA AUTOMÁTICA DE SUSCRIPCIONES
// ============================================================
webhooksRouter.post('/mercadopago', async (req, res) => {
  const mpWebhookSecret = process.env.MP_WEBHOOK_SECRET?.trim();
  if (!mpWebhookSecret && process.env.NODE_ENV === 'production') {
    return res.status(401).json({ error: 'MP_WEBHOOK_SECRET no configurado en producción' });
  }
  if (mpWebhookSecret && !verifyMercadoPagoSignature(req, mpWebhookSecret)) {
    return res.status(401).json({ error: 'Firma x-signature de Mercado Pago inválida' });
  }

  const mpAccessToken = process.env.MP_ACCESS_TOKEN?.trim();
  if (!mpAccessToken) {
    console.error('[Mercado Pago Webhook] MP_ACCESS_TOKEN no configurado.');
    return res.status(503).json({ error: 'MP_ACCESS_TOKEN no configurado en el servidor' });
  }

  // Mercado Pago requiere un 200 OK rápido tras validar autenticidad
  res.status(200).json({ received: true });

  try {
    const body = req.body || {};
    const query = req.query || {};

    const paymentId = body?.data?.id || body?.id || query?.id || query?.['data.id'];
    const topic = body?.type || body?.topic || query?.topic || query?.type;

    console.log(`[Mercado Pago Webhook] Notificación recibida: type=${topic}, id=${paymentId}`);

    if (!paymentId) {
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    let mpResponse: Response;
    try {
      mpResponse = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(String(paymentId))}`, {
        headers: {
          Authorization: `Bearer ${mpAccessToken}`,
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (!mpResponse.ok) {
      console.error(`[Mercado Pago Webhook] Error al consultar API de MP (Status ${mpResponse.status}):`, await mpResponse.text());
      return;
    }

    const payment = (await mpResponse.json()) as any;
    const status = payment?.status;
    const rawEmail = payment?.payer?.email;

    if (!rawEmail || typeof rawEmail !== 'string') {
      console.warn(`[Mercado Pago Webhook] Pago ${paymentId} sin email de pagador.`);
      return;
    }

    const email = rawEmail.toLowerCase().trim();
    if (!EMAIL_REGEX.test(email)) {
      console.warn(`[Mercado Pago Webhook] Email inválido recibido: ${email}`);
      return;
    }

    const transaction = `MP-${paymentId}`;

    const existingSub = await db.query.subscriptions.findFirst({
      where: eq(subscriptions.hotmartTransaction, transaction),
    });
    if (existingSub && status === 'approved') {
      console.log(`[Mercado Pago Webhook] Pago ${transaction} ya procesado anteriormente.`);
      return;
    }

    let user = await db.query.users.findFirst({ where: eq(users.email, email) });

    if (status === 'approved') {
      const periodEnd = new Date();
      periodEnd.setDate(periodEnd.getDate() + 30);

      const priceVal = Number(payment?.transaction_amount || 0);
      const description = String(payment?.description || '').toLowerCase();
      const isSenior = priceVal >= 60 || description.includes('senior') || description.includes('69');
      const assignedPlan: 'junior' | 'senior' = isSenior ? 'senior' : 'junior';

      const firstName = payment?.payer?.first_name || '';
      const lastName = payment?.payer?.last_name || '';
      const buyerName = `${firstName} ${lastName}`.trim() || null;
      const buyerPhone = payment?.payer?.phone?.number || null;
      const currency = payment?.currency_id === 'PEN' ? 'S/' : (payment?.currency_id || 'S/');

      let generatedPassword = '';
      const isNewUser = !user;

      if (!user) {
        const userId = uuidv4();
        const uniquePin = crypto.randomInt(100000, 999999);
        generatedPassword = `Skull-${uniquePin}!`;
        const passwordHash = await bcrypt.hash(generatedPassword, 12);

        await db.insert(users).values({
          id: userId,
          email,
          passwordHash,
          name: buyerName,
          isAdmin: false,
        });

        user = { id: userId, email, passwordHash, name: buyerName, isAdmin: false, createdAt: new Date() };
        console.log(`[Mercado Pago] Usuario creado automáticamente: ${email} (Plan: ${assignedPlan})`);
      }

      await db
        .insert(subscriptions)
        .values({
          id: uuidv4(),
          userId: user.id,
          status: 'active',
          plan: assignedPlan,
          hotmartTransaction: transaction,
          currentPeriodStart: new Date(),
          currentPeriodEnd: periodEnd,
        })
        .onConflictDoUpdate({
          target: subscriptions.userId,
          set: {
            status: 'active',
            plan: assignedPlan,
            hotmartTransaction: transaction,
            currentPeriodStart: new Date(),
            currentPeriodEnd: periodEnd,
            updatedAt: new Date(),
          },
        });

      console.log(`[Mercado Pago] Suscripción ${assignedPlan.toUpperCase()} activada: ${email} (tx: ${transaction})`);

      // currentPeriodStart inicia el nuevo ciclo contable preservando auditoría histórica
      invalidateUserSubscriptionCache(user.id);

      const baseUrl = (process.env.FRONTEND_URL || 'https://www.docentia.lat').split(',')[0].trim().replace(/\/$/, '');
      const loginUrl = `${baseUrl}/login?email=${encodeURIComponent(email)}`;
      try {
        if (isNewUser) {
          await sendWelcomeCredentialsEmail({
            to: email,
            name: buyerName,
            plan: assignedPlan,
            password: generatedPassword,
            loginUrl,
          });
        } else {
          await sendSubscriptionUpdatedEmail({
            to: email,
            name: user.name,
            plan: assignedPlan,
            loginUrl,
          });
        }
      } catch (emailErr) {
        console.error('[Mercado Pago Webhook] Error al enviar email de bienvenida:', emailErr);
      }

      try {
        await sendTelegramPurchaseNotification({
          email,
          name: buyerName || user.name,
          plan: assignedPlan,
          password: isNewUser ? generatedPassword : null,
          isNewUser,
          price: priceVal,
          currency: String(currency),
          transaction,
          phone: buyerPhone,
          loginUrl,
          event: 'PURCHASE_APPROVED (Mercado Pago)',
        });
      } catch (tgErr) {
        console.error('[Mercado Pago Webhook] Error enviando notificación a Telegram:', tgErr);
      }
    } else if (status === 'refunded' || status === 'cancelled') {
      if (user) {
        await db
          .update(subscriptions)
          .set({ status: status === 'refunded' ? 'refunded' : 'cancelled', updatedAt: new Date() })
          .where(eq(subscriptions.userId, user.id));
        console.log(`[Mercado Pago] Suscripción ${status}: ${email}`);

        try {
          await sendTelegramCancellationNotification({
            email,
            name: user.name,
            event: status === 'refunded' ? 'PURCHASE_REFUNDED' : 'PURCHASE_CANCELLED',
            transaction,
          });
        } catch (tgErr) {
          console.error('[Mercado Pago Webhook] Error notificando cancelación a Telegram:', tgErr);
        }
      }
    }
  } catch (error) {
    console.error('[Mercado Pago Webhook] Error procesando webhook:', error);
  }
});
