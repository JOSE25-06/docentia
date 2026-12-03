-- ==============================================================
-- SKULL — Esquema Oficial PostgreSQL para Neon Serverless
-- Sistema Educativo Peruano (MINEDU / CNEB)
-- ==============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Tabla de Usuarios (Docentes)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  school_name TEXT DEFAULT '',
  dre TEXT DEFAULT '',
  ugel TEXT DEFAULT '',
  level TEXT DEFAULT 'secundaria', -- 'primaria' | 'secundaria' | 'ambos'
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Perfil Pedagógico Docente (Multicurso y Multigrado)
CREATE TABLE IF NOT EXISTS teacher_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  levels JSONB NOT NULL DEFAULT '["secundaria"]'::jsonb,
  grades JSONB NOT NULL DEFAULT '["1°", "2°"]'::jsonb,
  subjects JSONB NOT NULL DEFAULT '["matematica"]'::jsonb,
  school_shift TEXT DEFAULT 'mañana',
  pedagogical_notes TEXT DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Banco de Clases Curriculares CNEB Predeterminadas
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
);

-- 4. Sesiones Generadas y Guardadas por Docentes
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
);

-- 5. Conversaciones Pedagógicas con Docentes Especialistas
CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  agent_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT 'Nueva consulta pedagógica',
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices de Rendimiento
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_teacher_profiles_user_id ON teacher_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_curriculum_classes_filter ON curriculum_classes(level, grade, area);
CREATE INDEX IF NOT EXISTS idx_curriculum_classes_code ON curriculum_classes(code);
CREATE INDEX IF NOT EXISTS idx_generated_sessions_user_id ON generated_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_conversations_user_id ON conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_conversations_agent_id ON conversations(agent_id);
