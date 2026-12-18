import React, { createContext, useContext, useState, useEffect, useRef } from 'react'
import { api } from '@/lib/api'
import { localCache } from '@/lib/localCache'
import { useAuth } from '@/context/AuthContext'
import type { Classroom, PedagogicalUnit, PedagogicalSessionItem, BimesterId } from '@/types'

const STORAGE_KEY_CLASSROOMS = 'skull_classrooms_list_v2'
const STORAGE_KEY_DELETED = 'skull_deleted_classroom_ids_v2'
const STORAGE_KEY_ACTIVE = 'skull_active_classroom_id'
const STORAGE_KEY_PERIOD = 'skull_active_period'
const STORAGE_KEY_REGIME = 'skull_period_regime'
const STORAGE_KEY_UNITS = 'skull_pedagogical_units'
const STORAGE_KEY_SESSIONS = 'skull_pedagogical_sessions'
const GENERAL_CLASSROOM_SENTINEL = '__GENERAL__'

export const getStorageKey = (baseKey: string, userId?: string | null): string => {
  return userId ? `${baseKey}_${userId}` : `${baseKey}_guest`
}

export type SchoolPeriod = 'B0' | 'B1' | 'B2' | 'B3' | 'B4' | 'T1' | 'T2' | 'T3' | 'TRIMESTRAL' | 'LIBRE'
export type PeriodRegime = 'bimestral' | 'trimestral'

export const CNEB_AREAS_LIST = [
  'Comunicación',
  'Matemática',
  'Ciencia y Tecnología',
  'Ciencias Sociales',
  'Desarrollo Personal, Ciudadanía y Cívica (DPCC)',
  'Educación para el Trabajo (EPT)',
  'Inglés',
  'Arte y Cultura',
  'Educación Física',
  'Educación Religiosa',
  'Tutoría y Orientación Educativa',
  'Todas las Áreas (Polidocente / Primaria)',
]

export const BIMESTERS: { id: BimesterId; label: string; short: string; season: string }[] = [
  { id: 'B0', label: 'Bimestre 0 (Diagnóstico)', short: 'Bim 0', season: 'Marzo · Unidad 0' },
  { id: 'B1', label: 'I Bimestre', short: 'Bim 1', season: 'Marzo – Mayo' },
  { id: 'B2', label: 'II Bimestre', short: 'Bim 2', season: 'Mayo – Julio' },
  { id: 'B3', label: 'III Bimestre', short: 'Bim 3', season: 'Agosto – Octubre' },
  { id: 'B4', label: 'IV Bimestre', short: 'Bim 4', season: 'Octubre – Diciembre' },
]

export const TRIMESTERS: { id: BimesterId; label: string; short: string; season: string }[] = [
  { id: 'T1', label: 'I Trimestre', short: 'Trim 1', season: 'Marzo – Junio' },
  { id: 'T2', label: 'II Trimestre', short: 'Trim 2', season: 'Junio – Setiembre' },
  { id: 'T3', label: 'III Trimestre', short: 'Trim 3', season: 'Setiembre – Diciembre' },
]

/**
 * Orden pedagógico oficial de salones CNEB:
 * 1. El aula activa siempre va primera en la parte superior (#1 en uso).
 * 2. Nivel educativo: PRIMARIA primero (1° a 6°), luego SECUNDARIA (1° a 5°).
 * 3. Grado numérico ascendente dentro del nivel: 1°, 2°, 3°, 4°, 5°, 6°.
 * 4. Sección alfabética dentro del grado: "A", "B", "C", "D", "E"...
 * 5. Sección "Única" SIEMPRE al final de ese grado (después de todas las letras).
 */
export function sortClassrooms(list: Classroom[] = [], activeId?: string): Classroom[] {
  if (!Array.isArray(list)) return []
  const safeList = list.filter((c): c is Classroom => Boolean(c && typeof c === 'object' && c.id))

  const getLevelRank = (c: Classroom): number => {
    const lvl = String(c.level || c.name || '').toLowerCase()
    if (lvl.includes('prim')) return 1
    if (lvl.includes('sec')) return 2
    return 3
  }

  const getGradeNumber = (c: Classroom): number => {
    const raw = String(c.grade || c.name || '').toLowerCase()
    const match = raw.match(/([1-6])/)
    return match ? parseInt(match[1], 10) : 99
  }

  const getSectionKey = (c: Classroom): { isUnica: boolean; key: string } => {
    let sec = String(c.section || '').trim().toUpperCase()
    if (!sec) {
      const match = String(c.name || '').match(/["']([^"']+)["']/)
      if (match) sec = match[1].trim().toUpperCase()
    }
    const isUnica = sec === 'ÚNICA' || sec === 'UNICA' || sec.includes('ÚNIC') || sec.includes('UNIC')
    return { isUnica, key: sec }
  }

  return [...safeList].sort((a, b) => {
    // 1. El aula activa SIEMPRE va primero (en uso)
    if (activeId) {
      const aIsActive = a.id === activeId
      const bIsActive = b.id === activeId
      if (aIsActive && !bIsActive) return -1
      if (!aIsActive && bIsActive) return 1
    }

    // 2. Nivel educativo: PRIMARIA (1) antes de SECUNDARIA (2)
    const rankA = getLevelRank(a)
    const rankB = getLevelRank(b)
    if (rankA !== rankB) return rankA - rankB

    // 3. Grado numérico ascendente (1°, 2°, 3°, 4°, 5°, 6°)
    const gradeA = getGradeNumber(a)
    const gradeB = getGradeNumber(b)
    if (gradeA !== gradeB) return gradeA - gradeB

    // 4. Sección alfabética (A, B, C, D, E...) con 'Única' al final del grado
    const secInfoA = getSectionKey(a)
    const secInfoB = getSectionKey(b)
    if (secInfoA.isUnica && !secInfoB.isUnica) return 1
    if (!secInfoA.isUnica && secInfoB.isUnica) return -1

    const cmp = secInfoA.key.localeCompare(secInfoB.key, 'es', { sensitivity: 'base' })
    if (cmp !== 0) return cmp

    return String(a.name || '').localeCompare(String(b.name || ''), 'es')
  })
}

export const DEFAULT_CLASSROOMS: Classroom[] = []

export const DEFAULT_UNITS: PedagogicalUnit[] = []

export const DEFAULT_SESSIONS: PedagogicalSessionItem[] = []

interface ClassroomContextType {
  classrooms: Classroom[]
  activeClassroom: Classroom
  activeClassroomId: string
  setActiveClassroomId: (id: string) => void
  activePeriod: SchoolPeriod
  setActivePeriod: (period: SchoolPeriod) => void
  periodRegime: PeriodRegime
  setPeriodRegime: (regime: PeriodRegime) => void
  addClassroom: (classroom: Omit<Classroom, 'id'>) => Classroom
  updateClassroom: (id: string, updates: Partial<Classroom>) => void
  deleteClassroom: (id: string) => void
  resetToDefaultClassrooms: () => void
  refreshClassrooms: () => void

  // Portfolio & Units
  units: PedagogicalUnit[]
  sessions: PedagogicalSessionItem[]
  getUnitsForClassroom: (classroomId: string, bimester?: BimesterId) => PedagogicalUnit[]
  getSessionsForUnit: (unitId: string) => PedagogicalSessionItem[]
  addUnit: (unit: Omit<PedagogicalUnit, 'id'>) => PedagogicalUnit
  addSession: (session: Omit<PedagogicalSessionItem, 'id'>) => PedagogicalSessionItem
  deleteUnit: (unitId: string) => void
  deleteSession: (sessionId: string) => void
  emptyClassroomFolders: (classroomId: string) => number

  isSelectorOpen: boolean
  setIsSelectorOpen: (open: boolean) => void
  openSelector: () => void
  closeSelector: () => void
}

const ClassroomContext = createContext<ClassroomContextType | null>(null)

export function sanitizeUserClassrooms(list: Classroom[], _isAuth?: boolean): Classroom[] {
  if (!Array.isArray(list)) return []
  return list.filter((c) => Boolean(
    c &&
    typeof c === 'object' &&
    c.id &&
    !c.id.match(/^aula-[1-4]$/) &&
    c.schoolName !== 'I.E. Modelo CNEB'
  ))
}

export function sanitizeUserUnits(list: PedagogicalUnit[], _isAuth?: boolean): PedagogicalUnit[] {
  if (!Array.isArray(list)) return []
  return list.filter((u) => Boolean(
    u &&
    typeof u === 'object' &&
    u.id &&
    !u.id.match(/^unit-[2345][abc]-u\d+$/i) &&
    !u.classroomId?.match(/^aula-[1-4]$/)
  ))
}

export function sanitizeUserSessions(list: PedagogicalSessionItem[], _isAuth?: boolean): PedagogicalSessionItem[] {
  if (!Array.isArray(list)) return []
  return list.filter((s) => Boolean(
    s &&
    typeof s === 'object' &&
    s.id &&
    !s.id.match(/^sess-[2345][abc]-\d+$/i) &&
    !s.classroomId?.match(/^aula-[1-4]$/)
  ))
}

export function ClassroomProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, token, user } = useAuth()
  const userId = user?.id || null

  const [classrooms, setClassrooms] = useState<Classroom[]>(() => {
    try {
      if (userId) {
        const keyClassrooms = getStorageKey(STORAGE_KEY_CLASSROOMS, userId)
        const keyDeleted = getStorageKey(STORAGE_KEY_DELETED, userId)
        const deletedStored = localStorage.getItem(keyDeleted)
        const deletedIds: string[] = deletedStored ? JSON.parse(deletedStored) : []
        const stored = localStorage.getItem(keyClassrooms)
        if (stored !== null) {
          const parsed = JSON.parse(stored)
          if (Array.isArray(parsed)) {
            return sanitizeUserClassrooms(parsed, true).filter((c: Classroom) => !deletedIds.includes(c.id))
          }
        }
        return []
      }
      return DEFAULT_CLASSROOMS
    } catch {}
    return userId ? [] : DEFAULT_CLASSROOMS
  })

  const [activeClassroomId, setActiveClassroomIdState] = useState<string>(() => {
    try {
      if (userId) {
        const keyActive = getStorageKey(STORAGE_KEY_ACTIVE, userId)
        const keyDeleted = getStorageKey(STORAGE_KEY_DELETED, userId)
        const deletedStored = localStorage.getItem(keyDeleted)
        const deletedIds: string[] = deletedStored ? JSON.parse(deletedStored) : []
        const stored = localStorage.getItem(keyActive)
        if (stored === GENERAL_CLASSROOM_SENTINEL) return ''
        if (stored && !deletedIds.includes(stored) && !stored.match(/^aula-[1-4]$/)) return stored
        return ''
      }
      return DEFAULT_CLASSROOMS[0]?.id || ''
    } catch {}
    return ''
  })

  const [units, setUnits] = useState<PedagogicalUnit[]>(() => {
    try {
      if (userId) {
        const keyUnits = getStorageKey(STORAGE_KEY_UNITS, userId)
        const stored = localStorage.getItem(keyUnits)
        if (stored !== null) {
          const parsed = JSON.parse(stored)
          if (Array.isArray(parsed)) return sanitizeUserUnits(parsed, true)
        }
        return []
      }
      return DEFAULT_UNITS
    } catch {}
    return userId ? [] : DEFAULT_UNITS
  })

  const [sessions, setSessions] = useState<PedagogicalSessionItem[]>(() => {
    try {
      if (userId) {
        const keySessions = getStorageKey(STORAGE_KEY_SESSIONS, userId)
        const stored = localStorage.getItem(keySessions)
        if (stored !== null) {
          const parsed = JSON.parse(stored)
          if (Array.isArray(parsed)) return sanitizeUserSessions(parsed, true)
        }
        return []
      }
      return DEFAULT_SESSIONS
    } catch {}
    return userId ? [] : DEFAULT_SESSIONS
  })

  const [periodRegime, setPeriodRegimeState] = useState<PeriodRegime>(() => {
    try {
      const keyRegime = getStorageKey(STORAGE_KEY_REGIME, userId)
      const keyPeriod = getStorageKey(STORAGE_KEY_PERIOD, userId)
      const stored = localStorage.getItem(keyRegime) as PeriodRegime
      if (stored === 'bimestral' || stored === 'trimestral') return stored
      const storedPeriod = localStorage.getItem(keyPeriod)
      if (storedPeriod && (storedPeriod.startsWith('T') || storedPeriod === 'TRIMESTRAL')) {
        return 'trimestral'
      }
    } catch {}
    return 'bimestral'
  })

  const setPeriodRegime = (regime: PeriodRegime) => {
    setPeriodRegimeState(regime)
    try {
      localStorage.setItem(getStorageKey(STORAGE_KEY_REGIME, user?.id), regime)
    } catch {}
  }

  const [activePeriod, setActivePeriodState] = useState<SchoolPeriod>(() => {
    try {
      const keyPeriod = getStorageKey(STORAGE_KEY_PERIOD, userId)
      const stored = localStorage.getItem(keyPeriod) as SchoolPeriod
      if (stored && ['B1', 'B2', 'B3', 'B4', 'T1', 'T2', 'T3', 'TRIMESTRAL', 'LIBRE'].includes(stored)) return stored
    } catch {}
    return 'LIBRE'
  })

  const setActivePeriod = (period: SchoolPeriod) => {
    setActivePeriodState(period)
    try {
      localStorage.setItem(getStorageKey(STORAGE_KEY_PERIOD, user?.id), period)
    } catch {}
    if (period.startsWith('T') || period === 'TRIMESTRAL') {
      setPeriodRegime('trimestral')
    } else if (period.startsWith('B')) {
      setPeriodRegime('bimestral')
    }
  }

  const prevUserIdRef = useRef<string | null | undefined>(userId)
  useEffect(() => {
    if (prevUserIdRef.current !== userId) {
      prevUserIdRef.current = userId
      try {
        const keyClassrooms = getStorageKey(STORAGE_KEY_CLASSROOMS, userId)
        const keyActive = getStorageKey(STORAGE_KEY_ACTIVE, userId)
        const keyDeleted = getStorageKey(STORAGE_KEY_DELETED, userId)
        const keyUnits = getStorageKey(STORAGE_KEY_UNITS, userId)
        const keySessions = getStorageKey(STORAGE_KEY_SESSIONS, userId)

        const deletedStored = localStorage.getItem(keyDeleted)
        const deletedIds: string[] = deletedStored ? JSON.parse(deletedStored) : []

        const storedClassrooms = localStorage.getItem(keyClassrooms)
        if (storedClassrooms !== null) {
          const parsed = JSON.parse(storedClassrooms)
          setClassrooms(Array.isArray(parsed) ? sanitizeUserClassrooms(parsed, Boolean(userId)).filter((c: Classroom) => !deletedIds.includes(c.id)) : [])
        } else {
          setClassrooms(userId ? [] : DEFAULT_CLASSROOMS)
        }

        const storedActive = localStorage.getItem(keyActive)
        if (storedActive === GENERAL_CLASSROOM_SENTINEL) {
          setActiveClassroomIdState('')
        } else if (storedActive && !deletedIds.includes(storedActive) && (!userId || !storedActive.match(/^aula-[1-4]$/))) {
          setActiveClassroomIdState(storedActive)
        } else {
          setActiveClassroomIdState('')
        }

        const storedUnits = localStorage.getItem(keyUnits)
        setUnits(storedUnits ? sanitizeUserUnits(JSON.parse(storedUnits), Boolean(userId)) : (userId ? [] : DEFAULT_UNITS))

        const storedSessions = localStorage.getItem(keySessions)
        setSessions(storedSessions ? sanitizeUserSessions(JSON.parse(storedSessions), Boolean(userId)) : (userId ? [] : DEFAULT_SESSIONS))
      } catch {}
    }
  }, [userId])

  const hydratedUserRef = useRef<string | null>(null)
  const syncTimerRef = useRef<number | null>(null)

  const [isSelectorOpen, setIsSelectorOpen] = useState(false)

  // Hydrate workspace from Neon PostgreSQL when authenticated
  useEffect(() => {
    if (!isAuthenticated || !token || !user?.id) {
      hydratedUserRef.current = null
      return
    }

    let cancelled = false
    const currentUserId = user.id
    const keyClassrooms = getStorageKey(STORAGE_KEY_CLASSROOMS, currentUserId)
    const keyActive = getStorageKey(STORAGE_KEY_ACTIVE, currentUserId)
    const keyDeleted = getStorageKey(STORAGE_KEY_DELETED, currentUserId)
    const keyUnits = getStorageKey(STORAGE_KEY_UNITS, currentUserId)
    const keySessions = getStorageKey(STORAGE_KEY_SESSIONS, currentUserId)
    const keyLetterhead = getStorageKey('skull_letterhead', currentUserId)

    api.account.getWorkspace()
      .then((res) => {
        if (cancelled) return
        const remote = res?.data
        if (remote && typeof remote === 'object') {
          let deletedIds: string[] = []
          try {
            const localDel = JSON.parse(localStorage.getItem(keyDeleted) || '[]')
            const remoteDel = Array.isArray(remote.deletedClassroomIds) ? remote.deletedClassroomIds : []
            deletedIds = Array.from(new Set([...(Array.isArray(localDel) ? localDel : []), ...remoteDel]))
            localStorage.setItem(keyDeleted, JSON.stringify(deletedIds))
          } catch {}

          let hydratedClassrooms: Classroom[] = []
          const localRawClassrooms = (() => {
            try {
              const raw = localStorage.getItem(keyClassrooms)
              return raw ? sanitizeUserClassrooms(JSON.parse(raw), true) : []
            } catch {
              return []
            }
          })()

          if (Array.isArray(remote.classrooms)) {
            const remoteSanitized = sanitizeUserClassrooms(remote.classrooms, true)
            const byId = new Map<string, Classroom>()
            for (const lc of localRawClassrooms) {
              if (lc?.id && !deletedIds.includes(lc.id)) byId.set(lc.id, lc)
            }
            for (const rc of remoteSanitized) {
              if (rc?.id && !deletedIds.includes(rc.id)) byId.set(rc.id, rc)
            }
            hydratedClassrooms = Array.from(byId.values())
            setClassrooms(hydratedClassrooms)
            try { localStorage.setItem(keyClassrooms, JSON.stringify(hydratedClassrooms)) } catch {}
          } else {
            hydratedClassrooms = localRawClassrooms.filter((c) => c?.id && !deletedIds.includes(c.id))
            setClassrooms(hydratedClassrooms)
            try { localStorage.setItem(keyClassrooms, JSON.stringify(hydratedClassrooms)) } catch {}
          }

          if (remote.activeClassroomId === GENERAL_CLASSROOM_SENTINEL) {
            setActiveClassroomIdState('')
            try { localStorage.setItem(keyActive, GENERAL_CLASSROOM_SENTINEL) } catch {}
          } else if (
            typeof remote.activeClassroomId === 'string' &&
            remote.activeClassroomId &&
            !deletedIds.includes(remote.activeClassroomId) &&
            !remote.activeClassroomId.match(/^aula-[1-4]$/) &&
            hydratedClassrooms.some((c) => c.id === remote.activeClassroomId)
          ) {
            setActiveClassroomIdState(remote.activeClassroomId)
            try { localStorage.setItem(keyActive, remote.activeClassroomId) } catch {}
          } else if (hydratedClassrooms.length > 0 && localStorage.getItem(keyActive) !== GENERAL_CLASSROOM_SENTINEL) {
            setActiveClassroomIdState(hydratedClassrooms[0].id)
            try { localStorage.setItem(keyActive, hydratedClassrooms[0].id) } catch {}
          } else {
            setActiveClassroomIdState('')
            try {
              localStorage.setItem(keyActive, hydratedClassrooms.length > 0 ? GENERAL_CLASSROOM_SENTINEL : '')
            } catch {}
          }

          if (remote.activePeriod && ['B0', 'B1', 'B2', 'B3', 'B4', 'T1', 'T2', 'T3', 'TRIMESTRAL', 'LIBRE'].includes(remote.activePeriod)) {
            setActivePeriodState(remote.activePeriod)
            try { localStorage.setItem(getStorageKey(STORAGE_KEY_PERIOD, currentUserId), remote.activePeriod) } catch {}
          }

          const localRawUnits = (() => {
            try {
              const raw = localStorage.getItem(keyUnits)
              return raw ? sanitizeUserUnits(JSON.parse(raw), true) : []
            } catch {
              return []
            }
          })()

          if (Array.isArray(remote.units)) {
            const remoteUnits = sanitizeUserUnits(remote.units, true)
            const unitMap = new Map<string, PedagogicalUnit>()
            for (const lu of localRawUnits) {
              if (lu?.id && !deletedIds.includes(lu.classroomId || '')) unitMap.set(lu.id, lu)
            }
            for (const ru of remoteUnits) {
              if (ru?.id && !deletedIds.includes(ru.classroomId || '')) unitMap.set(ru.id, ru)
            }
            const mergedUnits = Array.from(unitMap.values())
            setUnits(mergedUnits)
            try { localStorage.setItem(keyUnits, JSON.stringify(mergedUnits)) } catch {}
          } else if (localRawUnits.length > 0) {
            const validUnits = localRawUnits.filter((u) => !deletedIds.includes(u.classroomId || ''))
            setUnits(validUnits)
          }

          const localRawSessions = (() => {
            try {
              const raw = localStorage.getItem(keySessions)
              return raw ? sanitizeUserSessions(JSON.parse(raw), true) : []
            } catch {
              return []
            }
          })()

          if (Array.isArray(remote.sessions)) {
            const remoteSessions = sanitizeUserSessions(remote.sessions, true)
            const sessMap = new Map<string, PedagogicalSessionItem>()
            for (const ls of localRawSessions) {
              if (ls?.id && !deletedIds.includes(ls.classroomId || '')) sessMap.set(ls.id, ls)
            }
            for (const rs of remoteSessions) {
              if (rs?.id && !deletedIds.includes(rs.classroomId || '')) sessMap.set(rs.id, rs)
            }
            const mergedSessions = Array.from(sessMap.values())
            setSessions(mergedSessions)
            try { localStorage.setItem(keySessions, JSON.stringify(mergedSessions)) } catch {}
          } else if (localRawSessions.length > 0) {
            const validSessions = localRawSessions.filter((s) => !deletedIds.includes(s.classroomId || ''))
            setSessions(validSessions)
          }

          if (remote.letterhead && typeof remote.letterhead === 'object') {
            try {
              const localLh = JSON.parse(localStorage.getItem(keyLetterhead) || '{}')
              const mergedLh = { ...remote.letterhead, ...localLh }
              localStorage.setItem(keyLetterhead, JSON.stringify(mergedLh))
              window.dispatchEvent(new CustomEvent('skull:profile-updated'))
            } catch {}
          }
        }
        hydratedUserRef.current = currentUserId
      })
      .catch(() => {
        if (!cancelled) {
          hydratedUserRef.current = currentUserId
        }
      })

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, token, user?.id])

  // Debounced background sync to Neon PostgreSQL
  useEffect(() => {
    if (!isAuthenticated || !token || !user?.id || hydratedUserRef.current !== user.id) return

    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current)
    }

    const currentUserId = user.id
    syncTimerRef.current = window.setTimeout(() => {
      let deletedClassroomIds: string[] = []
      let letterhead: any = undefined
      try {
        const keyDeleted = getStorageKey(STORAGE_KEY_DELETED, currentUserId)
        const keyLh = getStorageKey('skull_letterhead', currentUserId)
        deletedClassroomIds = JSON.parse(localStorage.getItem(keyDeleted) || '[]')
        const rawLh = localStorage.getItem(keyLh)
        if (rawLh) letterhead = JSON.parse(rawLh)
      } catch {}

      api.account.saveWorkspace({
        classrooms,
        activeClassroomId: activeClassroomId || (classrooms.length > 0 ? GENERAL_CLASSROOM_SENTINEL : ''),
        activePeriod,
        units,
        sessions,
        deletedClassroomIds,
        ...(letterhead ? { letterhead } : {}),
      }).catch((err) => {
        console.warn('[ClassroomContext] Workspace sync deferred:', err?.message)
      })
    }, 350)

    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current)
      }
    }
  }, [isAuthenticated, token, user?.id, classrooms, activeClassroomId, activePeriod, units, sessions])

  // Persist to localStorage with user-scoped keys
  useEffect(() => {
    try {
      localStorage.setItem(getStorageKey(STORAGE_KEY_CLASSROOMS, user?.id), JSON.stringify(classrooms))
    } catch {}
  }, [classrooms, user?.id])

  useEffect(() => {
    try {
      const keyActive = getStorageKey(STORAGE_KEY_ACTIVE, user?.id)
      if (activeClassroomId) {
        localStorage.setItem(keyActive, activeClassroomId)
      } else if (classrooms.length > 0) {
        localStorage.setItem(keyActive, GENERAL_CLASSROOM_SENTINEL)
      } else {
        localStorage.removeItem(keyActive)
      }
    } catch {}
  }, [activeClassroomId, classrooms.length, user?.id])

  const unitsRef = useRef<PedagogicalUnit[]>(units)
  const sessionsRef = useRef<PedagogicalSessionItem[]>(sessions)
  useEffect(() => {
    unitsRef.current = units
    try {
      localStorage.setItem(getStorageKey(STORAGE_KEY_UNITS, user?.id), JSON.stringify(units))
    } catch {}
  }, [units, user?.id])

  useEffect(() => {
    sessionsRef.current = sessions
    try {
      localStorage.setItem(getStorageKey(STORAGE_KEY_SESSIONS, user?.id), JSON.stringify(sessions))
    } catch {}
  }, [sessions, user?.id])

  const activeClassroom: Classroom =
    (activeClassroomId && classrooms.length > 0
      ? classrooms.find((c) => c.id === activeClassroomId) || classrooms[0]
      : null) || {
      id: '',
      name: 'Sin Aula Asignada',
      level: 'secundaria' as const,
      grade: '—',
      section: '—',
      schoolName: user?.school_name || '',
      shift: 'mañana' as const,
      studentCount: 0,
      color: '#64748b',
    }

  const setActiveClassroomId = (id: string) => {
    setActiveClassroomIdState(id)
    try {
      const keyActive = getStorageKey(STORAGE_KEY_ACTIVE, user?.id)
      if (id) {
        localStorage.setItem(keyActive, id)
      } else if (classrooms.length > 0) {
        localStorage.setItem(keyActive, GENERAL_CLASSROOM_SENTINEL)
      } else {
        localStorage.removeItem(keyActive)
      }
    } catch {}
  }

  const addClassroom = (data: Omit<Classroom, 'id'>): Classroom => {
    const newClassroom: Classroom = {
      ...data,
      id: 'aula_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      color:
        data.color ||
        (data.level === 'primaria' ? '#059669' : '#0284c7'),
    }
    const updated = [newClassroom, ...classrooms]
    setClassrooms(updated)
    try {
      localStorage.setItem(getStorageKey(STORAGE_KEY_CLASSROOMS, user?.id), JSON.stringify(updated))
    } catch {}

    setActiveClassroomIdState(newClassroom.id)
    try {
      localStorage.setItem(getStorageKey(STORAGE_KEY_ACTIVE, user?.id), newClassroom.id)
    } catch {}
    return newClassroom
  }

  const updateClassroom = (id: string, updates: Partial<Classroom>) => {
    setClassrooms((prev) => {
      const updated = prev.map((c) => (c.id === id ? { ...c, ...updates } : c))
      try {
        localStorage.setItem(getStorageKey(STORAGE_KEY_CLASSROOMS, user?.id), JSON.stringify(updated))
      } catch {}
      return updated
    })
  }

  const deleteClassroom = (id: string) => {
    const keyDeleted = getStorageKey(STORAGE_KEY_DELETED, user?.id)
    const keyClassrooms = getStorageKey(STORAGE_KEY_CLASSROOMS, user?.id)
    const keyUnits = getStorageKey(STORAGE_KEY_UNITS, user?.id)
    const keySessions = getStorageKey(STORAGE_KEY_SESSIONS, user?.id)
    const keyActive = getStorageKey(STORAGE_KEY_ACTIVE, user?.id)

    // 1. Guardar id en la lista de eliminados permanentes
    try {
      const deletedStored = localStorage.getItem(keyDeleted)
      const currentDeleted: string[] = deletedStored ? JSON.parse(deletedStored) : []
      if (!currentDeleted.includes(id)) {
        currentDeleted.push(id)
        localStorage.setItem(keyDeleted, JSON.stringify(currentDeleted))
      }
    } catch {}

    // 2. Filtrar y persistir inmediatamente salones
    const filteredClassrooms = classrooms.filter((c) => c.id !== id)
    setClassrooms(filteredClassrooms)
    try {
      localStorage.setItem(keyClassrooms, JSON.stringify(filteredClassrooms))
    } catch {}

    // 3. Limpieza en cascada de unidades, sesiones y chats recientes del aula eliminada
    const normId = id || ''
    const nextUnits = unitsRef.current.filter((u) => (u.classroomId || '') !== normId)
    const nextSessions = sessionsRef.current.filter((s) => (s.classroomId || '') !== normId)
    unitsRef.current = nextUnits
    sessionsRef.current = nextSessions
    setUnits(nextUnits)
    setSessions(nextSessions)
    try {
      localStorage.setItem(keyUnits, JSON.stringify(nextUnits))
      localStorage.setItem(keySessions, JSON.stringify(nextSessions))
    } catch {}
    cascadeDeleteConversations({ classroomId: normId, deleteAllInClassroom: true })

    // 4. Si el aula eliminada era la activa, cambiar a la siguiente disponible
    if (activeClassroomId === id) {
      if (filteredClassrooms.length > 0) {
        const nextActiveId = filteredClassrooms[0].id
        setActiveClassroomIdState(nextActiveId)
        try {
          localStorage.setItem(keyActive, nextActiveId)
        } catch {}
      } else {
        setActiveClassroomIdState('')
        try {
          localStorage.removeItem(keyActive)
        } catch {}
      }
    }
  }

  const refreshClassrooms = () => {
    try {
      const keyClassrooms = getStorageKey(STORAGE_KEY_CLASSROOMS, user?.id)
      const keyDeleted = getStorageKey(STORAGE_KEY_DELETED, user?.id)
      const keyActive = getStorageKey(STORAGE_KEY_ACTIVE, user?.id)
      const keyUnits = getStorageKey(STORAGE_KEY_UNITS, user?.id)
      const keySessions = getStorageKey(STORAGE_KEY_SESSIONS, user?.id)

      const deletedStored = localStorage.getItem(keyDeleted)
      const deletedIds: string[] = deletedStored ? JSON.parse(deletedStored) : []

      const storedClassrooms = localStorage.getItem(keyClassrooms)
      if (storedClassrooms !== null) {
        const parsed = JSON.parse(storedClassrooms)
        if (Array.isArray(parsed)) {
          const sanitized = parsed.filter((c: Classroom) => !deletedIds.includes(c.id))
          setClassrooms(sanitized)
        }
      }

      const storedActive = localStorage.getItem(keyActive)
      if (storedActive === GENERAL_CLASSROOM_SENTINEL) {
        setActiveClassroomIdState('')
      } else if (storedActive && !deletedIds.includes(storedActive)) {
        setActiveClassroomIdState(storedActive)
      } else if (!storedActive && classrooms.length > 0) {
        setActiveClassroomIdState(classrooms[0].id)
      }

      const storedUnits = localStorage.getItem(keyUnits)
      if (storedUnits) {
        const parsedUnits = JSON.parse(storedUnits)
        if (Array.isArray(parsedUnits)) setUnits(parsedUnits)
      }

      const storedSessions = localStorage.getItem(keySessions)
      if (storedSessions) {
        const parsedSessions = JSON.parse(storedSessions)
        if (Array.isArray(parsedSessions)) setSessions(parsedSessions)
      }
    } catch (err) {
      console.warn('Error refrescando salones:', err)
    }
  }

  const resetToDefaultClassrooms = () => {
    const keyClassrooms = getStorageKey(STORAGE_KEY_CLASSROOMS, user?.id)
    const keyDeleted = getStorageKey(STORAGE_KEY_DELETED, user?.id)
    const keyActive = getStorageKey(STORAGE_KEY_ACTIVE, user?.id)
    const keyUnits = getStorageKey(STORAGE_KEY_UNITS, user?.id)
    const keySessions = getStorageKey(STORAGE_KEY_SESSIONS, user?.id)

    try {
      localStorage.removeItem(keyDeleted)
    } catch {}

    const defaultList = user?.id ? [] : DEFAULT_CLASSROOMS
    const defaultActive = defaultList[0]?.id || ''
    const defaultUnits = user?.id ? [] : DEFAULT_UNITS
    const defaultSessions = user?.id ? [] : DEFAULT_SESSIONS

    setClassrooms(defaultList)
    setActiveClassroomIdState(defaultActive)
    setUnits(defaultUnits)
    setSessions(defaultSessions)
    try {
      localStorage.setItem(keyClassrooms, JSON.stringify(defaultList))
      if (defaultActive) {
        localStorage.setItem(keyActive, defaultActive)
      } else {
        localStorage.removeItem(keyActive)
      }
      localStorage.setItem(keyUnits, JSON.stringify(defaultUnits))
      localStorage.setItem(keySessions, JSON.stringify(defaultSessions))
    } catch {}
  }

  // Portfolio queries & operations
  const getUnitsForClassroom = (classroomId: string, bimester?: BimesterId) => {
    const targetId = classroomId || ''
    return units
      .filter((u) => (u.classroomId || '') === targetId && (!bimester || u.bimester === bimester))
      .sort((a, b) => a.unitNumber - b.unitNumber)
  }

  const getSessionsForUnit = (unitId: string) => {
    return sessions.filter((s) => s.unitId === unitId)
  }

  const addUnit = (data: Omit<PedagogicalUnit, 'id'>): PedagogicalUnit => {
    const normClassroomId = data.classroomId || ''
    const normTitle = (data.title || '').trim().toLowerCase()
    const existing = unitsRef.current.find(
      (u) =>
        (u.classroomId || '') === normClassroomId &&
        u.bimester === data.bimester &&
        (u.unitNumber === data.unitNumber || (normTitle && u.title.trim().toLowerCase() === normTitle))
    )
    if (existing) {
      return existing
    }

    const newUnit: PedagogicalUnit = {
      ...data,
      classroomId: normClassroomId,
      id: 'unit_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    }
    const nextUnits = [...unitsRef.current, newUnit]
    unitsRef.current = nextUnits
    setUnits(nextUnits)
    try {
      localStorage.setItem(getStorageKey(STORAGE_KEY_UNITS, user?.id), JSON.stringify(nextUnits))
    } catch {}
    return newUnit
  }

  const addSession = (data: Omit<PedagogicalSessionItem, 'id'>): PedagogicalSessionItem => {
    const normClassroomId = data.classroomId || ''
    const normTitle = (data.title || '').trim().toLowerCase()
    const existing = sessionsRef.current.find(
      (s) =>
        (s.classroomId || '') === normClassroomId &&
        ((data.messageId && s.messageId === data.messageId) ||
          (data.conversationId && s.conversationId === data.conversationId && s.title.trim().toLowerCase() === normTitle) ||
          (normTitle && s.title.trim().toLowerCase() === normTitle && s.date === data.date && s.type === data.type))
    )
    if (existing) {
      const mergedSession: PedagogicalSessionItem = { ...existing, ...data, id: existing.id, classroomId: normClassroomId }
      const nextSessions = sessionsRef.current.map((s) => (s.id === existing.id ? mergedSession : s))
      sessionsRef.current = nextSessions
      setSessions(nextSessions)
      try {
        localStorage.setItem(getStorageKey(STORAGE_KEY_SESSIONS, user?.id), JSON.stringify(nextSessions))
      } catch {}
      return mergedSession
    }

    const newSession: PedagogicalSessionItem = {
      ...data,
      classroomId: normClassroomId,
      id: 'sess_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    }
    const nextSessions = [...sessionsRef.current, newSession]
    sessionsRef.current = nextSessions
    setSessions(nextSessions)
    try {
      localStorage.setItem(getStorageKey(STORAGE_KEY_SESSIONS, user?.id), JSON.stringify(nextSessions))
    } catch {}
    return newSession
  }

  const cascadeDeleteConversations = (opts: {
    convIds?: Array<string | undefined>
    classroomId?: string
    deleteAllInClassroom?: boolean
    titles?: string[]
  }) => {
    const uid = user?.id || 'guest'
    const idsToDelete = new Set<string>()
    for (const cid of opts.convIds || []) {
      if (cid) idsToDelete.add(cid)
    }

    const cachedConvs = localCache.getConversations(uid)
    const normClassroomId = opts.classroomId !== undefined ? (opts.classroomId || '') : undefined
    const normTitles = new Set(
      (opts.titles || [])
        .map((t) => (t || '').trim().toLowerCase().slice(0, 28))
        .filter((t) => t.length >= 4)
    )

    for (const c of cachedConvs) {
      if (opts.deleteAllInClassroom && normClassroomId !== undefined && (c.classroomId || '') === normClassroomId) {
        idsToDelete.add(c.id)
        continue
      }
      if (normTitles.size > 0 && (normClassroomId === undefined || (c.classroomId || '') === normClassroomId)) {
        const cTitle = (c.title || '').trim().toLowerCase()
        for (const t of normTitles) {
          if (cTitle.includes(t) || t.includes(cTitle.slice(0, 24))) {
            idsToDelete.add(c.id)
            break
          }
        }
      }
    }

    if (idsToDelete.size === 0) return

    idsToDelete.forEach((convId) => {
      localCache.markConversationDeleted(uid, convId)
      localCache.removeConversation(uid, convId)
      api.conversations.delete(convId).catch(() => {})
    })

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('skull:conversations-deleted', {
          detail: { ids: Array.from(idsToDelete) },
        })
      )
    }
  }

  const deleteUnit = (unitId: string) => {
    const targetUnit = unitsRef.current.find((u) => u.id === unitId)
    const removedSessions = sessionsRef.current.filter((s) => s.unitId === unitId)
    const nextUnits = unitsRef.current.filter((u) => u.id !== unitId)
    const nextSessions = sessionsRef.current.filter((s) => s.unitId !== unitId)
    unitsRef.current = nextUnits
    sessionsRef.current = nextSessions
    setUnits(nextUnits)
    setSessions(nextSessions)
    try {
      localStorage.setItem(getStorageKey(STORAGE_KEY_UNITS, user?.id), JSON.stringify(nextUnits))
      localStorage.setItem(getStorageKey(STORAGE_KEY_SESSIONS, user?.id), JSON.stringify(nextSessions))
    } catch {}

    // Eliminar también los chats de Recientes vinculados a esta carpeta/unidad (sin eliminar el salón)
    cascadeDeleteConversations({
      convIds: removedSessions.map((s) => s.conversationId),
      classroomId: targetUnit?.classroomId ?? removedSessions[0]?.classroomId,
      titles: removedSessions.map((s) => s.title),
    })
  }

  const emptyClassroomFolders = (classroomId: string): number => {
    const normId = classroomId || ''
    const removedSessions = sessionsRef.current.filter((s) => (s.classroomId || '') === normId)
    const nextUnits = unitsRef.current.filter((u) => (u.classroomId || '') !== normId)
    const nextSessions = sessionsRef.current.filter((s) => (s.classroomId || '') !== normId)
    unitsRef.current = nextUnits
    sessionsRef.current = nextSessions
    setUnits(nextUnits)
    setSessions(nextSessions)
    try {
      localStorage.setItem(getStorageKey(STORAGE_KEY_UNITS, user?.id), JSON.stringify(nextUnits))
      localStorage.setItem(getStorageKey(STORAGE_KEY_SESSIONS, user?.id), JSON.stringify(nextSessions))
    } catch {}

    // Vaciar también todos los chats de Recientes de ese salón/carpetas, manteniendo el salón intacto
    cascadeDeleteConversations({
      convIds: removedSessions.map((s) => s.conversationId),
      classroomId: normId,
      deleteAllInClassroom: true,
    })
    return removedSessions.length
  }

  const deleteSession = (sessionId: string) => {
    const targetSession = sessionsRef.current.find((s) => s.id === sessionId)
    const nextSessions = sessionsRef.current.filter((s) => s.id !== sessionId)
    sessionsRef.current = nextSessions
    setSessions(nextSessions)
    try {
      localStorage.setItem(getStorageKey(STORAGE_KEY_SESSIONS, user?.id), JSON.stringify(nextSessions))
    } catch {}

    if (targetSession?.conversationId) {
      const stillReferenced = nextSessions.some((s) => s.conversationId === targetSession.conversationId)
      if (!stillReferenced) {
        cascadeDeleteConversations({
          convIds: [targetSession.conversationId],
          classroomId: targetSession.classroomId,
        })
      }
    }
  }

  return (
    <ClassroomContext.Provider
      value={{
        classrooms,
        activeClassroom,
        activeClassroomId,
        setActiveClassroomId,
        activePeriod,
        setActivePeriod,
        periodRegime,
        setPeriodRegime,
        addClassroom,
        updateClassroom,
        deleteClassroom,
        resetToDefaultClassrooms,
        refreshClassrooms,
        units,
        sessions,
        getUnitsForClassroom,
        getSessionsForUnit,
        addUnit,
        addSession,
        deleteUnit,
        deleteSession,
        emptyClassroomFolders,
        isSelectorOpen,
        setIsSelectorOpen,
        openSelector: () => setIsSelectorOpen(true),
        closeSelector: () => setIsSelectorOpen(false),
      }}
    >
      {children}
    </ClassroomContext.Provider>
  )
}

export function useClassroom() {
  const ctx = useContext(ClassroomContext)
  if (!ctx) {
    throw new Error('useClassroom must be used within a ClassroomProvider')
  }
  return ctx
}
