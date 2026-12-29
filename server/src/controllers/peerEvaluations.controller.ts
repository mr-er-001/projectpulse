import type { Request, Response } from 'express';
import prisma from '../config/database';
import ApiError from '../utils/apiError';
import { getProjectAccess } from '../services/projectAccess.service';
import { createNotification } from '../services/notification.service';
import { recalculateProjectContributions } from '../services/contribution.service';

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

export async function list(req: Request, res: Response) {
  const access = await getProjectAccess(req.user!, req.params.projectId);

  const where: any = { projectId: req.params.projectId };
  if (req.user!.role === 'STUDENT') {
    // Students only see evaluations they submitted to keep peer feedback confidential.
    where.evaluatorId = req.user!.id;
  } else if (!access.canReview) {
    where.evaluatorId = req.user!.id;
  }

  const evaluations = await prisma.peerEvaluation.findMany({
    where,
    include: {
      evaluatee: { select: publicUserSelect },
      evaluator: { select: publicUserSelect },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ evaluations });
}

export async function submit(req: Request, res: Response) {
  await getProjectAccess(req.user!, req.params.projectId);

  const {
    evaluateeId,
    qualityOfWork,
    reliability,
    timeliness,
    communication,
    teamwork,
    responsibility,
    comments,
  } = req.body as Record<string, any>;

  if (!evaluateeId) throw ApiError.badRequest('Evaluatee is required');
  if (evaluateeId === req.user!.id) throw ApiError.badRequest('You cannot evaluate yourself');

  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId: req.params.projectId, userId: evaluateeId } },
  });
  if (!membership) throw ApiError.badRequest('Selected student is not a member of this project');

  const ratings = [qualityOfWork, reliability, timeliness, communication, teamwork, responsibility];
  if (ratings.some((value) => typeof value !== 'number' || value < 1 || value > 5)) {
    throw ApiError.badRequest('All ratings must be between 1 and 5');
  }

  const overallRating =
    Math.round((ratings.reduce((sum, value) => sum + Number(value), 0) / ratings.length) * 10) / 10;

  const evaluation = await prisma.peerEvaluation.upsert({
    where: {
      projectId_evaluatorId_evaluateeId: {
        projectId: req.params.projectId,
        evaluatorId: req.user!.id,
        evaluateeId,
      },
    },
    create: {
      projectId: req.params.projectId,
      evaluatorId: req.user!.id,
      evaluateeId,
      qualityOfWork,
      reliability,
      timeliness,
      communication,
      teamwork,
      responsibility,
      overallRating,
      comments: comments ?? null,
      isConfidential: true,
    },
    update: {
      qualityOfWork,
      reliability,
      timeliness,
      communication,
      teamwork,
      responsibility,
      overallRating,
      comments: comments ?? null,
    },
    include: {
      evaluatee: { select: publicUserSelect },
      evaluator: { select: publicUserSelect },
    },
  });

  await createNotification({
    userId: evaluateeId,
    type: 'PEER_EVALUATION_PERIOD',
    title: 'New peer evaluation',
    message: 'A teammate submitted feedback about your contribution.',
    link: `/projects/${req.params.projectId}`,
  });

  await recalculateProjectContributions(req.params.projectId);

  res.status(201).json({ evaluation });
}
