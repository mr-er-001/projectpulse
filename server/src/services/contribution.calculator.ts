import type { ProjectStatus, SubmissionStatus, TaskStatus } from '@prisma/client';

export const CONTRIBUTION_WEIGHTS = {
  completion: 0.4,
  effort: 0.2,
  timeliness: 0.15,
  evidence: 0.15,
  peer: 0.1,
} as const;

export interface CalculatorSubmission {
  status: SubmissionStatus;
  createdAt: Date;
  reviewedAt: Date | null;
  attachmentCount: number;
}

export interface CalculatorTask {
  status: TaskStatus;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  completionPercentage: number;
  estimatedEffort: number | null;
  actualEffort: number | null;
  dueDate: Date;
  assignedUserIds: string[];
  submissions: CalculatorSubmission[];
}

export interface CalculatorPeerEvaluation {
  evaluateeId: string;
  overallRating: number;
}

export interface MemberContribution {
  userId: string;
  completionScore: number;
  effortScore: number;
  timelinessScore: number;
  evidenceScore: number;
  peerEvaluationScore: number;
  totalScore: number;
  isProvisional: boolean;
  tasksAssigned: number;
  tasksCompleted: number;
}

const STATUS_SCORE: Record<TaskStatus, number> = {
  TODO: 0,
  IN_PROGRESS: 30,
  REVISION_REQUIRED: 50,
  SUBMITTED: 70,
  UNDER_REVIEW: 80,
  APPROVED: 100,
};

export function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(Math.min(100, Math.max(0, value)) * 100) / 100;
}

export function computeCompletionScore(tasks: CalculatorTask[]): number {
  if (tasks.length === 0) return 0;
  const total = tasks.reduce((sum, task) => {
    const statusScore = STATUS_SCORE[task.status] ?? 0;
    const progressScore = Math.min(100, Math.max(0, task.completionPercentage));
    return sum + Math.max(statusScore, progressScore);
  }, 0);
  return clampScore(total / tasks.length);
}

export function computeEffortScore(tasks: CalculatorTask[]): number {
  const estimated = tasks.reduce((sum, task) => sum + (task.estimatedEffort ?? 0), 0);
  const actual = tasks.reduce((sum, task) => sum + (task.actualEffort ?? 0), 0);

  if (estimated > 0) {
    return clampScore((actual / estimated) * 100);
  }

  // Without estimates, fall back to a conservative share of completion.
  return clampScore(computeCompletionScore(tasks) * 0.5);
}

function latestSubmission(task: CalculatorTask): CalculatorSubmission | null {
  if (task.submissions.length === 0) return null;
  return [...task.submissions].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  )[0];
}

export function computeTimelinessScore(tasks: CalculatorTask[]): number {
  const submittedTasks = tasks
    .map((task) => ({ task, submission: latestSubmission(task) }))
    .filter((entry): entry is { task: CalculatorTask; submission: CalculatorSubmission } =>
      entry.submission !== null,
    );

  if (submittedTasks.length === 0) return 0;

  const total = submittedTasks.reduce((sum, { task, submission }) => {
    const due = task.dueDate.getTime();
    const submitted = submission.createdAt.getTime();
    if (submitted <= due) return sum + 100;

    const daysLate = (submitted - due) / (1000 * 60 * 60 * 24);
    return sum + Math.max(0, 100 - daysLate * 10);
  }, 0);

  return clampScore(total / submittedTasks.length);
}

export function computeEvidenceScore(tasks: CalculatorTask[]): number {
  const submittedTasks = tasks.filter((task) => task.submissions.length > 0);
  if (submittedTasks.length === 0) return 0;

  const total = submittedTasks.reduce((sum, task) => {
    const withEvidence = task.submissions.filter(
      (submission) => submission.attachmentCount > 0,
    ).length;
    if (withEvidence === 0) return sum;

    const approved = task.submissions.some(
      (submission) => submission.status === 'APPROVED',
    );
    return sum + (approved ? 100 : 80);
  }, 0);

  return clampScore(total / submittedTasks.length);
}

export function computePeerEvaluationScore(
  evaluations: CalculatorPeerEvaluation[],
  userId: string,
): number {
  const received = evaluations.filter((evaluation) => evaluation.evaluateeId === userId);
  if (received.length === 0) return 0;
  const average =
    received.reduce((sum, evaluation) => sum + evaluation.overallRating, 0) /
    received.length;
  return clampScore((average / 5) * 100);
}

export function computeMemberContribution(
  userId: string,
  tasks: CalculatorTask[],
  evaluations: CalculatorPeerEvaluation[],
  projectStatus: ProjectStatus,
): MemberContribution {
  const assignedTasks = tasks.filter((task) => task.assignedUserIds.includes(userId));

  const completionScore = computeCompletionScore(assignedTasks);
  const effortScore = computeEffortScore(assignedTasks);
  const timelinessScore = computeTimelinessScore(assignedTasks);
  const evidenceScore = computeEvidenceScore(assignedTasks);
  const peerEvaluationScore = computePeerEvaluationScore(evaluations, userId);

  const totalScore = clampScore(
    completionScore * CONTRIBUTION_WEIGHTS.completion +
      effortScore * CONTRIBUTION_WEIGHTS.effort +
      timelinessScore * CONTRIBUTION_WEIGHTS.timeliness +
      evidenceScore * CONTRIBUTION_WEIGHTS.evidence +
      peerEvaluationScore * CONTRIBUTION_WEIGHTS.peer,
  );

  const hasPeerFeedback = evaluations.some(
    (evaluation) => evaluation.evaluateeId === userId,
  );

  return {
    userId,
    completionScore,
    effortScore,
    timelinessScore,
    evidenceScore,
    peerEvaluationScore,
    totalScore,
    isProvisional: !hasPeerFeedback || projectStatus !== 'COMPLETED',
    tasksAssigned: assignedTasks.length,
    tasksCompleted: assignedTasks.filter((task) => task.status === 'APPROVED').length,
  };
}

export function recomputeTotalScore(components: {
  completionScore: number;
  effortScore: number;
  timelinessScore: number;
  evidenceScore: number;
  peerEvaluationScore: number;
}): number {
  return clampScore(
    components.completionScore * CONTRIBUTION_WEIGHTS.completion +
      components.effortScore * CONTRIBUTION_WEIGHTS.effort +
      components.timelinessScore * CONTRIBUTION_WEIGHTS.timeliness +
      components.evidenceScore * CONTRIBUTION_WEIGHTS.evidence +
      components.peerEvaluationScore * CONTRIBUTION_WEIGHTS.peer,
  );
}
