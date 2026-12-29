import { api, delay, isDemoMode, readDemoUser } from '../lib/api'
import { demoStore, findDemoUser, makeId } from '../lib/mockData'
import type { PeerEvaluation, User } from '../types'

export interface EvaluationInput {
  projectId: string
  evaluateeId: string
  qualityOfWork: number
  reliability: number
  timeliness: number
  communication: number
  teamwork: number
  responsibility: number
  comments?: string
}

export async function listPeerEvaluations(projectId: string): Promise<PeerEvaluation[]> {
  if (isDemoMode()) {
    await delay(160)
    return demoStore.peerEvaluations
      .filter((entry) => entry.projectId === projectId)
      .map((entry) => ({ ...entry, evaluatee: findDemoUser(entry.evaluateeId) ?? entry.evaluatee }))
  }
  const response = await api.get<
    PeerEvaluation[] | { items?: PeerEvaluation[]; evaluations?: PeerEvaluation[] }
  >(`/projects/${projectId}/peer-evaluations`)
  const data = response.data
  if (Array.isArray(data)) return data
  return data.items ?? data.evaluations ?? []
}

export async function teammates(projectId: string): Promise<User[]> {
  const project = demoStore.projects.find((entry) => entry.id === projectId)
  if (!project) return []
  return project.members
    .map((member) => findDemoUser(member.userId))
    .filter((user): user is User => Boolean(user))
}

export async function submitPeerEvaluation(input: EvaluationInput): Promise<PeerEvaluation> {
  const ratings = [
    input.qualityOfWork,
    input.reliability,
    input.timeliness,
    input.communication,
    input.teamwork,
    input.responsibility,
  ]
  const overallRating = Math.round((ratings.reduce((sum, value) => sum + value, 0) / ratings.length) * 10) / 10

  if (isDemoMode()) {
    await delay(350)
    const user = readDemoUser()
    if (!user) throw new Error('You must be signed in')
    const existing = demoStore.peerEvaluations.find(
      (entry) =>
        entry.projectId === input.projectId &&
        entry.evaluatorId === user.id &&
        entry.evaluateeId === input.evaluateeId,
    )
    if (existing) {
      Object.assign(existing, { ...input, overallRating, createdAt: new Date().toISOString() })
      return existing
    }
    const evaluation: PeerEvaluation = {
      id: makeId('peer'),
      projectId: input.projectId,
      evaluatorId: user.id,
      evaluateeId: input.evaluateeId,
      evaluatee: findDemoUser(input.evaluateeId),
      qualityOfWork: input.qualityOfWork,
      reliability: input.reliability,
      timeliness: input.timeliness,
      communication: input.communication,
      teamwork: input.teamwork,
      responsibility: input.responsibility,
      overallRating,
      comments: input.comments,
      isConfidential: true,
      createdAt: new Date().toISOString(),
    }
    demoStore.peerEvaluations.push(evaluation)
    return evaluation
  }

  const response = await api.post<{ evaluation: PeerEvaluation }>(
    `/projects/${input.projectId}/peer-evaluations`,
    { ...input, overallRating },
  )
  return response.data.evaluation
}
