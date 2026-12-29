import prisma from '../config/database';
import ApiError from '../utils/apiError';
import { hashPassword, verifyPassword } from '../utils/password';
import { hashToken, randomToken } from '../utils/token';
import { sendMail } from '../utils/mailer';
import { logAudit } from './activity.service';
import env from '../config/env';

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
  department: { select: { id: true, name: true, code: true } },
} as const;

export async function authenticate(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: { department: { select: { id: true, name: true, code: true } } },
  });

  if (!user || !user.isActive) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
    select: publicUserSelect,
  });

  return updated;
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: publicUserSelect,
  });
  if (!user) throw ApiError.unauthorized('User no longer exists');
  return user;
}

export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user || !user.isActive) {
    // Do not reveal whether an account exists.
    return { sent: true as const };
  }

  const token = randomToken(32);
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash, expiresAt },
  });

  const resetUrl = `${env.clientUrl}/reset-password?token=${token}`;
  await sendMail({
    to: user.email,
    subject: 'ProjectPulse password reset',
    text: `Use this link to reset your password (valid for 1 hour): ${resetUrl}`,
    html: `<p>Use the link below to reset your ProjectPulse password. It expires in 1 hour.</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
  });

  return {
    sent: true as const,
    // Exposed only outside production to make local testing possible without SMTP.
    devToken: env.isProduction ? undefined : token,
  };
}

export async function resetPassword(token: string, newPassword: string) {
  const tokenHash = hashToken(token);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
    throw ApiError.badRequest('This reset link is invalid or has expired');
  }

  const passwordHash = await hashPassword(newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.passwordResetToken.deleteMany({
      where: { userId: record.userId, id: { not: record.id }, usedAt: null },
    }),
  ]);

  await invalidateUserSessions(record.userId);
  await logAudit({
    userId: record.userId,
    action: 'PASSWORD_RESET',
    resource: 'user',
    resourceId: record.userId,
  });
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw ApiError.notFound('User not found');

  const valid = await verifyPassword(user.passwordHash, currentPassword);
  if (!valid) throw ApiError.badRequest('Current password is incorrect');

  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(newPassword) },
  });
}

export async function bootstrapAdmin(input: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}) {
  const adminCount = await prisma.user.count({ where: { role: 'ADMIN' } });
  if (adminCount > 0) {
    throw ApiError.conflict('An administrator account already exists');
  }

  const admin = await prisma.user.create({
    data: {
      email: input.email.toLowerCase(),
      passwordHash: await hashPassword(input.password),
      firstName: input.firstName,
      lastName: input.lastName,
      role: 'ADMIN',
      isActive: true,
      isEmailVerified: true,
    },
    select: publicUserSelect,
  });

  await logAudit({
    userId: admin.id,
    action: 'ADMIN_BOOTSTRAP',
    resource: 'user',
    resourceId: admin.id,
  });

  return admin;
}

async function invalidateUserSessions(userId: string) {
  try {
    await prisma.$executeRaw`DELETE FROM "session" WHERE sess->>'userId' = ${userId}`;
  } catch {
    // The session table may not exist yet on a fresh install.
  }
}

export async function updateProfile(userId: string, data: any) {
  const user = await prisma.user.update({ where: { id: userId }, data: { firstName: data.firstName, lastName: data.lastName, phone: data.phone, profileImage: data.profileImage }, select: publicUserSelect });
  return user;
}
