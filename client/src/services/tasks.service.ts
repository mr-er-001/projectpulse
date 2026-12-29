import { api, delay, isDemoMode, readDemoUser } from '../lib/api'
import { demoStore, findDemoUser, makeId } from '../lib/mockData'
import type { Task, TaskPriority, TaskStatus } from '../types'

interface TaskListResponse {
  items?: Task[]
  tasks?: Task[]
}

function extractTasks(data: Task[] | TaskListResponse): Task[] {
  if (Array.isArray(data)) return data
  return data.items ?? data.tasks ?? []
}

function hydrate(task: Task): Task {
  return {
    ...task,
    project: task.project ?? demoStore.projects.find((project) => project.id === task.projectId),
    assignments: task.assignments.map((entry) => ({
      ...entry,
      user: findDemoUser(entry.userId) ?? entry.user,
    })),
    submissions: (task.submissions ?? []).map((entry) => ({
      ...entry,
      submittedBy: findDemoUser(entry.submittedById) ?? entry.submittedBy,
    })),
    comments: (task.comments ?? []).map((entry) => ({
      ...entry,
      user: findDemoUser(entry.userId) ?? entry.user,
    })),
  }
}

function currentUserId(): string | null {
  return readDemoUser()?.id ?? null
}

export interface TaskFilters {
  projectId?: string
  assignedToMe?: boolean
  status?: TaskStatus | 'ALL'
  search?: string
}

export async function listTasks(filters: TaskFilters = {}): Promise<Task[]> {
  if (isDemoMode()) {
    await delay(200)
    let tasks = demoStore.tasks.map(hydrate)
    if (filters.projectId) tasks = tasks.filter((task) => task.projectId === filters.projectId)
    if (filters.assignedToMe) {
      const userId = currentUserId()
      tasks = tasks.filter((task) => task.assignments.some((entry) => entry.userId === userId))
    }
    if (filters.status && filters.status !== 'ALL') {
      tasks = tasks.filter((task) => task.status === filters.status)
    }
    if (filters.search) {
      const query = filters.search.toLowerCase()
      tasks = tasks.filter(
        (task) => task.title.toLowerCase().includes(query) || task.description.toLowerCase().includes(query),
      )
    }
    return tasks.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
  }

  const response = await api.get<Task[] | TaskListResponse>('/tasks', {
    params: {
      projectId: filters.projectId,
      assignedToMe: filters.assignedToMe || undefined,
      status: filters.status && filters.status !== 'ALL' ? filters.status : undefined,
      search: filters.search || undefined,
    },
  })
  return extractTasks(response.data)
}

export async function getTask(id: string): Promise<Task> {
  if (isDemoMode()) {
    await delay(160)
    const task = demoStore.tasks.find((entry) => entry.id === id)
    if (!task) throw new Error('Task not found')
    return hydrate(task)
  }
  const response = await api.get<{ task: Task }>(`/tasks/${id}`)
  return response.data.task
}

export interface CreateTaskInput {
  projectId: string
  title: string
  description: string
  priority: TaskPriority
  dueDate: string
  estimatedEffort?: number
  assigneeIds: string[]
}

export async function createTask(input: CreateTaskInput): Promise<Task> {
  if (isDemoMode()) {
    await delay(300)
    const now = new Date().toISOString()
    const task: Task = {
      id: makeId('task'),
      projectId: input.projectId,
      title: input.title,
      description: input.description,
      priority: input.priority,
      status: 'TODO',
      dueDate: new Date(input.dueDate).toISOString(),
      startDate: now,
      completionPercentage: 0,
      estimatedEffort: input.estimatedEffort ?? null,
      actualEffort: null,
      assignments: input.assigneeIds.map((userId) => ({
        id: makeId('asg'),
        taskId: '',
        userId,
        user: findDemoUser(userId),
        assignedAt: now,
      })),
      submissions: [],
      comments: [],
      createdAt: now,
      updatedAt: now,
    }
    task.assignments.forEach((entry) => {
      entry.taskId = task.id
    })
    demoStore.tasks.push(task)
    return hydrate(task)
  }
  const response = await api.post<{ task: Task }>('/tasks', input)
  return response.data.task
}

export async function updateTask(
  id: string,
  input: Partial<
    Pick<
      Task,
      | 'title'
      | 'description'
      | 'priority'
      | 'dueDate'
      | 'estimatedEffort'
      | 'actualEffort'
      | 'completionPercentage'
      | 'status'
    >
  >,
): Promise<Task> {
  if (isDemoMode()) {
    await delay(220)
    const task = demoStore.tasks.find((entry) => entry.id === id)
    if (!task) throw new Error('Task not found')
    Object.assign(task, input, { updatedAt: new Date().toISOString() })
    return hydrate(task)
  }
  const response = await api.patch<{ task: Task }>(`/tasks/${id}`, input)
  return response.data.task
}

export async function updateTaskStatus(id: string, status: TaskStatus): Promise<Task> {
  const completion =
    status === 'APPROVED' ? 100 : status === 'SUBMITTED' ? 90 : status === 'UNDER_REVIEW' ? 95 : undefined
  return updateTask(id, { status, ...(completion !== undefined ? { completionPercentage: completion } : {}) })
}

export async function submitTask(
  id: string,
  input: { notes: string; files?: File[] },
): Promise<Task> {
  if (isDemoMode()) {
    await delay(350)
    const task = demoStore.tasks.find((entry) => entry.id === id)
    if (!task) throw new Error('Task not found')
    const user = readDemoUser()
    if (!user) throw new Error('You must be signed in')
    const now = new Date().toISOString()
    task.submissions = [
      ...(task.submissions ?? []),
      {
        id: makeId('sub'),
        taskId: task.id,
        submittedById: user.id,
        submittedBy: user,
        submissionNotes: input.notes,
        status: 'PENDING',
        reviewedById: null,
        reviewNotes: null,
        reviewedAt: null,
        attachments: (input.files ?? []).map((file) => ({
          id: makeId('att'),
          fileName: file.name,
          originalName: file.name,
          filePath: '',
          mimeType: file.type,
          fileSize: file.size,
          uploadedById: user.id,
          createdAt: now,
        })),
        createdAt: now,
      },
    ]
    task.status = 'SUBMITTED'
    task.completionPercentage = Math.max(task.completionPercentage, 90)
    task.updatedAt = now
    return hydrate(task)
  }

  const formData = new FormData()
  formData.append('submissionNotes', input.notes)
  for (const file of input.files ?? []) {
    formData.append('files', file)
  }
  const response = await api.post<{ task: Task }>(`/tasks/${id}/submissions`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return response.data.task
}

export async function reviewSubmission(
  taskId: string,
  submissionId: string,
  input: { status: 'APPROVED' | 'REVISION_REQUIRED' | 'REJECTED'; reviewNotes: string },
): Promise<Task> {
  if (isDemoMode()) {
    await delay(300)
    const task = demoStore.tasks.find((entry) => entry.id === taskId)
    if (!task) throw new Error('Task not found')
    const user = readDemoUser()
    const target = task.submissions?.find((entry) => entry.id === submissionId)
    if (!target) throw new Error('Submission not found')
    target.status = input.status
    target.reviewNotes = input.reviewNotes
    target.reviewedById = user?.id ?? null
    target.reviewedAt = new Date().toISOString()
    task.status = input.status === 'APPROVED' ? 'APPROVED' : 'REVISION_REQUIRED'
    task.completionPercentage = input.status === 'APPROVED' ? 100 : 75
    task.updatedAt = new Date().toISOString()
    return hydrate(task)
  }
  const response = await api.post<{ task: Task }>(`/tasks/${taskId}/submissions/${submissionId}/review`, input)
  return response.data.task
}

export async function addComment(taskId: string, content: string): Promise<Task> {
  if (isDemoMode()) {
    await delay(180)
    const task = demoStore.tasks.find((entry) => entry.id === taskId)
    if (!task) throw new Error('Task not found')
    const user = readDemoUser()
    if (!user) throw new Error('You must be signed in')
    task.comments = [
      ...(task.comments ?? []),
      {
        id: makeId('cmt'),
        taskId,
        userId: user.id,
        user,
        content,
        isPrivate: false,
        createdAt: new Date().toISOString(),
      },
    ]
    return hydrate(task)
  }
  const response = await api.post<{ task: Task }>(`/tasks/${taskId}/comments`, { content })
  return response.data.task
}

export async function deleteTask(id: string): Promise<void> {
  if (isDemoMode()) {
    await delay(150)
    const index = demoStore.tasks.findIndex((entry) => entry.id === id)
    if (index >= 0) demoStore.tasks.splice(index, 1)
    return
  }
  await api.delete(`/tasks/${id}`)
}
