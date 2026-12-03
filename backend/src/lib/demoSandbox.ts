import { v4 as uuidv4 } from 'uuid';
import type { AuthRequest } from '../middleware/auth';

export interface DemoSandboxUser {
  id: string;
  email: string;
  name: string;
  isAdmin: boolean;
  plan: 'junior';
  status: 'active';
  periodStart: Date;
  periodEnd: Date;
  creditsUsed: number;
  createdAt: Date;
  workspaceData: Record<string, any> | null;
  workspaceUpdatedAt: Date | null;
  userMemory: {
    id: string;
    userId: string;
    name: string | null;
    company: string | null;
    role: string | null;
    specialties: string | null;
    notes: string | null;
    updatedAt: Date;
  } | null;
  classroomMemories: Array<{
    id: string;
    userId: string;
    classroomId: string;
    category: string;
    insight: string;
    confidence: number;
    createdAt: Date;
    updatedAt: Date;
  }>;
  conversations: Map<
    string,
    {
      id: string;
      userId: string;
      agentId: string;
      title: string;
      messages: Array<{ role: string; content: string; timestamp: string }>;
      createdAt: Date;
      updatedAt: Date;
    }
  >;
  savedMessages: Array<{
    id: string;
    userId: string;
    agentId: string;
    agentName: string;
    content: string;
    createdAt: Date;
  }>;
}

const MAX_DEMO_SESSIONS = 200;
const DEMO_TTL_MS = 24 * 60 * 60 * 1000;
const demoSessions = new Map<string, DemoSandboxUser>();

function pruneDemoSessions(): void {
  const now = Date.now();
  for (const [id, session] of demoSessions.entries()) {
    if (now - session.createdAt.getTime() > DEMO_TTL_MS) {
      demoSessions.delete(id);
    }
  }
  if (demoSessions.size > MAX_DEMO_SESSIONS) {
    const excess = demoSessions.size - MAX_DEMO_SESSIONS;
    const keys = Array.from(demoSessions.keys()).slice(0, excess);
    for (const k of keys) demoSessions.delete(k);
  }
}

/**
 * Determina si existe una URL de PostgreSQL/Neon real configurada.
 * En entorno de desarrollo local sin BD real, permite usar sesiones sandbox aisladas.
 */
export function isDatabaseConfigured(): boolean {
  const raw = (process.env.DATABASE_URL || '').trim();
  if (!raw) return false;
  if (
    raw.includes('placeholder') ||
    raw.includes('tu_password') ||
    raw.includes('127.0.0.1:59999') ||
    raw.includes('postgresql://smoke:') ||
    raw.includes('postgresql://local:')
  ) {
    return false;
  }
  return /^postgres(?:ql)?:\/\/.+/i.test(raw);
}

export function isDemoSandboxRequest(req: AuthRequest | any): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  if (req?.isAdmin) return false;
  if (!req?.isDemoSandbox || !req?.userId) return false;
  return !isDatabaseConfigured() || demoSessions.has(req.userId);
}

export function hasDemoSandboxSession(userId: string): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  return demoSessions.has(userId);
}

export function recordDemoSandboxUsage(userId: string, credits: number = 1): void {
  if (process.env.NODE_ENV === 'production') return;
  const session = getOrEnsureDemoSandboxSession(userId);
  session.creditsUsed += Math.max(0, credits);
}

export function findDemoSandboxConversationById(conversationId: string) {
  if (process.env.NODE_ENV === 'production') return null;
  pruneDemoSessions();
  for (const session of demoSessions.values()) {
    const conv = session.conversations.get(conversationId);
    if (conv) return conv;
  }
  return null;
}

export function createDemoSandboxSession(): DemoSandboxUser {
  pruneDemoSessions();
  const id = uuidv4();
  const tokenSuffix = id.slice(0, 8);
  const now = new Date();
  const periodEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const session: DemoSandboxUser = {
    id,
    email: `docente.${tokenSuffix}@docentia.pe`,
    name: 'Docente Evaluador (Modo Prueba)',
    isAdmin: false,
    plan: 'junior',
    status: 'active',
    periodStart: now,
    periodEnd,
    creditsUsed: 0,
    createdAt: now,
    workspaceData: null,
    workspaceUpdatedAt: null,
    userMemory: null,
    classroomMemories: [],
    conversations: new Map(),
    savedMessages: [],
  };

  demoSessions.set(id, session);
  return session;
}

export function getOrEnsureDemoSandboxSession(userId: string): DemoSandboxUser {
  pruneDemoSessions();
  const existing = demoSessions.get(userId);
  if (existing) return existing;

  const now = new Date();
  const reconstructed: DemoSandboxUser = {
    id: userId,
    email: `docente.${userId.slice(0, 8)}@docentia.pe`,
    name: 'Docente Evaluador (Modo Prueba)',
    isAdmin: false,
    plan: 'junior',
    status: 'active',
    periodStart: now,
    periodEnd: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
    creditsUsed: 0,
    createdAt: now,
    workspaceData: null,
    workspaceUpdatedAt: null,
    userMemory: null,
    classroomMemories: [],
    conversations: new Map(),
    savedMessages: [],
  };
  demoSessions.set(userId, reconstructed);
  return reconstructed;
}
