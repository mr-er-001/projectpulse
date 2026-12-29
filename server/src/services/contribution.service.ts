import prisma from '../config/database';
import ApiError from '../utils/apiError';
import { logActivity } from './activity.service';
import {
  computeMemberContribution,
  recomputeTotalScore,
  type CalculatorPeerEvaluation,
  type CalculatorTask,
} from './contribution.calculator';

export async function recalculateProjectContributions(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      members: { select: { userId: true } },
      tasks: {
        include: {
          assignments: { select: { userId: true } },
          submissions: {
            select: {
              status: true,
              createdAt: true,
              reviewedAt: true,
              attachments: { select: { id: true } },
            },
          },
        },
      },
      peerEvaluations: { select: { evaluateeId: true, overallRating: true } },
    },
  });

  if (!project) {
    throw ApiError.notFound('Project not found');
  }

  const tasks: CalculatorTask[] = project.tasks.map((task) => ({
    status: task.status,
    priority: task.priority,
    completionPercentage: task.completionPercentage,
    estimatedEffort: task.estimatedEffort,
    actualEffort: task.actualEffort,
    dueDate: task.dueDate,
    assignedUserIds: task.assignments.map((assignment) => assignment.userId),
    submissions: task.submissions.map((submission) => ({
      status: submission.status,
      createdAt: submission.createdAt,
      reviewedAt: submission.reviewedAt,
      attachmentCount: submission.attachments.length,
    })),
  }));

  const evaluations: CalculatorPeerEvaluation[] = project.peerEvaluations.map(
    (evaluation) => ({
      evaluateeId: evaluation.evaluateeId,
      overallRating: evaluation.overallRating,
    }),
  );

  const results = await Promise.all(
    project.members.map(async (member) => {
      const computed = computeMemberContribution(
        member.userId,
        tasks,
        evaluations,
        project.status,
      );

      const record = await prisma.contributionRecord.upsert({
        where: {
          projectId_userId: { projectId, userId: member.userId },
        },
        create: {
          projectId,
          userId: member.userId,
          completionScore: computed.completionScore,
          effortScore: computed.effortScore,
          timelinessScore: computed.timelinessScore,
          evidenceScore: computed.evidenceScore,
          peerEvaluationScore: computed.peerEvaluationScore,
          totalScore: computed.totalScore,
          isProvisional: computed.isProvisional,
          calculatedAt: new Date(),
        },
        update: {
          completionScore: computed.completionScore,
          effortScore: computed.effortScore,
          timelinessScore: computed.timelinessScore,
          evidenceScore: computed.evidenceScore,
          peerEvaluationScore: computed.peerEvaluationScore,
          totalScore: computed.totalScore,
          isProvisional: computed.isProvisional,
          calculatedAt: new Date(),
        },
      });

      return { ...record, tasksAssigned: computed.tasksAssigned, tasksCompleted: computed.tasksCompleted };
    }),
  );

  return results;
}

export async function getProjectContributions(projectId: string) {
  const records = await prisma.contributionRecord.findMany({
    where: { projectId },
    include: {
      adjustments: {
        orderBy: { createdAt: 'desc' },
        include: {
          adjustedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      },
    },
    orderBy: { totalScore: 'desc' },
  });

  const userIds = records.map((record) => record.userId);
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, firstName: true, lastName: true, email: true, profileImage: true },
  });
  const userMap = new Map(users.map((user) => [user.id, user]));

  return records.map((record) => ({
    ...record,
    user: userMap.get(record.userId) ?? null,
  }));
}

export async function adjustContribution(
  recordId: string,
  adjustedById: string,
  input: {
    reason: string;
    newScore?: number;
    component?: 'completion' | 'effort' | 'timeliness' | 'evidence' | 'peer';
  },
) {
  const record = await prisma.contributionRecord.findUnique({ where: { id: recordId } });
  if (!record) throw ApiError.notFound('Contribution record not found');

  const previousScore = record.totalScore;
  const updates: Record<string, number> = {};

  if (input.component && input.newScore !== undefined) {
    const componentField = {
      completion: 'completionScore',
      effort: 'effortScore',
      timeliness: 'timelinessScore',
      evidence: 'evidenceScore',
      peer: 'peerEvaluationScore',
    }[input.component];

    if (!componentField) throw ApiError.badRequest('Unknown contribution component');
    updates[componentField] = Math.min(100, Math.max(0, input.newScore));
  }

  const merged = {
    completionScore: updates.completionScore ?? record.completionScore,
    effortScore: updates.effortScore ?? record.effortScore,
    timelinessScore: updates.timelinessScore ?? record.timelinessScore,
    evidenceScore: updates.evidenceScore ?? record.evidenceScore,
    peerEvaluationScore: updates.peerEvaluationScore ?? record.peerEvaluationScore,
  };

  const newScore =
    input.component && input.newScore !== undefined
      ? recomputeTotalScore(merged)
      : Math.min(100, Math.max(0, input.newScore ?? previousScore));

  const [updated] = await prisma.$transaction([
    prisma.contributionRecord.update({
      where: { id: recordId },
      data: {
        ...merged,
        totalScore: newScore,
        isProvisional: false,
      },
    }),
    prisma.scoreAdjustment.create({
      data: {
        contributionRecordId: recordId,
        adjustedById,
        previousScore,
        newScore,
        reason: input.reason,
        component: input.component ?? null,
      },
    }),
  ]);

  await logActivity({
    userId: adjustedById,
    action: 'CONTRIBUTION_ADJUSTED',
    entityType: 'project',
    entityId: record.projectId,
    details: {
      contributionRecordId: recordId,
      previousScore,
      newScore,
      reason: input.reason,
    },
  });

  return updated;
}
