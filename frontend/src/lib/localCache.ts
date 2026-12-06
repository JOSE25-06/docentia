/**
 * SKULL LOCAL DEVICE CACHE
 * Permite persistencia local ultrarrápida, soporte offline y retención
 * inmediata en la laptop/dispositivo del docente para consultas y avance curricular.
 */

import type { Message, Conversation, PedagogicalSessionItem } from '@/types'
import type { TeacherCustomTemplate } from './sessionTemplate'

export interface CachedConversationItem extends Conversation {
  classroomId?: string
  isLocalOnly?: boolean
  cachedAt?: number
  isPinned?: boolean
}

export interface CachedMessagesPayload {
  conversationId: string
  classroomId?: string
  skillId?: string
  messages: Message[]
  updatedAt: number
}

const STORAGE_PREFIX = 'skull_cache_'

export const localCache = {
  // Conversaciones
  getConversations(userId: string = 'guest'): CachedConversationItem[] {
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}convs_${userId}`)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  },

  saveConversations(userId: string = 'guest', convs: CachedConversationItem[]): void {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}convs_${userId}`, JSON.stringify(convs))
    } catch (e) {
      console.warn('[LocalCache] Fallo al guardar conversaciones en localStorage:', e)
    }
  },

  upsertConversation(userId: string = 'guest', conv: CachedConversationItem): void {
    const list = localCache.getConversations(userId)
    const existingIndex = list.findIndex((c) => c.id === conv.id)
    if (existingIndex >= 0) {
      list[existingIndex] = { ...list[existingIndex], ...conv, cachedAt: Date.now() }
    } else {
      list.unshift({ ...conv, cachedAt: Date.now() })
    }
    localCache.saveConversations(userId, list.slice(0, 100))
  },

  removeConversation(userId: string = 'guest', convId: string): void {
    const list = localCache.getConversations(userId).filter((c) => c.id !== convId)
    localCache.saveConversations(userId, list)
    try {
      localStorage.removeItem(`${STORAGE_PREFIX}msgs_${convId}`)
    } catch {}
  },

  getDeletedConversationIds(userId: string = 'guest'): string[] {
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}deleted_convs_${userId}`)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []
    } catch {
      return []
    }
  },

  markConversationDeleted(userId: string = 'guest', convId: string): void {
    if (!convId) return
    try {
      const existing = localCache.getDeletedConversationIds(userId)
      if (!existing.includes(convId)) {
        const updated = [convId, ...existing].slice(0, 500)
        localStorage.setItem(`${STORAGE_PREFIX}deleted_convs_${userId}`, JSON.stringify(updated))
      }
    } catch {}
  },

  unmarkConversationDeleted(userId: string = 'guest', convId: string): void {
    if (!convId) return
    try {
      const existing = localCache.getDeletedConversationIds(userId)
      if (existing.includes(convId)) {
        const updated = existing.filter((id) => id !== convId)
        localStorage.setItem(`${STORAGE_PREFIX}deleted_convs_${userId}`, JSON.stringify(updated))
      }
    } catch {}
  },

  togglePinConversation(userId: string = 'guest', convId: string): boolean {
    const list = localCache.getConversations(userId)
    const item = list.find((c) => c.id === convId)
    if (item) {
      item.isPinned = !item.isPinned
      localCache.saveConversations(userId, list)
      return !!item.isPinned
    }
    return false
  },

  // Mensajes de un chat
  getMessages(convId: string): CachedMessagesPayload | null {
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}msgs_${convId}`)
      if (!raw) return null
      return JSON.parse(raw)
    } catch {
      return null
    }
  },

  saveMessages(
    convId: string,
    messages: Message[],
    metadata?: { classroomId?: string; skillId?: string }
  ): void {
    try {
      const payload: CachedMessagesPayload = {
        conversationId: convId,
        classroomId: metadata?.classroomId,
        skillId: metadata?.skillId,
        messages,
        updatedAt: Date.now(),
      }
      localStorage.setItem(`${STORAGE_PREFIX}msgs_${convId}`, JSON.stringify(payload))
    } catch (e) {
      console.warn('[LocalCache] Fallo al guardar mensajes en caché local:', e)
    }
  },

  // Borrador de texto en el dock
  saveDraft(classroomId: string, skillId: string, text: string): void {
    try {
      const key = `${STORAGE_PREFIX}draft_${classroomId}_${skillId}`
      if (!text.trim()) {
        localStorage.removeItem(key)
      } else {
        localStorage.setItem(key, text)
      }
    } catch {}
  },

  getDraft(classroomId: string, skillId: string): string {
    try {
      return localStorage.getItem(`${STORAGE_PREFIX}draft_${classroomId}_${skillId}`) || ''
    } catch {
      return ''
    }
  },

  // Avance curricular de Aula (Continuidad de sesiones)
  saveClassroomProgression(
    classroomId: string,
    progression: {
      lastSessionTitle: string
      sessionNumber: number
      topic: string
      area: string
      date: string
    }
  ): void {
    try {
      localStorage.setItem(
        `${STORAGE_PREFIX}progression_${classroomId}`,
        JSON.stringify({ ...progression, updatedAt: Date.now() })
      )
    } catch {}
  },

  getClassroomProgression(classroomId: string): {
    lastSessionTitle: string
    sessionNumber: number
    topic: string
    area: string
    date: string
  } | null {
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}progression_${classroomId}`)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  },

  // Gestión de "Mis Plantillas" del docente
  getTeacherTemplates(userId: string = 'guest'): TeacherCustomTemplate[] {
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}teacher_templates_${userId}`)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  },

  saveTeacherTemplate(userId: string = 'guest', template: TeacherCustomTemplate): void {
    try {
      const current = this.getTeacherTemplates(userId)
      const updated = current.map((t) => (template.isActive ? { ...t, isActive: false } : t))
      const existingIdx = updated.findIndex((t) => t.id === template.id || t.fileName === template.fileName)
      if (existingIdx >= 0) {
        updated[existingIdx] = { ...updated[existingIdx], ...template }
      } else {
        updated.unshift(template)
      }
      localStorage.setItem(`${STORAGE_PREFIX}teacher_templates_${userId}`, JSON.stringify(updated))
    } catch {}
  },

  deleteTeacherTemplate(userId: string = 'guest', templateId: string): void {
    try {
      const current = this.getTeacherTemplates(userId)
      const filtered = current.filter((t) => t.id !== templateId)
      localStorage.setItem(`${STORAGE_PREFIX}teacher_templates_${userId}`, JSON.stringify(filtered))
    } catch {}
  },

  setActiveTeacherTemplate(userId: string = 'guest', templateId: string | null): void {
    try {
      const current = this.getTeacherTemplates(userId)
      const updated = current.map((t) => ({
        ...t,
        isActive: templateId !== null && t.id === templateId,
      }))
      localStorage.setItem(`${STORAGE_PREFIX}teacher_templates_${userId}`, JSON.stringify(updated))
    } catch {}
  },

  getActiveTeacherTemplate(userId: string = 'guest'): TeacherCustomTemplate | null {
    try {
      const current = this.getTeacherTemplates(userId)
      return current.find((t) => t.isActive) || null
    } catch {
      return null
    }
  },
}

