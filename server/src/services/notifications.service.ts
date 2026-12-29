import prisma from '../config/database';

export async function list(userId: string) {
  return prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
}
export async function markRead(userId: string, id: string) {
  await prisma.notification.updateMany({ where: { id, userId }, data: { isRead: true, readAt: new Date() } });
}
export async function markAllRead(userId: string) {
  await prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true, readAt: new Date() } });
}
export async function unreadCount(userId: string) {
  return prisma.notification.count({ where: { userId, isRead: false } });
}

