import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Users } from 'lucide-react'
import { toast } from 'sonner'
import { createProject } from '../../services/projects.service'
import { listCourses, listSessions, listStudents, listTeachers } from '../../services/admin.service'
import { useAuth } from '../../hooks/useAuth'
import { getErrorMessage } from '../../lib/api'
import { PageHeader } from '../../components/PageHeader'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Field, Input, Select, Textarea } from '../../components/ui/input'
import { Avatar } from '../../components/ui/avatar'
import { fullName } from '../../lib/utils'

function dateInput(offsetDays = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + offsetDays)
  return date.toISOString().slice(0, 10)
}

export function ProjectCreatePage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()

  const { data: courses = [] } = useQuery({ queryKey: ['admin', 'courses'], queryFn: listCourses })
  const { data: sessions = [] } = useQuery({ queryKey: ['admin', 'sessions'], queryFn: listSessions })
  const { data: teachers = [] } = useQuery({ queryKey: ['admin', 'teachers'], queryFn: listTeachers })
  const { data: students = [] } = useQuery({ queryKey: ['admin', 'students'], queryFn: listStudents })

  const [form, setForm] = useState({
    title: '',
    description: '',
    groupName: '',
    courseId: courses[0]?.id ?? '',
    academicSessionId: sessions.find((session) => session.isActive)?.id ?? sessions[0]?.id ?? '',
    supervisorId: teachers[0]?.id ?? '',
    startDate: dateInput(0),
    deadline: dateInput(60),
  })
  const [memberIds, setMemberIds] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    setForm((current) => ({
      ...current,
      courseId: current.courseId || courses[0]?.id || '',
      academicSessionId:
        current.academicSessionId || sessions.find((session) => session.isActive)?.id || sessions[0]?.id || '',
      supervisorId: current.supervisorId || teachers[0]?.id || '',
    }))
  }, [courses, sessions, teachers])

  const mutation = useMutation({
    mutationFn: createProject,
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Project created')
      navigate(`/projects/${project.id}`)
    },
    onError: (error) => toast.error(getErrorMessage(error, 'Could not create project')),
  })

  const update = (key: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: '' }))
  }

  const toggleMember = (id: string) => {
    setMemberIds((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
    )
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!form.title.trim()) nextErrors.title = 'Project title is required'
    if (!form.description.trim()) nextErrors.description = 'Give your team a short brief'
    if (!form.courseId) nextErrors.courseId = 'Select a course'
    if (!form.academicSessionId) nextErrors.academicSessionId = 'Select an academic session'
    if (!form.supervisorId) nextErrors.supervisorId = 'Select a supervisor'
    if (!form.startDate || !form.deadline) nextErrors.deadline = 'Start and deadline dates are required'
    if (new Date(form.deadline) <= new Date(form.startDate)) nextErrors.deadline = 'Deadline must be after the start date'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    mutation.mutate({
      ...form,
      memberIds: memberIds.filter((id) => id !== user?.id),
    })
  }

  return (
    <div className="mx-auto max-w-4xl animate-fade-in">
      <button
        type="button"
        onClick={() => navigate('/projects')}
        className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to projects
      </button>

      <PageHeader
        title="Create a new project"
        description="Set up your group workspace, choose a supervisor and invite teammates."
      />

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Project details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field label="Project title" error={errors.title}>
                <Input
                  placeholder="e.g. Smart Campus Navigation System"
                  value={form.title}
                  onChange={(event) => update('title', event.target.value)}
                />
              </Field>
              <Field label="Brief description" error={errors.description} hint="Explain what your team is building.">
                <Textarea
                  placeholder="Describe the problem, scope and expected outcome…"
                  value={form.description}
                  onChange={(event) => update('description', event.target.value)}
                />
              </Field>
              <Field label="Group name" hint="Optional, e.g. Team Alpha">
                <Input
                  placeholder="Team Alpha"
                  value={form.groupName}
                  onChange={(event) => update('groupName', event.target.value)}
                />
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Teammates</CardTitle>
              <p className="text-sm text-muted-foreground">
                You will be added as the group leader. Select additional members.
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid max-h-64 gap-2 overflow-y-auto pr-1 scrollbar-thin sm:grid-cols-2">
                {students
                  .filter((student) => student.id !== user?.id)
                  .map((student) => {
                    const selected = memberIds.includes(student.id)
                    return (
                      <button
                        key={student.id}
                        type="button"
                        onClick={() => toggleMember(student.id)}
                        className={`flex items-center gap-2.5 rounded-lg border p-2.5 text-left transition ${
                          selected ? 'border-primary bg-primary/5' : 'hover:border-primary/30'
                        }`}
                      >
                        <Avatar firstName={student.firstName} lastName={student.lastName} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{fullName(student)}</span>
                          <span className="block truncate text-xs text-muted-foreground">{student.email}</span>
                        </span>
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] ${
                            selected ? 'border-primary bg-primary text-white' : 'border-input text-transparent'
                          }`}
                        >
                          ✓
                        </span>
                      </button>
                    )
                  })}
                {students.length === 0 ? (
                  <p className="col-span-2 text-sm text-muted-foreground">No students available.</p>
                ) : null}
              </div>
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Users className="h-3.5 w-3.5" />
                {memberIds.length + 1} member(s) including you
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Academic details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field label="Course" error={errors.courseId}>
                <Select value={form.courseId} onChange={(event) => update('courseId', event.target.value)}>
                  <option value="">Select course</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.code} · {course.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Academic session" error={errors.academicSessionId}>
                <Select
                  value={form.academicSessionId}
                  onChange={(event) => update('academicSessionId', event.target.value)}
                >
                  <option value="">Select session</option>
                  {sessions.map((session) => (
                    <option key={session.id} value={session.id}>
                      {session.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Supervisor" error={errors.supervisorId}>
                <Select value={form.supervisorId} onChange={(event) => update('supervisorId', event.target.value)}>
                  <option value="">Select supervisor</option>
                  {teachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {fullName(teacher)}
                    </option>
                  ))}
                </Select>
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Timeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field label="Start date">
                <Input type="date" value={form.startDate} onChange={(event) => update('startDate', event.target.value)} />
              </Field>
              <Field label="Deadline" error={errors.deadline}>
                <Input type="date" value={form.deadline} onChange={(event) => update('deadline', event.target.value)} />
              </Field>
              <div className="flex items-center gap-2 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
                <CalendarDays className="h-4 w-4 shrink-0" />
                The project will start in Planning status and can be moved to In progress when work begins.
              </div>
            </CardContent>
          </Card>

          <Button type="submit" size="lg" className="w-full" loading={mutation.isPending}>
            Create project
          </Button>
        </div>
      </form>
    </div>
  )
}
