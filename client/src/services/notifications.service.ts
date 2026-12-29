import { api, delay, isDemoMode, readDemoUser } from '../lib/api'
import { demoStore } from '../lib/mockData'
import type { Notification } from '../types'

function extract(data: Notification[] | { items?: Notification[]; notifications?: Notification[] }): Notification[] {
  if (Array.isArray(data)) return data
  return data.items ?? data.notifications ?? []
}

export async function listNotifications(): Promise<Notification[]> {
  if (isDemoMode()) {
    await delay(150)
    const user = readDemoUser()
    if (!user) return []
    return demoStore.notifications
      .filter((notification) => notification.userId === user.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }
  const response = await api.get<Notification[] | { items: Notification[] }>('/notifications')
  return extract(response.data)
}

export async function markNotificationRead(id: string): Promise<void> {
  if (isDemoMode()) {
    await delay(80)
    const notification = demoStore.notifications.find((entry) => entry.id === id)
    if (notification) {
      notification.isRead = true
      notification.readAt = new Date().toISOString()
    }
    return
  }
  await api.patch(`/notifications/${id}/read`)
}

export async function markAllNotificationsRead(): Promise<void> {
  if (isDemoMode()) {
    await delay(120)
    const user = readDemoUser()
    demoStore.notifications.forEach((notification) => {
      if (notification.userId === user?.id) {
        notification.isRead = true
        notification.readAt = new Date().toISOString()
      }
    })
    return
  }
  await api.patch('/notifications/read-all')
}

export async function unreadCount(): Promise<number> {
  const notifications = await listNotifications()
  return notifications.filter((notification) => !notification.isRead).length
}
