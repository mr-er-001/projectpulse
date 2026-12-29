import request from 'supertest';
import type { SuperAgentTest } from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import prisma from '../src/config/database';
import { hashPassword } from '../src/utils/password';

const password = 'VitestPass123';
const studentEmail = 'vitest.student@projectpulse.test';
const teacherEmail = 'vitest.teacher@projectpulse.test';

let studentId: string;
let teacherId: string;

async function getCsrfToken(agent: SuperAgentTest): Promise<string> {
  const response = await agent.get('/api/csrf-token').expect(200);
  expect(response.body.csrfToken).toBeTypeOf('string');
  return response.body.csrfToken as string;
}

beforeAll(async () => {
  const passwordHash = await hashPassword(password);

  const student = await prisma.user.upsert({
    where: { email: studentEmail },
    update: { passwordHash, isActive: true },
    create: {
      email: studentEmail,
      passwordHash,
      firstName: 'Vitest',
      lastName: 'Student',
      role: 'STUDENT',
      isActive: true,
      isEmailVerified: true,
    },
  });
  studentId = student.id;

  const teacher = await prisma.user.upsert({
    where: { email: teacherEmail },
    update: { passwordHash, isActive: true },
    create: {
      email: teacherEmail,
      passwordHash,
      firstName: 'Vitest',
      lastName: 'Teacher',
      role: 'TEACHER',
      isActive: true,
      isEmailVerified: true,
    },
  });
  teacherId = teacher.id;
});

afterAll(async () => {
  const ids = [studentId, teacherId].filter(Boolean);
  if (ids.length > 0) {
    await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } });
    await prisma.activityLog.deleteMany({ where: { userId: { in: ids } } });
    await prisma.notification.deleteMany({ where: { userId: { in: ids } } });
    await prisma.passwordResetToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
  await prisma.$disconnect();
});

describe('health and security', () => {
  it('exposes a health check', async () => {
    const response = await request(app).get('/health').expect(200);
    expect(response.body.status).toBe('ok');
  });

  it('issues a CSRF token', async () => {
    const agent = request.agent(app) as unknown as SuperAgentTest;
    await getCsrfToken(agent);
  });

  it('rejects unauthenticated access to protected endpoints', async () => {
    await request(app).get('/api/auth/me').expect(401);
    await request(app).get('/api/projects').expect(401);
    await request(app).get('/api/notifications').expect(401);
  });

  it('rejects mutations without a CSRF token', async () => {
    await request(app)
      .post('/api/auth/login')
      .send({ email: studentEmail, password })
      .expect(403);
  });
});

describe('authentication flow', () => {
  it('rejects invalid credentials', async () => {
    const agent = request.agent(app) as unknown as SuperAgentTest;
    const token = await getCsrfToken(agent);

    const response = await agent
      .post('/api/auth/login')
      .set('X-CSRF-Token', token)
      .send({ email: studentEmail, password: 'wrong-password' })
      .expect(401);

    expect(response.body.error).toBeDefined();
  });

  it('logs in, returns the current user, and logs out', async () => {
    const agent = request.agent(app) as unknown as SuperAgentTest;
    const token = await getCsrfToken(agent);

    const login = await agent
      .post('/api/auth/login')
      .set('X-CSRF-Token', token)
      .send({ email: studentEmail, password })
      .expect(200);

    expect(login.body.user.email).toBe(studentEmail);
    expect(login.body.user.role).toBe('STUDENT');

    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user.id).toBe(studentId);

    const projects = await agent.get('/api/projects').expect(200);
    expect(Array.isArray(projects.body.projects)).toBe(true);

    const notifications = await agent.get('/api/notifications').expect(200);
    expect(Array.isArray(notifications.body.notifications)).toBe(true);

    await agent.post('/api/auth/logout').set('X-CSRF-Token', token).expect(200);
    await agent.get('/api/auth/me').expect(401);
  });
});
