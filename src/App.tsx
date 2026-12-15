import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

type Status = 'checking' | 'connected' | 'error'

export default function App() {
  const [status, setStatus] = useState<Status>('checking')

  useEffect(() => {
    // Phase 0 smoke test: confirms the app can reach the Supabase project.
    supabase.auth
      .getSession()
      .then(({ error }) => setStatus(error ? 'error' : 'connected'))
      .catch(() => setStatus('error'))
  }, [])

  return (
    <main className="shell">
      <h1>MiseryLovesCompany</h1>
      <p className="byline">by Scissortail Running</p>
      <p>Training partner matching. Coming soon.</p>
      <p className={`status status-${status}`}>
        {status === 'checking' && 'Checking connection…'}
        {status === 'connected' && 'Connected to Supabase'}
        {status === 'error' && 'Could not reach Supabase'}
      </p>
    </main>
  )
}
