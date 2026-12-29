import { describe, expect, it } from 'vitest';
import {
  CONTRIBUTION_WEIGHTS,
  clampScore,
  computeCompletionScore,
  computeEffortScore,
  computeEvidenceScore,
  computeMemberContribution,
  computePeerEvaluationScore,
  computeTimelinessScore,
  type CalculatorTask,
} from '../src/services/contribution.calculator';

const dueDate = new Date('2026-11-01T00:00:00.000Z');

function task(overrides: Partial<CalculatorTask> = {}): CalculatorTask {
  return {
    status: 'TODO',
    priority: 'MEDIUM',
    completionPercentage: 0,
    estimatedEffort: null,
    actualEffort: null,
    dueDate,
    assignedUserIds: ['student-1'],
    submissions: [],
    ...overrides,
  };
}

describe('clampScore', () => {
  it('clamps values into the 0-100 range and rounds to 2 decimals', () => {
    expect(clampScore(-10)).toBe(0);
    expect(clampScore(120)).toBe(100);
    expect(clampScore(55.555)).toBe(55.56);
    expect(clampScore(Number.NaN)).toBe(0);
  });
});

describe('computeCompletionScore', () => {
  it('returns 0 without tasks', () => {
    expect(computeCompletionScore([])).toBe(0);
  });

  it('uses the higher of status score and reported progress', () => {
    const tasks = [
      task({ status: 'APPROVED', completionPercentage: 0 }),
      task({ status: 'IN_PROGRESS', completionPercentage: 60 }),
    ];
    expect(computeCompletionScore(tasks)).toBe(80);
  });
});

describe('computeEffortScore', () => {
  it('compares actual effort against estimates', () => {
    const tasks = [task({ estimatedEffort: 10, actualEffort: 5 })];
    expect(computeEffortScore(tasks)).toBe(50);
  });

  it('falls back to half completion when no estimate exists', () => {
    const tasks = [task({ status: 'APPROVED', estimatedEffort: null })];
    expect(computeEffortScore(tasks)).toBe(50);
  });
});

describe('computeTimelinessScore', () => {
  it('gives full marks for on-time submissions', () => {
    const tasks = [
      task({
        submissions: [
          {
            status: 'APPROVED',
            createdAt: new Date('2026-10-30T00:00:00.000Z'),
            reviewedAt: null,
            attachmentCount: 1,
          },
        ],
      }),
    ];
    expect(computeTimelinessScore(tasks)).toBe(100);
  });

  it('penalises late submissions by 10 points per day', () => {
    const tasks = [
      task({
        submissions: [
          {
            status: 'APPROVED',
            createdAt: new Date('2026-11-03T00:00:00.000Z'),
            reviewedAt: null,
            attachmentCount: 1,
          },
        ],
      }),
    ];
    expect(computeTimelinessScore(tasks)).toBe(80);
  });
});

describe('computeEvidenceScore', () => {
  it('returns 0 when nothing was submitted', () => {
    expect(computeEvidenceScore([])).toBe(0);
  });

  it('rewards approved submissions with attachments', () => {
    const tasks = [
      task({
        submissions: [
          {
            status: 'APPROVED',
            createdAt: dueDate,
            reviewedAt: dueDate,
            attachmentCount: 2,
          },
        ],
      }),
    ];
    expect(computeEvidenceScore(tasks)).toBe(100);
  });

  it('returns 0 when submissions have no evidence files', () => {
    const tasks = [
      task({
        submissions: [
          {
            status: 'APPROVED',
            createdAt: dueDate,
            reviewedAt: dueDate,
            attachmentCount: 0,
          },
        ],
      }),
    ];
    expect(computeEvidenceScore(tasks)).toBe(0);
  });
});

describe('computePeerEvaluationScore', () => {
  it('converts a 1-5 rating into a percentage for the evaluatee only', () => {
    const evaluations = [
      { evaluateeId: 'student-1', overallRating: 4 },
      { evaluateeId: 'student-1', overallRating: 5 },
      { evaluateeId: 'student-2', overallRating: 1 },
    ];
    expect(computePeerEvaluationScore(evaluations, 'student-1')).toBe(90);
  });

  it('returns 0 when no peer feedback exists', () => {
    expect(computePeerEvaluationScore([], 'student-1')).toBe(0);
  });
});

describe('computeMemberContribution', () => {
  it('combines weighted components into the final score', () => {
    const tasks = [
      task({
        status: 'APPROVED',
        completionPercentage: 100,
        estimatedEffort: 10,
        actualEffort: 10,
        submissions: [
          {
            status: 'APPROVED',
            createdAt: new Date('2026-10-30T00:00:00.000Z'),
            reviewedAt: new Date('2026-10-31T00:00:00.000Z'),
            attachmentCount: 1,
          },
        ],
      }),
    ];
    const evaluations = [{ evaluateeId: 'student-1', overallRating: 5 }];

    const result = computeMemberContribution('student-1', tasks, evaluations, 'COMPLETED');

    expect(result.completionScore).toBe(100);
    expect(result.effortScore).toBe(100);
    expect(result.timelinessScore).toBe(100);
    expect(result.evidenceScore).toBe(100);
    expect(result.peerEvaluationScore).toBe(100);
    expect(result.totalScore).toBe(100);
    expect(result.isProvisional).toBe(false);
    expect(result.tasksAssigned).toBe(1);
    expect(result.tasksCompleted).toBe(1);
    expect(CONTRIBUTION_WEIGHTS.completion + CONTRIBUTION_WEIGHTS.peer).toBeCloseTo(0.5);
  });

  it('marks scores as provisional until peer feedback and completion', () => {
    const result = computeMemberContribution('student-1', [], [], 'IN_PROGRESS');
    expect(result.isProvisional).toBe(true);
    expect(result.totalScore).toBe(0);
  });

  it('only counts tasks assigned to the member', () => {
    const tasks = [
      task({ assignedUserIds: ['student-1'], status: 'APPROVED' }),
      task({ assignedUserIds: ['student-2'], status: 'TODO' }),
    ];
    const result = computeMemberContribution('student-1', tasks, [], 'IN_PROGRESS');
    expect(result.tasksAssigned).toBe(1);
    expect(result.tasksCompleted).toBe(1);
  });
});
