import type { Project, UserRole } from '@prisma/client';
import prisma from '../config/database';
import ApiError from '../utils/apiError';

export interface AuthUser {
  id: string;
  role: UserRole;
}

export interface ProjectAccess {
  project: Project;
  isAdmin: boolean;
  isSupervisor: boolean;
  isMember: boolean;
  isLeader: boolean;
  canManage: boolean;
  canReview: boolean;
}

export async function getProjectAccess(user: AuthUser, projectId: string): Promise<ProjectAccess> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      members: { where: { userId: user.id } },
    },
  });

  if (!project) {
    throw ApiError.notFound('Project not found');
  }

  const isAdmin = user.role === 'ADMIN';
  const isSupervisor = project.supervisorId === user.id;
  const membership = project.members[0];
  const isMember = Boolean(membership);
  const isLeader = Boolean(membership?.isLeader);
  const canManage = isAdmin || isSupervisor || isLeader;
  const canReview = isAdmin || isSupervisor || isLeader;

  if (!isAdmin && !isSupervisor && !isMember) {
    throw ApiError.forbidden('You are not a member of this project');
  }

  const { members: _members, ...rest } = project;
  return { project: rest, isAdmin, isSupervisor, isMember, isLeader, canManage, canReview };
}

export async function requireProjectManager(user: AuthUser, projectId: string): Promise<ProjectAccess> {
  const access = await getProjectAccess(user, projectId);
  if (!access.canManage) {
    throw ApiError.forbidden('Only project leaders, supervisors or admins can perform this action');
  }
  return access;
}

export async function requireProjectReviewer(user: AuthUser, projectId: string): Promise<ProjectAccess> {
  const access = await getProjectAccess(user, projectId);
  if (!access.canReview) {
    throw ApiError.forbidden('Only project leaders, supervisors or admins can review work');
  }
  return access;
}
