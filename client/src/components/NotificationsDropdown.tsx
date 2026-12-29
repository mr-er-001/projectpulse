import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck } from 'lucide-react'
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '../services/notifications.service'
import { connectSocket } from '../lib/socket'
import { relativeTime, cn } from '../lib/utils'
import { Button } from './ui/button'

const typeColors: Record<string, string> = {
  TASK_ASSIGNED: 'bg-blue-500',
  TASK_APPROVED: 'bg-emerald-500',
  TASK_REVISION_REQUIRED: 'bg-orange-500',
  TASK_SUBMITTED: 'bg-violet-500',
  TASK_OVERDUE: 'bg-red-500',
  DEADLINE_REMINDER: 'bg-amber-500',
  TEACHER_FEEDBACK: 'bg-sky-500',
  GROUP_INVITATION: 'bg-teal-500',
  SYSTEM: 'bg-slate-500',
}

export function NotificationsDropdown() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: listNotifications,
    refetchInterval: 60_000,
  })

  const unread = notifications.filter((notification) => !notification.isRead).length

  const readMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  const readAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  useEffect(() => {
    const socket = connectSocket()
    if (!socket) return
    const handleNewNotification = () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    }
    socket.on('notification:new', handleNewNotification)
    return () => {
      socket.off('notification:new', handleNewNotification)
    }
  }, [queryClient])

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 ? (
          <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border bg-popover shadow-xl animate-fade-in sm:w-96">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div>
              <p className="text-sm font-semibold">Notifications</p>
              <p className="text-xs text-muted-foreground">{unread} unread</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => readAllMutation.mutate()}
              disabled={unread === 0}
              icon={<CheckCheck className="h-4 w-4" />}
            >
              Mark all
            </Button>
          </div>
          <div className="max-h-96 overflow-y-auto scrollbar-thin">
            {notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">You're all caught up.</p>
            ) : (
              notifications.slice(0, 10).map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => {
                    readMutation.mutate(notification.id)
                    setOpen(false)
                    if (notification.link) navigate(notification.link)
                  }}
                  className={cn(
                    'flex w-full gap-3 border-b px-4 py-3 text-left transition hover:bg-muted/60 last:border-b-0',
                    !notification.isRead && 'bg-primary/5',
                  )}
                >
                  <span
                    className={cn(
                      'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                      typeColors[notification.type] ?? 'bg-slate-400',
                      notification.isRead && 'opacity-30',
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                      <span className="text-sm font-medium">{notification.title}</span>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {relativeTime(notification.createdAt)}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{notification.message}</span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
