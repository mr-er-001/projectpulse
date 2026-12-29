import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@prisma/client';
import prisma from '../config/database';
import ApiError from '../utils/apiError';

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const userId = req.session?.userId;
    if (!userId) {
      throw ApiError.unauthorized();
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        departmentId: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      req.session?.destroy(() => undefined);
      throw ApiError.unauthorized('Your account is inactive or no longer exists');
    }

    req.user = {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      departmentId: user.departmentId,
    };

    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(ApiError.unauthorized());
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(ApiError.forbidden());
      return;
    }
    next();
  };
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  return requireRole('ADMIN')(req, res, next);
}

export function requireStaff(req: Request, res: Response, next: NextFunction) {
  return requireRole('ADMIN', 'TEACHER')(req, res, next);
}
