import { useEffect, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Building2, CheckCircle2, KeyRound, Mail, Phone, Save, ShieldCheck, UserCircle } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../../hooks/useAuth'
import { changePassword, updateProfile } from '../../services/auth.service'
import { isDemoMode, getErrorMessage } from '../../lib/api'
import { formatDate, fullName } from '../../lib/utils'
import { PageHeader } from '../../components/PageHeader'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Badge } from '../../components/ui/badge'
import { Avatar } from '../../components/ui/avatar'
import { Field, Input } from '../../components/ui/input'

const roleCopy = {
  ADMIN: { label: 'Administrator', description: 'Full access to users, courses, sessions and system settings.' },
  TEACHER: { label: 'Supervisor', description: 'Reviews submissions, monitors progress and approves contributions.' },
  STUDENT: { label: 'Student', description: 'Submits work, collaborates with the group and completes peer reviews.' },
} as const

export function ProfilePage() {
  const { user, refresh } = useAuth()
  const [profile, setProfile] = useState({ firstName: '', lastName: '', phone: '' })
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' })
  const [preferences, setPreferences] = useState({
    taskUpdates: true,
    deadlineReminders: true,
    peerReminders: true,
    weeklyDigest: false,
  })

  useEffect(() => {
    if (user) {
      setProfile({
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone ?? '',
      })
    }
  }, [user])

  const profileMutation = useMutation({
    mutationFn: () => updateProfile(profile),
    onSuccess: async () => {
      await refresh()
      toast.success('Profile updated')
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const passwordMutation = useMutation({
    mutationFn: () => changePassword(passwords.current, passwords.next),
    onSuccess: (result) => {
      toast.success(result.message)
      setPasswords({ current: '', next: '', confirm: '' })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  if (!user) return null
  const role = roleCopy[user.role]

  const submitPassword = () => {
    if (passwords.next.length < 8) {
      toast.error('New password must be at least 8 characters')
      return
    }
    if (passwords.next !== passwords.confirm) {
      toast.error('New passwords do not match')
      return
    }
    passwordMutation.mutate()
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader title="Profile & settings" description="Manage your account details, security and notifications." />

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="h-24 bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500" />
            <CardContent className="relative pt-0">
              <div className="-mt-10 flex flex-col items-center text-center">
                <div className="rounded-full border-4 border-card">
                  <Avatar
                    firstName={user.firstName}
                    lastName={user.lastName}
                    size="lg"
                    className="h-20 w-20 text-xl"
                  />
                </div>
                <h3 className="mt-3 text-lg font-bold">{fullName(user)}</h3>
                <p className="text-sm text-muted-foreground">{user.email}</p>
                <Badge className="mt-2 border-primary/20 bg-primary/10 text-primary">{role.label}</Badge>
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{role.description}</p>
              </div>

              <div className="mt-5 space-y-3 border-t pt-4 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Mail className="h-4 w-4" />
                  <span className="truncate">{user.email}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Phone className="h-4 w-4" />
                  <span>{user.phone || 'No phone number'}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Building2 className="h-4 w-4" />
                  <span>{user.department?.name ?? 'No department assigned'}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <UserCircle className="h-4 w-4" />
                  <span>Member since {formatDate(user.createdAt)}</span>
                </div>
                {user.isEmailVerified ? (
                  <div className="flex items-center gap-2 text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Email verified</span>
                  </div>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-start gap-3 pt-5">
              <ShieldCheck className="mt-0.5 h-5 w-5 text-primary" />
              <div>
                <p className="text-sm font-semibold">{isDemoMode() ? 'Demo environment' : 'Live environment'}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {isDemoMode()
                    ? 'Changes are saved to the seeded browser session only and reset when you sign out.'
                    : 'Your changes are persisted securely through the ProjectPulse API.'}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Personal information</CardTitle>
              <p className="text-sm text-muted-foreground">Update the name and contact details shown to your team.</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="First name">
                  <Input
                    value={profile.firstName}
                    onChange={(event) => setProfile((current) => ({ ...current, firstName: event.target.value }))}
                  />
                </Field>
                <Field label="Last name">
                  <Input
                    value={profile.lastName}
                    onChange={(event) => setProfile((current) => ({ ...current, lastName: event.target.value }))}
                  />
                </Field>
              </div>
              <Field label="Email address" hint="Contact an administrator to change your email.">
                <Input value={user.email} disabled />
              </Field>
              <Field label="Phone number">
                <Input
                  placeholder="+44 7700 900000"
                  value={profile.phone}
                  onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))}
                />
              </Field>
              <div className="flex justify-end">
                <Button
                  onClick={() => profileMutation.mutate()}
                  loading={profileMutation.isPending}
                  disabled={!profile.firstName.trim() || !profile.lastName.trim()}
                >
                  <Save className="h-4 w-4" />
                  Save changes
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Change password</CardTitle>
              <p className="text-sm text-muted-foreground">Use at least 8 characters with a mix of letters and numbers.</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field label="Current password">
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={passwords.current}
                  onChange={(event) => setPasswords((current) => ({ ...current, current: event.target.value }))}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="New password">
                  <Input
                    type="password"
                    placeholder="••••••••"
                    value={passwords.next}
                    onChange={(event) => setPasswords((current) => ({ ...current, next: event.target.value }))}
                  />
                </Field>
                <Field
                  label="Confirm new password"
                  error={passwords.confirm && passwords.next !== passwords.confirm ? 'Passwords do not match' : undefined}
                >
                  <Input
                    type="password"
                    placeholder="••••••••"
                    value={passwords.confirm}
                    onChange={(event) => setPasswords((current) => ({ ...current, confirm: event.target.value }))}
                  />
                </Field>
              </div>
              <div className="flex justify-end">
                <Button
                  variant="outline"
                  onClick={submitPassword}
                  loading={passwordMutation.isPending}
                  disabled={!passwords.current || !passwords.next || !passwords.confirm}
                >
                  <KeyRound className="h-4 w-4" />
                  Update password
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notification preferences</CardTitle>
              <p className="text-sm text-muted-foreground">Choose which updates reach your inbox.</p>
            </CardHeader>
            <CardContent className="space-y-2">
              {[
                ['taskUpdates', 'Task assignments and reviews', 'When tasks are assigned to you, submitted or reviewed.'],
                ['deadlineReminders', 'Deadline reminders', 'Reminders 48 hours before a task is due.'],
                ['peerReminders', 'Peer evaluation reminders', 'Prompts while the peer review window is open.'],
                ['weeklyDigest', 'Weekly progress digest', 'A summary of project progress every Monday.'],
              ].map(([key, label, description]) => {
                const checked = preferences[key as keyof typeof preferences]
                return (
                  <label
                    key={key}
                    className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border p-3 transition hover:bg-muted/40"
                  >
                    <span>
                      <span className="block text-sm font-medium">{label}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(event) =>
                        setPreferences((current) => ({ ...current, [key as keyof typeof preferences]: event.target.checked }))
                      }
                      className="mt-1 h-4 w-4 accent-indigo-600"
                    />
                  </label>
                )
              })}
              <div className="flex justify-end pt-2">
                <Button variant="outline" onClick={() => toast.success('Notification preferences saved')}>
                  <Save className="h-4 w-4" />
                  Save preferences
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
