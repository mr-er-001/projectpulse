import { createContext, useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import * as authService from '../services/auth.service'
import { isDemoMode } from '../lib/api'
import { disconnectSocket } from '../lib/socket'
import type { User, UserRole } from '../types'

export interface AuthContextValue {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  demoLogin: (role: UserRole) => Promise<User>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const current = await authService.me()
      setUser(current)
    } catch {
      setUser(null)
    }
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    authService
      .me()
      .then((current) => {
        if (active) setUser(current)
      })
      .catch(() => {
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const current = await authService.login(email, password)
    setUser(current)
    return current
  }, [])

  const demoLogin = useCallback(async (role: UserRole) => {
    const current = await authService.demoLogin(role)
    setUser(current)
    return current
  }, [])

  const logout = useCallback(async () => {
    await authService.logout()
    disconnectSocket()
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, login, demoLogin, logout, refresh }),
    [user, loading, login, demoLogin, logout, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function authModeLabel(): string {
  return isDemoMode() ? 'Demo mode' : 'Live mode'
}
