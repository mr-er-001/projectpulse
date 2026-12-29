export type UserRole = 'ADMIN' | 'TEACHER' | 'STUDENT'

export type ProjectStatus = 'PLANNING' | 'IN_PROGRESS' | 'UNDER_REVIEW' | 'COMPLETED' | 'ON_HOLD'

export type TaskStatus =
  | 'TODO'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'REVISION_REQUIRED'
  | 'APPROVED'

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED'

export type NotificationType =
  | 'TASK_ASSIGNED'
  | 'TASK_DEADLINE_CHANGED'
  | 'DEADLINE_REMINDER'
  | 'TASK_OVERDUE'
  | 'TASK_SUBMITTED'
  | 'TASK_APPROVED'
  | 'TASK_REVISION_REQUIRED'
  | 'TEACHER_FEEDBACK'
  | 'GROUP_INVITATION'
  | 'PROJECT_ANNOUNCEMENT'
  | 'PEER_EVALUATION_PERIOD'
  | 'SYSTEM'

export interface Department {
  id: string
  name: string
  code: string
  description?: string | null
  isActive?: boolean
}

export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  role: UserRole
  phone?: string | null
  profileImage?: string | null
  isActive?: boolean
  isEmailVerified?: boolean
  departmentId?: string | null
  department?: Department | null
  lastLoginAt?: string | null
  createdAt?: string
}

export interface Course {
  id: string
  name: string
  code: string
  description?: string | null
  departmentId: string
  department?: Department | null
  isActive?: boolean
}

export interface AcademicSession {
  id: string
  name: string
  startDate: string
  endDate: string
  isActive?: boolean
}

export interface ProjectMember {
  id: string
  projectId?: string
  userId: string
  user?: User
  isLeader: boolean
  joinedAt: string
}

export interface TaskAssignment {
  id: string
  taskId?: string
  userId: string
  user?: User
  assignedAt: string
}

export interface TaskAttachment {
  id: string
  fileName: string
  originalName: string
  filePath: string
  mimeType: string
  fileSize: number
  uploadedById: string
  createdAt: string
}

export interface TaskSubmission {
  id: string
  taskId: string
  submittedById: string
  submittedBy?: User
  submissionNotes?: string | null
  status: 'PENDING' | 'APPROVED' | 'REVISION_REQUIRED' | 'REJECTED'
  reviewedById?: string | null
  reviewNotes?: string | null
  reviewedAt?: string | null
  attachments: TaskAttachment[]
  createdAt: string
}

export interface TaskComment {
  id: string
  taskId: string
  userId: string
  user?: User
  content: string
  isPrivate?: boolean
  createdAt: string
}

export interface Task {
  id: string
  projectId: string
  project?: Pick<Project, 'id' | 'title'>
  title: string
  description: string
  priority: TaskPriority
  estimatedEffort?: number | null
  actualEffort?: number | null
  startDate?: string | null
  dueDate: string
  status: TaskStatus
  completionPercentage: number
  assignments: TaskAssignment[]
  submissions?: TaskSubmission[]
  comments?: TaskComment[]
  createdAt: string
  updatedAt: string
}

export interface Project {
  id: string
  title: string
  description: string
  courseId: string
  course?: Course | null
  academicSessionId: string
  academicSession?: AcademicSession | null
  supervisorId: string
  supervisor?: User | null
  creatorId: string
  creator?: User | null
  groupName?: string | null
  startDate: string
  deadline: string
  status: ProjectStatus
  isArchived?: boolean
  members: ProjectMember[]
  tasks?: Task[]
  contributionRecords?: ContributionRecord[]
  createdAt: string
  updatedAt: string
}

export interface ScoreAdjustment {
  id: string
  contributionRecordId: string
  adjustedById: string
  adjustedBy?: Pick<User, 'id' | 'firstName' | 'lastName'>
  previousScore: number
  newScore: number
  reason: string
  component?: string | null
  createdAt: string
}

export interface ContributionRecord {
  id: string
  projectId: string
  userId: string
  user?: User | null
  completionScore: number
  effortScore: number
  timelinessScore: number
  evidenceScore: number
  peerEvaluationScore: number
  totalScore: number
  isProvisional: boolean
  calculatedAt: string
  adjustments?: ScoreAdjustment[]
}

export interface Notification {
  id: string
  userId?: string
  type: NotificationType
  title: string
  message: string
  link?: string | null
  isRead: boolean
  readAt?: string | null
  createdAt: string
}

export interface PeerEvaluation {
  id: string
  projectId: string
  evaluatorId: string
  evaluateeId: string
  evaluatee?: User
  qualityOfWork: number
  reliability: number
  timeliness: number
  communication: number
  teamwork: number
  responsibility: number
  overallRating: number
  comments?: string | null
  isConfidential: boolean
  createdAt: string
}

export interface ActivityLog {
  id: string
  userId?: string | null
  user?: User | null
  action: string
  entityType: string
  entityId?: string | null
  details?: Record<string, unknown> | null
  createdAt: string
}

export interface DashboardStats {
  totalProjects: number
  activeProjects: number
  totalTasks: number
  completedTasks: number
  overdueTasks: number
  pendingReviews: number
  averageContribution: number
  totalUsers?: number
  totalDepartments?: number
  totalCourses?: number
}
