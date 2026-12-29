import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { connectSocket } from '../../lib/socket'
import { getProject } from '../../services/projects.service'
import { createTask, listTasks, updateTaskStatus } from '../../services/tasks.service'
import { getErrorMessage } from '../../lib/api'
import { cn, fullName, taskStatusLabel, taskStatusOrder } from '../../lib/utils'
import { Button } from '../../components/ui/button'
import { Badge } from '../../components/ui/badge'
import { TaskCard } from '../../components/tasks/TaskCard'
import { EmptyState, PageLoader } from '../../components/ui/empty-state'
import { Dialog, DialogContent } from '../../components/ui/dialog'
import { Field, Input, Select, Textarea } from '../../components/ui/input'
import type { TaskPriority, TaskStatus } from '../../types'

function dateInput(offsetDays: number): string {
  const date = new Date()
  date.setDate(date.getDate() + offsetDays)
  return date.toISOString().slice(0, 10)
}

export function TaskBoardPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [dragging, setDragging] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState<TaskStatus | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: 'MEDIUM' as TaskPriority,
    dueDate: dateInput(7),
    estimatedEffort: '8',
    assigneeIds: [] as string[],
  })

  const projectQuery = useQuery({ queryKey: ['project', id], queryFn: () => getProject(id), enabled: Boolean(id) })
  const tasksQuery = useQuery({
    queryKey: ['tasks', id],
    queryFn: () => listTasks({ projectId: id }),
    enabled: Boolean(id),
  })

  useEffect(() => {
    if (!id) return
    const socket = connectSocket()
    if (!socket) return

    socket.emit('join:project', id)
    const handleTaskChange = () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', id] })
      queryClient.invalidateQueries({ queryKey: ['project', id] })
    }

    socket.on('task:changed', handleTaskChange)
    return () => {
      socket.emit('leave:project', id)
      socket.off('task:changed', handleTaskChange)
    }
  }, [id, queryClient])

  const statusMutation = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: TaskStatus }) => updateTaskStatus(taskId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', id] })
      queryClient.invalidateQueries({ queryKey: ['project', id] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const createMutation = useMutation({
    mutationFn: () =>
      createTask({
        projectId: id,
        title: form.title,
        description: form.description,
        priority: form.priority,
        dueDate: new Date(form.dueDate).toISOString(),
        estimatedEffort: Number(form.estimatedEffort) || undefined,
        assigneeIds: form.assigneeIds,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', id] })
      queryClient.invalidateQueries({ queryKey: ['project', id] })
      toast.success('Task created')
      setDialogOpen(false)
      setForm({
        title: '',
        description: '',
        priority: 'MEDIUM',
        dueDate: dateInput(7),
        estimatedEffort: '8',
        assigneeIds: [],
      })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  if (projectQuery.isLoading || tasksQuery.isLoading) return <PageLoader />

  const project = projectQuery.data
  const tasks = tasksQuery.data ?? []
  const members = project?.members ?? []

  const toggleAssignee = (userId: string) => {
    setForm((current) => ({
      ...current,
      assigneeIds: current.assigneeIds.includes(userId)
        ? current.assigneeIds.filter((entry) => entry !== userId)
        : [...current.assigneeIds, userId],
    }))
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <button
        type="button"
        onClick={() => navigate(`/projects/${id}`)}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to project
      </button>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-bold tracking-tight">Task board</h2>
            <Badge className="border-primary/20 bg-primary/10 text-primary">{tasks.length} tasks</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {project?.title ?? 'Project'} · drag cards between columns to update status
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <Plus className="h-4 w-4" />
          New task
        </Button>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin">
        {taskStatusOrder.map((status) => {
          const columnTasks = tasks.filter((task) => task.status === status)
          return (
            <div
              key={status}
              onDragOver={(event) => {
                event.preventDefault()
                setDragOver(status)
              }}
              onDragLeave={() => setDragOver((current) => (current === status ? null : current))}
              onDrop={(event) => {
                event.preventDefault()
                setDragOver(null)
                if (dragging) statusMutation.mutate({ taskId: dragging, status })
                setDragging(null)
              }}
              className={cn(
                'w-72 shrink-0 rounded-xl border bg-muted/30 p-3 transition',
                dragOver === status && 'border-primary bg-primary/5 ring-2 ring-primary/20',
              )}
            >
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {taskStatusLabel[status]}
                </span>
                <span className="rounded-full bg-card px-2 py-0.5 text-[11px] font-medium">{columnTasks.length}</span>
              </div>
              <div className="space-y-2">
                {columnTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    draggable
                    onDragStart={() => setDragging(task.id)}
                  />
                ))}
                {columnTasks.length === 0 ? (
                  <p className="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground">
                    Drop tasks here
                  </p>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent title="Create a task" description="Define the work, assign teammates and set a deadline." className="max-w-xl">
          <div className="space-y-4">
            <Field label="Title">
              <Input
                placeholder="e.g. Build checkout page"
                value={form.title}
                onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              />
            </Field>
            <Field label="Description">
              <Textarea
                placeholder="What needs to be done?"
                value={form.description}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Priority">
                <Select
                  value={form.priority}
                  onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value as TaskPriority }))}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </Select>
              </Field>
              <Field label="Due date">
                <Input
                  type="date"
                  value={form.dueDate}
                  onChange={(event) => setForm((current) => ({ ...current, dueDate: event.target.value }))}
                />
              </Field>
              <Field label="Estimated effort (hours)">
                <Input
                  type="number"
                  min={1}
                  value={form.estimatedEffort}
                  onChange={(event) => setForm((current) => ({ ...current, estimatedEffort: event.target.value }))}
                />
              </Field>
            </div>
            <Field label="Assignees" hint="Select the teammates responsible for this task.">
              <div className="grid max-h-40 gap-2 overflow-y-auto rounded-lg border p-2 scrollbar-thin sm:grid-cols-2">
                {members.map((member) => {
                  const selected = form.assigneeIds.includes(member.userId)
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => toggleAssignee(member.userId)}
                      className={cn(
                        'rounded-md border px-2.5 py-1.5 text-left text-xs transition',
                        selected ? 'border-primary bg-primary/5 font-medium text-primary' : 'hover:bg-muted',
                      )}
                    >
                      {member.user ? fullName(member.user) : member.userId}
                    </button>
                  )
                })}
                {members.length === 0 ? <p className="text-xs text-muted-foreground">No project members.</p> : null}
              </div>
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => createMutation.mutate()}
                loading={createMutation.isPending}
                disabled={!form.title.trim() || !form.description.trim()}
              >
                Create task
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {tasks.length === 0 ? (
        <EmptyState
          title="No tasks yet"
          description="Create the first task to start tracking contribution."
          action={<Button onClick={() => setDialogOpen(true)}>Create task</Button>}
        />
      ) : null}
    </div>
  )
}
