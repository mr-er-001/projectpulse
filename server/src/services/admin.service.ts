import prisma from '../config/database';
import ApiError from '../utils/apiError';
import { hashPassword } from '../utils/password';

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

export async function listUsers(filters: any = {}) {
  const where: any = {};
  if (filters.role) where.role = filters.role;
  if (filters.departmentId) where.departmentId = filters.departmentId;
  if (filters.search) {
    where.OR = [
      { firstName: { contains: filters.search } },
      { lastName: { contains: filters.search } },
      { email: { contains: filters.search } },
    ];
  }

  return prisma.user.findMany({
    where,
    select: publicUserSelect,
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
  });
}

export async function createUser(data: any) {
  if (!data.email) throw ApiError.badRequest('Email is required');
  const email = String(data.email).trim().toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw ApiError.conflict('A user with that email already exists');

  const password = data.password ? String(data.password) : 'ChangeMe123!';
  if (password.length < 8) {
    throw ApiError.badRequest('Password must be at least 8 characters');
  }

  return prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword(password),
      firstName: data.firstName,
      lastName: data.lastName,
      role: data.role || 'STUDENT',
      departmentId: data.departmentId || null,
      phone: data.phone || null,
      isActive: data.isActive ?? true,
      isEmailVerified: true,
    },
    select: publicUserSelect,
  });
}

export async function updateUser(id: string, data: any) {
  const allowed = ['firstName', 'lastName', 'phone', 'role', 'departmentId', 'isActive'];
  const updates: any = {};
  for (const key of allowed) {
    if (data[key] !== undefined) updates[key] = data[key];
  }

  return prisma.user.update({ where: { id }, data: updates, select: publicUserSelect });
}

export async function listDepartments() {
  return prisma.department.findMany({ orderBy: { name: 'asc' } });
}

export async function createDepartment(data: any) {
  return prisma.department.create({
    data: {
      name: data.name,
      code: data.code,
      description: data.description ?? null,
      isActive: data.isActive ?? true,
    },
  });
}

export async function listCourses() {
  return prisma.course.findMany({
    include: { department: true },
    orderBy: { name: 'asc' },
  });
}

export async function createCourse(data: any) {
  return prisma.course.create({
    data: {
      name: data.name,
      code: data.code,
      description: data.description ?? null,
      departmentId: data.departmentId,
      isActive: data.isActive ?? true,
    },
    include: { department: true },
  });
}

export async function listSessions() {
  return prisma.academicSession.findMany({ orderBy: { startDate: 'desc' } });
}

export async function createSession(data: any) {
  return prisma.academicSession.create({
    data: {
      name: data.name,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      isActive: data.isActive ?? true,
    },
  });
}

export async function activity() {
  return prisma.activityLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: { user: { select: publicUserSelect } },
  });
}
