import { api, clearCsrfToken, delay, isDemoMode, readDemoUser, writeDemoUser } from '../lib/api'
import { demoUserForRole, demoStore } from '../lib/mockData'
import type { User, UserRole } from '../types'

interface AuthResponse {
  user: User
}

export async function login(email: string, password: string): Promise<User> {
  const response = await api.post<AuthResponse>('/auth/login', { email, password })
  return response.data.user
}

export async function demoLogin(role: UserRole): Promise<User> {
  await delay(350)
  const user = demoUserForRole(role)
  writeDemoUser(user)
  return user
}

export async function logout(): Promise<void> {
  if (isDemoMode()) {
    writeDemoUser(null)
    await delay(150)
    return
  }
  await api.post('/auth/logout')
  clearCsrfToken()
}

export async function me(): Promise<User | null> {
  if (isDemoMode()) {
    const user = readDemoUser()
    if (!user) return null
    const fresh = demoStore.users.find((entry) => entry.id === user.id)
    return fresh ?? user
  }
  const response = await api.get<AuthResponse>('/auth/me')
  return response.data.user
}

export async function forgotPassword(email: string): Promise<{ message: string; devToken?: string }> {
  if (isDemoMode()) {
    await delay(400)
    return {
      message: 'Demo mode: a password reset link would be emailed to you.',
      devToken: 'demo-reset-token',
    }
  }
  const response = await api.post<{ message: string; devToken?: string }>('/auth/forgot-password', { email })
  return response.data
}

export async function resetPassword(token: string, password: string): Promise<{ message: string }> {
  if (isDemoMode()) {
    await delay(400)
    return { message: `Demo mode: password reset accepted for token ${token.slice(0, 8)}…` }
  }
  const response = await api.post<{ message: string }>('/auth/reset-password', { token, password })
  return response.data
}

export async function updateProfile(input: {
  firstName: string
  lastName: string
  phone?: string
}): Promise<User> {
  if (isDemoMode()) {
    await delay(250)
    const current = readDemoUser()
    if (!current) throw new Error('You must be signed in')
    const user = demoStore.users.find((entry) => entry.id === current.id)
    if (!user) throw new Error('User not found')
    Object.assign(user, input)
    writeDemoUser(user)
    return user
  }
  const response = await api.patch<AuthResponse>('/auth/me', input)
  return response.data.user
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<{ message: string }> {
  if (isDemoMode()) {
    await delay(400)
    if (!currentPassword) throw new Error('Current password is required')
    return { message: 'Demo mode: password changed successfully.' }
  }
  const response = await api.post<{ message: string }>('/auth/change-password', {
    currentPassword,
    newPassword,
  })
  return response.data
}

export async function bootstrapAdmin(input: {
  email: string
  password: string
  firstName: string
  lastName: string
}): Promise<User> {
  const response = await api.post<AuthResponse>('/auth/bootstrap-admin', input)
  return response.data.user
}
