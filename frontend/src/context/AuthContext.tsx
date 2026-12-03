import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'
import type { User } from '@/types'

interface AuthContextValue {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  login: (token: string, user: User) => void
  logout: () => void
  updateUser: (partial: Partial<User>) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function readStoredAuth(): { user: User | null; token: string | null } {
  if (typeof window === 'undefined') return { user: null, token: null }
  try {
    const savedToken = localStorage.getItem('skull_token') || localStorage.getItem('token')
    const savedUser = localStorage.getItem('skull_user') || localStorage.getItem('user')
    if (savedToken && savedUser) {
      // Purga de seguridad al arrancar: eliminar claves globales no aisladas que puedan quedar en el navegador
      try {
        localStorage.removeItem('skull_active_classroom_id')
        localStorage.removeItem('skull_classrooms_list_v2')
        localStorage.removeItem('skull_pedagogical_units')
        localStorage.removeItem('skull_pedagogical_sessions')
        localStorage.removeItem('skull_deleted_classroom_ids_v2')
        localStorage.removeItem('skull_letterhead')
        localStorage.removeItem('skull_teacher_profile')
        localStorage.removeItem('skull_school_logo')
        localStorage.removeItem('skull_active_skill_id')
      } catch {}
      return {
        token: savedToken,
        user: JSON.parse(savedUser) as User,
      }
    }
  } catch {
    try {
      localStorage.removeItem('skull_token')
      localStorage.removeItem('skull_user')
      localStorage.removeItem('token')
      localStorage.removeItem('user')
    } catch {}
  }
  return { user: null, token: null }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [{ user, token }, setAuth] = useState<{ user: User | null; token: string | null }>(() => readStoredAuth())

  const login = (newToken: string, newUser: User) => {
    try {
      // Limpiar datos residuales no aislados del usuario anterior
      localStorage.removeItem('skull_active_classroom_id')
      localStorage.removeItem('skull_classrooms_list_v2')
      localStorage.removeItem('skull_pedagogical_units')
      localStorage.removeItem('skull_pedagogical_sessions')
      localStorage.removeItem('skull_deleted_classroom_ids_v2')
      localStorage.removeItem('skull_letterhead')
      localStorage.removeItem('skull_teacher_profile')
      localStorage.removeItem('skull_school_logo')
      localStorage.removeItem('skull_active_skill_id')
    } catch {}
    setAuth({ token: newToken, user: newUser })
    localStorage.setItem('skull_token', newToken)
    localStorage.setItem('skull_user', JSON.stringify(newUser))
    window.dispatchEvent(new CustomEvent('skull:login', { detail: newUser }))
  }

  const logout = () => {
    setAuth({ token: null, user: null })
    try {
      localStorage.removeItem('skull_token')
      localStorage.removeItem('skull_user')
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      localStorage.removeItem('skull_active_classroom_id')
      localStorage.removeItem('skull_classrooms_list_v2')
      localStorage.removeItem('skull_pedagogical_units')
      localStorage.removeItem('skull_pedagogical_sessions')
      localStorage.removeItem('skull_deleted_classroom_ids_v2')
      localStorage.removeItem('skull_active_skill_id')
      localStorage.removeItem('skull_letterhead')
      localStorage.removeItem('skull_teacher_profile')
      localStorage.removeItem('skull_school_logo')
    } catch {}
    window.dispatchEvent(new CustomEvent('skull:logout'))
  }

  useEffect(() => {
    const handleUnauthorized = () => {
      logout()
    }
    window.addEventListener('skull:unauthorized', handleUnauthorized)
    return () => {
      window.removeEventListener('skull:unauthorized', handleUnauthorized)
    }
  }, [])

  const updateUser = (partial: Partial<User>) => {
    setAuth((prev) => {
      if (!prev.user) return prev
      const updated: User = { ...prev.user, ...partial }
      try {
        localStorage.setItem('skull_user', JSON.stringify(updated))
        localStorage.setItem('user', JSON.stringify(updated))
      } catch {}
      return { ...prev, user: updated }
    })
  }

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated: !!token && !!user, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
