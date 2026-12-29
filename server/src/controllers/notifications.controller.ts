import type { Request, Response } from 'express';
import * as notificationsService from '../services/notifications.service';

export async function list(req: Request, res: Response) {
  const notifications = await notificationsService.list(req.user!.id);
  res.json({ notifications });
}
export async function markRead(req: Request, res: Response) {
  await notificationsService.markRead(req.user!.id, req.params.id);
  res.json({ message: 'Marked as read' });
}
export async function markAllRead(req: Request, res: Response) {
  await notificationsService.markAllRead(req.user!.id);
  res.json({ message: 'All marked as read' });
}
export async function unreadCount(req: Request, res: Response) {
  const count = await notificationsService.unreadCount(req.user!.id);
  res.json({ count });
}

