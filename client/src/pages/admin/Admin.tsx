import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  BookOpen,
  Building2,
  CalendarRange,
  GraduationCap,
  Pencil,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  createCourse,
  createDepartment,
  createSession,
  createUser,
  listActivities,
  listCourses,
  listDepartments,
  listSessions,
  listUsers,
  updateUser,
} from '../../services/admin.service'
import { getErrorMessage } from '../../lib/api'
import { cn, formatDate, formatDateTime, fullName, relativeTime } from '../../lib/utils'
import { PageHeader } from '../../components/PageHeader'
import { StatCard } from '../../components/ui/stat-card'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Badge } from '../../components/ui/badge'
import { Avatar } from '../../components/ui/avatar'
import { Input, Field, Select, Textarea } from '../../components/ui/input'
import { EmptyState, PageLoader } from '../../components/ui/empty-state'
import { Dialog, DialogContent } from '../../components/ui/dialog'
import type { User, UserRole } from '../../types'

const tabs = ['users', 'departments', 'courses', 'sessions', 'activity'] as const
type Tab = (typeof tabs)[number]

const tabMeta: Record<Tab, { label: string; icon: typeof Users }> = {
  users: { label: 'Users', icon: Users },
  departments: { label: 'Departments', icon: Building2 },
  courses: { label: 'Courses', icon: BookOpen },
  sessions: { label: 'Sessions', icon: CalendarRange },
  activity: { label: 'Activity log', icon: Activity },
}

const roleStyles: Record<UserRole, string> = {
  ADMIN: 'border-violet-200 bg-violet-50 text-violet-700',
  TEACHER: 'border-sky-200 bg-sky-50 text-sky-700',
  STUDENT: 'border-emerald-200 bg-emerald-50 text-emerald-700',
}

export function AdminPage() {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<Tab>('users')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<UserRole | 'ALL'>('ALL')

  const [userDialog, setUserDialog] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)
  const [userForm, setUserForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    role: 'STUDENT' as UserRole,
    departmentId: '',
    phone: '',
  })

  const [departmentDialog, setDepartmentDialog] = useState(false)
  const [departmentForm, setDepartmentForm] = useState({ name: '', code: '', description: '' })

  const [courseDialog, setCourseDialog] = useState(false)
  const [courseForm, setCourseForm] = useState({ name: '', code: '', departmentId: '', description: '' })

  const [sessionDialog, setSessionDialog] = useState(false)
  const [sessionForm, setSessionForm] = useState({ name: '', startDate: '', endDate: '', isActive: true })

  const usersQuery = useQuery({ queryKey: ['admin', 'users'], queryFn: listUsers })
  const departmentsQuery = useQuery({ queryKey: ['admin', 'departments'], queryFn: listDepartments })
  const coursesQuery = useQuery({ queryKey: ['admin', 'courses'], queryFn: listCourses })
  const sessionsQuery = useQuery({ queryKey: ['admin', 'sessions'], queryFn: listSessions })
  const activitiesQuery = useQuery({ queryKey: ['admin', 'activities'], queryFn: () => listActivities(30) })

  const users = usersQuery.data ?? []
  const departments = departmentsQuery.data ?? []
  const courses = coursesQuery.data ?? []
  const sessions = sessionsQuery.data ?? []
  const activities = activitiesQuery.data ?? []

  const pending =
    usersQuery.isLoading || departmentsQuery.isLoading || coursesQuery.isLoading || sessionsQuery.isLoading

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      if (roleFilter !== 'ALL' && user.role !== roleFilter) return false
      if (!search.trim()) return true
      const query = search.toLowerCase()
      return (
        fullName(user).toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query) ||
        (user.department?.name ?? '').toLowerCase().includes(query)
      )
    })
  }, [users, roleFilter, search])

  const createUserMutation = useMutation({
    mutationFn: () =>
      createUser({
        firstName: userForm.firstName,
        lastName: userForm.lastName,
        email: userForm.email,
        password: userForm.password || undefined,
        role: userForm.role,
        departmentId: userForm.departmentId || undefined,
        phone: userForm.phone || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
      toast.success('User created')
      setUserDialog(false)
      setUserForm({ firstName: '', lastName: '', email: '', password: '', role: 'STUDENT', departmentId: '', phone: '' })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const updateUserMutation = useMutation({
    mutationFn: () =>
      updateUser(editing?.id ?? '', {
        firstName: userForm.firstName,
        lastName: userForm.lastName,
        role: userForm.role,
        departmentId: userForm.departmentId || undefined,
        phone: userForm.phone || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
      toast.success('User updated')
      setEditing(null)
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const toggleActiveMutation = useMutation({
    mutationFn: (user: User) => updateUser(user.id, { isActive: !user.isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
      toast.success('User status updated')
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const createDepartmentMutation = useMutation({
    mutationFn: () => createDepartment(departmentForm),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'departments'] })
      toast.success('Department created')
      setDepartmentDialog(false)
      setDepartmentForm({ name: '', code: '', description: '' })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const createCourseMutation = useMutation({
    mutationFn: () => createCourse(courseForm),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] })
      toast.success('Course created')
      setCourseDialog(false)
      setCourseForm({ name: '', code: '', departmentId: '', description: '' })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const createSessionMutation = useMutation({
    mutationFn: () => createSession(sessionForm),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'sessions'] })
      toast.success('Academic session created')
      setSessionDialog(false)
      setSessionForm({ name: '', startDate: '', endDate: '', isActive: true })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const openEdit = (user: User) => {
    setEditing(user)
    setUserForm({
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      password: '',
      role: user.role,
      departmentId: user.departmentId ?? '',
      phone: user.phone ?? '',
    })
  }

  if (pending) return <PageLoader />

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Administration"
        description="Manage users, academic structure and system activity."
        actions={
          <Button
            onClick={() => {
              if (tab === 'users') setUserDialog(true)
              else if (tab === 'departments') setDepartmentDialog(true)
              else if (tab === 'courses') setCourseDialog(true)
              else if (tab === 'sessions') setSessionDialog(true)
            }}
            disabled={tab === 'activity'}
          >
            <Plus className="h-4 w-4" />
            {tab === 'users' ? 'Add user' : tab === 'departments' ? 'Add department' : tab === 'courses' ? 'Add course' : tab === 'sessions' ? 'Add session' : 'New'}
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total users" value={users.length} icon={Users} tone="primary" />
        <StatCard
          label="Supervisors"
          value={users.filter((user) => user.role === 'TEACHER').length}
          icon={GraduationCap}
          tone="info"
        />
        <StatCard
          label="Students"
          value={users.filter((user) => user.role === 'STUDENT').length}
          icon={ShieldCheck}
          tone="success"
        />
        <StatCard label="Departments" value={departments.length} icon={Building2} tone="violet" hint={`${courses.length} courses · ${sessions.length} sessions`} />
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-xl border bg-card p-1">
        {tabs.map((entry) => {
          const Icon = tabMeta[entry].icon
          return (
            <button
              key={entry}
              type="button"
              onClick={() => setTab(entry)}
              className={cn(
                'inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition',
                tab === entry ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted',
              )}
            >
              <Icon className="h-4 w-4" />
              {tabMeta[entry].label}
            </button>
          )
        })}
      </div>

      {tab === 'users' ? (
        <Card>
          <CardHeader className="flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>User directory</CardTitle>
              <p className="text-sm text-muted-foreground">{filteredUsers.length} accounts shown</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search name or email…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="pl-9 sm:w-56"
                />
              </div>
              <Select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value as UserRole | 'ALL')}>
                <option value="ALL">All roles</option>
                <option value="STUDENT">Students</option>
                <option value="TEACHER">Supervisors</option>
                <option value="ADMIN">Admins</option>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            {filteredUsers.length === 0 ? (
              <EmptyState title="No users match" description="Try a different search or role filter." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="pb-2 font-medium">User</th>
                      <th className="pb-2 font-medium">Role</th>
                      <th className="pb-2 font-medium">Department</th>
                      <th className="pb-2 font-medium">Joined</th>
                      <th className="pb-2 font-medium">Status</th>
                      <th className="pb-2 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((user) => (
                      <tr key={user.id} className="border-b last:border-0">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar firstName={user.firstName} lastName={user.lastName} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate font-medium">{fullName(user)}</p>
                              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <Badge className={roleStyles[user.role]}>{user.role}</Badge>
                        </td>
                        <td className="py-3 pr-3 text-muted-foreground">{user.department?.name ?? '—'}</td>
                        <td className="py-3 pr-3 text-muted-foreground">{formatDate(user.createdAt)}</td>
                        <td className="py-3 pr-3">
                          <Badge
                            className={
                              user.isActive === false
                                ? 'border-red-200 bg-red-50 text-red-700'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            }
                          >
                            {user.isActive === false ? 'Inactive' : 'Active'}
                          </Badge>
                        </td>
                        <td className="py-3">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="sm" onClick={() => openEdit(user)}>
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleActiveMutation.mutate(user)}
                              className={user.isActive === false ? 'text-emerald-600' : 'text-destructive'}
                            >
                              <Power className="h-3.5 w-3.5" />
                              {user.isActive === false ? 'Enable' : 'Disable'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {tab === 'departments' ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {departments.map((department) => (
            <Card key={department.id} className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{department.name}</p>
                  <p className="text-xs text-muted-foreground">Code {department.code}</p>
                </div>
                <Badge className="border-slate-200 bg-slate-50 text-slate-600">{department.code}</Badge>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{department.description ?? 'No description provided.'}</p>
              <div className="mt-4 grid grid-cols-2 gap-3 border-t pt-3 text-xs">
                <div>
                  <p className="text-muted-foreground">Courses</p>
                  <p className="mt-0.5 text-base font-semibold">
                    {courses.filter((course) => course.departmentId === department.id).length}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Members</p>
                  <p className="mt-0.5 text-base font-semibold">
                    {users.filter((user) => user.departmentId === department.id).length}
                  </p>
                </div>
              </div>
            </Card>
          ))}
          {departments.length === 0 ? (
            <EmptyState title="No departments" description="Create a department to organise courses." className="sm:col-span-2 xl:col-span-3" />
          ) : null}
        </div>
      ) : null}

      {tab === 'courses' ? (
        <Card>
          <CardHeader>
            <CardTitle>Courses</CardTitle>
            <p className="text-sm text-muted-foreground">{courses.length} courses across all departments</p>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="pb-2 font-medium">Code</th>
                    <th className="pb-2 font-medium">Course</th>
                    <th className="pb-2 font-medium">Department</th>
                    <th className="pb-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {courses.map((course) => (
                    <tr key={course.id} className="border-b last:border-0">
                      <td className="py-3 pr-3">
                        <Badge className="border-slate-200 bg-slate-50 text-slate-600">{course.code}</Badge>
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-medium">{course.name}</p>
                        <p className="text-xs text-muted-foreground">{course.description ?? '—'}</p>
                      </td>
                      <td className="py-3 pr-3 text-muted-foreground">{course.department?.name ?? '—'}</td>
                      <td className="py-3">
                        <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">Active</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {courses.length === 0 ? (
                <EmptyState title="No courses" description="Add a course to link projects to the curriculum." className="border-0" />
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {tab === 'sessions' ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {sessions.map((session) => (
            <Card key={session.id} className="p-5">
              <div className="flex items-center justify-between">
                <p className="font-semibold">{session.name}</p>
                <Badge
                  className={
                    session.isActive
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }
                >
                  {session.isActive ? 'Active' : 'Archived'}
                </Badge>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                {formatDate(session.startDate)} → {formatDate(session.endDate)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {sessions.length > 0 ? `${sessions.length} sessions configured` : ''}
              </p>
            </Card>
          ))}
          {sessions.length === 0 ? (
            <EmptyState title="No sessions" description="Create an academic session for projects to belong to." className="sm:col-span-2 xl:col-span-3" />
          ) : null}
        </div>
      ) : null}

      {tab === 'activity' ? (
        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <p className="text-sm text-muted-foreground">Audit trail of user and system events</p>
          </CardHeader>
          <CardContent>
            {activities.length === 0 ? (
              <EmptyState title="No activity" description="Events will appear here as users interact with the system." />
            ) : (
              <div className="relative space-y-4 border-l pl-5">
                {activities.map((activity) => (
                  <div key={activity.id} className="relative">
                    <span className="absolute -left-[27px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary" />
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm">
                        <span className="font-medium">{activity.user ? fullName(activity.user) : 'System'}</span>{' '}
                        <span className="text-muted-foreground">{activity.action.replaceAll('_', ' ').toLowerCase()}</span>{' '}
                        <span className="text-muted-foreground">on {activity.entityType.toLowerCase()}</span>
                      </p>
                      <span className="text-xs text-muted-foreground" title={formatDateTime(activity.createdAt)}>
                        {relativeTime(activity.createdAt)}
                      </span>
                    </div>
                    {activity.details ? (
                      <p className="mt-1 truncate text-xs text-muted-foreground">{JSON.stringify(activity.details)}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      <Dialog open={userDialog} onOpenChange={setUserDialog}>
        <DialogContent title="Add user" description="Create an account and assign a role and department.">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="First name">
                <Input
                  value={userForm.firstName}
                  onChange={(event) => setUserForm((current) => ({ ...current, firstName: event.target.value }))}
                />
              </Field>
              <Field label="Last name">
                <Input
                  value={userForm.lastName}
                  onChange={(event) => setUserForm((current) => ({ ...current, lastName: event.target.value }))}
                />
              </Field>
            </div>
            <Field label="Email">
              <Input
                type="email"
                value={userForm.email}
                onChange={(event) => setUserForm((current) => ({ ...current, email: event.target.value }))}
              />
            </Field>
            <Field label="Temporary password" hint="Optional. Defaults to ChangeMe123! when left blank.">
              <Input
                type="password"
                autoComplete="new-password"
                value={userForm.password}
                onChange={(event) => setUserForm((current) => ({ ...current, password: event.target.value }))}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Role">
                <Select
                  value={userForm.role}
                  onChange={(event) => setUserForm((current) => ({ ...current, role: event.target.value as UserRole }))}
                >
                  <option value="STUDENT">Student</option>
                  <option value="TEACHER">Supervisor</option>
                  <option value="ADMIN">Administrator</option>
                </Select>
              </Field>
              <Field label="Department">
                <Select
                  value={userForm.departmentId}
                  onChange={(event) => setUserForm((current) => ({ ...current, departmentId: event.target.value }))}
                >
                  <option value="">Unassigned</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Phone" hint="Optional contact number.">
              <Input
                value={userForm.phone}
                onChange={(event) => setUserForm((current) => ({ ...current, phone: event.target.value }))}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setUserDialog(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => createUserMutation.mutate()}
                loading={createUserMutation.isPending}
                disabled={!userForm.firstName.trim() || !userForm.lastName.trim() || !userForm.email.trim()}
              >
                Create user
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent title="Edit user" description={editing?.email}>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="First name">
                <Input
                  value={userForm.firstName}
                  onChange={(event) => setUserForm((current) => ({ ...current, firstName: event.target.value }))}
                />
              </Field>
              <Field label="Last name">
                <Input
                  value={userForm.lastName}
                  onChange={(event) => setUserForm((current) => ({ ...current, lastName: event.target.value }))}
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Role">
                <Select
                  value={userForm.role}
                  onChange={(event) => setUserForm((current) => ({ ...current, role: event.target.value as UserRole }))}
                >
                  <option value="STUDENT">Student</option>
                  <option value="TEACHER">Supervisor</option>
                  <option value="ADMIN">Administrator</option>
                </Select>
              </Field>
              <Field label="Department">
                <Select
                  value={userForm.departmentId}
                  onChange={(event) => setUserForm((current) => ({ ...current, departmentId: event.target.value }))}
                >
                  <option value="">Unassigned</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Phone">
              <Input
                value={userForm.phone}
                onChange={(event) => setUserForm((current) => ({ ...current, phone: event.target.value }))}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button onClick={() => updateUserMutation.mutate()} loading={updateUserMutation.isPending}>
                Save changes
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={departmentDialog} onOpenChange={setDepartmentDialog}>
        <DialogContent title="Add department" description="Departments group courses and academic staff.">
          <div className="space-y-4">
            <Field label="Name">
              <Input
                placeholder="e.g. Computer Science"
                value={departmentForm.name}
                onChange={(event) => setDepartmentForm((current) => ({ ...current, name: event.target.value }))}
              />
            </Field>
            <Field label="Code">
              <Input
                placeholder="e.g. CS"
                value={departmentForm.code}
                onChange={(event) => setDepartmentForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))}
              />
            </Field>
            <Field label="Description">
              <Textarea
                value={departmentForm.description}
                onChange={(event) => setDepartmentForm((current) => ({ ...current, description: event.target.value }))}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDepartmentDialog(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => createDepartmentMutation.mutate()}
                loading={createDepartmentMutation.isPending}
                disabled={!departmentForm.name.trim() || !departmentForm.code.trim()}
              >
                Create department
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={courseDialog} onOpenChange={setCourseDialog}>
        <DialogContent title="Add course" description="Link a course to a department.">
          <div className="space-y-4">
            <Field label="Course name">
              <Input
                placeholder="e.g. Software Engineering Project"
                value={courseForm.name}
                onChange={(event) => setCourseForm((current) => ({ ...current, name: event.target.value }))}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Code">
                <Input
                  placeholder="e.g. CS401"
                  value={courseForm.code}
                  onChange={(event) => setCourseForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))}
                />
              </Field>
              <Field label="Department">
                <Select
                  value={courseForm.departmentId}
                  onChange={(event) => setCourseForm((current) => ({ ...current, departmentId: event.target.value }))}
                >
                  <option value="">Select department</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Description">
              <Textarea
                value={courseForm.description}
                onChange={(event) => setCourseForm((current) => ({ ...current, description: event.target.value }))}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCourseDialog(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => createCourseMutation.mutate()}
                loading={createCourseMutation.isPending}
                disabled={!courseForm.name.trim() || !courseForm.code.trim() || !courseForm.departmentId}
              >
                Create course
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={sessionDialog} onOpenChange={setSessionDialog}>
        <DialogContent title="Add academic session" description="Sessions group projects by academic period.">
          <div className="space-y-4">
            <Field label="Session name">
              <Input
                placeholder="e.g. 2026/2027"
                value={sessionForm.name}
                onChange={(event) => setSessionForm((current) => ({ ...current, name: event.target.value }))}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Start date">
                <Input
                  type="date"
                  value={sessionForm.startDate}
                  onChange={(event) => setSessionForm((current) => ({ ...current, startDate: event.target.value }))}
                />
              </Field>
              <Field label="End date">
                <Input
                  type="date"
                  value={sessionForm.endDate}
                  onChange={(event) => setSessionForm((current) => ({ ...current, endDate: event.target.value }))}
                />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={sessionForm.isActive}
                onChange={(event) => setSessionForm((current) => ({ ...current, isActive: event.target.checked }))}
                className="h-4 w-4 accent-indigo-600"
              />
              Mark as the active session
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSessionDialog(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => createSessionMutation.mutate()}
                loading={createSessionMutation.isPending}
                disabled={!sessionForm.name.trim() || !sessionForm.startDate || !sessionForm.endDate}
              >
                Create session
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
