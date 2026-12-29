import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Clock, ListTodo, Search, Send } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { listTasks } from '../../services/tasks.service'
import { listProjects } from '../../services/projects.service'
import { cn, isOverdue, taskStatusLabel } from '../../lib/utils'
import { PageHeader } from '../../components/PageHeader'
import { StatCard } from '../../components/ui/stat-card'
import { Input } from '../../components/ui/input'
import { TaskCard } from '../../components/tasks/TaskCard'
import { EmptyState, PageLoader } from '../../components/ui/empty-state'
import type { TaskStatus } from '../../types'

const statusFilters: Array<TaskStatus | 'ALL' | 'OVERDUE'> = [
  'ALL',
  'TODO',
  'IN_PROGRESS',
  'SUBMITTED',
  'UNDER_REVIEW',
  'REVISION_REQUIRED',
  'APPROVED',
  'OVERDUE',
]

export function MyTasksPage() {
  const { user } = useAuth()
  const [status, setStatus] = useState<TaskStatus | 'ALL' | 'OVERDUE'>('ALL')
  const [search, setSearch] = useState('')

  const projectsQuery = useQuery({ queryKey: ['projects'], queryFn: () => listProjects() })
  const tasksQuery = useQuery({ queryKey: ['tasks', 'all'], queryFn: () => listTasks() })

  const visibleTasks = useMemo(() => {
    const allTasks = tasksQuery.data ?? []
    const projects = projectsQuery.data ?? []
    const projectIds = new Set(projects.map((project) => project.id))
    const projectsById = new Map(projects.map((project) => [project.id, project]))

    let tasks = allTasks.map((task) => ({
      ...task,
      project: task.project ?? projectsById.get(task.projectId) ?? undefined,
    }))

    if (user?.role === 'STUDENT') {
      tasks = tasks.filter((task) => task.assignments.some((assignment) => assignment.userId === user.id))
    } else if (user?.role === 'TEACHER') {
      tasks = tasks.filter((task) => projectIds.has(task.projectId))
    }

    if (status === 'OVERDUE') tasks = tasks.filter((task) => isOverdue(task))
    else if (status !== 'ALL') tasks = tasks.filter((task) => task.status === status)

    if (search.trim()) {
      const query = search.trim().toLowerCase()
      tasks = tasks.filter(
        (task) =>
          task.title.toLowerCase().includes(query) ||
          task.description.toLowerCase().includes(query) ||
          task.project?.title.toLowerCase().includes(query),
      )
    }

    return tasks.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
  }, [tasksQuery.data, projectsQuery.data, user, status, search])

  if (tasksQuery.isLoading || projectsQuery.isLoading) return <PageLoader />

  const allTasks = tasksQuery.data ?? []
  const projects = projectsQuery.data ?? []
  const projectIds = new Set(projects.map((project) => project.id))
  const scope =
    user?.role === 'STUDENT'
      ? allTasks.filter((task) => task.assignments.some((assignment) => assignment.userId === user.id))
      : user?.role === 'TEACHER'
        ? allTasks.filter((task) => projectIds.has(task.projectId))
        : allTasks

  const overdue = scope.filter((task) => isOverdue(task)).length
  const submitted = scope.filter((task) => task.status === 'SUBMITTED' || task.status === 'UNDER_REVIEW').length
  const approved = scope.filter((task) => task.status === 'APPROVED').length

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title={user?.role === 'STUDENT' ? 'My tasks' : 'Project tasks'}
        // description={
        //   user?.role === 'STUDENT'
        //     ? 'Everything assigned to you, ordered by deadline.'
        //     : 'Tasks across the projects you supervise.'
        // }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total tasks" value={scope.length} icon={ListTodo} tone="primary" />
        <StatCard label="In review" value={submitted} icon={Send} tone="warning" />
        <StatCard label="Completed" value={approved} icon={CheckCircle2} tone="success" />
        <StatCard label="Overdue" value={overdue} icon={Clock} tone="danger" />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search tasks…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {statusFilters.map((entry) => (
            <button
              key={entry}
              type="button"
              onClick={() => setStatus(entry)}
              className={cn(
                'rounded-full border px-3 py-1.5 text-xs font-medium transition',
                status === entry
                  ? entry === 'OVERDUE'
                    ? 'border-destructive bg-destructive text-white'
                    : 'border-primary bg-primary text-primary-foreground'
                  : 'bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground',
              )}
            >
              {entry === 'ALL' ? 'All' : entry === 'OVERDUE' ? 'Overdue' : taskStatusLabel[entry]}
            </button>
          ))}
        </div>
      </div>

      {visibleTasks.length === 0 ? (
        <EmptyState
          title="No tasks match"
          description={scope.length === 0 ? 'There are no tasks in this workspace yet.' : 'Try another status or search term.'}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visibleTasks.map((task) => (
            <TaskCard key={task.id} task={task} showStatus />
          ))}
        </div>
      )}
    </div>
  )
}
