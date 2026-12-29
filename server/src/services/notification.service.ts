import type { NotificationType, Prisma } from '@prisma/client';
import prisma from '../config/database';
import { getIO } from '../realtime/socket';

interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  data?: Prisma.InputJsonValue;
}

export async function createNotification(input: CreateNotificationInput) {
  const notification = await prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      link: input.link,
      data: input.data === undefined ? undefined : JSON.stringify(input.data),
    },
  });

  try {
    getIO()?.to(`user:${input.userId}`).emit('notification:new', notification);
  } catch {
    // Realtime is best-effort.
  }

  return notification;
}

export async function createNotifications(inputs: CreateNotificationInput[]) {
  const unique = new Map<string, CreateNotificationInput>();
  for (const input of inputs) unique.set(input.userId, input);
  await Promise.all([...unique.values()].map((input) => createNotification(input)));
}

export async function notifyProjectMembers(
  projectId: string,
  input: Omit<CreateNotificationInput, 'userId'>,
  excludeUserIds: string[] = [],
) {
  const members = await prisma.projectMember.findMany({
    where: { projectId, userId: { notIn: excludeUserIds } },
    select: { userId: true },
  });

  await createNotifications(
    members.map((member) => ({ ...input, userId: member.userId })),
  );
}
