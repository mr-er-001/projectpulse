import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { getErrorMessage } from '../../lib/api'
import { Button } from '../../components/ui/button'
import { Field, Input } from '../../components/ui/input'
import { Logo } from '../../components/ui/logo'
import type { UserRole } from '../../types'

const demoRoles: Array<{ role: UserRole; label: string; description: string; icon: typeof Users }> = [
  // { role: 'STUDENT', label: 'Student', description: 'Tasks, submissions & peer review', icon: GraduationCap },
  // { role: 'TEACHER', label: 'Teacher', description: 'Supervision, reviews & reports', icon: BarChart3 },
  // { role: 'ADMIN', label: 'Admin', description: 'Users, courses & system settings', icon: ShieldCheck },
  { role: 'STUDENT', label: 'Student', description: '', icon: GraduationCap },
  { role: 'TEACHER', label: 'Teacher', description: '', icon: BarChart3 },
  { role: 'ADMIN', label: 'Admin', description: '', icon: ShieldCheck },
]

export function LoginPage() {
  const { login, demoLogin } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/dashboard'

  const [email, setEmail] = useState('student1@projectpulse.edu')
  const [password, setPassword] = useState('Student@123')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [demoLoading, setDemoLoading] = useState<UserRole | null>(null)
  const [error, setError] = useState('')

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email.trim(), password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to sign in. Check your credentials.'))
    } finally {
      setLoading(false)
    }
  }

  const handleDemo = async (role: UserRole) => {
    setError('')
    setDemoLoading(role)
    try {
      await demoLogin(role)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setDemoLoading(null)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6 sm:p-10">
      <div className="w-full max-w-md animate-fade-in">
        <div className="mb-6 flex justify-center">
          <Logo size="lg" />
        </div>

        <h2 className="text-2xl font-bold tracking-tight">Login</h2>

        <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
          <Field label="Email address">
            <Input
              type="email"
              autoComplete="email"
              placeholder="you@projectpulse.edu"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </Field>

          <Field label="Password">
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" className="h-4 w-4 rounded border-input accent-indigo-600" defaultChecked />
              Remember me
            </label>
            <Link to="/forgot-password" className="text-sm font-medium text-primary hover:underline">
              Forgot password?
            </Link>
          </div>

          {error ? (
            <div className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          ) : null}

          <Button type="submit" size="lg" className="w-full" loading={loading}>
            Sign in
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or explore without a backend
          <span className="h-px flex-1 bg-border" />
        </div>

        <div className="space-y-2">
          {demoRoles.map((item) => (
            <button
              key={item.role}
              type="button"
              onClick={() => handleDemo(item.role)}
              disabled={demoLoading !== null}
              className="flex w-full items-center gap-3 rounded-xl border bg-card px-4 py-3 text-left transition hover:border-primary/40 hover:bg-primary/5 disabled:opacity-60"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                {demoLoading === item.role ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <item.icon className="h-4 w-4" />
                )}
              </span>
              <span className="flex-1">
                <span className="block text-sm font-medium">Continue as {item.label}</span>
                {/* <span className="block text-xs text-muted-foreground">{item.description}</span> */}
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </button>
          ))}
        </div>

        {/* <p className="mt-6 text-center text-xs text-muted-foreground">
          Demo credentials: student1@projectpulse.edu / Student@123
        </p> */}
      </div>
    </div>
  )
}
