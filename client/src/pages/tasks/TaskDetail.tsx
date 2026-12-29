import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Paperclip,
  Send,
  Timer,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { getTask, submitTask, reviewSubmission, addComment, updateTaskStatus } from '../../services/tasks.service'
import { useAuth } from '../../hooks/useAuth'
import {
  cn,
  formatDate,
  formatDateTime,
  fullName,
  isOverdue,
  taskPriorityStyles,
  taskStatusLabel,
  taskStatusStyles,
} from '../../lib/utils'
import { fileUrl, getErrorMessage } from '../../lib/api'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Badge } from '../../components/ui/badge'
import { Progress } from '../../components/ui/progress'
import { Avatar } from '../../components/ui/avatar'
import { EmptyState, PageLoader } from '../../components/ui/empty-state'
import { Dialog, DialogContent } from '../../components/ui/dialog'
import { Field, Input, Select, Textarea } from '../../components/ui/input'
import type { TaskSubmission } from '../../types'

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function TaskDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const [submissionNotes, setSubmissionNotes] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [comment, setComment] = useState('')
  const [reviewing, setReviewing] = useState<TaskSubmission | null>(null)
  const [reviewForm, setReviewForm] = useState<{ status: 'APPROVED' | 'REVISION_REQUIRED'; notes: string }>({
    status: 'APPROVED',
    notes: '',
  })

  const taskQuery = useQuery({ queryKey: ['task', id], queryFn: () => getTask(id), enabled: Boolean(id) })
  const task = taskQuery.data

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['task', id] })
    queryClient.invalidateQueries({ queryKey: ['tasks'] })
    if (task?.projectId) queryClient.invalidateQueries({ queryKey: ['project', task.projectId] })
  }

  const submitMutation = useMutation({
    mutationFn: () => submitTask(id, { notes: submissionNotes, files }),
    onSuccess: () => {
      invalidate()
      toast.success('Work submitted for review')
      setSubmissionNotes('')
      setFiles([])
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const reviewMutation = useMutation({
    mutationFn: () =>
      reviewSubmission(id, reviewing?.id ?? '', {
        status: reviewForm.status,
        reviewNotes: reviewForm.notes,
      }),
    onSuccess: () => {
      invalidate()
      toast.success(reviewForm.status === 'APPROVED' ? 'Submission approved' : 'Revision requested')
      setReviewing(null)
      setReviewForm({ status: 'APPROVED', notes: '' })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const commentMutation = useMutation({
    mutationFn: () => addComment(id, comment),
    onSuccess: () => {
      invalidate()
      setComment('')
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const statusMutation = useMutation({
    mutationFn: (status: Parameters<typeof updateTaskStatus>[1]) => updateTaskStatus(id, status),
    onSuccess: () => {
      invalidate()
      toast.success('Task status updated')
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  if (taskQuery.isLoading) return <PageLoader />
  if (!task) {
    return (
      <EmptyState
        title="Task not found"
        description="This task may have been deleted or you may not have access."
        action={<Button variant="outline" onClick={() => navigate('/tasks')}>Back to tasks</Button>}
      />
    )
  }

  const isAssigned = task.assignments.some((assignment) => assignment.userId === user?.id)
  const canReview = user?.role === 'TEACHER' || user?.role === 'ADMIN'
  const canSubmit = isAssigned && ['TODO', 'IN_PROGRESS', 'REVISION_REQUIRED'].includes(task.status)
  const pendingSubmission = task.submissions?.find((submission) => submission.status === 'PENDING')
  const submissions = [...(task.submissions ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )

  return (
    <div className="space-y-5 animate-fade-in">
      <button
        type="button"
        onClick={() => navigate(`/projects/${task.projectId}/tasks`)}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to task board
      </button>

      <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={taskStatusStyles[task.status]}>{taskStatusLabel[task.status]}</Badge>
            <Badge className={taskPriorityStyles[task.priority]}>{task.priority} priority</Badge>
            {isOverdue(task) ? <Badge className="border-red-200 bg-red-50 text-red-700">Overdue</Badge> : null}
            {task.project ? (
              <Link to={`/projects/${task.projectId}`} className="text-xs font-medium text-primary hover:underline">
                {task.project.title}
              </Link>
            ) : null}
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight">{task.title}</h1>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              Due {formatDate(task.dueDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Timer className="h-3.5 w-3.5" />
              {task.estimatedEffort ? `${task.estimatedEffort}h estimated` : 'No estimate'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />
              {task.assignments.length} assignee(s)
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canSubmit ? (
            <Button
              onClick={() => document.getElementById('submit-work')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
            >
              <Send className="h-4 w-4" />
              Submit work
            </Button>
          ) : null}
          {canReview && pendingSubmission ? (
            <Button
              onClick={() => {
                setReviewing(pendingSubmission)
                setReviewForm({ status: 'APPROVED', notes: '' })
              }}
            >
              <CheckCircle2 className="h-4 w-4" />
              Review submission
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Description</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{task.description}</p>
              <div className="mt-5">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Completion</span>
                  <span>{task.completionPercentage}%</span>
                </div>
                <Progress value={task.completionPercentage} className="mt-2" />
              </div>
            </CardContent>
          </Card>

          {canSubmit ? (
            <Card id="submit-work">
              <CardHeader>
                <CardTitle>Submit work</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Add notes and attach evidence. Your supervisor will review the submission.
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <Field label="Submission notes">
                  <Textarea
                    placeholder="Summarise what you completed and where to find it…"
                    value={submissionNotes}
                    onChange={(event) => setSubmissionNotes(event.target.value)}
                  />
                </Field>
                <Field label="Attachments" hint="Optional. Add screenshots, documents or links.">
                  <Input
                    type="file"
                    multiple
                    onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
                    className="file:mr-3 file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:py-1 file:text-xs file:font-medium file:text-primary"
                  />
                </Field>
                {files.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {files.map((file) => (
                      <Badge key={file.name} className="border-slate-200 bg-slate-50 text-slate-600">
                        <Paperclip className="mr-1 h-3 w-3" />
                        {file.name} ({formatSize(file.size)})
                      </Badge>
                    ))}
                  </div>
                ) : null}
                <div className="flex justify-end">
                  <Button
                    onClick={() => submitMutation.mutate()}
                    loading={submitMutation.isPending}
                    disabled={!submissionNotes.trim()}
                  >
                    <Send className="h-4 w-4" />
                    Submit for review
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Submissions</CardTitle>
              <p className="text-sm text-muted-foreground">{submissions.length} submission(s) recorded</p>
            </CardHeader>
            <CardContent className="space-y-3">
              {submissions.length === 0 ? (
                <EmptyState title="No submissions yet" description="Submitted work and reviews appear here." className="border-0" />
              ) : (
                submissions.map((submission) => (
                  <div key={submission.id} className="rounded-xl border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Avatar
                          firstName={submission.submittedBy?.firstName}
                          lastName={submission.submittedBy?.lastName}
                          size="sm"
                        />
                        <div>
                          <p className="text-sm font-medium">
                            {submission.submittedBy ? fullName(submission.submittedBy) : 'Student'}
                          </p>
                          <p className="text-xs text-muted-foreground">{formatDateTime(submission.createdAt)}</p>
                        </div>
                      </div>
                      <Badge
                        className={cn(
                          submission.status === 'APPROVED' && 'border-emerald-200 bg-emerald-50 text-emerald-700',
                          submission.status === 'PENDING' && 'border-amber-200 bg-amber-50 text-amber-700',
                          submission.status === 'REVISION_REQUIRED' && 'border-orange-200 bg-orange-50 text-orange-700',
                          submission.status === 'REJECTED' && 'border-red-200 bg-red-50 text-red-700',
                        )}
                      >
                        {submission.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    {submission.submissionNotes ? (
                      <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{submission.submissionNotes}</p>
                    ) : null}
                    {submission.attachments.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {submission.attachments.map((attachment) => (
                          <a
                            key={attachment.id}
                            href={fileUrl(attachment.id)}
                            className="inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-1 text-xs transition hover:border-primary/40 hover:bg-primary/5"
                            download={attachment.originalName}
                          >
                            <FileText className="h-3 w-3" />
                            {attachment.originalName} · {formatSize(attachment.fileSize)}
                            <Download className="h-3 w-3 text-muted-foreground" />
                          </a>
                        ))}
                      </div>
                    ) : null}
                    {submission.reviewNotes ? (
                      <div className="mt-3 rounded-lg border-l-2 border-primary bg-primary/5 p-3 text-sm">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">Review notes</p>
                        <p className="mt-1 text-muted-foreground">{submission.reviewNotes}</p>
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Discussion</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                {task.comments?.length ? (
                  task.comments.map((entry) => (
                    <div key={entry.id} className="flex gap-2.5">
                      <Avatar firstName={entry.user?.firstName} lastName={entry.user?.lastName} size="sm" />
                      <div className="min-w-0 flex-1 rounded-lg border bg-muted/30 p-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-xs font-semibold">{entry.user ? fullName(entry.user) : 'User'}</p>
                          <span className="text-[11px] text-muted-foreground">{formatDateTime(entry.createdAt)}</span>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{entry.content}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No comments yet. Start the conversation.</p>
                )}
              </div>
              <div className="flex items-start gap-2">
                <Avatar firstName={user?.firstName} lastName={user?.lastName} size="sm" />
                <Textarea
                  rows={2}
                  placeholder="Write a comment…"
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  className="min-h-[44px]"
                />
                <Button
                  size="icon"
                  onClick={() => commentMutation.mutate()}
                  loading={commentMutation.isPending}
                  disabled={!comment.trim()}
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Status</span>
                <Badge className={taskStatusStyles[task.status]}>{taskStatusLabel[task.status]}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Priority</span>
                <Badge className={taskPriorityStyles[task.priority]}>{task.priority}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Due date</span>
                <span className={cn('font-medium', isOverdue(task) && 'text-destructive')}>{formatDate(task.dueDate)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Estimated</span>
                <span className="font-medium">{task.estimatedEffort ? `${task.estimatedEffort}h` : '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Actual effort</span>
                <span className="font-medium">{task.actualEffort ? `${task.actualEffort}h` : '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Created</span>
                <span className="font-medium">{formatDate(task.createdAt)}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Assignees</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {task.assignments.map((assignment) => (
                <div key={assignment.id} className="flex items-center gap-2.5">
                  <Avatar firstName={assignment.user?.firstName} lastName={assignment.user?.lastName} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {assignment.user ? fullName(assignment.user) : assignment.userId}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{assignment.user?.email ?? '—'}</p>
                  </div>
                </div>
              ))}
              {task.assignments.length === 0 ? <p className="text-sm text-muted-foreground">Unassigned</p> : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Field label="Move task to">
                <Select
                  value={task.status}
                  onChange={(event) => statusMutation.mutate(event.target.value as Parameters<typeof updateTaskStatus>[1])}
                  disabled={statusMutation.isPending}
                >
                  <option value="TODO">To do</option>
                  <option value="IN_PROGRESS">In progress</option>
                  {task.status === 'SUBMITTED' || task.status === 'UNDER_REVIEW' || task.status === 'APPROVED' || task.status === 'REVISION_REQUIRED' ? (
                    <option value={task.status}>{taskStatusLabel[task.status]}</option>
                  ) : null}
                </Select>
              </Field>
              {canReview && pendingSubmission ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <p className="font-semibold">Submission awaiting review</p>
                  <p className="mt-1">Review it to update the task status automatically.</p>
                </div>
              ) : null}
              <Button variant="outline" className="w-full" onClick={() => navigate(`/projects/${task.projectId}/tasks`)}>
                <Clock className="h-4 w-4" />
                Back to board
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={Boolean(reviewing)} onOpenChange={(open) => !open && setReviewing(null)}>
        <DialogContent title="Review submission" description="Approve the work or send it back with clear feedback.">
          <div className="space-y-4">
            <Field label="Decision">
              <Select
                value={reviewForm.status}
                onChange={(event) =>
                  setReviewForm((current) => ({
                    ...current,
                    status: event.target.value as 'APPROVED' | 'REVISION_REQUIRED',
                  }))
                }
              >
                <option value="APPROVED">Approve</option>
                <option value="REVISION_REQUIRED">Request revision</option>
              </Select>
            </Field>
            <Field label="Review notes">
              <Textarea
                placeholder="Explain your decision…"
                value={reviewForm.notes}
                onChange={(event) => setReviewForm((current) => ({ ...current, notes: event.target.value }))}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReviewing(null)}>
                Cancel
              </Button>
              <Button
                onClick={() => reviewMutation.mutate()}
                loading={reviewMutation.isPending}
                disabled={!reviewForm.notes.trim()}
              >
                Submit review
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  )
}
