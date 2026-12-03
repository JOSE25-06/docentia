import { neon } from '@neondatabase/serverless';
import { isDatabaseConfigured } from '../lib/demoSandbox';

export async function initNewTables() {
  const dbUrl = process.env.DATABASE_URL;
  if (!isDatabaseConfigured() || !dbUrl) {
    console.warn('[DB] Base de datos no configurada o en modo local, omitiendo init (Modo Sandbox activo).');
    return;
  }
  const sql = neon(dbUrl);

  // 1. Users table
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT,
      is_admin BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ DEFAULT now()
    )
  `;

  // 2. Subscriptions table
  await sql`
    CREATE TABLE IF NOT EXISTS subscriptions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'inactive',
      plan TEXT NOT NULL DEFAULT 'pro',
      hotmart_transaction TEXT,
      current_period_end TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT now(),
      updated_at TIMESTAMPTZ DEFAULT now()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id)
  `;
  await sql`ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS current_period_start TIMESTAMPTZ`;
  await sql`ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS hotmart_transaction TEXT`;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_subscriptions_status_end ON subscriptions(status, current_period_end)
  `;

  // 3. Conversations table
  await sql`
    CREATE TABLE IF NOT EXISTS conversations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      agent_id TEXT NOT NULL,
      title TEXT,
      messages JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ DEFAULT now(),
      updated_at TIMESTAMPTZ DEFAULT now()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_conversations_user_id ON conversations(user_id)
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_conversations_user_updated ON conversations(user_id, updated_at DESC)
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_conversations_agent_id ON conversations(agent_id)
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_conversations_created_at ON conversations(created_at DESC)
  `;

  // 4. Saved messages
  await sql`
    CREATE TABLE IF NOT EXISTS saved_messages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      agent_id TEXT NOT NULL,
      agent_name TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_saved_messages_user_id ON saved_messages(user_id)
  `;

  // 5. User Memory
  await sql`
    CREATE TABLE IF NOT EXISTS user_memory (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      name TEXT,
      company TEXT,
      role TEXT,
      specialties TEXT,
      notes TEXT,
      updated_at TIMESTAMPTZ DEFAULT now()
    )
  `;

  // 6. Question Usage Logs (Immutable usage tracking)
  await sql`
    CREATE TABLE IF NOT EXISTS question_usage_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      month_key TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_question_usage_user_month ON question_usage_logs(user_id, month_key)
  `;
  await sql`ALTER TABLE question_usage_logs ADD COLUMN IF NOT EXISTS credits integer NOT NULL DEFAULT 1`;
  await sql`ALTER TABLE question_usage_logs ADD COLUMN IF NOT EXISTS action_type text DEFAULT 'chat'`;

  // 7. Legal Chunks (RAG Corpus con pgvector)
  try {
    await sql`CREATE EXTENSION IF NOT EXISTS vector`;
    await sql`
      CREATE TABLE IF NOT EXISTS legal_chunks (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        specialist_id TEXT NOT NULL DEFAULT 'all',
        source_code TEXT NOT NULL,
        section TEXT,
        articles TEXT,
        content TEXT NOT NULL,
        embedding vector(768) NOT NULL,
        created_at TIMESTAMPTZ DEFAULT now()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_legal_chunks_specialist ON legal_chunks(specialist_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_legal_chunks_source ON legal_chunks(source_code)`;
  } catch (ragInitErr: any) {
    console.warn('[DB] Nota sobre vector/legal_chunks (RAG utilizará fallback estático si no está disponible):', ragInitErr?.message || ragInitErr);
  }

  // 8. Classroom memories (Memoria adaptativa y evolutiva por aula)
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS classroom_memories (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        classroom_id TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'didactica',
        insight TEXT NOT NULL,
        confidence INTEGER NOT NULL DEFAULT 1,
        created_at TIMESTAMPTZ DEFAULT now(),
        updated_at TIMESTAMPTZ DEFAULT now()
      )
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_classroom_memories_user_classroom ON classroom_memories(user_id, classroom_id)
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_classroom_memories_category ON classroom_memories(category)
    `;
  } catch (memInitErr: any) {
    console.warn('[DB] Nota sobre classroom_memories:', memInitErr?.message || memInitErr);
  }

  // 9. Pedagogical Golden Examples (Banco de Casos Dorados CNEB)
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS pedagogical_golden_examples (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        area TEXT NOT NULL,
        grade TEXT NOT NULL,
        level TEXT NOT NULL DEFAULT 'Secundaria',
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        score NUMERIC(3,1) NOT NULL DEFAULT 9.5,
        download_count INTEGER NOT NULL DEFAULT 1,
        is_golden BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT now(),
        updated_at TIMESTAMPTZ DEFAULT now()
      )
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_golden_examples_area_grade ON pedagogical_golden_examples(area, grade)
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_golden_examples_is_golden ON pedagogical_golden_examples(is_golden)
    `;
  } catch (goldenInitErr: any) {
    console.warn('[DB] Nota sobre pedagogical_golden_examples:', goldenInitErr?.message || goldenInitErr);
  }

  // 10. Teacher Workspaces (Sincronización multi-navegador de aulas, membretes y contexto)
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS teacher_workspaces (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        data JSONB NOT NULL DEFAULT '{}'::jsonb,
        updated_at TIMESTAMPTZ DEFAULT now()
      )
    `;
  } catch (wsInitErr: any) {
    console.warn('[DB] Nota sobre teacher_workspaces:', wsInitErr?.message || wsInitErr);
  }

  console.log('[DB] Todas las tablas e índices de Neon PostgreSQL verificados correctamente.');
}

