const isLocalOrigin =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')

const envApiUrl = import.meta.env.VITE_API_URL

const rawApiUrl =
  isLocalOrigin && (!envApiUrl || envApiUrl.includes('docentia-24no.onrender.com'))
    ? `http://${window.location.hostname}:3001`
    : envApiUrl || 'https://docentia-24no.onrender.com'

export const API_URL = rawApiUrl.replace(/\/+$/, '')

/**
 * Sanitiza URLs de imágenes (especialmente Pollinations) para evitar que espacios
 * o caracteres no escapados rompan CommonMark o el fetch del navegador, y asegura nologo=true.
 */
export function sanitizeImageUrl(url: string): string {
  if (!url) return ''
  let cleaned = url.trim()
  if (cleaned.includes('pollinations.ai/prompt/')) {
    const parts = cleaned.split('/prompt/')
    const base = parts[0] + '/prompt/'
    const rest = parts.slice(1).join('/prompt/')
    const queryIdx = rest.indexOf('?')
    let promptPart = queryIdx !== -1 ? rest.substring(0, queryIdx) : rest
    let queryPart = queryIdx !== -1 ? rest.substring(queryIdx) : ''

    promptPart = promptPart
      .replace(/\s+/g, '-')
      .replace(/[^a-zA-Z0-9\-_.~%]/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/^-+|-+$/g, '')

    if (!queryPart) {
      queryPart = '?nologo=true'
    } else if (!queryPart.includes('nologo=')) {
      queryPart += queryPart.includes('?') ? '&nologo=true' : '?nologo=true'
    }
    cleaned = base + promptPart + queryPart
  }
  return cleaned
}

export function resolveAssetUrl(url: string): string {
  if (!url) return ''
  const sanitized = sanitizeImageUrl(url)
  const trimmed = sanitized.trim()
  if (/^(?:https?:|data:|blob:)/i.test(trimmed)) return trimmed
  if (trimmed.startsWith('/assets/')) {
    return `${API_URL}${trimmed}`
  }
  if (trimmed.startsWith('/')) {
    return trimmed
  }
  return `${API_URL}/${trimmed}`
}

export class ApiError extends Error {
  status: number
  code?: string
  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

type UserResponse = { id: string; email: string; name: string | null; isAdmin: boolean }

function getToken(): string | null {
  return localStorage.getItem('skull_token') || localStorage.getItem('token')
}

function handleUnauthorized() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('skull:unauthorized'))
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  }
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch(`${API_URL}${path}`, { ...options, headers })
  if (!res.ok) {
    if (res.status === 401) {
      handleUnauthorized()
    }
    const err = await res.json().catch(() => ({ error: 'Error desconocido' }))
    throw new ApiError(err.error || `HTTP ${res.status}`, res.status, err.code)
  }
  return res.json()
}

async function uploadFile<T>(path: string, file: File, onRetry?: (attempt: number, total: number) => void): Promise<T> {
  const token = getToken()
  const MAX_ATTEMPTS = 3

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const formData = new FormData()
    formData.append('file', file)

    const headers: Record<string, string> = {}
    if (token) headers['Authorization'] = `Bearer ${token}`

    try {
      const controller = new AbortController()
      // Timeout generoso: 180s para documentos curriculares y cuadernos MINEDU (máx. 25MB)
      const timeoutId = setTimeout(() => controller.abort(), 180000)

      let res: Response
      try {
        res = await fetch(`${API_URL}${path}`, {
          method: 'POST',
          headers,
          body: formData,
          signal: controller.signal,
        })
      } finally {
        clearTimeout(timeoutId)
      }

      if (!res.ok) {
        if (res.status === 401) {
          handleUnauthorized()
          const err = await res.json().catch(() => ({ error: 'No autorizado' }))
          throw new ApiError(err.error || 'HTTP 401', 401, err.code)
        }
        // Errores 4xx no recuperables: no reintentar
        if (res.status >= 400 && res.status < 500) {
          const err = await res.json().catch(() => ({ error: `Error ${res.status}` }))
          throw new ApiError(err.error || `HTTP ${res.status}`, res.status, err.code)
        }
        // Errores 5xx: reintentar
        const err = await res.json().catch(() => ({ error: `Error del servidor (${res.status})` }))
        throw new ApiError(err.error || `HTTP ${res.status}`, res.status, err.code)
      }

      return res.json()
    } catch (err: any) {
      const isAbort = err?.name === 'AbortError'
      const isRetryable = isAbort || (err?.status >= 500) || err?.message?.includes('fetch') || err?.message?.includes('network') || err?.message?.includes('Failed to fetch')

      if (isRetryable && attempt < MAX_ATTEMPTS) {
        const delayMs = Math.pow(2, attempt - 1) * 1500 // 1.5s, 3s
        console.warn(`[API] uploadFile: intento ${attempt}/${MAX_ATTEMPTS} fallido (${err?.message}). Reintentando en ${delayMs}ms...`)
        onRetry?.(attempt + 1, MAX_ATTEMPTS)
        await new Promise((r) => setTimeout(r, delayMs))
        continue
      }

      // Error definitivo (no recuperable o agotó reintentos)
      if (isAbort) {
        throw new ApiError('El documento tardó demasiado en procesarse en el servidor (límite 25MB). Intenta dividir el archivo por unidades o sesiones.', 408, 'UPLOAD_TIMEOUT')
      }
      throw err
    }
  }

  throw new ApiError('No se pudo procesar el archivo después de varios intentos.', 500)
}

export const api = {
  auth: {
    register: (data: { email: string; password: string; name: string }) =>
      request<{ token: string; user: UserResponse }>(
        '/auth/register',
        { method: 'POST', body: JSON.stringify(data) }
      ),
    login: (data: { email: string; password: string }) =>
      request<{ token: string; user: UserResponse }>(
        '/auth/login',
        { method: 'POST', body: JSON.stringify(data) }
      ),
    demoLogin: () =>
      request<{ token: string; user: UserResponse }>(
        '/auth/demo-login',
        { method: 'POST' }
      ),
    me: () =>
      request<{ user: UserResponse; subscription: any }>(
        '/auth/me',
        { method: 'GET' }
      ),
    changePassword: (data: { currentPassword: string; newPassword: string }) =>
      request<{ success: boolean; message: string }>(
        '/auth/change-password',
        { method: 'POST', body: JSON.stringify(data) }
      ),
  },

  chat: {
    send: (data: {
      agentId: string
      messages: { role: string; content: string; timestamp: string }[]
      conversationId?: string
      letterhead?: any
      educationalContext?: 'urbano' | 'rural_1' | 'rural_2' | 'rural'
      classroom?: any
      teacherName?: string
      attachedTemplate?: { fileName: string; rawText: string }
    }) =>
      request<{ message: string; transferTo?: string; conversationId?: string }>('/chat', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    sendStream: async (
      data: {
        agentId: string
        messages: { role: string; content: string; timestamp: string }[]
        conversationId?: string
        letterhead?: any
        educationalContext?: 'urbano' | 'rural_1' | 'rural_2' | 'rural'
        classroom?: any
        teacherName?: string
        attachedTemplate?: { fileName: string; rawText: string }
      },
      callbacks: {
        onChunk: (chunk: string) => void
        onAuditResult?: (audit: import('@/types').PedagogicalAudit) => void
        onDone: (result: {
          conversationId?: string
          transferTo?: string
          creditsDeducted?: number
          creditAction?: string
          normalizedContent?: string
          pedagogicalAudit?: import('@/types').PedagogicalAudit
        }) => void
        onError: (err: any) => void
      },
      signal?: AbortSignal
    ) => {
      const token = getToken()
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream',
      }
      if (token) headers['Authorization'] = `Bearer ${token}`

      try {
        let res: Response
        try {
          res = await fetch(`${API_URL}/chat`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ ...data, stream: true }),
            signal,
          })
        } catch (fetchErr: any) {
          if (signal?.aborted) throw fetchErr
          // Si el streaming falla por bloqueo de red/firewall/proxy, fallback inmediato a modo estándar
          console.warn('[API] Streaming fetch interceptado o fallido, intentando fallback no-stream:', fetchErr)
          const fallbackRes = await fetch(`${API_URL}/chat`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ ...data, stream: false }),
            signal,
          })
          if (!fallbackRes.ok) {
            if (fallbackRes.status === 401) handleUnauthorized()
            const errData = await fallbackRes.json().catch(() => ({ error: `HTTP ${fallbackRes.status}` }))
            throw new ApiError(errData.error || `HTTP ${fallbackRes.status}`, fallbackRes.status, errData.code)
          }
          const standardJson = await fallbackRes.json()
          if (standardJson.message) {
            callbacks.onChunk(standardJson.message)
          }
          if (standardJson.pedagogicalAudit) {
            callbacks.onAuditResult?.(standardJson.pedagogicalAudit)
          }
          callbacks.onDone({
            conversationId: standardJson.conversationId,
            transferTo: standardJson.transferTo,
            creditsDeducted: standardJson.creditsDeducted,
            creditAction: standardJson.creditAction,
            normalizedContent: standardJson.message,
            pedagogicalAudit: standardJson.pedagogicalAudit,
          })
          return
        }

        if (!res.ok) {
          if (res.status === 401) {
            handleUnauthorized()
          }
          const errData = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))
          throw new ApiError(errData.error || `HTTP ${res.status}`, res.status, errData.code)
        }

        const reader = res.body?.getReader()
        if (!reader) {
          throw new Error('No se pudo establecer el canal de streaming')
        }

        const decoder = new TextDecoder()
        let buffer = ''
        let currentEvent = 'message'
        let didComplete = false
        let receivedAnyChunk = false

        const processSseLine = (rawLine: string): 'done' | 'continue' => {
          const trimmed = rawLine.trim()
          if (!trimmed) {
            currentEvent = 'message'
            return 'continue'
          }
          if (trimmed.startsWith('event:')) {
            currentEvent = trimmed.slice(6).trim()
            return 'continue'
          }
          if (!trimmed.startsWith('data:')) return 'continue'
          const payloadStr = trimmed.replace(/^data:\s*/, '')
          try {
            const payload = JSON.parse(payloadStr)
            if (payload.error) {
              throw new ApiError(payload.error, payload.status || 500, payload.code)
            }
            if (currentEvent === 'audit_result') {
              callbacks.onAuditResult?.(payload)
              return 'continue'
            }
            if (payload.chunk) {
              receivedAnyChunk = true
              callbacks.onChunk(payload.chunk)
            }
            if (payload.done) {
              didComplete = true
              callbacks.onDone({
                conversationId: payload.conversationId,
                transferTo: payload.transferTo,
                creditsDeducted: payload.creditsDeducted,
                creditAction: payload.creditAction,
                normalizedContent: payload.normalizedContent,
                pedagogicalAudit: payload.pedagogicalAudit,
              })
              return 'done'
            }
          } catch (pErr: any) {
            if (pErr instanceof ApiError) throw pErr
            if (pErr.message && !pErr.message.includes('Unexpected token') && !pErr.message.includes('JSON')) {
              throw pErr
            }
          }
          return 'continue'
        }

        while (true) {
          if (signal?.aborted) break
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          for (const line of lines) {
            if (processSseLine(line) === 'done') return
          }
        }
        if (buffer.trim()) {
          if (processSseLine(buffer) === 'done') return
        }
        if (!didComplete) {
          if (!receivedAnyChunk && !signal?.aborted) {
            throw new ApiError(
              'La conexión de streaming se cerró sin recibir respuesta de la IA. Por favor, intenta nuevamente.',
              502,
              'STREAM_INTERRUPTED'
            )
          }
          callbacks.onDone({})
        }
      } catch (err: any) {
        if (err.name === 'AbortError' || signal?.aborted) {
          callbacks.onDone({})
          return
        }
        callbacks.onError(err)
      }

    },
    tts: async (data: { text: string; agentId: string }, signal?: AbortSignal): Promise<Blob> => {
      if (!data?.text || !data.text.trim()) {
        throw new Error('Texto requerido para reproducción de audio')
      }
      const token = getToken()
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      }
      if (token) headers['Authorization'] = `Bearer ${token}`
      const res = await fetch(`${API_URL}/chat/tts`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...data, text: data.text.trim().slice(0, 2500) }),
        signal,
      })
      if (!res.ok) {
        if (res.status === 401) {
          handleUnauthorized()
        }
        const err = await res.json().catch(() => ({ error: 'Error de audio TTS' }))
        throw new Error(err.error || `HTTP ${res.status}`)
      }
      return res.blob()
    },
    stt: async (audioBlob: Blob): Promise<{ text: string }> => {
      const token = getToken()
      const formData = new FormData()
      const type = (audioBlob.type || '').toLowerCase()
      const filename = type.includes('mp4') || type.includes('m4a') || type.includes('aac')
        ? 'audio.m4a'
        : type.includes('wav')
        ? 'audio.wav'
        : type.includes('ogg')
        ? 'audio.ogg'
        : 'audio.webm'
      formData.append('audio', audioBlob, filename)

      const headers: Record<string, string> = {}
      if (token) headers['Authorization'] = `Bearer ${token}`

      const res = await fetch(`${API_URL}/chat/stt`, {
        method: 'POST',
        headers,
        body: formData,
      })
      if (!res.ok) {
        return { text: '' }
      }
      return res.json().catch(() => ({ text: '' }))
    },
  },

  conversations: {
    list: () =>
      request<{ id: string; agentId: string; title: string; updatedAt: string }[]>(
        '/conversations'
      ),
    get: (id: string) =>
      request<{
        id: string
        agentId: string
        title: string
        messages: { role: string; content: string; timestamp: string }[]
        updatedAt: string
      }>(`/conversations/${id}`),
    delete: (id: string) =>
      request<{ success: boolean }>(`/conversations/${id}`, { method: 'DELETE' }),
    updateTitle: (id: string, title: string) =>
      request<{ id: string; title: string }>(`/conversations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title }),
      }),
    share: (id: string) =>
      request<{ token: string }>(`/conversations/${id}/share`, { method: 'POST' }),
    getShared: (token: string) =>
      fetch(`${API_URL}/shared/${token}`).then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: 'Error desconocido' }))
          throw new Error(err.error || `HTTP ${res.status}`)
        }
        return res.json() as Promise<{ id: string; agentId: string; title: string; messages: { role: string; content: string; timestamp: string }[]; updatedAt: string }>
      }),
  },

  account: {
    get: () =>
      request<{
        user: UserResponse
        subscription: { status: string; plan: string; currentPeriodEnd: string | null } | null
      }>('/account'),
    usage: () =>
      request<{
        plan: string
        subscriptionStatus?: string
        isExpired?: boolean
        isActive?: boolean
        isUnlimited?: boolean
        currentPeriodEnd?: string | null
        questionsUsed: number
        creditsUsed?: number
        creditsRemaining?: number
        limit: number | null
        isAdmin: boolean
      }>('/account/usage'),
    getWorkspace: () =>
      request<{ data: any; updatedAt: string | null }>('/account/workspace'),
    saveWorkspace: (data: any) =>
      request<{ ok: boolean; updatedAt: string }>('/account/workspace', {
        method: 'PUT',
        body: JSON.stringify({ data }),
      }),
    deleteAccount: (password: string) =>
      request<{ success: boolean; message: string }>('/account', {
        method: 'DELETE',
        body: JSON.stringify({ password }),
      }),
  },

  files: {
    extract: (file: File, onRetry?: (attempt: number, total: number) => void) =>
      uploadFile<{
        text: string
        fileName: string
        fileType: string
        fileSize: number
        pageCount: number | null
        detectedExpediente?: string | null
        detectedAuthority?: string | null
        materia?: string
        suggestedAgentId?: string
      }>('/files/extract', file, onRetry),
    analyzeScanner: (data: { file?: File; text?: string; fileName?: string }) => {
      if (data.file) {
        return uploadFile<{
          summary: string
          alertLevel: 'green' | 'yellow' | 'red'
          alertTitle: string
          expedienteNumber: string | null
          authority: string | null
          materia: string
          deadlineText: string
          actionSteps: string[]
          recommendedAgentId: string
          recommendedAgentName: string
          extractedText: string
          fileName: string
          pageCount: number | null
        }>('/files/analyze-scanner', data.file)
      }
      return request<{
        summary: string
        alertLevel: 'green' | 'yellow' | 'red'
        alertTitle: string
        expedienteNumber: string | null
        authority: string | null
        materia: string
        deadlineText: string
        actionSteps: string[]
        recommendedAgentId: string
        recommendedAgentName: string
        extractedText: string
        fileName: string
        pageCount: number | null
      }>('/files/analyze-scanner', {
        method: 'POST',
        body: JSON.stringify({ text: data.text, fileName: data.fileName }),
      })
    },
  },


  admin: {
    stats: () =>
      request<any>('/admin/stats'),
    users: () =>
      request<{ users: import('@/types').AdminUserItem[] }>('/admin/users'),
    deleteUser: (id: string) =>
      request<{ success: boolean; message: string }>(`/admin/users/${id}`, { method: 'DELETE' }),
    updateUserPlan: (id: string, data: { plan?: string; addDays?: number; status?: string }) =>
      request<{ success: boolean; message: string }>(`/admin/users/${id}/plan`, { method: 'PATCH', body: JSON.stringify(data) }),
    resetUserUsage: (id: string) =>
      request<{ success: boolean; message: string }>(`/admin/users/${id}/reset-usage`, { method: 'POST' }),
    createUser: (data: { email: string; password: string; name?: string; plan?: string; isAdmin?: boolean; durationDays?: number }) =>
      request<{ success: boolean; message: string }>('/admin/users', { method: 'POST', body: JSON.stringify(data) }),
    compliance: () =>
      request<any>('/admin/compliance'),
    security: () =>
      request<any>('/admin/security'),
    simulateThreat: (type: string) =>
      request<any>('/admin/security/simulate-threat', { method: 'POST', body: JSON.stringify({ type }) }),
  },

  saved: {
    list: () =>
      request<{ id: string; agentId: string; agentName: string; content: string; createdAt: string }[]>('/saved'),
    save: (data: { agentId: string; agentName: string; content: string }) =>
      request<{ id: string }>('/saved', { method: 'POST', body: JSON.stringify(data) }),
    delete: (id: string) =>
      request<{ success: boolean }>(`/saved/${id}`, { method: 'DELETE' }),
  },

  memory: {
    get: () =>
      request<{ name?: string; company?: string; role?: string; specialties?: string; notes?: string } | null>('/memory'),
    update: (data: { name?: string; company?: string; role?: string; specialties?: string; notes?: string }) =>
      request<{ id: string }>('/memory', { method: 'PATCH', body: JSON.stringify(data) }),
  },
}
