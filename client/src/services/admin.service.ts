import { api, delay, isDemoMode } from '../lib/api'
import { demoStore, makeId } from '../lib/mockData'
import type { AcademicSession, ActivityLog, Course, Department, User, UserRole } from '../types'

type ListResponse<T> = { items?: T[] } & Record<string, unknown>

function unwrap<T>(data: T[] | ListResponse<T>): T[] {
  if (Array.isArray(data)) return data
  if (Array.isArray(data.items)) return data.items
  const firstArray = Object.values(data).find((value) => Array.isArray(value))
  return (firstArray as T[] | undefined) ?? []
}

export async function listUsers(): Promise<User[]> {
  if (isDemoMode()) {
    await delay(200)
    return [...demoStore.users].sort((a, b) => a.firstName.localeCompare(b.firstName))
  }
  const response = await api.get<User[] | { items: User[] }>('/users')
  return unwrap(response.data)
}

export async function createUser(input: {
  firstName: string
  lastName: string
  email: string
  password?: string
  role: UserRole
  departmentId?: string
  phone?: string
}): Promise<User> {
  if (isDemoMode()) {
    await delay(250)
    const department = demoStore.departments.find((item) => item.id === input.departmentId) ?? null
    const user: User = {
      id: makeId('user'),
      email: input.email,
      firstName: input.firstName,
      lastName: input.lastName,
      role: input.role,
      phone: input.phone,
      departmentId: input.departmentId ?? null,
      department,
      isActive: true,
      isEmailVerified: true,
      createdAt: new Date().toISOString(),
    }
    demoStore.users.push(user)
    return user
  }
  const response = await api.post<{ user: User }>('/users', input)
  return response.data.user
}

export async function updateUser(
  id: string,
  input: Partial<Pick<User, 'firstName' | 'lastName' | 'phone' | 'role' | 'departmentId' | 'isActive'>>,
): Promise<User> {
  if (isDemoMode()) {
    await delay(200)
    const user = demoStore.users.find((entry) => entry.id === id)
    if (!user) throw new Error('User not found')
    Object.assign(user, input)
    if (input.departmentId !== undefined) {
      user.department = demoStore.departments.find((item) => item.id === input.departmentId) ?? null
    }
    return user
  }
  const response = await api.patch<{ user: User }>(`/users/${id}`, input)
  return response.data.user
}

export async function listDepartments(): Promise<Department[]> {
  if (isDemoMode()) {
    await delay(120)
    return [...demoStore.departments]
  }
  const response = await api.get<Department[] | { items: Department[] }>('/departments')
  return unwrap(response.data)
}

export async function createDepartment(input: {
  name: string
  code: string
  description?: string
}): Promise<Department> {
  if (isDemoMode()) {
    await delay(200)
    const department: Department = {
      id: makeId('dept'),
      name: input.name,
      code: input.code,
      description: input.description,
      isActive: true,
    }
    demoStore.departments.push(department)
    return department
  }
  const response = await api.post<{ department: Department }>('/departments', input)
  return response.data.department
}

export async function listCourses(): Promise<Course[]> {
  if (isDemoMode()) {
    await delay(120)
    return [...demoStore.courses]
  }
  const response = await api.get<Course[] | { items: Course[] }>('/courses')
  return unwrap(response.data)
}

export async function createCourse(input: {
  name: string
  code: string
  departmentId: string
  description?: string
}): Promise<Course> {
  if (isDemoMode()) {
    await delay(200)
    const course: Course = {
      id: makeId('course'),
      name: input.name,
      code: input.code,
      departmentId: input.departmentId,
      department: demoStore.departments.find((item) => item.id === input.departmentId) ?? null,
      description: input.description,
      isActive: true,
    }
    demoStore.courses.push(course)
    return course
  }
  const response = await api.post<{ course: Course }>('/courses', input)
  return response.data.course
}

export async function listSessions(): Promise<AcademicSession[]> {
  if (isDemoMode()) {
    await delay(120)
    return [...demoStore.sessions]
  }
  const response = await api.get<AcademicSession[] | { items: AcademicSession[] }>('/sessions')
  return unwrap(response.data)
}

export async function createSession(input: {
  name: string
  startDate: string
  endDate: string
  isActive?: boolean
}): Promise<AcademicSession> {
  if (isDemoMode()) {
    await delay(200)
    const session: AcademicSession = {
      id: makeId('session'),
      name: input.name,
      startDate: new Date(input.startDate).toISOString(),
      endDate: new Date(input.endDate).toISOString(),
      isActive: input.isActive ?? true,
    }
    demoStore.sessions.push(session)
    return session
  }
  const response = await api.post<{ session: AcademicSession }>('/sessions', input)
  return response.data.session
}

export async function listActivities(limit = 20): Promise<ActivityLog[]> {
  if (isDemoMode()) {
    await delay(180)
    return demoStore.activities.slice(0, limit)
  }
  const response = await api.get<ActivityLog[] | { items: ActivityLog[] }>('/activity')
  return unwrap(response.data).slice(0, limit)
}

export async function listTeachers(): Promise<User[]> {
  const users = await listUsers()
  return users.filter((user) => user.role === 'TEACHER')
}

export async function listStudents(): Promise<User[]> {
  const users = await listUsers()
  return users.filter((user) => user.role === 'STUDENT')
}
