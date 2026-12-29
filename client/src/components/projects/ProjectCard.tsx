import { Link } from 'react-router-dom'
import { ArrowUpRight, CalendarDays, ListChecks, Users } from 'lucide-react'
import { projectProgress } from '../../services/projects.service'
import {
  cn,
  daysUntil,
  formatDate,
  projectStatusLabel,
  projectStatusStyles,
} from '../../lib/utils'
import { AvatarGroup } from '../ui/avatar'
import { Badge } from '../ui/badge'
import { Progress } from '../ui/progress'
import type { Project, User } from '../../types'

export function ProjectCard({ project, className }: { project: Project; className?: string }) {
  const progress = projectProgress(project)
  const members = project.members
    .map((member) => member.user)
    .filter((user): user is User => Boolean(user))
  const days = daysUntil(project.deadline)
  const tasks = project.tasks?.length ?? 0
  const done = project.tasks?.filter((task) => task.status === 'APPROVED').length ?? 0

  return (
    <Link
      to={`/projects/${project.id}`}
      className={cn(
        'group card-surface flex flex-col p-5 transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={projectStatusStyles[project.status]}>{projectStatusLabel[project.status]}</Badge>
          {project.groupName ? (
            <span className="text-xs font-medium text-muted-foreground">{project.groupName}</span>
          ) : null}
        </div>
        <ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:text-primary" />
      </div>

      <h3 className="mt-3 text-base font-semibold leading-snug tracking-tight group-hover:text-primary">
        {project.title}
      </h3>
      <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">{project.description}</p>

      <div className="mt-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Progress</span>
          <span className="font-semibold">{progress}%</span>
        </div>
        <Progress value={progress} />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <ListChecks className="h-3.5 w-3.5" />
          {done}/{tasks} tasks
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1.5',
            days < 0 && project.status !== 'COMPLETED' && 'text-destructive',
          )}
        >
          <CalendarDays className="h-3.5 w-3.5" />
          {formatDate(project.deadline)}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <AvatarGroup users={members} />
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Users className="h-3.5 w-3.5" />
          {members.length}
        </span>
      </div>
    </Link>
  )
}
