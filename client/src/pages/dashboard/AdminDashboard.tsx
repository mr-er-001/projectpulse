import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BookOpen,
  Building2,
  FolderKanban,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react'
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'
import { useAuth } from '../../hooks/useAuth'
import { listActivities, listCourses, listDepartments, listUsers } from '../../services/admin.service'
import { listProjects } from '../../services/projects.service'
import { formatDate, relativeTime } from '../../lib/utils'
import { PageHeader } from '../../components/PageHeader'
import { StatCard } from '../../components/ui/stat-card'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { EmptyState, PageLoader } from '../../components/ui/empty-state'
import { Button } from '../../components/ui/button'
import { Avatar } from '../../components/ui/avatar'
import { Badge } from '../../components/ui/badge'

const ROLE_COLORS: Record<string, string> = {
  STUDENT: '#6366f1',
  TEACHER: '#0ea5e9',
  ADMIN: '#10b981',
}

export function AdminDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const usersQuery = useQuery({ queryKey: ['admin', 'users'], queryFn: listUsers })
  const departmentsQuery = useQuery({ queryKey: ['admin', 'departments'], queryFn: listDepartments })
  const coursesQuery = useQuery({ queryKey: ['admin', 'courses'], queryFn: listCourses })
  const projectsQuery = useQuery({ queryKey: ['projects'], queryFn: () => listProjects() })
  const activitiesQuery = useQuery({ queryKey: ['admin', 'activities'], queryFn: () => listActivities(8) })

  if (usersQuery.isLoading || projectsQuery.isLoading) return <PageLoader />

  const users = usersQuery.data ?? []
  const departments = departmentsQuery.data ?? []
  const courses = coursesQuery.data ?? []
  const projects = projectsQuery.data ?? []
  const activities = activitiesQuery.data ?? []

  const roleData = (['STUDENT', 'TEACHER', 'ADMIN'] as const)
    .map((role) => ({
      name: role.charAt(0) + role.slice(1).toLowerCase(),
      value: users.filter((entry) => entry.role === role).length,
      color: ROLE_COLORS[role],
    }))
    .filter((entry) => entry.value > 0)

  const activeProjects = projects.filter((project) => project.status === 'IN_PROGRESS').length

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Administration overview"
        description={`System health and activity for ProjectPulse. Signed in as ${user?.firstName ?? 'admin'}.`}
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/reports')}>
              Reports
            </Button>
            <Button onClick={() => navigate('/admin')}>
              <Settings className="h-4 w-4" />
              Manage system
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total users" value={users.length} hint={`${users.filter((entry) => entry.isActive !== false).length} active`} icon={Users} tone="primary" />
        <StatCard label="Departments" value={departments.length} hint={`${courses.length} courses`} icon={Building2} tone="info" />
        <StatCard label="Projects" value={projects.length} hint={`${activeProjects} in progress`} icon={FolderKanban} tone="violet" />
        <StatCard label="Courses" value={courses.length} hint="Across all departments" icon={BookOpen} tone="success" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_1.3fr]">
        <Card>
          <CardHeader>
            <CardTitle>User distribution</CardTitle>
            <p className="text-sm text-muted-foreground">Accounts by role.</p>
          </CardHeader>
          <CardContent>
            {roleData.length === 0 ? (
              <EmptyState title="No users" />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={roleData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={4}>
                      {roleData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent activity</CardTitle>
              <p className="text-sm text-muted-foreground">Audit trail of sensitive actions.</p>
            </div>
            <Badge className="border-slate-200 bg-slate-50 text-slate-600">
              <Activity className="h-3 w-3" /> Live
            </Badge>
          </CardHeader>
          <CardContent className="space-y-1">
            {activities.length === 0 ? (
              <EmptyState title="No activity yet" />
            ) : (
              activities.map((activity) => (
                <div key={activity.id} className="flex items-start gap-3 rounded-lg px-2 py-2.5 transition hover:bg-muted/50">
                  {activity.user ? (
                    <Avatar firstName={activity.user.firstName} lastName={activity.user.lastName} size="sm" />
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      <ShieldCheck className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <span className="font-medium">
                        {activity.user ? `${activity.user.firstName} ${activity.user.lastName}` : 'System'}
                      </span>{' '}
                      <span className="text-muted-foreground">{activity.action.replaceAll('_', ' ').toLowerCase()}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {activity.entityType} · {relativeTime(activity.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Projects</CardTitle>
            <p className="text-sm text-muted-foreground">All projects registered in the system.</p>
          </div>
          <Link to="/projects" className="inline-flex items-center gap-1 text-sm font-medium text-primary">
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="pb-2 font-medium">Project</th>
                  <th className="pb-2 font-medium">Group</th>
                  <th className="pb-2 font-medium">Supervisor</th>
                  <th className="pb-2 font-medium">Deadline</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {projects.slice(0, 6).map((project) => (
                  <tr key={project.id} className="border-b last:border-0">
                    <td className="py-3 pr-3">
                      <Link to={`/projects/${project.id}`} className="font-medium hover:text-primary">
                        {project.title}
                      </Link>
                    </td>
                    <td className="py-3 pr-3 text-muted-foreground">{project.groupName ?? '—'}</td>
                    <td className="py-3 pr-3 text-muted-foreground">
                      {project.supervisor ? `${project.supervisor.firstName} ${project.supervisor.lastName}` : '—'}
                    </td>
                    <td className="py-3 pr-3 text-muted-foreground">{formatDate(project.deadline)}</td>
                    <td className="py-3">
                      <Badge className="border-slate-200 bg-slate-50 text-slate-700">{project.status.replace('_', ' ')}</Badge>
                    </td>
                  </tr>
                ))}
                {projects.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-muted-foreground">
                      No projects yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
