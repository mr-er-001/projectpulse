import type { LucideIcon } from 'lucide-react'
import { cn } from '../../lib/utils'

const tones = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400',
  warning: 'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400',
  danger: 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400',
  info: 'bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-400',
  violet: 'bg-violet-50 text-violet-600 dark:bg-violet-950 dark:text-violet-400',
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'primary',
  className,
}: {
  label: string
  value: string | number
  hint?: string
  icon: LucideIcon
  tone?: keyof typeof tones
  className?: string
}) {
  return (
    <div className={cn('card-surface p-5 print:p-2.5 print:shadow-none overflow-hidden', className)}>
      <div className="flex items-start justify-between gap-1.5 min-w-0">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground print:text-[7.5pt] print:leading-tight print:whitespace-normal">
            {label}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight print:mt-1 print:text-base text-foreground">
            {value}
          </p>
          {hint ? (
            <p className="mt-1 text-xs text-muted-foreground print:text-[6.5pt] print:mt-0.5 print:whitespace-normal">
              {hint}
            </p>
          ) : null}
        </div>
        <span
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl print:h-6 print:w-6 print:rounded-md',
            tones[tone],
          )}
        >
          <Icon className="h-5 w-5 print:h-3 print:w-3" />
        </span>
      </div>
    </div>
  )
}
