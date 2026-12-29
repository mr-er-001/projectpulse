import { useNavigate } from 'react-router-dom'
import { CalendarDays, MessageSquare, Paperclip } from 'lucide-react'
import {
  cn,
  formatDate,
  isOverdue,
  taskPriorityStyles,
  taskStatusLabel,
  taskStatusStyles,
} from '../../lib/utils'
import { Badge } from '../ui/badge'
import { AvatarGroup } from '../ui/avatar'
import type { Task, User } from '../../types'

export function TaskCard({
  task,
  showStatus = false,
  draggable = false,
  onDragStart,
  className,
}: {
  task: Task
  showStatus?: boolean
  draggable?: boolean
  onDragStart?: (event: React.DragEvent<HTMLDivElement>) => void
  className?: string
}) {
  const navigate = useNavigate()
  const overdue = isOverdue(task)
  const assignees = task.assignments
    .map((assignment) => assignment.user)
    .filter((user): user is User => Boolean(user))
  const submissionCount = task.submissions?.length ?? 0
  const commentCount = task.comments?.length ?? 0
  const attachmentCount = task.submissions?.reduce((sum, entry) => sum + entry.attachments.length, 0) ?? 0

  return (
    <div
      role="button"
      tabIndex={0}
      draggable={draggable}
      onDragStart={onDragStart}
      onClick={() => navigate(`/tasks/${task.id}`)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') navigate(`/tasks/${task.id}`)
      }}
      className={cn(
        'cursor-pointer rounded-xl border bg-card p-3.5 shadow-sm transition hover:border-primary/30 hover:shadow-md',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <Badge className={taskPriorityStyles[task.priority]}>{task.priority}</Badge>
        {showStatus ? <Badge className={taskStatusStyles[task.status]}>{taskStatusLabel[task.status]}</Badge> : null}
      </div>

      <p className="mt-2.5 text-sm font-medium leading-snug">{task.title}</p>
      {task.project ? <p className="mt-1 text-xs text-muted-foreground">{task.project.title}</p> : null}

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className={cn('inline-flex items-center gap-1 text-xs', overdue ? 'text-destructive' : 'text-muted-foreground')}>
          <CalendarDays className="h-3.5 w-3.5" />
          {formatDate(task.dueDate)}
        </span>
        <AvatarGroup users={assignees} max={3} />
      </div>

      {submissionCount > 0 || commentCount > 0 || attachmentCount > 0 ? (
        <div className="mt-2.5 flex items-center gap-3 border-t pt-2 text-[11px] text-muted-foreground">
          {attachmentCount > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Paperclip className="h-3 w-3" />
              {attachmentCount}
            </span>
          ) : null}
          {commentCount > 0 ? (
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="h-3 w-3" />
              {commentCount}
            </span>
          ) : null}
          {submissionCount > 0 ? <span className="ml-auto">{submissionCount} submission(s)</span> : null}
        </div>
      ) : null}
    </div>
  )
}
