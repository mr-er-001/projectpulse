import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { LoginPage } from './pages/auth/Login'
import { ForgotPasswordPage } from './pages/auth/ForgotPassword'
import { ResetPasswordPage } from './pages/auth/ResetPassword'
import { DashboardPage } from './pages/dashboard/DashboardPage'
import { ProjectsListPage } from './pages/projects/ProjectsList'
import { ProjectCreatePage } from './pages/projects/ProjectCreate'
import { ProjectDetailPage } from './pages/projects/ProjectDetail'
import { TaskBoardPage } from './pages/tasks/TaskBoard'
import { TaskDetailPage } from './pages/tasks/TaskDetail'
import { MyTasksPage } from './pages/tasks/MyTasks'
import { PeerEvaluationsPage } from './pages/peer-evaluations/PeerEvaluations'
import { ReportsPage } from './pages/reports/Reports'
import { ProfilePage } from './pages/profile/Profile'
import { AdminPage } from './pages/admin/Admin'
import { NotFoundPage } from './pages/NotFound'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/projects" element={<ProjectsListPage />} />
        <Route path="/projects/new" element={<ProjectCreatePage />} />
        <Route path="/projects/:id" element={<ProjectDetailPage />} />
        <Route path="/projects/:id/tasks" element={<TaskBoardPage />} />
        <Route path="/tasks" element={<MyTasksPage />} />
        <Route path="/tasks/:id" element={<TaskDetailPage />} />
        <Route
          path="/peer-evaluations"
          element={
            <ProtectedRoute roles={['STUDENT']}>
              <PeerEvaluationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reports"
          element={
            <ProtectedRoute roles={['TEACHER', 'ADMIN']}>
              <ReportsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <AdminPage />
            </ProtectedRoute>
          }
        />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
