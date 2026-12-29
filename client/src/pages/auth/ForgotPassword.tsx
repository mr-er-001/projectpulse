import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, KeyRound, MailCheck, Sparkles } from 'lucide-react'
import { forgotPassword } from '../../services/auth.service'
import { getErrorMessage } from '../../lib/api'
import { Button } from '../../components/ui/button'
import { Field, Input } from '../../components/ui/input'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ message: string; devToken?: string } | null>(null)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const response = await forgotPassword(email.trim())
      setResult(response)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-md animate-fade-in">
        <Link to="/login" className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          Back to sign in
        </Link>

        <div className="rounded-2xl border bg-card p-7 shadow-sm">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            {result ? <MailCheck className="h-5 w-5" /> : <KeyRound className="h-5 w-5" />}
          </span>
          <h1 className="mt-5 text-xl font-bold tracking-tight">
            {result ? 'Check your inbox' : 'Reset your password'}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {result
              ? result.message
              : 'Enter the email linked to your account and we will send a password reset link.'}
          </p>

          {result ? (
            <div className="mt-6 space-y-4">
              {result.devToken ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <p className="font-semibold">Development token</p>
                  <p className="mt-1 break-all font-mono">{result.devToken}</p>
                  <Link
                    to={`/reset-password?token=${encodeURIComponent(result.devToken)}`}
                    className="mt-2 inline-block font-medium underline"
                  >
                    Open reset form
                  </Link>
                </div>
              ) : null}
              <Button variant="outline" className="w-full" onClick={() => setResult(null)}>
                Use a different email
              </Button>
            </div>
          ) : (
            <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
              <Field label="Email address">
                <Input
                  type="email"
                  placeholder="you@projectpulse.edu"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </Field>
              {error ? <p className="text-sm text-destructive">{error}</p> : null}
              <Button type="submit" className="w-full" loading={loading}>
                Send reset link
              </Button>
            </form>
          )}
        </div>

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5" />
          ProjectPulse · PTUT
        </div>
      </div>
    </div>
  )
}
