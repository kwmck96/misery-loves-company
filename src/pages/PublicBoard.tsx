import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { formatDate, formatDuration } from '../lib/format'

type PublicGoal = { race_date: string; distance: string; goal_time_s: number }

export default function PublicBoard() {
  const { session, profile } = useAuth()
  const [goals, setGoals] = useState<PublicGoal[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase.rpc('public_board').then(({ data, error: err }) => {
      if (err) setError('The board could not be loaded. Try again in a moment.')
      else setGoals(data ?? [])
    })
  }, [])

  return (
    <>
      <section className="hero">
        <h1>Find someone to train with.</h1>
        <p>
          Post your race goal, see runners chasing something similar, and invite them to train together.
          Nobody sees your name or contact details until you accept their invite.
        </p>
        {!session && <Link to="/sign-in" className="button">Sign in to get started</Link>}
        {session && !profile && <Link to="/welcome" className="button">Finish your profile</Link>}
        {session && profile && (
          <p className="callout">
            Posting goals and the matching board are coming next. For now, set up your profile in{' '}
            <Link to="/settings">Settings</Link>.
          </p>
        )}
      </section>

      <section className="card">
        <h2>Runners looking for training partners</h2>
        <p className="muted small">Signed-out visitors see only the race date, distance and goal time.</p>
        {error && <p className="error">{error}</p>}
        {!error && goals === null && <p className="muted">Loading…</p>}
        {goals && goals.length === 0 && <p className="muted">No goals posted yet. Be the first.</p>}
        {goals && goals.length > 0 && (
          <table className="table">
            <thead>
              <tr><th>Race date</th><th>Distance</th><th>Goal time</th></tr>
            </thead>
            <tbody>
              {goals.map((g, i) => (
                <tr key={i}>
                  <td>{formatDate(g.race_date)}</td>
                  <td>{g.distance}</td>
                  <td>{formatDuration(g.goal_time_s)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  )
}
