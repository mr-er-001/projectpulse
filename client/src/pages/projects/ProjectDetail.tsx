import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Crown,
  FolderKanban,
  MessageSquare,
  RefreshCw,
  Settings2,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { getProject, projectProgress } from '../../services/projects.service'
import { adjustContribution, listContributions, recalculateContributions } from '../../services/contributions.service'
import { useAuth } from '../../hooks/useAuth'
import {
  cn,
  daysUntil,
  formatDate,
  fullName,
  projectStatusLabel,
  projectStatusStyles,
  scoreTone,
  taskStatusLabel,
  taskStatusOrder,
} from '../../lib/utils'
import { getErrorMessage } from '../../lib/api'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Badge } from '../../components/ui/badge'
import { Progress } from '../../components/ui/progress'
import { Avatar } from '../../components/ui/avatar'
import { TaskCard } from '../../components/tasks/TaskCard'
import { EmptyState, PageLoader } from '../../components/ui/empty-state'
import { Dialog, DialogContent } from '../../components/ui/dialog'
import { Field, Input, Select, Textarea } from '../../components/ui/input'
import type { ContributionRecord } from '../../types'

const tabs = ['overview', 'tasks', 'contributions', 'members'] as const
type Tab = (typeof tabs)[number]

export function ProjectDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<Tab>('overview')
  const [adjusting, setAdjusting] = useState<ContributionRecord | null>(null)
  const [adjustForm, setAdjustForm] = useState({ component: 'total', score: '', reason: '' })

  const projectQuery = useQuery({ queryKey: ['project', id], queryFn: () => getProject(id), enabled: Boolean(id) })
  const contributionsQuery = useQuery({
    queryKey: ['contributions', id],
    queryFn: () => listContributions(id),
    enabled: Boolean(id),
  })

  const recalcMutation = useMutation({
    mutationFn: () => recalculateContributions(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contributions', id] })
      queryClient.invalidateQueries({ queryKey: ['project', id] })
      toast.success('Contribution scores recalculated')
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const adjustMutation = useMutation({
    mutationFn: () =>
      adjustContribution(adjusting?.id ?? '', {
        reason: adjustForm.reason,
        newScore: Number(adjustForm.score),
        component: adjustForm.component === 'total' ? undefined : (adjustForm.component as 'completion'),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contributions', id] })
      queryClient.invalidateQueries({ queryKey: ['project', id] })
      toast.success('Score adjusted')
      setAdjusting(null)
      setAdjustForm({ component: 'total', score: '', reason: '' })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  if (projectQuery.isLoading) return <PageLoader />
  if (projectQuery.error || !projectQuery.data) {
    return (
      <EmptyState
        title="Project not found"
        description="It may have been archived or you may not have access."
        action={
          <Button variant="outline" onClick={() => navigate('/projects')}>
            Back to projects
          </Button>
        }
      />
    )
  }

  const project = projectQuery.data
  const contributions = contributionsQuery.data ?? project.contributionRecords ?? []
  const tasks = project.tasks ?? []
  const progress = projectProgress(project)
  const approved = tasks.filter((task) => task.status === 'APPROVED').length
  const avgContribution =
    contributions.length > 0 ? contributions.reduce((sum, record) => sum + record.totalScore, 0) / contributions.length : 0
  const isLeader = project.members.some((member) => member.userId === user?.id && member.isLeader)
  const canManage = user?.role === 'ADMIN' || user?.role === 'TEACHER' || isLeader
  const days = daysUntil(project.deadline)

  const openAdjust = (record: ContributionRecord) => {
    setAdjusting(record)
    setAdjustForm({ component: 'total', score: String(record.totalScore), reason: '' })
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <button
        type="button"
        onClick={() => navigate('/projects')}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to projects
      </button>

      <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-indigo-500/10 via-card to-violet-500/10 p-6">
        <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/10 blur-2xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className={projectStatusStyles[project.status]}>{projectStatusLabel[project.status]}</Badge>
              {project.groupName ? <Badge className="border-slate-200 bg-card text-muted-foreground">{project.groupName}</Badge> : null}
              {days < 0 && project.status !== 'COMPLETED' ? (
                <Badge className="border-red-200 bg-red-50 text-red-700">Overdue</Badge>
              ) : null}
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{project.title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{project.description}</p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" />
                {formatDate(project.startDate)} → {formatDate(project.deadline)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FolderKanban className="h-3.5 w-3.5" />
                {project.course?.code ?? 'Course'} · {project.academicSession?.name ?? 'Session'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" />
                {project.members.length} members
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => navigate(`/projects/${project.id}/tasks`)}>
              <ClipboardList className="h-4 w-4" />
              Task board
            </Button>
            <Button variant="outline" onClick={() => navigate(`/peer-evaluations?project=${project.id}`)}>
              <MessageSquare className="h-4 w-4" />
              Peer review
            </Button>
            {canManage ? (
              <Button onClick={() => recalcMutation.mutate()} loading={recalcMutation.isPending}>
                <RefreshCw className="h-4 w-4" />
                Recalculate
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Progress</p>
          <div className="mt-2 flex items-end justify-between">
            <p className="text-2xl font-bold">{progress}%</p>
            <span className="text-xs text-muted-foreground">
              {days >= 0 ? `${days} days left` : `${Math.abs(days)} days overdue`}
            </span>
          </div>
          <Progress value={progress} className="mt-3" />
        </Card>
        <Card className="p-5">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Tasks approved</p>
          <p className="mt-2 text-2xl font-bold">
            {approved}
            <span className="text-base font-medium text-muted-foreground">/{tasks.length}</span>
          </p>
          <p className="mt-3 text-xs text-muted-foreground">{tasks.length - approved} open tasks</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Average contribution</p>
          <p className={cn('mt-2 text-2xl font-bold', scoreTone(avgContribution))}>{avgContribution.toFixed(1)}%</p>
          <p className="mt-3 text-xs text-muted-foreground">Across {contributions.length} members</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Supervisor</p>
          <div className="mt-2 flex items-center gap-2">
            {project.supervisor ? (
              <>
                <Avatar firstName={project.supervisor.firstName} lastName={project.supervisor.lastName} size="sm" />
                <span className="text-sm font-medium">{fullName(project.supervisor)}</span>
              </>
            ) : (
              <span className="text-sm text-muted-foreground">Not assigned</span>
            )}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{project.supervisor?.email ?? '—'}</p>
        </Card>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-xl border bg-card p-1">
        {tabs.map((entry) => (
          <button
            key={entry}
            type="button"
            onClick={() => setTab(entry)}
            className={cn(
              'flex-1 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium capitalize transition',
              tab === entry ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted',
            )}
          >
            {entry}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <Card>
            <CardHeader>
              <CardTitle>Project brief</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p className="leading-relaxed text-muted-foreground">{project.description}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Course', project.course ? `${project.course.code} · ${project.course.name}` : '—'],
                  ['Academic session', project.academicSession?.name ?? '—'],
                  ['Group', project.groupName ?? '—'],
                  ['Timeline', `${formatDate(project.startDate)} → ${formatDate(project.deadline)}`],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border p-3">
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
                    <p className="mt-1 font-medium">{value}</p>
                  </div>
                ))}
              </div>
              {canManage ? (
                <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-primary">
                  <Settings2 className="h-4 w-4" />
                  You have management access to this project.
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Upcoming work</CardTitle>
              <button
                type="button"
                onClick={() => setTab('tasks')}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary"
              >
                All tasks <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </CardHeader>
            <CardContent className="space-y-2">
              {tasks
                .filter((task) => task.status !== 'APPROVED')
                .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
                .slice(0, 5)
                .map((task) => (
                  <Link
                    key={task.id}
                    to={`/tasks/${task.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm transition hover:border-primary/30 hover:bg-muted/40"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{task.title}</span>
                      <span className="block text-xs text-muted-foreground">Due {formatDate(task.dueDate)}</span>
                    </span>
                    <Badge className="border-slate-200 bg-slate-50 text-slate-600">
                      {taskStatusLabel[task.status]}
                    </Badge>
                  </Link>
                ))}
              {tasks.filter((task) => task.status !== 'APPROVED').length === 0 ? (
                <EmptyState title="No open tasks" icon={<CheckCircle2 className="h-6 w-6" />} className="border-0" />
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === 'tasks' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">{tasks.length} tasks in this project</p>
            <Button variant="outline" onClick={() => navigate(`/projects/${project.id}/tasks`)}>
              Open board <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-3 scrollbar-thin">
            {taskStatusOrder.map((status) => {
              const columnTasks = tasks.filter((task) => task.status === status)
              return (
                <div key={status} className="w-72 shrink-0 rounded-xl border bg-muted/30 p-3">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {taskStatusLabel[status]}
                    </span>
                    <span className="rounded-full bg-card px-2 py-0.5 text-[11px] font-medium">{columnTasks.length}</span>
                  </div>
                  <div className="space-y-2">
                    {columnTasks.map((task) => (
                      <TaskCard key={task.id} task={task} />
                    ))}
                    {columnTasks.length === 0 ? (
                      <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                        No tasks
                      </p>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : null}

      {tab === 'contributions' ? (
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Contribution scores</CardTitle>
              <p className="text-sm text-muted-foreground">
                Completion 40% · Effort 20% · Timeliness 15% · Evidence 15% · Peer 10%
              </p>
            </div>
            {canManage ? (
              <Button variant="outline" size="sm" onClick={() => recalcMutation.mutate()} loading={recalcMutation.isPending}>
                <RefreshCw className="h-4 w-4" />
                Recalculate
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            {contributions.length === 0 ? (
              <EmptyState
                title="No contribution records"
                description="Scores appear after tasks and reviews are recorded."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="pb-2 font-medium">Member</th>
                      <th className="pb-2 font-medium">Completion</th>
                      <th className="pb-2 font-medium">Effort</th>
                      <th className="pb-2 font-medium">Timeliness</th>
                      <th className="pb-2 font-medium">Evidence</th>
                      <th className="pb-2 font-medium">Peer</th>
                      <th className="pb-2 font-medium">Total</th>
                      {canManage ? <th className="pb-2 font-medium">Action</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {contributions.map((record) => (
                      <tr key={record.id} className="border-b last:border-0">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2">
                            <Avatar firstName={record.user?.firstName} lastName={record.user?.lastName} size="sm" />
                            <div>
                              <p className="font-medium">{record.user ? fullName(record.user) : 'Member'}</p>
                              <p className="text-xs text-muted-foreground">
                                {record.isProvisional ? 'Provisional' : 'Final'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-3 tabular-nums">{record.completionScore.toFixed(0)}</td>
                        <td className="py-3 pr-3 tabular-nums">{record.effortScore.toFixed(0)}</td>
                        <td className="py-3 pr-3 tabular-nums">{record.timelinessScore.toFixed(0)}</td>
                        <td className="py-3 pr-3 tabular-nums">{record.evidenceScore.toFixed(0)}</td>
                        <td className="py-3 pr-3 tabular-nums">{record.peerEvaluationScore.toFixed(0)}</td>
                        <td className={cn('py-3 pr-3 text-base font-bold tabular-nums', scoreTone(record.totalScore))}>
                          {record.totalScore.toFixed(1)}
                        </td>
                        {canManage ? (
                          <td className="py-3">
                            <Button variant="ghost" size="sm" onClick={() => openAdjust(record)}>
                              Adjust
                            </Button>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {tab === 'members' ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {project.members.map((member) => {
            const record = contributions.find((entry) => entry.userId === member.userId)
            return (
              <Card key={member.id} className="p-5">
                <div className="flex items-start gap-3">
                  <Avatar firstName={member.user?.firstName} lastName={member.user?.lastName} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate font-semibold">{member.user ? fullName(member.user) : 'Member'}</p>
                      {member.isLeader ? <Crown className="h-3.5 w-3.5 text-amber-500" /> : null}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{member.user?.email}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <Badge className="border-slate-200 bg-slate-50 text-slate-600">
                        {member.isLeader ? 'Group leader' : 'Member'}
                      </Badge>
                      {record ? <Badge className="border-primary/20 bg-primary/10 text-primary">{record.totalScore.toFixed(0)}%</Badge> : null}
                    </div>
                  </div>
                </div>
                {record ? (
                  <div className="mt-4 space-y-2">
                    {[
                      ['Completion', record.completionScore],
                      ['Effort', record.effortScore],
                      ['Timeliness', record.timelinessScore],
                    ].map(([label, value]) => (
                      <div key={String(label)}>
                        <div className="flex justify-between text-[11px] text-muted-foreground">
                          <span>{label}</span>
                          <span>{Number(value).toFixed(0)}</span>
                        </div>
                        <Progress value={Number(value)} className="mt-1 h-1.5" />
                      </div>
                    ))}
                  </div>
                ) : null}
              </Card>
            )
          })}
        </div>
      ) : null}

      <Dialog open={Boolean(adjusting)} onOpenChange={(open) => !open && setAdjusting(null)}>
        <DialogContent
          title="Adjust contribution score"
          description={adjusting?.user ? `Override the score for ${fullName(adjusting.user)} with a documented reason.` : undefined}
        >
          <div className="space-y-4">
            <Field label="Component">
              <Select
                value={adjustForm.component}
                onChange={(event) => setAdjustForm((current) => ({ ...current, component: event.target.value }))}
              >
                <option value="total">Total score</option>
                <option value="completion">Completion</option>
                <option value="effort">Effort</option>
                <option value="timeliness">Timeliness</option>
                <option value="evidence">Evidence</option>
                <option value="peer">Peer evaluation</option>
              </Select>
            </Field>
            <Field label="New score (0–100)">
              <Input
                type="number"
                min={0}
                max={100}
                value={adjustForm.score}
                onChange={(event) => setAdjustForm((current) => ({ ...current, score: event.target.value }))}
              />
            </Field>
            <Field label="Reason" hint="Required for the audit trail.">
              <Textarea
                placeholder="Explain why this adjustment is necessary…"
                value={adjustForm.reason}
                onChange={(event) => setAdjustForm((current) => ({ ...current, reason: event.target.value }))}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAdjusting(null)}>
                Cancel
              </Button>
              <Button
                onClick={() => adjustMutation.mutate()}
                loading={adjustMutation.isPending}
                disabled={!adjustForm.reason.trim() || adjustForm.score === ''}
              >
                Save adjustment
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
