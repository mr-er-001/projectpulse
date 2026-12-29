import { api, delay, isDemoMode, readDemoUser } from '../lib/api'
import { demoStore, findDemoUser, makeId } from '../lib/mockData'
import type { Project, ProjectStatus } from '../types'

interface ProjectListResponse {
  items?: Project[]
  projects?: Project[]
}

function extractProjects(data: Project[] | ProjectListResponse): Project[] {
  if (Array.isArray(data)) return data
  return data.items ?? data.projects ?? []
}

function hydrate(project: Project): Project {
  return {
    ...project,
    supervisor: project.supervisor ?? findDemoUser(project.supervisorId) ?? null,
    creator: project.creator ?? findDemoUser(project.creatorId) ?? null,
    course: project.course ?? demoStore.courses.find((course) => course.id === project.courseId) ?? null,
    academicSession:
      project.academicSession ?? demoStore.sessions.find((session) => session.id === project.academicSessionId) ?? null,
    members: project.members.map((entry) => ({
      ...entry,
      user: findDemoUser(entry.userId) ?? entry.user,
    })),
    tasks: demoStore.tasks.filter((task) => task.projectId === project.id),
    contributionRecords: demoStore.contributions.filter((record) => record.projectId === project.id),
  }
}

function canAccess(project: Project): boolean {
  const user = readDemoUser()
  if (!user) return false
  if (user.role === 'ADMIN') return true
  if (user.role === 'TEACHER') return project.supervisorId === user.id
  return project.members.some((member) => member.userId === user.id)
}

export interface CreateProjectInput {
  title: string
  description: string
  courseId: string
  academicSessionId: string
  supervisorId: string
  groupName?: string
  startDate: string
  deadline: string
  memberIds?: string[]
}

export interface ProjectFilters {
  status?: ProjectStatus | 'ALL'
  search?: string
}

export async function listProjects(filters: ProjectFilters = {}): Promise<Project[]> {
  if (isDemoMode()) {
    await delay(220)
    let projects = demoStore.projects.filter(canAccess).map(hydrate)
    if (filters.status && filters.status !== 'ALL') {
      projects = projects.filter((project) => project.status === filters.status)
    }
    if (filters.search) {
      const query = filters.search.toLowerCase()
      projects = projects.filter(
        (project) =>
          project.title.toLowerCase().includes(query) ||
          project.description.toLowerCase().includes(query) ||
          project.groupName?.toLowerCase().includes(query),
      )
    }
    return projects.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  }

  const response = await api.get<Project[] | ProjectListResponse>('/projects', {
    params: {
      status: filters.status && filters.status !== 'ALL' ? filters.status : undefined,
      search: filters.search || undefined,
    },
  })
  return extractProjects(response.data)
}

export async function getProject(id: string): Promise<Project> {
  if (isDemoMode()) {
    await delay(180)
    const project = demoStore.projects.find((entry) => entry.id === id)
    if (!project) throw new Error('Project not found')
    return hydrate(project)
  }
  const response = await api.get<{ project: Project }>(`/projects/${id}`)
  return response.data.project
}

export async function createProject(input: CreateProjectInput): Promise<Project> {
  if (isDemoMode()) {
    await delay(350)
    const user = readDemoUser()
    if (!user) throw new Error('You must be signed in')
    const now = new Date().toISOString()
    const memberIds = Array.from(new Set([user.id, ...(input.memberIds ?? [])]))
    const project: Project = {
      id: makeId('project'),
      title: input.title,
      description: input.description,
      courseId: input.courseId,
      academicSessionId: input.academicSessionId,
      supervisorId: input.supervisorId,
      creatorId: user.id,
      groupName: input.groupName,
      startDate: new Date(input.startDate).toISOString(),
      deadline: new Date(input.deadline).toISOString(),
      status: 'PLANNING',
      isArchived: false,
      members: memberIds.map((userId) => ({
        id: makeId('mem'),
        projectId: '',
        userId,
        user: findDemoUser(userId),
        isLeader: userId === user.id,
        joinedAt: now,
      })),
      createdAt: now,
      updatedAt: now,
    }
    project.members.forEach((entry) => {
      entry.projectId = project.id
    })
    demoStore.projects.push(project)
    return hydrate(project)
  }

  const response = await api.post<{ project: Project }>('/projects', input)
  return response.data.project
}

export async function updateProject(
  id: string,
  input: Partial<Pick<Project, 'title' | 'description' | 'status' | 'deadline' | 'groupName'>>,
): Promise<Project> {
  if (isDemoMode()) {
    await delay(250)
    const project = demoStore.projects.find((entry) => entry.id === id)
    if (!project) throw new Error('Project not found')
    Object.assign(project, input, { updatedAt: new Date().toISOString() })
    return hydrate(project)
  }
  const response = await api.patch<{ project: Project }>(`/projects/${id}`, input)
  return response.data.project
}

export async function archiveProject(id: string): Promise<void> {
  if (isDemoMode()) {
    await delay(200)
    const project = demoStore.projects.find((entry) => entry.id === id)
    if (project) project.isArchived = true
    return
  }
  await api.delete(`/projects/${id}`)
}

export async function inviteMember(projectId: string, email: string): Promise<{ message: string }> {
  if (isDemoMode()) {
    await delay(250)
    return { message: `Demo mode: invitation queued for ${email}` }
  }
  const response = await api.post<{ message: string }>(`/projects/${projectId}/invitations`, { email })
  return response.data
}

export function projectProgress(project: Project): number {
  const tasks = project.tasks ?? []
  if (tasks.length === 0) {
    return project.status === 'COMPLETED' ? 100 : 0
  }
  const total = tasks.reduce((sum, task) => {
    if (task.status === 'APPROVED') return sum + 100
    return sum + Math.max(0, Math.min(100, task.completionPercentage))
  }, 0)
  return Math.round(total / tasks.length)
}
