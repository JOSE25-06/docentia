import { neon } from '@neondatabase/serverless';
import fs from 'fs';
import path from 'path';

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://neondb_owner:npg_Bkzb6Z9faMge@ep-wandering-grass-b4nh59wm-pooler.c-6.us-east-2.aws.neon.tech/neondb?sslmode=require';

async function migrate() {
  console.log('[Neon Migration] Conectando a Neon Serverless...');
  const sql = neon(connectionString);

  try {
    const sqlFilePath = path.join(__dirname, '../../sql/neon_schema.sql');
    const sqlStatements = fs.readFileSync(sqlFilePath, 'utf-8');

    // Ejecutar extension
    await sql`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`;

    // Ejecutar tablas
    await sql`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        school_name TEXT DEFAULT '',
        dre TEXT DEFAULT '',
        ugel TEXT DEFAULT '',
        level TEXT DEFAULT 'secundaria',
        is_admin BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS teacher_profiles (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        levels JSONB NOT NULL DEFAULT '["secundaria"]'::jsonb,
        grades JSONB NOT NULL DEFAULT '["1°", "2°"]'::jsonb,
        subjects JSONB NOT NULL DEFAULT '["matematica"]'::jsonb,
        school_shift TEXT DEFAULT 'mañana',
        pedagogical_notes TEXT DEFAULT '',
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS curriculum_classes (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        code TEXT NOT NULL UNIQUE,
        level TEXT NOT NULL,
        grade TEXT NOT NULL,
        area TEXT NOT NULL,
        unit_title TEXT NOT NULL,
        session_title TEXT NOT NULL,
        duration_minutes INTEGER NOT NULL DEFAULT 90,
        competence TEXT NOT NULL,
        capacity TEXT NOT NULL,
        performance TEXT NOT NULL,
        evaluation_criteria TEXT NOT NULL,
        evidence TEXT NOT NULL,
        evaluation_instrument TEXT NOT NULL DEFAULT 'Lista de Cotejo',
        cross_cutting_approach TEXT NOT NULL,
        moments JSONB NOT NULL,
        student_worksheet TEXT NOT NULL DEFAULT '',
        is_official BOOLEAN NOT NULL DEFAULT TRUE,
        downloads_count INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS generated_sessions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        level TEXT NOT NULL,
        grade TEXT NOT NULL,
        area TEXT NOT NULL,
        title TEXT NOT NULL,
        school_name TEXT DEFAULT '',
        dre TEXT DEFAULT '',
        ugel TEXT DEFAULT '',
        teacher_name TEXT DEFAULT '',
        full_content TEXT NOT NULL,
        moments_json JSONB,
        status TEXT NOT NULL DEFAULT 'final',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS conversations (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        agent_id TEXT NOT NULL,
        title TEXT NOT NULL DEFAULT 'Nueva consulta pedagógica',
        messages JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;

    console.log('✅ [Neon Migration] Tablas creadas con éxito en Neon PostgreSQL.');
  } catch (err) {
    console.error('❌ [Neon Migration Error]:', err);
  }
}

migrate();
