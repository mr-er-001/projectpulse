import type { Request } from 'express';
import type { Prisma } from '@prisma/client';
import prisma from '../config/database';

interface ActivityInput {
  userId?: string | null;
  action: string;
  entityType?: string;
  entityId?: string | null;
  details?: Prisma.InputJsonValue;
  req?: Request;
}

export async function logActivity(input: ActivityInput): Promise<void> {
  try {
    await prisma.activityLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        entityType: input.entityType ?? 'system',
        entityId: input.entityId ?? null,
        ipAddress: input.req?.ip,
        userAgent: input.req?.get('user-agent') ?? undefined,
        details: input.details,
      },
    });
  } catch (error) {
    console.error('[activity] failed to record activity', error);
  }
}

interface AuditInput extends ActivityInput {
  resource: string;
  resourceId?: string | null;
  status?: 'success' | 'failure';
}

export async function logAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        resource: input.resource,
        resourceId: input.resourceId ?? null,
        ipAddress: input.req?.ip,
        userAgent: input.req?.get('user-agent') ?? undefined,
        status: input.status ?? 'success',
        details: input.details,
      },
    });
  } catch (error) {
    console.error('[audit] failed to record audit log', error);
  }
}
