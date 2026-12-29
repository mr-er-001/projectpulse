import crypto from 'crypto';
import prisma from '../config/database';
import ApiError from '../utils/apiError';
import { getProjectAccess, requireProjectManager, type AuthUser } from './projectAccess.service';
import { logActivity } from './activity.service';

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
  lastLoginAt: true,
  createdAt: true,
  department: true,
} as const;

const projectInclude = {
  course: true,
  academicSession: true,
  supervisor: { select: publicUserSelect },
  creator: { select: publicUserSelect },
  members: {
    include: { user: { select: publicUserSelect } },
    orderBy: { joinedAt: 'asc' as const },
  },
  tasks: {
    include: {
      assignments: { include: { user: { select: publicUserSelect } } },
      submissions: { include: { attachments: true, submittedBy: { select: publicUserSelect } } },
      comments: { include: { user: { select: publicUserSelect } }, orderBy: { createdAt: 'asc' as const } },
      attachments: true,
    },
    orderBy: { createdAt: 'asc' as const },
  },
  contributionRecords: {
    include: {
      adjustments: {
        include: { adjustedBy: { select: { id: true, firstName: true, lastName: true } } },
        orderBy: { createdAt: 'desc' as const },
      },
    },
    orderBy: { totalScore: 'desc' as const },
  },
  peerEvaluations: {
    include: { evaluatee: { select: publicUserSelect }, evaluator: { select: publicUserSelect } },
  },
} as const;

function buildVisibility(user: AuthUser, filters: any) {
  const where: any = {};

  if (user.role === 'TEACHER') {
    where.supervisorId = user.id;
  } else if (user.role === 'STUDENT') {
    where.members = { some: { userId: user.id } };
  }

  if (filters.status && filters.status !== 'ALL') where.status = filters.status;
  if (filters.search) {
    where.OR = [
      { title: { contains: filters.search } },
      { description: { contains: filters.search } },
      { groupName: { contains: filters.search } },
    ];
  }

  return where;
}

export async function listProjects(user: AuthUser, filters: any = {}) {
  return prisma.project.findMany({
    where: { ...buildVisibility(user, filters), isArchived: false },
    include: projectInclude,
    orderBy: { updatedAt: 'desc' },
  });
}

export async function createProject(
  user: AuthUser,
  data: any,
) {
  const course = await prisma.course.findUnique({ where: { id: data.courseId } });
  if (!course) throw ApiError.badRequest('Course not found');

  const session = await prisma.academicSession.findUnique({ where: { id: data.academicSessionId } });
  if (!session) throw ApiError.badRequest('Academic session not found');

  const supervisorId = data.supervisorId || user.id;
  const supervisor = await prisma.user.findUnique({ where: { id: supervisorId } });
  if (!supervisor || (supervisor.role !== 'TEACHER' && supervisor.role !== 'ADMIN')) {
    throw ApiError.badRequest('Selected supervisor is not a teacher');
  }

  const memberIds: string[] = Array.from(
    new Set([user.id, ...((data.memberIds as string[] | undefined) ?? [])].filter(Boolean)),
  );

  if (memberIds.length > 0) {
    const existing = await prisma.user.count({ where: { id: { in: memberIds }, isActive: true } });
    if (existing !== memberIds.length) {
      throw ApiError.badRequest('One or more selected members do not exist');
    }
  }

  const project = await prisma.project.create({
    data: {
      title: data.title,
      description: data.description,
      courseId: data.courseId,
      academicSessionId: data.academicSessionId,
      supervisorId,
      creatorId: user.id,
      groupName: data.groupName ?? null,
      startDate: new Date(data.startDate),
      deadline: new Date(data.deadline),
      status: data.status ?? 'PLANNING',
      members: {
        create: memberIds.map((userId) => ({
          userId,
          isLeader: userId === user.id,
        })),
      },
    },
    include: projectInclude,
  });

  await logActivity({
    userId: user.id,
    action: 'PROJECT_CREATED',
    entityType: 'project',
    entityId: project.id,
    details: { title: project.title },
  });

  return project;
}

export async function getProjectById(user: AuthUser, id: string) {
  await getProjectAccess(user, id);
  const project = await prisma.project.findUnique({
    where: { id },
    include: projectInclude,
  });
  if (!project) throw ApiError.notFound('Project not found');
  return project;
}

export async function updateProject(
  user: AuthUser,
  id: string,
  data: any,
) {
  await requireProjectManager(user, id);

  const allowed = ['title', 'description', 'groupName', 'status', 'deadline', 'startDate', 'isArchived'];
  const updates: any = {};
  for (const key of allowed) {
    if (data[key] !== undefined) updates[key] = data[key];
  }
  if (updates.deadline) updates.deadline = new Date(updates.deadline);
  if (updates.startDate) updates.startDate = new Date(updates.startDate);

  const project = await prisma.project.update({
    where: { id },
    data: updates,
    include: projectInclude,
  });

  await logActivity({
    userId: user.id,
    action: 'PROJECT_UPDATED',
    entityType: 'project',
    entityId: id,
    details: { title: project.title, fields: Object.keys(updates) },
  });

  return project;
}

export async function deleteProject(user: AuthUser, id: string) {
  await requireProjectManager(user, id);
  await prisma.project.update({ where: { id }, data: { isArchived: true } });
  await logActivity({
    userId: user.id,
    action: 'PROJECT_ARCHIVED',
    entityType: 'project',
    entityId: id,
  });
  return { message: 'Project archived' };
}

export async function inviteMember(
  user: AuthUser,
  projectId: string,
  email: string,
) {
  await requireProjectManager(user, projectId);

  const normalizedEmail = String(email).trim().toLowerCase();
  if (!normalizedEmail) throw ApiError.badRequest('Email is required');

  const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existingUser) {
    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: existingUser.id } },
    });
    if (membership) throw ApiError.conflict('That user is already a member of this project');

    await prisma.projectMember.create({
      data: { projectId, userId: existingUser.id, isLeader: false },
    });

    await prisma.notification.create({
      data: {
        userId: existingUser.id,
        type: 'GROUP_INVITATION',
        title: 'Added to a project',
        message: `You were added to a project team.`,
        link: `/projects/${projectId}`,
      },
    });

    await logActivity({
      userId: user.id,
      action: 'MEMBER_ADDED',
      entityType: 'project',
      entityId: projectId,
      details: { email: normalizedEmail },
    });

    return { message: `${normalizedEmail} was added to the project` };
  }

  const token = crypto.randomBytes(24).toString('hex');
  await prisma.groupInvitation.create({
    data: {
      projectId,
      inviterId: user.id,
      email: normalizedEmail,
      token,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  await logActivity({
    userId: user.id,
    action: 'MEMBER_INVITED',
    entityType: 'project',
    entityId: projectId,
    details: { email: normalizedEmail },
  });

  return { message: `Invitation queued for ${normalizedEmail}`, token };
}
