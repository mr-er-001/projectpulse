import { useAuth } from '../../hooks/useAuth'
import { StudentDashboard } from './StudentDashboard'
import { TeacherDashboard } from './TeacherDashboard'
import { AdminDashboard } from './AdminDashboard'

export function DashboardPage() {
  const { user } = useAuth()
  if (!user) return null
  if (user.role === 'ADMIN') return <AdminDashboard />
  if (user.role === 'TEACHER') return <TeacherDashboard />
  return <StudentDashboard />
}
