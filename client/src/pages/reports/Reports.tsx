import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Download, FolderKanban, PieChart as PieIcon, Printer, TrendingUp, Users } from 'lucide-react'
import { toast } from 'sonner'
import { listProjects, projectProgress } from '../../services/projects.service'
import { listContributions } from '../../services/contributions.service'
import { listTasks } from '../../services/tasks.service'
import { PageHeader } from '../../components/PageHeader'
import { StatCard } from '../../components/ui/stat-card'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Badge } from '../../components/ui/badge'
import { Progress } from '../../components/ui/progress'
import { Select } from '../../components/ui/input'
import { EmptyState, PageLoader } from '../../components/ui/empty-state'
import {
  cn,
  downloadFile,
  formatDate,
  fullName,
  isOverdue,
  projectStatusLabel,
  projectStatusStyles,
  scoreTone,
  taskStatusLabel,
  toCsv,
} from '../../lib/utils'
import type { TaskStatus } from '../../types'

const statusColors: Record<TaskStatus, string> = {
  TODO: '#94a3b8',
  IN_PROGRESS: '#3b82f6',
  SUBMITTED: '#8b5cf6',
  UNDER_REVIEW: '#f59e0b',
  REVISION_REQUIRED: '#f97316',
  APPROVED: '#10b981',
}

export function ReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [selectedId, setSelectedId] = useState(searchParams.get('projectId') || '')

  const projectsQuery = useQuery({ queryKey: ['projects'], queryFn: () => listProjects() })
  const tasksQuery = useQuery({ queryKey: ['tasks', 'all'], queryFn: () => listTasks() })
  const projects = projectsQuery.data ?? []

  // Default to AI Study Assistant (project_3) if not explicitly chosen, else projects[0]
  const defaultProject =
    projects.find((entry) => entry.id === 'project_3' || entry.title.toLowerCase().includes('study')) ??
    projects[0]
  const projectId = selectedId || defaultProject?.id || ''

  const handleProjectChange = (id: string) => {
    setSelectedId(id)
    setSearchParams({ projectId: id })
  }

  const contributionsQuery = useQuery({
    queryKey: ['contributions', projectId],
    queryFn: () => listContributions(projectId),
    enabled: Boolean(projectId),
  })

  const project = projects.find((entry) => entry.id === projectId)
  const tasks = (tasksQuery.data ?? []).filter((task) => task.projectId === projectId)
  const contributions = contributionsQuery.data ?? []

  // Ensure contributions are sorted descending by total score (Hira Malik: 93.1, Ali Hassan: 84.4, Bilal Raza: 78.4)
  const sortedContributions = useMemo(() => {
    return [...contributions].sort((a, b) => b.totalScore - a.totalScore)
  }, [contributions])

  const statusData = useMemo(() => {
    const counts = new Map<TaskStatus, number>()
    for (const task of tasks) counts.set(task.status, (counts.get(task.status) ?? 0) + 1)
    return Array.from(counts.entries()).map(([status, value]) => ({
      name: taskStatusLabel[status],
      status,
      value,
    }))
  }, [tasks])

  const contributionData = contributions.map((record) => ({
    name: record.user ? fullName(record.user).split(' ')[0] : 'Member',
    fullName: record.user ? fullName(record.user) : 'Member',
    completion: record.completionScore,
    effort: record.effortScore,
    timeliness: record.timelinessScore,
    evidence: record.evidenceScore,
    peer: record.peerEvaluationScore,
    total: record.totalScore,
  }))

  const averageComponents = contributions.length
    ? [
        {
          component: 'Completion',
          value: contributions.reduce((sum, record) => sum + record.completionScore, 0) / contributions.length,
        },
        {
          component: 'Effort',
          value: contributions.reduce((sum, record) => sum + record.effortScore, 0) / contributions.length,
        },
        {
          component: 'Timeliness',
          value: contributions.reduce((sum, record) => sum + record.timelinessScore, 0) / contributions.length,
        },
        {
          component: 'Evidence',
          value: contributions.reduce((sum, record) => sum + record.evidenceScore, 0) / contributions.length,
        },
        {
          component: 'Peer',
          value: contributions.reduce((sum, record) => sum + record.peerEvaluationScore, 0) / contributions.length,
        },
      ]
    : []

  const averageContribution = contributions.length
    ? contributions.reduce((sum, record) => sum + record.totalScore, 0) / contributions.length
    : 0
  const approved = tasks.filter((task) => task.status === 'APPROVED').length
  const overdue = tasks.filter((task) => isOverdue(task)).length

  const exportCsv = () => {
    if (!contributions.length) {
      toast.error('Nothing to export yet')
      return
    }
    const rows = sortedContributions.map((record) => ({
      member: record.user ? fullName(record.user) : record.userId,
      completion: record.completionScore,
      effort: record.effortScore,
      timeliness: record.timelinessScore,
      evidence: record.evidenceScore,
      peer: record.peerEvaluationScore,
      total: record.totalScore,
      provisional: record.isProvisional ? 'yes' : 'no',
      calculatedAt: record.calculatedAt,
    }))
    downloadFile(toCsv(rows), `contribution-report-${projectId}.csv`, 'text/csv')
    toast.success('Contribution report exported')
  }

  if (projectsQuery.isLoading || tasksQuery.isLoading) return <PageLoader />

  if (projects.length === 0) {
    return (
      <EmptyState
        title="No projects to report on"
        description="Reports appear once projects are assigned to you."
        icon={<FolderKanban className="h-6 w-6" />}
      />
    )
  }

  return (
    <div className="reports-container space-y-5 animate-fade-in print:space-y-4">
      <div className="hidden print:block border-b border-slate-200 pb-4 mb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shrink-0">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 leading-tight">
                ProjectPulse — Project Analytics & Contribution Report
              </h1>
              <p className="text-[7.5pt] text-slate-500">
                Punjab Tianjin University of Technology (PTUT) • Department of Computer Science
              </p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[7pt] uppercase tracking-wider text-slate-500 font-semibold block">Date Generated</span>
            <span className="text-xs font-bold text-slate-800">
              {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
          </div>
        </div>

        {/* Active Project Metadata Bar */}
        <div className="mt-3 grid grid-cols-5 gap-2 rounded-lg bg-slate-50 border border-slate-200 p-2 text-xs">
          <div>
            <span className="text-[7pt] uppercase tracking-wider text-slate-500 font-semibold block">Project</span>
            <strong className="text-slate-900 text-[8pt] block truncate">{project?.title ?? 'AI Study Assistant'}</strong>
          </div>
          <div>
            <span className="text-[7pt] uppercase tracking-wider text-slate-500 font-semibold block">Project Code</span>
            <strong className="text-slate-900 text-[8pt] block">{project?.course?.code ?? 'SE-410'}</strong>
          </div>
          <div>
            <span className="text-[7pt] uppercase tracking-wider text-slate-500 font-semibold block">Status</span>
            <span className="inline-block px-1.5 py-0.5 rounded text-[7pt] font-semibold bg-amber-100 text-amber-800 border border-amber-300">
              {project ? projectStatusLabel[project.status] : 'Under review'}
            </span>
          </div>
          <div>
            <span className="text-[7pt] uppercase tracking-wider text-slate-500 font-semibold block">Team</span>
            <strong className="text-slate-900 text-[8pt] block">{project?.groupName ?? 'Team Synapse'}</strong>
          </div>
          <div>
            <span className="text-[7pt] uppercase tracking-wider text-slate-500 font-semibold block">Deadline & Team</span>
            <span className="text-slate-900 text-[7.5pt] block">
              {project ? formatDate(project.deadline) : '26 Nov 2026'} · {project?.members?.length ?? 3} team members
            </span>
          </div>
        </div>
      </div>

      <div className="no-print">
        <PageHeader
          title="Reports & analytics"
          description="Contribution breakdowns, task distribution and project health."
          actions={
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <div className="w-full sm:w-64">
                <Select value={projectId} onChange={(event) => handleProjectChange(event.target.value)}>
                  {projects.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.title}
                    </option>
                  ))}
                </Select>
              </div>
              <Button variant="outline" onClick={exportCsv}>
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Print / PDF
              </Button>
            </div>
          }
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 print:grid-cols-4 print:gap-3">
        <StatCard label="Project progress" value={`${project ? projectProgress(project) : 0}%`} icon={TrendingUp} tone="primary" />
        <StatCard label="Tasks approved" value={`${approved}/${tasks.length}`} icon={PieIcon} tone="success" />
        <StatCard label="Overdue tasks" value={overdue} icon={FolderKanban} tone="danger" />
        <StatCard label="Team average" value={`${averageContribution.toFixed(1)}%`} icon={Users} tone="warning" />
      </div>

      {project ? (
        <Card className="print:p-3">
          <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between print:p-0 print:gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-semibold print:text-sm">{project.title}</h3>
                <Badge className={projectStatusStyles[project.status]}>{projectStatusLabel[project.status]}</Badge>
                {project.groupName ? (
                  <Badge className="border-slate-200 bg-card text-muted-foreground">{project.groupName}</Badge>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground print:text-xs">
                {project.course?.code ?? 'Course'} · {project.members.length} members · deadline{' '}
                {formatDate(project.deadline)}
              </p>
            </div>
            <div className="w-full sm:w-72 print:w-48 print:shrink-0">
              <div className="flex justify-between text-xs text-muted-foreground print:text-[8pt]">
                <span>Overall completion</span>
                <span className="font-semibold">{projectProgress(project)}%</span>
              </div>
              <Progress value={projectProgress(project)} className="mt-2 print:mt-1 print:h-2" />
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2 print:grid-cols-1 print:gap-4">
        <Card className="print:p-3.5 overflow-hidden">
          <CardHeader className="print:p-0 print:pb-2">
            <CardTitle className="print:text-sm">Task status distribution</CardTitle>
            <p className="text-sm text-muted-foreground print:text-[7.5pt]">{tasks.length} tasks in this project</p>
          </CardHeader>
          <CardContent className="print:p-0">
            {statusData.length === 0 ? (
              <EmptyState title="No tasks" description="Add tasks to see the distribution." className="border-0" />
            ) : (
              <>
                {/* Screen Interactive Chart with ResponsiveContainer */}
                <div className="h-72 print:hidden">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={60}
                        outerRadius={95}
                        paddingAngle={3}
                      >
                        {statusData.map((entry) => (
                          <Cell key={entry.status} fill={statusColors[entry.status]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend verticalAlign="bottom" iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                {/* Print/PDF Guaranteed Chart & Visual Metrics Breakdown */}
                <div className="hidden print:block space-y-2 pt-1 px-3">
                  <div className="flex items-center justify-between gap-4">
                    <div className="shrink-0 flex items-center justify-center">
                      <PieChart width={190} height={140}>
                        <Pie
                          data={statusData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={40}
                          outerRadius={62}
                          paddingAngle={3}
                        >
                          {statusData.map((entry) => (
                            <Cell key={entry.status} fill={statusColors[entry.status]} />
                          ))}
                        </Pie>
                      </PieChart>
                    </div>
                    <div className="flex-1 space-y-1.5 text-xs">
                      {statusData.map((item) => {
                        const pct = tasks.length ? Math.round((item.value / tasks.length) * 100) : 0
                        return (
                          <div key={item.status} className="space-y-0.5">
                            <div className="flex justify-between text-[7pt]">
                              <span className="font-semibold flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full inline-block shrink-0" style={{ backgroundColor: statusColors[item.status] }} />
                                {item.name}
                              </span>
                              <span className="font-bold text-slate-800">{item.value} ({pct}%)</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: statusColors[item.status] }} />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="print:p-3.5 overflow-hidden">
          <CardHeader className="print:p-0 print:pb-2">
            <CardTitle className="print:text-sm">Average score components</CardTitle>
            <p className="text-sm text-muted-foreground print:text-[7.5pt]">Weighted contribution breakdown across the team</p>
          </CardHeader>
          <CardContent className="print:p-0">
            {averageComponents.length === 0 ? (
              <EmptyState title="No contribution data" description="Recalculate scores to populate this chart." className="border-0" />
            ) : (
              <>
                {/* Screen Interactive Chart with ResponsiveContainer */}
                <div className="h-72 print:hidden">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={averageComponents}>
                      <PolarGrid stroke="hsl(var(--border))" />
                      <PolarAngleAxis dataKey="component" tick={{ fontSize: 11 }} />
                      <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 10 }} />
                      <Radar name="Average" dataKey="value" stroke="#6366f1" fill="#6366f1" fillOpacity={0.3} />
                      <Tooltip />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>

                {/* Print/PDF Guaranteed Chart & Visual Metrics Breakdown */}
                <div className="hidden print:block space-y-2 pt-1 px-3">
                  <div className="flex items-center justify-between gap-4">
                    <div className="shrink-0 flex items-center justify-center">
                      <RadarChart width={200} height={145} data={averageComponents}>
                        <PolarGrid stroke="#cbd5e1" />
                        <PolarAngleAxis dataKey="component" tick={{ fontSize: 7, fill: '#475569' }} />
                        <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 6.5, fill: '#64748b' }} />
                        <Radar name="Average" dataKey="value" stroke="#6366f1" fill="#6366f1" fillOpacity={0.35} />
                      </RadarChart>
                    </div>
                    <div className="flex-1 space-y-1.5 text-xs">
                      {averageComponents.map((item) => (
                        <div key={item.component} className="space-y-0.5">
                          <div className="flex justify-between text-[7pt]">
                            <span className="font-semibold text-slate-700">{item.component}</span>
                            <span className="font-bold text-slate-900">{item.value.toFixed(1)} / 100</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div className="h-full rounded-full bg-indigo-600" style={{ width: `${Math.min(100, item.value)}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="print:p-3.5 overflow-hidden">
        <CardHeader className="print:p-0 print:pb-2">
          <CardTitle className="print:text-sm">Member contributions</CardTitle>
          <p className="text-sm text-muted-foreground print:text-[7.5pt]">Total score and weighted components per member</p>
        </CardHeader>
        <CardContent className="print:p-0">
          {contributionData.length === 0 ? (
            <EmptyState
              title="No contribution records"
              description="Contribution records are generated when the project has tasks and reviews."
              className="border-0"
            />
          ) : (
            <>
              {/* Screen Interactive Chart with ResponsiveContainer */}
              <div className="h-80 print:hidden">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={contributionData} margin={{ top: 8, right: 12, bottom: 8, left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(value, key) => [
                        typeof value === 'number' ? value.toFixed(1) : String(value),
                        String(key),
                      ]}
                      labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName ?? ''}
                    />
                    <Legend iconType="circle" />
                    <Bar dataKey="total" name="Total score" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Print/PDF Guaranteed Chart & Visual Metrics Breakdown */}
              <div className="hidden print:block space-y-2 pt-1 px-3">
                <div className="flex flex-col gap-2">
                  <div className="flex justify-center">
                    <BarChart width={440} height={125} data={contributionData} margin={{ top: 8, right: 10, bottom: 5, left: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 8, fill: '#334155' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 7, fill: '#64748b' }} />
                      <Bar dataKey="total" name="Total score" fill="#6366f1" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </div>
                  {/* Clean Member Score Bars with generous side gaps */}
                  <div className="grid grid-cols-3 gap-2.5 border-t border-slate-200 pt-2 text-xs">
                    {sortedContributions.map((rec) => (
                      <div key={rec.id} className="rounded-lg bg-slate-50 border border-slate-200 p-2">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-bold text-[7.5pt] text-slate-800 truncate">
                            {rec.user ? fullName(rec.user) : rec.userId}
                          </span>
                          <span className={cn('text-[8pt] font-extrabold', scoreTone(rec.totalScore))}>
                            {rec.totalScore.toFixed(1)}
                          </span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                          <div className="h-full rounded-full bg-indigo-600" style={{ width: `${Math.min(100, rec.totalScore)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {sortedContributions.length > 0 ? (
        <Card className="print:p-3 overflow-hidden">
          <CardHeader className="flex-row items-center justify-between print:p-0 print:pb-2">
            <div>
              <CardTitle className="print:text-sm">Contribution detail</CardTitle>
              <p className="text-sm text-muted-foreground print:text-[7.5pt]">Export includes all weighted components.</p>
            </div>
            <Button variant="outline" size="sm" onClick={exportCsv} className="no-print">
              <Download className="h-4 w-4" />
              CSV
            </Button>
          </CardHeader>
          <CardContent className="print:p-0">
            <div className="overflow-x-auto print:overflow-hidden w-full">
              <table className="w-full text-sm print:text-[7.5pt] print:w-full">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground print:text-[6.5pt]">
                    <th className="pb-2 font-medium print:py-1 print:px-1 print:w-[26%]">Member</th>
                    <th className="pb-2 font-medium print:py-1 print:px-0.5 print:w-[10%] print:text-center">Completion</th>
                    <th className="pb-2 font-medium print:py-1 print:px-0.5 print:w-[9%] print:text-center">Effort</th>
                    <th className="pb-2 font-medium print:py-1 print:px-0.5 print:w-[10%] print:text-center">Timeliness</th>
                    <th className="pb-2 font-medium print:py-1 print:px-0.5 print:w-[10%] print:text-center">Evidence</th>
                    <th className="pb-2 font-medium print:py-1 print:px-0.5 print:w-[9%] print:text-center">Peer</th>
                    <th className="pb-2 font-medium print:py-1 print:px-0.5 print:w-[11%] print:text-center">Total</th>
                    <th className="pb-2 font-medium print:py-1 print:px-1 print:w-[15%] print:text-center">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedContributions.map((record) => (
                    <tr key={record.id} className="border-b last:border-0 print:border-slate-200">
                      <td className="py-3 pr-3 font-medium print:py-1 print:px-1 print:whitespace-normal">
                        {record.user ? fullName(record.user) : record.userId}
                      </td>
                      <td className="py-3 pr-3 tabular-nums print:py-1 print:px-0.5 print:text-center">{record.completionScore.toFixed(1)}</td>
                      <td className="py-3 pr-3 tabular-nums print:py-1 print:px-0.5 print:text-center">{record.effortScore.toFixed(1)}</td>
                      <td className="py-3 pr-3 tabular-nums print:py-1 print:px-0.5 print:text-center">{record.timelinessScore.toFixed(1)}</td>
                      <td className="py-3 pr-3 tabular-nums print:py-1 print:px-0.5 print:text-center">{record.evidenceScore.toFixed(1)}</td>
                      <td className="py-3 pr-3 tabular-nums print:py-1 print:px-0.5 print:text-center">{record.peerEvaluationScore.toFixed(1)}</td>
                      <td className={cn('py-3 pr-3 text-base font-bold tabular-nums print:py-1 print:px-0.5 print:text-[8pt] print:text-center', scoreTone(record.totalScore))}>
                        {record.totalScore.toFixed(1)}
                      </td>
                      <td className="py-3 print:py-1 print:px-1 print:text-center">
                        <Badge
                          className={cn(
                            'print:text-[6.5pt] print:px-1.5 print:py-0',
                            record.isProvisional
                              ? 'border-amber-200 bg-amber-50 text-amber-700'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          )}
                        >
                          {record.isProvisional ? 'Provisional' : 'Final'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card className="print:p-3 overflow-hidden">
        <CardHeader className="print:p-0 print:pb-2">
          <CardTitle className="print:text-sm">Project overview</CardTitle>
          <p className="text-sm text-muted-foreground print:text-[7.5pt]">Health of all projects in your scope</p>
        </CardHeader>
        <CardContent className="print:p-0">
          <div className="overflow-x-auto print:overflow-hidden w-full">
            <table className="w-full text-sm print:text-[7.5pt] print:w-full">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground print:text-[6.5pt]">
                  <th className="pb-2 font-medium print:py-1 print:px-1 print:w-[32%]">Project</th>
                  <th className="pb-2 font-medium print:py-1 print:px-1 print:w-[15%]">Group</th>
                  <th className="pb-2 font-medium print:py-1 print:px-1 print:w-[15%]">Status</th>
                  <th className="pb-2 font-medium print:py-1 print:px-1 print:w-[14%]">Deadline</th>
                  <th className="pb-2 font-medium print:py-1 print:px-1 print:w-[10%] print:text-center">Members</th>
                  <th className="pb-2 font-medium print:py-1 print:px-1 print:w-[14%] print:text-center">Progress</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((entry) => {
                  const progress = projectProgress(entry)
                  return (
                    <tr key={entry.id} className="border-b last:border-0 print:border-slate-200">
                      <td className="py-3 pr-3 font-medium print:py-1 print:px-1 print:whitespace-normal">{entry.title}</td>
                      <td className="py-3 pr-3 text-muted-foreground print:py-1 print:px-1 print:whitespace-normal">{entry.groupName ?? '—'}</td>
                      <td className="py-3 pr-3 print:py-1 print:px-1">
                        <Badge className={cn('print:text-[6.5pt] print:px-1.5 print:py-0', projectStatusStyles[entry.status])}>
                          {projectStatusLabel[entry.status]}
                        </Badge>
                      </td>
                      <td className="py-3 pr-3 text-muted-foreground print:py-1 print:px-1">{formatDate(entry.deadline)}</td>
                      <td className="py-3 pr-3 text-muted-foreground print:py-1 print:px-1 print:text-center">{entry.members.length}</td>
                      <td className="w-48 py-3 print:w-24 print:py-1 print:px-1">
                        <div className="flex items-center gap-1.5">
                          <Progress value={progress} className="h-1.5 flex-1" />
                          <span className="w-8 text-right text-xs tabular-nums text-muted-foreground print:text-[7pt]">{progress}%</span>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
