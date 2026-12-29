import type { HTMLAttributes } from 'react'
import { cn, initials } from '../../lib/utils'

const palette = [
  'bg-indigo-500',
  'bg-emerald-500',
  'bg-sky-500',
  'bg-amber-500',
  'bg-rose-500',
  'bg-violet-500',
  'bg-teal-500',
]

function colorFor(name: string): string {
  const total = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0)
  return palette[total % palette.length]
}

export function Avatar({
  firstName,
  lastName,
  size = 'md',
  className,
}: {
  firstName?: string
  lastName?: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const label = initials(firstName, lastName)
  const sizes = {
    sm: 'h-7 w-7 text-[10px]',
    md: 'h-9 w-9 text-xs',
    lg: 'h-12 w-12 text-sm',
  }
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white',
        sizes[size],
        colorFor(`${firstName ?? ''}${lastName ?? ''}`),
        className,
      )}
      title={`${firstName ?? ''} ${lastName ?? ''}`.trim()}
    >
      {label}
    </span>
  )
}

export function AvatarGroup({
  users,
  max = 3,
  ...props
}: { users: Array<{ firstName?: string; lastName?: string }>; max?: number } & HTMLAttributes<HTMLDivElement>) {
  const visible = users.slice(0, max)
  const rest = users.length - visible.length
  return (
    <div className={cn('flex -space-x-2', props.className)}>
      {visible.map((user, index) => (
        <Avatar
          key={`${user.firstName}-${user.lastName}-${index}`}
          firstName={user.firstName}
          lastName={user.lastName}
          size="sm"
          className="ring-2 ring-card"
        />
      ))}
      {rest > 0 ? (
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground ring-2 ring-card">
          +{rest}
        </span>
      ) : null}
    </div>
  )
}
