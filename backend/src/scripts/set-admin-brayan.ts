import 'dotenv/config';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db';
import { users, subscriptions, conversations, questionUsageLogs } from '../db/schema';
import { eq } from 'drizzle-orm';
import { initNewTables } from '../db/init';
import { encryptConversationMessages, encryptTitle } from '../lib/encryption';

async function main() {
  console.log('[Admin Seed] Inicializando tablas...');
  await initNewTables();

  const adminEmail = (process.env.ADMIN_EMAIL || process.argv[2] || 'marca0331@outlook.es').toLowerCase().trim();
  const adminName = (process.env.ADMIN_NAME || process.argv[3] || 'Valentino').trim();
  const adminPass = process.env.ADMIN_PASSWORD || process.argv[4] || `Skull-${crypto.randomBytes(6).toString('base64url')}!`;
  const generatedRandom = !process.env.ADMIN_PASSWORD && !process.argv[4];

  if (!adminEmail || !adminEmail.includes('@')) {
    console.error('[Admin Seed] Email de administrador inválido:', adminEmail);
    process.exit(1);
  }

  console.log(`[Admin Seed] Configurando usuario admin: ${adminEmail}...`);
  const passwordHash = await bcrypt.hash(adminPass, 12);

  const user = await db.query.users.findFirst({
    where: eq(users.email, adminEmail),
  });

  let userId: string;

  if (user) {
    userId = user.id;
    await db
      .update(users)
      .set({
        name: adminName,
        passwordHash,
        isAdmin: true,
      })
      .where(eq(users.id, userId));
    console.log('[Admin Seed] Usuario existente actualizado a Administrador Principal con nueva contraseña.');
  } else {
    userId = uuidv4();
    await db.insert(users).values({
      id: userId,
      email: adminEmail,
      name: adminName,
      passwordHash,
      isAdmin: true,
    });
    console.log(`[Admin Seed] Usuario ${adminName} creado como Administrador Principal.`);
  }

  // Suscripción Senior activa (500 créditos / 1 año)
  const existingSub = await db.query.subscriptions.findFirst({
    where: eq(subscriptions.userId, userId),
  });

  const periodEnd = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  const now = new Date();

  if (existingSub) {
    await db
      .update(subscriptions)
      .set({
        status: 'active',
        plan: 'senior',
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        updatedAt: now,
      })
      .where(eq(subscriptions.id, existingSub.id));
    console.log('[Admin Seed] Suscripción Senior actualizada.');
  } else {
    await db.insert(subscriptions).values({
      id: uuidv4(),
      userId,
      status: 'active',
      plan: 'senior',
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
    });
    console.log('[Admin Seed] Suscripción Senior creada.');
  }

  // Sembrar conversaciones pedagógicas de ejemplo cifradas en Comunicación y Matemática
  const existingConvs = await db.query.conversations.findMany({
    where: eq(conversations.userId, userId),
  });

  if (existingConvs.length === 0) {
    console.log(`[Admin Seed] Sembrando conversaciones pedagógicas de ejemplo para ${adminName}...`);
    const sampleConvs = [
      {
        agentId: 'carmen',
        title: 'Sesión de aprendizaje: Comprensión lectora inferencial (2° Secundaria)',
        hoursAgo: 1,
      },
      {
        agentId: 'mateo',
        title: 'Práctica dirigida: Resolución de problemas con porcentajes e IGV (3° Secundaria)',
        hoursAgo: 3,
      },
      {
        agentId: 'patricia',
        title: 'Rúbrica analítica RVM 094-2020-MINEDU para evaluación formativa',
        hoursAgo: 8,
      },
    ];

    for (const sc of sampleConvs) {
      const convId = uuidv4();
      const createdAt = new Date(Date.now() - sc.hoursAgo * 60 * 60 * 1000);
      const rawMessages = [
        {
          role: 'user',
          content: sc.title,
          timestamp: createdAt.toISOString(),
        },
        {
          role: 'assistant',
          content:
            'Entendido, colega. He estructurado la propuesta alineada al Currículo Nacional de la Educación Básica (CNEB) y la R.V.M. N° 094-2020-MINEDU.',
          timestamp: new Date(createdAt.getTime() + 4000).toISOString(),
        },
      ];

      await db.insert(conversations).values({
        id: convId,
        userId,
        agentId: sc.agentId,
        title: encryptTitle(userId, sc.title),
        messages: encryptConversationMessages(userId, rawMessages),
        createdAt,
        updatedAt: createdAt,
      });

      const monthKey = `${now.getFullYear()}-${now.getMonth()}`;
      await db.insert(questionUsageLogs).values({
        id: uuidv4(),
        userId,
        monthKey,
        credits: 1,
        actionType: 'seed',
        createdAt,
      });
    }
    console.log('[Admin Seed] Conversaciones pedagógicas sembradas y cifradas con éxito.');
  }

  console.log('\n=============================================');
  console.log('✅ ACCESO ADMINISTRADOR SKULL CONFIGURADO:');
  console.log(`   Nombre:   ${adminName}`);
  console.log(`   Email:    ${adminEmail}`);
  console.log(`   Password: ${adminPass}${generatedRandom ? ' (generada aleatoriamente)' : ''}`);
  console.log('   Rol:      Administrador (isAdmin: true)');
  console.log('   Plan:     Senior (500 créditos / mes)');
  console.log('=============================================\n');
  process.exit(0);
}

main().catch((err) => {
  console.error('[Admin Seed] Error:', err);
  process.exit(1);
});
