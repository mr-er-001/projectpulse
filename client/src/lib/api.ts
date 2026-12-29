import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import type { User, UserRole } from '../types'

export const DEMO_USER_KEY = 'projectpulse.demoUser'

export function isDemoMode(): boolean {
  try {
    return Boolean(localStorage.getItem(DEMO_USER_KEY))
  } catch {
    return false
  }
}

export function readDemoUser(): User | null {
  try {
    const raw = localStorage.getItem(DEMO_USER_KEY)
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
}

export function writeDemoUser(user: User | null): void {
  if (user) localStorage.setItem(DEMO_USER_KEY, JSON.stringify(user))
  else localStorage.removeItem(DEMO_USER_KEY)
}

export function createDemoUser(role: UserRole): User {
  const now = new Date().toISOString()
  const base: User = {
    id: `demo_${role.toLowerCase()}`,
    email: `${role.toLowerCase()}@demo.projectpulse.edu`,
    firstName: 'Demo',
    lastName: role === 'ADMIN' ? 'Admin' : role === 'TEACHER' ? 'Teacher' : 'Student',
    role,
    isActive: true,
    isEmailVerified: true,
    departmentId: null,
    department: null,
    createdAt: now,
    lastLoginAt: now,
  }
  return base
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

let csrfToken: string | null = null
let csrfPromise: Promise<string> | null = null

async function fetchCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken
  if (!csrfPromise) {
    csrfPromise = axios
      .get<{ csrfToken: string }>(`${api.defaults.baseURL}/csrf-token`, { withCredentials: true })
      .then((response) => {
        csrfToken = response.data.csrfToken
        return csrfToken
      })
      .finally(() => {
        csrfPromise = null
      })
  }
  return csrfPromise
}

export function clearCsrfToken(): void {
  csrfToken = null
}

export function fileUrl(attachmentId: string): string {
  const base = api.defaults.baseURL ?? '/api'
  return `${base.replace(/\/$/, '')}/files/${attachmentId}`
}

const MUTATING_METHODS = new Set(['post', 'put', 'patch', 'delete'])

api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const method = (config.method ?? 'get').toLowerCase()
  if (MUTATING_METHODS.has(method) && !isDemoMode()) {
    try {
      const token = await fetchCsrfToken()
      config.headers.set('X-CSRF-Token', token)
    } catch {
      // The server will respond with a CSRF error which surfaces to the user.
    }
  }
  return config
})

export function getErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  const axiosError = error as AxiosError<{ error?: string; message?: string }>
  if (axiosError?.response?.data) {
    const data = axiosError.response.data
    if (typeof data === 'string') return data
    return data.error ?? data.message ?? fallback
  }
  if (axiosError?.message) return axiosError.message
  return fallback
}

export function isNetworkError(error: unknown): boolean {
  const axiosError = error as AxiosError
  return Boolean(axiosError?.isAxiosError && !axiosError.response)
}

export function delay(ms = 250): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
