import { Router } from 'express';
import { db } from '../db';
import { classroomMemories } from '../db/schema';
import { eq, and, desc } from 'drizzle-orm';
import { requireAuth } from '../middleware/auth';
import { invalidateClassroomMemoryCache } from '../lib/memoryExtractor';
import { v4 as uuidv4 } from 'uuid';
import { getOrEnsureDemoSandboxSession, isDemoSandboxRequest } from '../lib/demoSandbox';

export const classroomMemoryRouter = Router();

// List memories for a classroom
classroomMemoryRouter.get('/:classroomId', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const classroomId = req.params.classroomId?.trim() || 'global';

    if (isDemoSandboxRequest(req)) {
      const session = getOrEnsureDemoSandboxSession(userId);
      const rows = session.classroomMemories
        .filter((m) => m.classroomId === classroomId)
        .sort((a, b) => b.confidence - a.confidence || b.updatedAt.getTime() - a.updatedAt.getTime());
      return res.json({ memories: rows });
    }

    const rows = await db
      .select()
      .from(classroomMemories)
      .where(
        and(
          eq(classroomMemories.userId, userId),
          eq(classroomMemories.classroomId, classroomId)
        )
      )
      .orderBy(desc(classroomMemories.confidence), desc(classroomMemories.updatedAt));

    res.json({ memories: rows });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al obtener memorias de aula' });
  }
});

// Manual addition or update of memory directive
classroomMemoryRouter.post('/', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const { classroomId, category, insight } = req.body;
    if (!insight || !category) {
      return res.status(400).json({ error: 'category e insight son obligatorios' });
    }

    const targetClassroomId = classroomId?.trim() || 'global';

    if (isDemoSandboxRequest(req)) {
      const session = getOrEnsureDemoSandboxSession(userId);
      const now = new Date();
      const item = {
        id: uuidv4(),
        userId,
        classroomId: targetClassroomId,
        category: String(category).trim(),
        insight: String(insight).trim(),
        confidence: 1,
        createdAt: now,
        updatedAt: now,
      };
      session.classroomMemories.push(item);
      invalidateClassroomMemoryCache(userId, targetClassroomId);
      return res.json({ success: true, memory: item });
    }

    const inserted = await db
      .insert(classroomMemories)
      .values({
        userId,
        classroomId: targetClassroomId,
        category: category.trim(),
        insight: insight.trim(),
        confidence: 1,
      })
      .returning();

    invalidateClassroomMemoryCache(userId, targetClassroomId);
    res.json({ success: true, memory: inserted[0] });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al guardar memoria' });
  }
});

// Delete memory
classroomMemoryRouter.delete('/:id', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const memoryId = req.params.id;

    if (isDemoSandboxRequest(req)) {
      const session = getOrEnsureDemoSandboxSession(userId);
      const target = session.classroomMemories.find((m) => m.id === memoryId);
      session.classroomMemories = session.classroomMemories.filter((m) => m.id !== memoryId);
      if (target) {
        invalidateClassroomMemoryCache(userId, target.classroomId);
      }
      return res.json({ success: true });
    }

    const deleted = await db
      .delete(classroomMemories)
      .where(
        and(
          eq(classroomMemories.id, memoryId),
          eq(classroomMemories.userId, userId)
        )
      )
      .returning();

    if (deleted.length > 0) {
      invalidateClassroomMemoryCache(userId, deleted[0].classroomId);
    }

    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Error al eliminar memoria' });
  }
});
