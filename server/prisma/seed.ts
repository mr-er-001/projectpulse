import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/utils/password';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create Admin
  const admin = await prisma.user.upsert({
    where: { email: 'admin@projectpulse.edu' },
    update: {},
    create: {
      email: 'admin@projectpulse.edu',
      passwordHash: await hashPassword('Admin@123'),
      firstName: 'System',
      lastName: 'Admin',
      role: 'ADMIN',
      isActive: true,
      isEmailVerified: true,
    },
  });
  console.log('✓ Created admin:', admin.email);

  // Create Department
  const dept = await prisma.department.upsert({
    where: { code: 'CS' },
    update: {},
    create: {
      name: 'Computer Science',
      code: 'CS',
      description: 'Department of Computer Science',
      isActive: true,
    },
  });
  console.log('✓ Created department:', dept.name);

  // Create Course
  const course = await prisma.course.upsert({
    where: { code_departmentId: { code: 'SE-401', departmentId: dept.id } },
    update: {},
    create: {
      name: 'Software Engineering',
      code: 'SE-401',
      description: 'Software Engineering Project Course',
      departmentId: dept.id,
      isActive: true,
    },
  });
  console.log('✓ Ensured course:', course.name);

  // Create Academic Session
  const session = await prisma.academicSession.upsert({
    where: { name: 'Fall 2026' },
    update: {},
    create: {
      name: 'Fall 2026',
      startDate: new Date('2026-09-01'),
      endDate: new Date('2026-12-31'),
      isActive: true,
    },
  });
  console.log('✓ Created session:', session.name);

  // Create Teacher
  const teacher = await prisma.user.upsert({
    where: { email: 'teacher1@projectpulse.edu' },
    update: {},
    create: {
      email: 'teacher1@projectpulse.edu',
      passwordHash: await hashPassword('Teacher@123'),
      firstName: 'Ahmed',
      lastName: 'Khan',
      role: 'TEACHER',
      departmentId: dept.id,
      isActive: true,
      isEmailVerified: true,
    },
  });
  console.log('✓ Created teacher:', teacher.email);

  // Create Students
  const student1 = await prisma.user.upsert({
    where: { email: 'student1@projectpulse.edu' },
    update: {},
    create: {
      email: 'student1@projectpulse.edu',
      passwordHash: await hashPassword('Student@123'),
      firstName: 'Ali',
      lastName: 'Hassan',
      role: 'STUDENT',
      departmentId: dept.id,
      isActive: true,
      isEmailVerified: true,
    },
  });

  const student2 = await prisma.user.upsert({
    where: { email: 'student2@projectpulse.edu' },
    update: {},
    create: {
      email: 'student2@projectpulse.edu',
      passwordHash: await hashPassword('Student@123'),
      firstName: 'Sara',
      lastName: 'Ahmed',
      role: 'STUDENT',
      departmentId: dept.id,
      isActive: true,
      isEmailVerified: true,
    },
  });

  const student3 = await prisma.user.upsert({
    where: { email: 'student3@projectpulse.edu' },
    update: {},
    create: {
      email: 'student3@projectpulse.edu',
      passwordHash: await hashPassword('Student@123'),
      firstName: 'Usman',
      lastName: 'Ali',
      role: 'STUDENT',
      departmentId: dept.id,
      isActive: true,
      isEmailVerified: true,
    },
  });
  console.log('✓ Created students');

  // Create a sample project (idempotent: reuse it if it already exists)
  const existingProject = await prisma.project.findFirst({
    where: { title: 'E-Commerce Web Application', courseId: course.id },
  });

  const project =
    existingProject ??
    (await prisma.project.create({
      data: {
        title: 'E-Commerce Web Application',
        description: 'Build a full-featured e-commerce platform with cart, checkout, and admin panel',
        courseId: course.id,
        academicSessionId: session.id,
        supervisorId: teacher.id,
        creatorId: student1.id,
        groupName: 'Team Alpha',
        startDate: new Date('2026-10-01'),
        deadline: new Date('2026-12-15'),
        status: 'IN_PROGRESS',
        members: {
          create: [
            { userId: student1.id, isLeader: true },
            { userId: student2.id, isLeader: false },
            { userId: student3.id, isLeader: false },
          ],
        },
      },
    }));
  console.log('✓ Ensured sample project:', project.title);

  // Sample tasks for the demo project
  const sampleTasks = [
    {
      title: 'Design database schema',
      description: 'Model users, products, orders and payments. Document the ER diagram.',
      priority: 'HIGH' as const,
      status: 'APPROVED' as const,
      dueDate: new Date('2026-10-20'),
      estimatedEffort: 12,
      actualEffort: 14,
      completionPercentage: 100,
      assigneeId: student1.id,
    },
    {
      title: 'Build product catalogue UI',
      description: 'Product grid, filters, search and product detail page.',
      priority: 'MEDIUM' as const,
      status: 'IN_PROGRESS' as const,
      dueDate: new Date('2026-11-15'),
      estimatedEffort: 20,
      actualEffort: 8,
      completionPercentage: 40,
      assigneeId: student2.id,
    },
    {
      title: 'Implement checkout flow',
      description: 'Cart persistence, order summary, payment stub and confirmation screen.',
      priority: 'URGENT' as const,
      status: 'TODO' as const,
      dueDate: new Date('2026-11-30'),
      estimatedEffort: 24,
      actualEffort: null,
      completionPercentage: 0,
      assigneeId: student3.id,
    },
  ];

  for (const task of sampleTasks) {
    const existingTask = await prisma.task.findFirst({
      where: { projectId: project.id, title: task.title },
    });
    if (existingTask) continue;

    await prisma.task.create({
      data: {
        projectId: project.id,
        title: task.title,
        description: task.description,
        priority: task.priority,
        status: task.status,
        dueDate: task.dueDate,
        startDate: new Date('2026-10-01'),
        estimatedEffort: task.estimatedEffort,
        actualEffort: task.actualEffort,
        completionPercentage: task.completionPercentage,
        assignments: { create: [{ userId: task.assigneeId }] },
        history: {
          create: { action: 'TASK_CREATED', performedBy: student1.id, details: 'Seeded demo task' },
        },
      },
    });
  }
  console.log('✓ Ensured sample tasks');

  console.log('\n✅ Seeding completed!');
  console.log('\nDefault credentials:');
  console.log('  Admin: admin@projectpulse.edu / Admin@123');
  console.log('  Teacher: teacher1@projectpulse.edu / Teacher@123');
  console.log('  Student: student1@projectpulse.edu / Student@123');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
