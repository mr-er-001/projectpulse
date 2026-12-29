import prisma from '../config/database';
import ApiError from '../utils/apiError';
import type { AuthUser } from './projectAccess.service';
import { getProjectAccess, requireProjectManager, requireProjectReviewer } from './projectAccess.service';
import { createNotification, notifyProjectMembers } from './notification.service';
import { recalculateProjectContributions } from './contribution.service';
import { logActivity } from './activity.service';
import { broadcastToProject } from '../realtime/socket';

const publicUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  phone: true,
  profileImage: true,
  isActive: true,
  isEmailVerified: true,
  departmentId: true,
  createdAt: true,
  department: true,
} as const;

const taskInclude = {
  project: { select: { id: true, title: true, supervisorId: true } },
  assignments: { include: { user: { select: publicUserSelect } } },
  submissions: {
    include: {
      attachments: true,
      submittedBy: { select: publicUserSelect },
    },
    orderBy: { createdAt: 'desc' as const },
  },
  comments: {
    include: { user: { select: publicUserSelect } },
    orderBy: { createdAt: 'asc' as const },
  },
  attachments: true,
  history: { orderBy: { createdAt: 'desc' as const } },
} as const;

function taskVisibility(user: AuthUser, filters: any) {
  const where: any = {};

  if (user.role === 'TEACHER') {
    where.project = { supervisorId: user.id };
  } else if (user.role === 'STUDENT') {
    where.project = { members: { some: { userId: user.id } } };
  }

  if (filters.projectId) where.projectId = filters.projectId;
  if (filters.assignedToMe) where.assignments = { some: { userId: user.id } };
  if (filters.status && filters.status !== 'ALL') where.status = filters.status;
  if (filters.search) {
    where.OR = [
      { title: { contains: filters.search } },
      { description: { contains: filters.search } },
    ];
  }

  return where;
}

async function getTaskWithAccess(user: AuthUser, id: string) {
  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) throw ApiError.notFound('Task not found');
  await getProjectAccess(user, task.projectId);
  return task;
}

async function fullTask(id: string) {
  return prisma.task.findUniqueOrThrow({ where: { id }, include: taskInclude });
}

export async function listTasks(user: AuthUser, filters: any = {}) {
  return prisma.task.findMany({
    where: taskVisibility(user, filters),
    include: taskInclude,
    orderBy: { dueDate: 'asc' },
  });
}

export async function myTasks(user: AuthUser) {
  return prisma.task.findMany({
    where: { assignments: { some: { userId: user.id } } },
    include: taskInclude,
    orderBy: { dueDate: 'asc' },
  });
}

export async function createTask(user: AuthUser, data: any) {
  if (!data.projectId) throw ApiError.badRequest('Project is required');
  await getProjectAccess(user, data.projectId);

  const assigneeIds: string[] = Array.from(new Set((data.assigneeIds as string[] | undefined) ?? [])).filter(Boolean);

  if (assigneeIds.length > 0) {
    const members = await prisma.projectMember.findMany({
      where: { projectId: data.projectId, userId: { in: assigneeIds } },
      select: { userId: true },
    });
    if (members.length !== assigneeIds.length) {
      throw ApiError.badRequest('All assignees must be members of the project');
    }
  }

  const task = await prisma.task.create({
    data: {
      projectId: data.projectId,
      title: data.title,
      description: data.description ?? '',
      priority: data.priority ?? 'MEDIUM',
      dueDate: new Date(data.dueDate),
      startDate: data.startDate ? new Date(data.startDate) : new Date(),
      estimatedEffort: data.estimatedEffort ?? null,
      status: 'TODO',
      completionPercentage: 0,
      assignments: {
        create: assigneeIds.map((userId) => ({ userId })),
      },
      history: {
        create: { action: 'TASK_CREATED', performedBy: user.id, details: `Created by user ${user.id}` },
      },
    },
    include: taskInclude,
  });

  await Promise.all(
    assigneeIds
      .filter((userId) => userId !== user.id)
      .map((userId) =>
        createNotification({
          userId,
          type: 'TASK_ASSIGNED',
          title: 'New task assigned',
          message: `You were assigned the task "${task.title}".`,
          link: `/tasks/${task.id}`,
        }),
      ),
  );

  await logActivity({
    userId: user.id,
    action: 'TASK_CREATED',
    entityType: 'task',
    entityId: task.id,
    details: { title: task.title, projectId: task.projectId },
  });

  broadcastToProject(task.projectId, 'task:changed', { action: 'create', taskId: task.id });

  return task;
}

export async function getTaskById(user: AuthUser, id: string) {
  await getTaskWithAccess(user, id);
  return fullTask(id);
}

export async function updateTask(user: AuthUser, id: string, data: any) {
  const existing = await getTaskWithAccess(user, id);

  const allowed = [
    'title',
    'description',
    'priority',
    'dueDate',
    'startDate',
    'estimatedEffort',
    'actualEffort',
    'completionPercentage',
    'status',
  ];
  const updates: any = {};
  for (const key of allowed) {
    if (data[key] !== undefined) updates[key] = data[key];
  }
  if (updates.dueDate) updates.dueDate = new Date(updates.dueDate);
  if (updates.startDate) updates.startDate = new Date(updates.startDate);

  if (updates.status === 'APPROVED' && updates.completionPercentage === undefined) {
    updates.completionPercentage = 100;
  }

  const changes = Object.keys(updates).filter(
    (key) => String((existing as any)[key] ?? '') !== String(updates[key] ?? ''),
  );

  await prisma.task.update({ where: { id }, data: updates });

  if (changes.length > 0) {
    await prisma.taskHistory.create({
      data: {
        taskId: id,
        action: 'TASK_UPDATED',
        performedBy: user.id,
        details: `Updated: ${changes.join(', ')}`,
      },
    });
  }

  if (updates.dueDate && changes.includes('dueDate')) {
    const assignees = await prisma.taskAssignment.findMany({ where: { taskId: id }, select: { userId: true } });
    await Promise.all(
      assignees
        .filter((entry) => entry.userId !== user.id)
        .map((entry) =>
          createNotification({
            userId: entry.userId,
            type: 'TASK_DEADLINE_CHANGED',
            title: 'Task deadline changed',
            message: `The deadline for "${existing.title}" was updated.`,
            link: `/tasks/${id}`,
          }),
        ),
    );
  }

  await logActivity({
    userId: user.id,
    action: 'TASK_UPDATED',
    entityType: 'task',
    entityId: id,
    details: { title: existing.title, fields: changes },
  });

  broadcastToProject(existing.projectId, 'task:changed', { action: 'update', taskId: id });

  return fullTask(id);
}

export async function updateTaskStatus(user: AuthUser, id: string, status: string) {
  const existing = await getTaskWithAccess(user, id);

  const completion =
    status === 'APPROVED' ? 100 : status === 'UNDER_REVIEW' ? 95 : status === 'SUBMITTED' ? 90 : undefined;

  await prisma.task.update({
    where: { id },
    data: {
      status: status as any,
      ...(completion !== undefined ? { completionPercentage: completion } : {}),
    },
  });

  await prisma.taskHistory.create({
    data: {
      taskId: id,
      action: 'STATUS_CHANGED',
      performedBy: user.id,
      details: `Status changed to ${status}`,
    },
  });

  await logActivity({
    userId: user.id,
    action: 'TASK_STATUS_CHANGED',
    entityType: 'task',
    entityId: id,
    details: { status },
  });

  broadcastToProject(existing.projectId, 'task:changed', { action: 'status', taskId: id, status });

  return fullTask(id);
}

export async function submitTask(
  user: AuthUser,
  id: string,
  data: { notes?: string },
  files: Express.Multer.File[] = [],
) {
  const task = await getTaskWithAccess(user, id);

  if (files.length > 0) {
    // Files are written to disk by multer; metadata is stored below.
  }

  const submission = await prisma.taskSubmission.create({
    data: {
      taskId: id,
      submittedById: user.id,
      submissionNotes: data.notes ?? '',
      status: 'PENDING',
      attachments: {
        create: files.map((file) => ({
          fileName: file.filename,
          originalName: file.originalname,
          filePath: file.filename,
          mimeType: file.mimetype,
          fileSize: file.size,
          uploadedById: user.id,
        })),
      },
    },
  });

  await prisma.task.update({
    where: { id },
    data: { status: 'SUBMITTED', completionPercentage: 90 },
  });

  await prisma.taskHistory.create({
    data: {
      taskId: id,
      action: 'TASK_SUBMITTED',
      performedBy: user.id,
      details: `Submission ${submission.id} created`,
    },
  });

  const project = await prisma.project.findUnique({ where: { id: task.projectId } });
  if (project && project.supervisorId !== user.id) {
    await createNotification({
      userId: project.supervisorId,
      type: 'TASK_SUBMITTED',
      title: 'Task submitted for review',
      message: `"${task.title}" was submitted for review.`,
      link: `/tasks/${id}`,
    });
  }

  await logActivity({
    userId: user.id,
    action: 'TASK_SUBMITTED',
    entityType: 'task',
    entityId: id,
    details: { submissionId: submission.id, attachments: files.length },
  });

  await recalculateProjectContributions(task.projectId);

  broadcastToProject(task.projectId, 'task:changed', { action: 'submit', taskId: id });

  return fullTask(id);
}

export async function reviewSubmission(
  user: AuthUser,
  taskId: string,
  submissionId: string,
  data: { status: 'APPROVED' | 'REVISION_REQUIRED' | 'REJECTED'; reviewNotes?: string },
) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) throw ApiError.notFound('Task not found');
  await requireProjectReviewer(user, task.projectId);

  const submission = await prisma.taskSubmission.findUnique({ where: { id: submissionId } });
  if (!submission || submission.taskId !== taskId) {
    throw ApiError.notFound('Submission not found');
  }

  const status = data.status ?? 'APPROVED';
  await prisma.taskSubmission.update({
    where: { id: submissionId },
    data: {
      status,
      reviewNotes: data.reviewNotes ?? null,
      reviewedById: user.id,
      reviewedAt: new Date(),
    },
  });

  const taskStatus = status === 'APPROVED' ? 'APPROVED' : 'REVISION_REQUIRED';
  const completion = status === 'APPROVED' ? 100 : 75;

  await prisma.task.update({
    where: { id: taskId },
    data: { status: taskStatus, completionPercentage: completion },
  });

  await prisma.taskHistory.create({
    data: {
      taskId,
      action: 'SUBMISSION_REVIEWED',
      performedBy: user.id,
      details: `Submission ${submissionId}: ${status}`,
    },
  });

  await createNotification({
    userId: submission.submittedById,
    type: status === 'APPROVED' ? 'TASK_APPROVED' : 'TASK_REVISION_REQUIRED',
    title: status === 'APPROVED' ? 'Submission approved' : 'Revision requested',
    message:
      status === 'APPROVED'
        ? `Your submission for "${task.title}" was approved.`
        : `Your submission for "${task.title}" needs revision.`,
    link: `/tasks/${taskId}`,
  });

  await logActivity({
    userId: user.id,
    action: 'SUBMISSION_REVIEWED',
    entityType: 'task',
    entityId: taskId,
    details: { submissionId, status },
  });

  await recalculateProjectContributions(task.projectId);

  broadcastToProject(task.projectId, 'task:changed', { action: 'review', taskId });

  return fullTask(taskId);
}

export async function addComment(user: AuthUser, taskId: string, content: string) {
  if (!content || !content.trim()) throw ApiError.badRequest('Comment cannot be empty');
  const task = await getTaskWithAccess(user, taskId);

  const comment = await prisma.taskComment.create({
    data: { taskId, userId: user.id, content: content.trim(), isPrivate: false },
  });

  await logActivity({
    userId: user.id,
    action: 'TASK_COMMENTED',
    entityType: 'task',
    entityId: taskId,
    details: { commentId: comment.id },
  });

  const project = await prisma.project.findUnique({ where: { id: task.projectId } });
  if (project) {
    await notifyProjectMembers(
      project.id,
      {
        type: 'SYSTEM',
        title: 'New task comment',
        message: `A comment was added to "${task.title}".`,
        link: `/tasks/${taskId}`,
      },
      [user.id],
    );
  }

  broadcastToProject(task.projectId, 'task:changed', { action: 'comment', taskId });

  return fullTask(taskId);
}

export async function deleteTask(user: AuthUser, id: string) {
  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) throw ApiError.notFound('Task not found');
  await requireProjectManager(user, task.projectId);
  await prisma.task.delete({ where: { id } });
  await logActivity({
    userId: user.id,
    action: 'TASK_DELETED',
    entityType: 'task',
    entityId: id,
    details: { title: task.title },
  });
  broadcastToProject(task.projectId, 'task:changed', { action: 'delete', taskId: id });
  return { message: 'Task deleted' };
}
