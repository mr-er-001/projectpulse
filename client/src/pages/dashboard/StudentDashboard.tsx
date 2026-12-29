import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListTodo,
  TrendingUp,
  Trophy,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '../../hooks/useAuth'
import { listProjects } from '../../services/projects.service'
import { listTasks } from '../../services/tasks.service'
import { getMyContributions } from '../../services/contributions.service'
import { fullName, scoreTone, taskStatusLabel } from '../../lib/utils'
import { PageHeader } from '../../components/PageHeader'
import { StatCard } from '../../components/ui/stat-card'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { ProjectCard } from '../../components/projects/ProjectCard'
import { EmptyState, PageLoader } from '../../components/ui/empty-state'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Progress } from '../../components/ui/progress'
import { TaskCard } from '../../components/tasks/TaskCard'
import type { TaskStatus } from '../../types'

const STATUS_COLORS: Record<string, string> = {
  TODO: '#94a3b8',
  IN_PROGRESS: '#3b82f6',
  SUBMITTED: '#8b5cf6',
  UNDER_REVIEW: '#f59e0b',
  REVISION_REQUIRED: '#f97316',
  APPROVED: '#10b981',
}

export function StudentDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const projectsQuery = useQuery({ queryKey: ['projects'], queryFn: () => listProjects() })
  const tasksQuery = useQuery({ queryKey: ['tasks', 'mine'], queryFn: () => listTasks({ assignedToMe: true }) })
  const contributionsQuery = useQuery({ queryKey: ['contributions', 'me'], queryFn: getMyContributions })

  if (projectsQuery.isLoading || tasksQuery.isLoading) return <PageLoader />

  const projects = projectsQuery.data ?? []
  const tasks = tasksQuery.data ?? []
  const contributions = contributionsQuery.data ?? []

  const approved = tasks.filter((task) => task.status === 'APPROVED').length
  const dueSoon = tasks.filter(
    (task) => task.status !== 'APPROVED' && new Date(task.dueDate).getTime() - Date.now() < 7 * 86400000,
  ).length
  const averageContribution =
    contributions.length > 0
      ? Math.round(contributions.reduce((sum, record) => sum + record.totalScore, 0) / contributions.length)
      : 0

  const upcoming = tasks
    .filter((task) => task.status !== 'APPROVED')
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
    .slice(0, 4)

  const statusData = Object.entries(
    tasks.reduce<Record<string, number>>((acc, task) => {
      acc[task.status] = (acc[task.status] ?? 0) + 1
      return acc
    }, {}),
  ).map(([status, count]) => ({
    name: taskStatusLabel[status as TaskStatus],
    value: count,
    color: STATUS_COLORS[status] ?? '#94a3b8',
  }))

  const componentData = contributions.map((record) => {
    const project = projects.find((entry) => entry.id === record.projectId)
    return {
      name: project?.groupName ?? project?.title.split(' ').slice(0, 2).join(' ') ?? 'Project',
      completion: record.completionScore,
      effort: record.effortScore,
      timeliness: record.timelinessScore,
      evidence: record.evidenceScore,
    }
  })

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={`Welcome back, ${user?.firstName ?? 'there'} 👋`}
        // description="Here is a snapshot of your projects, tasks and contribution score."
        actions={
          <Button variant="outline" onClick={() => navigate('/tasks')}>
            View all tasks
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Assigned tasks" value={tasks.length} hint={`${approved} approved`} icon={ListTodo} tone="primary" />
        <StatCard label="Completed" value={approved} hint={`${tasks.length - approved} remaining`} icon={CheckCircle2} tone="success" />
        <StatCard label="Due this week" value={dueSoon} hint="Tasks needing attention" icon={CalendarClock} tone="warning" />
        <StatCard
          label="Contribution"
          value={`${averageContribution}%`}
          hint={`Across ${contributions.length} project(s)`}
          icon={Trophy}
          tone="violet"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Upcoming tasks</CardTitle>
              <p className="text-sm text-muted-foreground">Your next deadlines across all projects.</p>
            </div>
            <Link to="/tasks" className="inline-flex items-center gap-1 text-sm font-medium text-primary">
              All tasks <ArrowRight className="h-4 w-4" />
            </Link>
          </CardHeader>
          <CardContent>
            {upcoming.length === 0 ? (
              <EmptyState title="No open tasks" description="Everything assigned to you is complete." icon={<CheckCircle2 className="h-6 w-6" />} />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {upcoming.map((task) => (
                  <TaskCard key={task.id} task={task} showStatus />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Task status</CardTitle>
            <p className="text-sm text-muted-foreground">Distribution of your assigned work.</p>
          </CardHeader>
          <CardContent>
            {statusData.length === 0 ? (
              <EmptyState title="No tasks yet" className="border-0" />
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={3}>
                      {statusData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              {statusData.map((entry) => (
                <span key={entry.name} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                  {entry.name} ({entry.value})
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Contribution breakdown</CardTitle>
          <p className="text-sm text-muted-foreground">
            Weighted score: completion 40%, effort 20%, timeliness 15%, evidence 15%, peer 10%.
          </p>
        </CardHeader>
        <CardContent>
          {componentData.length === 0 ? (
            <EmptyState title="No contribution data" description="Scores appear once your project has activity." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={componentData} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: 'hsl(var(--border))',
                      backgroundColor: 'hsl(var(--popover))',
                      color: 'hsl(var(--popover-foreground))',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="completion" name="Completion" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="effort" name="Effort" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="timeliness" name="Timeliness" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="evidence" name="Evidence" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-semibold">Your projects</h3>
            <Link to="/projects" className="text-sm font-medium text-primary">
              Browse all
            </Link>
          </div>
          {projects.length === 0 ? (
            <EmptyState title="No projects yet" description="Ask your supervisor or team leader for an invitation." icon={<FolderKanban className="h-6 w-6" />} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {projects.slice(0, 4).map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>My contribution scores</CardTitle>
            <p className="text-sm text-muted-foreground">Provisional scores update as tasks are reviewed.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {contributions.length === 0 ? (
              <EmptyState title="No scores yet" className="border-0" />
            ) : (
              contributions.map((record) => {
                const project = projects.find((entry) => entry.id === record.projectId)
                return (
                  <div key={record.id}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="truncate font-medium">{project?.title ?? 'Project'}</span>
                      <span className={`font-semibold ${scoreTone(record.totalScore)}`}>
                        {record.totalScore.toFixed(1)}%
                      </span>
                    </div>
                    <Progress
                      value={record.totalScore}
                      className="mt-1.5"
                      barClassName={record.totalScore >= 85 ? 'bg-emerald-500' : record.totalScore >= 60 ? 'bg-primary' : 'bg-amber-500'}
                    />
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                      {record.isProvisional ? <Badge className="border-amber-200 bg-amber-50 text-amber-700">Provisional</Badge> : <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">Final</Badge>}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Updated {new Date(record.calculatedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {contributions.slice(0, 3).map((record) => {
          const project = projects.find((entry) => entry.id === record.projectId)
          return (
            <Card key={record.id} className="bg-gradient-to-br from-card to-primary/5">
              <CardContent className="pt-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{project?.groupName ?? 'Team'}</p>
                <p className="mt-1 text-sm font-medium">{project?.title}</p>
                <div className="mt-3 flex items-end justify-between">
                  <span className={`text-3xl font-bold ${scoreTone(record.totalScore)}`}>
                    {record.totalScore.toFixed(0)}
                    <span className="text-base font-medium text-muted-foreground">/100</span>
                  </span>
                  <TrendingUp className={`h-5 w-5 ${scoreTone(record.totalScore)}`} />
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Peer {record.peerEvaluationScore.toFixed(0)} · Evidence {record.evidenceScore.toFixed(0)}
                </p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Signed in as {user ? fullName(user) : 'student'} · scores are visible only to you, your team and supervisors.
      </p>
    </div>
  )
}
