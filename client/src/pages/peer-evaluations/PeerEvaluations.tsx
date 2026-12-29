import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, Info, MessageSquare, Star, Users } from 'lucide-react'
import { toast } from 'sonner'
import { getProject, listProjects } from '../../services/projects.service'
import { listPeerEvaluations, submitPeerEvaluation, type EvaluationInput } from '../../services/peerEvaluations.service'
import { useAuth } from '../../hooks/useAuth'
import { cn, fullName } from '../../lib/utils'
import { getErrorMessage } from '../../lib/api'
import { PageHeader } from '../../components/PageHeader'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Badge } from '../../components/ui/badge'
import { Progress } from '../../components/ui/progress'
import { Avatar } from '../../components/ui/avatar'
import { Field, Select, Textarea } from '../../components/ui/input'
import { EmptyState, PageLoader } from '../../components/ui/empty-state'
import { Dialog, DialogContent } from '../../components/ui/dialog'
import type { PeerEvaluation, User } from '../../types'

const criteria: Array<{
  key: keyof Pick<
    EvaluationInput,
    'qualityOfWork' | 'reliability' | 'timeliness' | 'communication' | 'teamwork' | 'responsibility'
  >
  label: string
  hint: string
}> = [
  { key: 'qualityOfWork', label: 'Quality of work', hint: 'Accuracy, completeness and polish of deliverables.' },
  { key: 'reliability', label: 'Reliability', hint: 'Follows through on commitments and meets expectations.' },
  { key: 'timeliness', label: 'Timeliness', hint: 'Delivers work on or before agreed deadlines.' },
  { key: 'communication', label: 'Communication', hint: 'Shares updates clearly and responds promptly.' },
  { key: 'teamwork', label: 'Teamwork', hint: 'Collaborates, supports others and shares credit.' },
  { key: 'responsibility', label: 'Responsibility', hint: 'Owns tasks and addresses problems proactively.' },
]

type RatingKey = (typeof criteria)[number]['key']
type Ratings = Record<RatingKey, number>

const defaultRatings: Ratings = {
  qualityOfWork: 4,
  reliability: 4,
  timeliness: 4,
  communication: 4,
  teamwork: 4,
  responsibility: 4,
}

export function PeerEvaluationsPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [target, setTarget] = useState<User | null>(null)
  const [ratings, setRatings] = useState<Ratings>(defaultRatings)
  const [comments, setComments] = useState('')

  const projectsQuery = useQuery({ queryKey: ['projects'], queryFn: () => listProjects() })
  const projects = projectsQuery.data ?? []
  const selectedId = searchParams.get('project') ?? projects[0]?.id ?? ''

  const projectQuery = useQuery({
    queryKey: ['project', selectedId],
    queryFn: () => getProject(selectedId),
    enabled: Boolean(selectedId),
  })
  const evaluationsQuery = useQuery({
    queryKey: ['peer-evaluations', selectedId],
    queryFn: () => listPeerEvaluations(selectedId),
    enabled: Boolean(selectedId),
  })

  const submitMutation = useMutation({
    mutationFn: () =>
      submitPeerEvaluation({
        projectId: selectedId,
        evaluateeId: target?.id ?? '',
        ...ratings,
        comments,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['peer-evaluations', selectedId] })
      queryClient.invalidateQueries({ queryKey: ['project', selectedId] })
      toast.success('Peer evaluation saved')
      setTarget(null)
      setRatings(defaultRatings)
      setComments('')
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const project = projectQuery.data
  const evaluations = evaluationsQuery.data ?? []

  const teammates = useMemo(() => {
    if (!project) return []
    return project.members
      .filter((member) => member.userId !== user?.id)
      .map((member) => member.user)
      .filter((entry): entry is User => Boolean(entry))
  }, [project, user?.id])

  const myEvaluations = evaluations.filter((evaluation) => evaluation.evaluatorId === user?.id)
  const isStudent = user?.role === 'STUDENT'

  const openEvaluation = (teammate: User) => {
    const existing = myEvaluations.find((evaluation) => evaluation.evaluateeId === teammate.id)
    setTarget(teammate)
    setRatings(
      existing
        ? {
            qualityOfWork: existing.qualityOfWork,
            reliability: existing.reliability,
            timeliness: existing.timeliness,
            communication: existing.communication,
            teamwork: existing.teamwork,
            responsibility: existing.responsibility,
          }
        : defaultRatings,
    )
    setComments(existing?.comments ?? '')
  }

  if (projectsQuery.isLoading || (selectedId && projectQuery.isLoading)) return <PageLoader />

  if (projects.length === 0) {
    return (
      <EmptyState
        title="No projects available"
        description="Peer evaluations become available once you join a project group."
      />
    )
  }

  const averageReceived = (teammateId: string): PeerEvaluation[] =>
    evaluations.filter((evaluation) => evaluation.evaluateeId === teammateId)

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Peer evaluations"
        // description="Rate your teammates confidentially. Individual ratings are hidden from the group."
        actions={
          <div className="w-full sm:w-64">
            <Select value={selectedId} onChange={(event) => setSearchParams({ project: event.target.value })}>
              {projects.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.title}
                </option>
              ))}
            </Select>
          </div>
        }
      />

      {/* <div className="flex gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div>
          <p className="font-medium text-primary">Confidential and anonymous</p>
          <p className="text-muted-foreground">
            Only aggregated scores contribute to each member's 10% peer-evaluation component. Teammates never see who
            gave which rating or the comments attached to it.
          </p>
        </div>
      </div> */}

      {!project ? (
        <EmptyState title="Project not found" description="Choose another project to continue." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-5">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Teammates</p>
              <p className="mt-2 text-2xl font-bold">{teammates.length}</p>
              <p className="mt-1 text-xs text-muted-foreground">{project.title}</p>
            </Card>
            <Card className="p-5">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Your submissions</p>
              <p className="mt-2 text-2xl font-bold">
                {myEvaluations.length}
                <span className="text-base font-medium text-muted-foreground">/{teammates.length}</span>
              </p>
              <Progress
                value={teammates.length ? (myEvaluations.length / teammates.length) * 100 : 0}
                className="mt-3"
              />
            </Card>
            <Card className="p-5">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Team response rate</p>
              <p className="mt-2 text-2xl font-bold">
                {teammates.length ? Math.round((evaluations.length / (teammates.length * Math.max(teammates.length, 1))) * 100) : 0}%
              </p>
              <p className="mt-3 text-xs text-muted-foreground">{evaluations.length} evaluations received</p>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Your teammates</CardTitle>
                <p className="text-sm text-muted-foreground">Rate each teammate across six criteria from 1 to 5.</p>
              </div>
              <Badge className="border-slate-200 bg-slate-50 text-slate-600">
                <Users className="mr-1 h-3 w-3" />
                {teammates.length} people
              </Badge>
            </CardHeader>
            <CardContent>
              {teammates.length === 0 ? (
                <EmptyState title="No teammates" description="This project only has you as a member." className="border-0" />
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {teammates.map((teammate) => {
                    const mine = myEvaluations.find((evaluation) => evaluation.evaluateeId === teammate.id)
                    const received = averageReceived(teammate.id)
                    const overall = received.length
                      ? received.reduce((sum, evaluation) => sum + evaluation.overallRating, 0) / received.length
                      : 0
                    return (
                      <div key={teammate.id} className="rounded-xl border p-4">
                        <div className="flex items-start gap-3">
                          <Avatar firstName={teammate.firstName} lastName={teammate.lastName} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold">{fullName(teammate)}</p>
                            <p className="truncate text-xs text-muted-foreground">{teammate.email}</p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              {mine ? (
                                <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">
                                  <CheckCircle2 className="mr-1 h-3 w-3" />
                                  You rated {mine.overallRating.toFixed(1)}/5
                                </Badge>
                              ) : (
                                <Badge className="border-amber-200 bg-amber-50 text-amber-700">Not rated yet</Badge>
                              )}
                              {received.length > 0 && (user?.role === 'TEACHER' || user?.role === 'ADMIN') ? (
                                <Badge className="border-slate-200 bg-slate-50 text-slate-600">
                                  Avg {overall.toFixed(1)}/5 · {received.length} reviews
                                </Badge>
                              ) : null}
                            </div>
                          </div>
                        </div>
                        <div className="mt-4 flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">
                            {isStudent ? 'Your confidential feedback' : 'Student-only action'}
                          </span>
                          <Button
                            variant={mine ? 'outline' : 'primary'}
                            size="sm"
                            disabled={!isStudent}
                            onClick={() => openEvaluation(teammate)}
                          >
                            <Star className="h-3.5 w-3.5" />
                            {mine ? 'Edit rating' : 'Rate teammate'}
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <Dialog open={Boolean(target)} onOpenChange={(open) => !open && setTarget(null)}>
        <DialogContent
          title={target ? `Evaluate ${fullName(target)}` : 'Peer evaluation'}
          description="Your response is confidential. Ratings are averaged into the contribution score."
          className="max-w-xl"
        >
          <div className="space-y-4">
            <div className="space-y-4">
              {criteria.map((criterion) => (
                <div key={criterion.key}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{criterion.label}</p>
                      <p className="text-xs text-muted-foreground">{criterion.hint}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type="button"
                          aria-label={`${criterion.label}: ${value} of 5`}
                          onClick={() => setRatings((current) => ({ ...current, [criterion.key]: value }))}
                          className={cn(
                            'grid h-8 w-8 place-items-center rounded-md border text-xs font-semibold transition',
                            ratings[criterion.key] >= value
                              ? 'border-amber-400 bg-amber-100 text-amber-700'
                              : 'text-muted-foreground hover:bg-muted',
                          )}
                        >
                          {value}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-3">
              <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                <Star className="h-4 w-4 text-amber-500" />
                Overall rating
              </span>
              <span className="text-lg font-bold">
                {(Object.values(ratings).reduce((sum, value) => sum + value, 0) / criteria.length).toFixed(1)}
                <span className="text-sm font-medium text-muted-foreground">/5</span>
              </span>
            </div>

            <Field label="Comments" hint="Optional. Shared only as anonymised feedback.">
              <Textarea
                placeholder="What did this teammate do well? Where could they improve?"
                value={comments}
                onChange={(event) => setComments(event.target.value)}
              />
            </Field>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Info className="h-3.5 w-3.5" />
              You can update your rating until the evaluation period closes.
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setTarget(null)}>
                Cancel
              </Button>
              <Button onClick={() => submitMutation.mutate()} loading={submitMutation.isPending}>
                <MessageSquare className="h-4 w-4" />
                Save evaluation
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
