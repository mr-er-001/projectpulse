import type { Request, Response } from 'express';
import * as contributionsService from '../services/contribution.service';
import { getProjectAccess, requireProjectReviewer } from '../services/projectAccess.service';
import prisma from '../config/database';
import ApiError from '../utils/apiError';

export async function listForProject(req: Request, res: Response) {
  await getProjectAccess(req.user!, req.params.projectId);
  const contributions = await contributionsService.getProjectContributions(req.params.projectId);
  res.json({ contributions });
}

export async function recalculateForProject(req: Request, res: Response) {
  await requireProjectReviewer(req.user!, req.params.projectId);
  const contributions = await contributionsService.recalculateProjectContributions(
    req.params.projectId,
  );
  const hydrated = await contributionsService.getProjectContributions(req.params.projectId);
  res.json({ contributions: hydrated.length > 0 ? hydrated : contributions });
}

export async function adjust(req: Request, res: Response) {
  const record = await prisma.contributionRecord.findUnique({
    where: { id: req.params.recordId },
  });
  if (!record) throw ApiError.notFound('Contribution record not found');

  await requireProjectReviewer(req.user!, record.projectId);

  await contributionsService.adjustContribution(record.id, req.user!.id, req.body);

  const [contribution] = await contributionsService.getProjectContributions(record.projectId).then(
    (records) => records.filter((entry) => entry.id === record.id),
  );

  res.json({ contribution });
}

export async function mine(req: Request, res: Response) {
  const contributions = await prisma.contributionRecord.findMany({
    where: { userId: req.user!.id },
    include: {
      project: { select: { id: true, title: true, status: true } },
      adjustments: {
        include: { adjustedBy: { select: { id: true, firstName: true, lastName: true } } },
        orderBy: { createdAt: 'desc' },
      },
    },
    orderBy: { totalScore: 'desc' },
  });

  res.json({ contributions });
}
