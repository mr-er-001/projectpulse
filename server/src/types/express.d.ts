import type { UserRole } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        firstName: string;
        lastName: string;
        role: UserRole;
        departmentId: string | null;
      };
    }
  }
}

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    role?: UserRole;
    csrfSecret?: string;
  }
}

export {};
