import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  ClipboardCheck,
  FolderKanban,
  GraduationCap,
  Star,
  Users,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '../../hooks/useAuth'
import { listProjects, projectProgress } from '../../services/projects.service'
import { listTasks } from '../../services/tasks.service'
import { projectStatusLabel, projectStatusStyles, scoreTone } from '../../lib/utils'
import { PageHeader } from '../../components/PageHeader'
import { StatCard } from '../../components/ui/stat-card'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { TaskCard } from '../../components/tasks/TaskCard'
import { EmptyState, PageLoader } from '../../components/ui/empty-state'
import { Button } from '../../components/ui/button'
import { Badge } from '../../components/ui/badge'
import { Progress } from '../../components/ui/progress'
import type { ContributionRecord } from '../../types'

const BAR_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6']

export function TeacherDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const projectsQuery = useQuery({ queryKey: ['projects'], queryFn: () => listProjects() })
  const tasksQuery = useQuery({ queryKey: ['tasks', 'all'], queryFn: () => listTasks() })

  if (projectsQuery.isLoading || tasksQuery.isLoading) return <PageLoader />

  const projects = projectsQuery.data ?? []
  const tasks = tasksQuery.data ?? []
  const projectIds = new Set(projects.map((project) => project.id))
  const supervisorTasks = tasks.filter((task) => projectIds.has(task.projectId))

  const contributions = projects.flatMap((project) => project.contributionRecords ?? []) as ContributionRecord[]

  const studentIds = new Set(projects.flatMap((project) => project.members.map((member) => member.userId)))
  const pendingReviews = supervisorTasks.filter(
    (task) => task.status === 'SUBMITTED' || task.status === 'UNDER_REVIEW',
  )
  const average =
    contributions.length > 0
      ? contributions.reduce((sum, record) => sum + record.totalScore, 0) / contributions.length
      : 0

  const chartData = projects.map((project, index) => {
    const records = project.contributionRecords ?? []
    const averageScore =
      records.length > 0 ? records.reduce((sum, record) => sum + record.totalScore, 0) / records.length : 0
    return {
      name: project.groupName ?? project.title.split(' ').slice(0, 2).join(' '),
      score: Math.round(averageScore * 10) / 10,
      color: BAR_COLORS[index % BAR_COLORS.length],
    }
  })

  const topContributors = [...contributions].sort((a, b) => b.totalScore - a.totalScore).slice(0, 5)

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={`Supervisor overview`}
        description={`Welcome, ${user?.firstName ?? 'teacher'}. Review progress and support your teams.`}
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/projects')}>
              <FolderKanban className="h-4 w-4" />
              Projects
            </Button>
            <Button onClick={() => navigate('/reports')}>
              <BarChart3 className="h-4 w-4" />
              Reports
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Supervised projects" value={projects.length} hint="Across all courses" icon={FolderKanban} tone="primary" />
        <StatCard label="Students" value={studentIds.size} hint="In your project groups" icon={Users} tone="info" />
        <StatCard
          label="Pending reviews"
          value={pendingReviews.length}
          hint="Submissions awaiting feedback"
          icon={ClipboardCheck}
          tone={pendingReviews.length > 0 ? 'warning' : 'success'}
        />
        <StatCard
          label="Average contribution"
          value={`${average.toFixed(1)}%`}
          hint="Current provisional scores"
          icon={Star}
          tone="violet"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Average contribution by project</CardTitle>
            <p className="text-sm text-muted-foreground">Compare team performance at a glance.</p>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <EmptyState title="No project data" />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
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
                    <Bar dataKey="score" name="Average score" radius={[6, 6, 0, 0]}>
                      {chartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top contributors</CardTitle>
            <p className="text-sm text-muted-foreground">Highest current contribution scores.</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {topContributors.length === 0 ? (
              <EmptyState title="No scores yet" className="border-0" />
            ) : (
              topContributors.map((record, index) => (
                <div key={record.id} className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {record.user ? `${record.user.firstName} ${record.user.lastName}` : 'Student'}
                    </p>
                    <Progress value={record.totalScore} className="mt-1 h-1.5" />
                  </div>
                  <span className={`text-sm font-semibold ${scoreTone(record.totalScore)}`}>
                    {record.totalScore.toFixed(0)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Awaiting your review</CardTitle>
              <p className="text-sm text-muted-foreground">Approve, request revisions or reject submissions.</p>
            </div>
            <Badge className="border-amber-200 bg-amber-50 text-amber-700">{pendingReviews.length}</Badge>
          </CardHeader>
          <CardContent>
            {pendingReviews.length === 0 ? (
              <EmptyState title="Nothing to review" description="You are up to date." icon={<ClipboardCheck className="h-6 w-6" />} />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {pendingReviews.slice(0, 4).map((task) => (
                  <TaskCard key={task.id} task={task} showStatus />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Your projects</CardTitle>
              <p className="text-sm text-muted-foreground">Progress across active teams.</p>
            </div>
            <Link to="/projects" className="inline-flex items-center gap-1 text-sm font-medium text-primary">
              All <ArrowRight className="h-4 w-4" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {projects.length === 0 ? (
              <EmptyState title="No projects assigned" />
            ) : (
              projects.map((project) => {
                const progress = projectProgress(project)
                return (
                  <Link
                    key={project.id}
                    to={`/projects/${project.id}`}
                    className="flex items-center gap-3 rounded-lg border p-3 transition hover:border-primary/30 hover:bg-muted/40"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <GraduationCap className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium">{project.title}</p>
                        <Badge className={projectStatusStyles[project.status]}>{projectStatusLabel[project.status]}</Badge>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <Progress value={progress} className="h-1.5 flex-1" />
                        <span className="text-[11px] text-muted-foreground">{progress}%</span>
                      </div>
                    </div>
                  </Link>
                )
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
