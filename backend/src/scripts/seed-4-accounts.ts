import 'dotenv/config';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db';
import { users, subscriptions } from '../db/schema';
import { eq } from 'drizzle-orm';

async function seed() {
  console.log('Iniciando configuración de cuentas SKULL en Neon PostgreSQL...');

  const oneMonthFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const oneYearFromNow = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

  // 1. Asegurar suscripción para los administradores configurados
  const adminEmails = process.env.INITIAL_ADMIN_EMAILS
    ? process.env.INITIAL_ADMIN_EMAILS.split(',').map((e) => e.trim().toLowerCase())
    : ['admin@skull.pe', 'marca0331@outlook.es'];

  for (const email of adminEmails) {
    const adminUser = await db.query.users.findFirst({ where: eq(users.email, email) });
    if (adminUser) {
      const adminName = adminUser.name || 'Valentino (Administrador SKULL)';
      await db.update(users).set({ name: adminName, isAdmin: true }).where(eq(users.id, adminUser.id));

      const existingSub = await db.query.subscriptions.findFirst({ where: eq(subscriptions.userId, adminUser.id) });
      if (existingSub) {
        await db
          .update(subscriptions)
          .set({
            status: 'active',
            plan: 'pro',
            currentPeriodStart: new Date(),
            currentPeriodEnd: oneYearFromNow,
            updatedAt: new Date(),
          })
          .where(eq(subscriptions.id, existingSub.id));
      } else {
        await db.insert(subscriptions).values({
          id: uuidv4(),
          userId: adminUser.id,
          status: 'active',
          plan: 'pro',
          currentPeriodStart: new Date(),
          currentPeriodEnd: oneYearFromNow,
        });
      }
      console.log(`✓ Admin actualizado con suscripción: ${email}`);
    }
  }

  // 2. Cuenta JUNIOR (250 créditos / mes)
  const juniorEmail = (process.env.SEED_JUNIOR_EMAIL || 'docente.junior@skull.pe').toLowerCase().trim();
  const juniorPass = process.env.SEED_JUNIOR_PASSWORD || `Skull-${crypto.randomBytes(6).toString('base64url')}!`;
  const juniorHash = await bcrypt.hash(juniorPass, 12);
  const juniorUser = await db.query.users.findFirst({ where: eq(users.email, juniorEmail) });

  if (!juniorUser) {
    const juniorId = uuidv4();
    await db.insert(users).values({
      id: juniorId,
      email: juniorEmail,
      name: 'Docente Plan Junior (250 Créditos)',
      passwordHash: juniorHash,
      isAdmin: false,
    });
    await db.insert(subscriptions).values({
      id: uuidv4(),
      userId: juniorId,
      status: 'active',
      plan: 'junior',
      currentPeriodStart: new Date(),
      currentPeriodEnd: oneMonthFromNow,
    });
    console.log(`✓ Cuenta JUNIOR creada: ${juniorEmail} (Password: ${juniorPass})`);
  } else {
    await db.update(users).set({ passwordHash: juniorHash, isAdmin: false }).where(eq(users.id, juniorUser.id));
    const sub = await db.query.subscriptions.findFirst({ where: eq(subscriptions.userId, juniorUser.id) });
    if (sub) {
      await db
        .update(subscriptions)
        .set({
          status: 'active',
          plan: 'junior',
          currentPeriodStart: new Date(),
          currentPeriodEnd: oneMonthFromNow,
          updatedAt: new Date(),
        })
        .where(eq(subscriptions.id, sub.id));
    } else {
      await db.insert(subscriptions).values({
        id: uuidv4(),
        userId: juniorUser.id,
        status: 'active',
        plan: 'junior',
        currentPeriodStart: new Date(),
        currentPeriodEnd: oneMonthFromNow,
      });
    }
    console.log(`✓ Cuenta JUNIOR actualizada: ${juniorEmail} (Password: ${juniorPass})`);
  }

  // 3. Cuenta SENIOR (500 créditos / mes)
  const seniorEmail = (process.env.SEED_SENIOR_EMAIL || 'docente.senior@skull.pe').toLowerCase().trim();
  const seniorPass = process.env.SEED_SENIOR_PASSWORD || `Skull-${crypto.randomBytes(6).toString('base64url')}!`;
  const seniorHash = await bcrypt.hash(seniorPass, 12);
  const seniorUser = await db.query.users.findFirst({ where: eq(users.email, seniorEmail) });

  if (!seniorUser) {
    const seniorId = uuidv4();
    await db.insert(users).values({
      id: seniorId,
      email: seniorEmail,
      name: 'Docente Plan Senior (500 Créditos)',
      passwordHash: seniorHash,
      isAdmin: false,
    });
    await db.insert(subscriptions).values({
      id: uuidv4(),
      userId: seniorId,
      status: 'active',
      plan: 'senior',
      currentPeriodStart: new Date(),
      currentPeriodEnd: oneMonthFromNow,
    });
    console.log(`✓ Cuenta SENIOR creada: ${seniorEmail} (Password: ${seniorPass})`);
  } else {
    await db.update(users).set({ passwordHash: seniorHash, isAdmin: false }).where(eq(users.id, seniorUser.id));
    const sub = await db.query.subscriptions.findFirst({ where: eq(subscriptions.userId, seniorUser.id) });
    if (sub) {
      await db
        .update(subscriptions)
        .set({
          status: 'active',
          plan: 'senior',
          currentPeriodStart: new Date(),
          currentPeriodEnd: oneMonthFromNow,
          updatedAt: new Date(),
        })
        .where(eq(subscriptions.id, sub.id));
    } else {
      await db.insert(subscriptions).values({
        id: uuidv4(),
        userId: seniorUser.id,
        status: 'active',
        plan: 'senior',
        currentPeriodStart: new Date(),
        currentPeriodEnd: oneMonthFromNow,
      });
    }
    console.log(`✓ Cuenta SENIOR actualizada: ${seniorEmail} (Password: ${seniorPass})`);
  }

  console.log('\n--- RESUMEN DE CUENTAS SKULL ---');
  const all = await db.query.users.findMany();
  for (const u of all) {
    const s = await db.query.subscriptions.findFirst({ where: eq(subscriptions.userId, u.id) });
    console.log({
      id: u.id,
      email: u.email,
      name: u.name,
      isAdmin: u.isAdmin,
      createdAt: u.createdAt,
      plan: s?.plan,
      status: s?.status,
      currentPeriodEnd: s?.currentPeriodEnd,
    });
  }
}

seed().catch((err) => {
  console.error('[Seed Accounts] Error:', err);
  process.exit(1);
});
