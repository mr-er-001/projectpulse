import { api, delay, isDemoMode, readDemoUser } from '../lib/api'
import { demoStore, findDemoUser, makeId } from '../lib/mockData'
import type { ContributionRecord } from '../types'

interface ContributionListResponse {
  items?: ContributionRecord[]
  contributions?: ContributionRecord[]
}

const WEIGHTS = { completion: 0.4, effort: 0.2, timeliness: 0.15, evidence: 0.15, peer: 0.1 }

function clamp(value: number): number {
  return Math.round(Math.min(100, Math.max(0, value)) * 100) / 100
}

function extract(data: ContributionListResponse | ContributionRecord[]): ContributionRecord[] {
  if (Array.isArray(data)) return data
  return data.items ?? data.contributions ?? []
}

function withUser(record: ContributionRecord): ContributionRecord {
  return { ...record, user: findDemoUser(record.userId) ?? record.user ?? null }
}

export async function listContributions(projectId: string): Promise<ContributionRecord[]> {
  if (isDemoMode()) {
    await delay(180)
    return demoStore.contributions
      .filter((record) => record.projectId === projectId)
      .map(withUser)
      .sort((a, b) => b.totalScore - a.totalScore)
  }
  const response = await api.get<ContributionListResponse | ContributionRecord[]>(`/projects/${projectId}/contributions`)
  return extract(response.data)
}

export async function recalculateContributions(projectId: string): Promise<ContributionRecord[]> {
  if (isDemoMode()) {
    await delay(400)
    const project = demoStore.projects.find((entry) => entry.id === projectId)
    if (!project) throw new Error('Project not found')
    const tasks = demoStore.tasks.filter((task) => task.projectId === projectId)
    const evaluations = demoStore.peerEvaluations.filter((entry) => entry.projectId === projectId)

    for (const member of project.members) {
      const assigned = tasks.filter((task) => task.assignments.some((entry) => entry.userId === member.userId))
      const completion =
        assigned.length === 0
          ? 0
          : assigned.reduce((sum, task) => {
              const statusScore: Record<string, number> = {
                TODO: 0,
                IN_PROGRESS: 30,
                REVISION_REQUIRED: 50,
                SUBMITTED: 70,
                UNDER_REVIEW: 80,
                APPROVED: 100,
              }
              return sum + Math.max(statusScore[task.status] ?? 0, task.completionPercentage)
            }, 0) / assigned.length

      const estimated = assigned.reduce((sum, task) => sum + (task.estimatedEffort ?? 0), 0)
      const actual = assigned.reduce((sum, task) => sum + (task.actualEffort ?? 0), 0)
      const effort = estimated > 0 ? (actual / estimated) * 100 : completion * 0.5

      const submitted = assigned.filter((task) => (task.submissions?.length ?? 0) > 0)
      const timeliness =
        submitted.length === 0
          ? 0
          : submitted.reduce((sum, task) => {
              const submission = task.submissions?.[task.submissions.length - 1]
              if (!submission) return sum
              const lateDays = (new Date(submission.createdAt).getTime() - new Date(task.dueDate).getTime()) / 86400000
              return sum + (lateDays <= 0 ? 100 : Math.max(0, 100 - lateDays * 10))
            }, 0) / submitted.length

      const evidence =
        submitted.length === 0
          ? 0
          : submitted.reduce((sum, task) => {
              const withFiles = task.submissions?.some((entry) => entry.attachments.length > 0)
              return sum + (withFiles ? 100 : 80)
            }, 0) / submitted.length

      const received = evaluations.filter((entry) => entry.evaluateeId === member.userId)
      const peer =
        received.length === 0
          ? 0
          : (received.reduce((sum, entry) => sum + entry.overallRating, 0) / received.length / 5) * 100

      const total = clamp(
        clamp(completion) * WEIGHTS.completion +
          clamp(effort) * WEIGHTS.effort +
          clamp(timeliness) * WEIGHTS.timeliness +
          clamp(evidence) * WEIGHTS.evidence +
          clamp(peer) * WEIGHTS.peer,
      )

      const existing = demoStore.contributions.find(
        (record) => record.projectId === projectId && record.userId === member.userId,
      )
      if (existing) {
        Object.assign(existing, {
          completionScore: clamp(completion),
          effortScore: clamp(effort),
          timelinessScore: clamp(timeliness),
          evidenceScore: clamp(evidence),
          peerEvaluationScore: clamp(peer),
          totalScore: total,
          isProvisional: received.length === 0 || project.status !== 'COMPLETED',
          calculatedAt: new Date().toISOString(),
        })
      } else {
        demoStore.contributions.push({
          id: makeId('contrib'),
          projectId,
          userId: member.userId,
          user: findDemoUser(member.userId),
          completionScore: clamp(completion),
          effortScore: clamp(effort),
          timelinessScore: clamp(timeliness),
          evidenceScore: clamp(evidence),
          peerEvaluationScore: clamp(peer),
          totalScore: total,
          isProvisional: received.length === 0 || project.status !== 'COMPLETED',
          calculatedAt: new Date().toISOString(),
          adjustments: [],
        })
      }
    }

    return listContributions(projectId)
  }
  const response = await api.post<ContributionListResponse | ContributionRecord[]>(
    `/projects/${projectId}/contributions/recalculate`,
  )
  return extract(response.data)
}

export async function adjustContribution(
  recordId: string,
  input: {
    reason: string
    newScore?: number
    component?: 'completion' | 'effort' | 'timeliness' | 'evidence' | 'peer'
  },
): Promise<ContributionRecord> {
  if (isDemoMode()) {
    await delay(300)
    const record = demoStore.contributions.find((entry) => entry.id === recordId)
    if (!record) throw new Error('Contribution record not found')
    const user = readDemoUser()
    if (!user) throw new Error('You must be signed in')
    const previousScore = record.totalScore
    const componentField = input.component
      ? ({
          completion: 'completionScore',
          effort: 'effortScore',
          timeliness: 'timelinessScore',
          evidence: 'evidenceScore',
          peer: 'peerEvaluationScore',
        } as const)[input.component]
      : null

    if (componentField && input.newScore !== undefined) {
      record[componentField] = clamp(input.newScore)
      record.totalScore = clamp(
        record.completionScore * WEIGHTS.completion +
          record.effortScore * WEIGHTS.effort +
          record.timelinessScore * WEIGHTS.timeliness +
          record.evidenceScore * WEIGHTS.evidence +
          record.peerEvaluationScore * WEIGHTS.peer,
      )
    } else if (input.newScore !== undefined) {
      record.totalScore = clamp(input.newScore)
    }
    record.isProvisional = false
    const adjustment = {
      id: makeId('adj'),
      contributionRecordId: record.id,
      adjustedById: user.id,
      adjustedBy: { id: user.id, firstName: user.firstName, lastName: user.lastName },
      previousScore,
      newScore: record.totalScore,
      reason: input.reason,
      component: input.component ?? null,
      createdAt: new Date().toISOString(),
    }
    record.adjustments = [adjustment, ...(record.adjustments ?? [])]
    return withUser(record)
  }
  const response = await api.post<{ contribution: ContributionRecord }>(
    `/contributions/${recordId}/adjustments`,
    input,
  )
  return response.data.contribution
}

export async function getMyContributions(): Promise<ContributionRecord[]> {
  const user = readDemoUser()
  if (isDemoMode()) {
    await delay(150)
    if (!user) return []
    return demoStore.contributions
      .filter((record) => record.userId === user.id)
      .map((record) => {
        const project = demoStore.projects.find((entry) => entry.id === record.projectId)
        return { ...withUser(record), project } as ContributionRecord & { project?: unknown }
      })
  }
  const response = await api.get<ContributionListResponse | ContributionRecord[]>('/contributions/me')
  return extract(response.data)
}
