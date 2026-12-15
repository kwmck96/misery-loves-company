import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'

export default function SignIn() {
  const { session, profile, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState<string | null>(null)

  if (!loading && session) return <Navigate to={profile ? '/settings' : '/welcome'} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setStatus('sending')
    const { error: err } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/welcome` },
    })
    if (err) {
      setError(err.message)
      setStatus('idle')
    } else {
      setStatus('sent')
    }
  }

  return (
    <section className="card narrow">
      <h1>Sign in</h1>
      {status === 'sent' ? (
        <p>
          Check <strong>{email}</strong> for a sign-in link. It works once and expires after an hour.
        </p>
      ) : (
        <form onSubmit={submit} className="form">
          <p className="muted">We'll email you a link. No password needed. New here? The same link creates your account.</p>
          <label className="field">
            <span>Email</span>
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {error && <p className="error">{error}</p>}
          <button type="submit" className="button" disabled={status === 'sending'}>
            {status === 'sending' ? 'Sending…' : 'Email me a link'}
          </button>
        </form>
      )}
    </section>
  )
}
