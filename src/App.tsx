import type { ReactNode } from 'react'
import { Link, Navigate, NavLink, Route, Routes } from 'react-router'
import { useAuth } from './lib/auth'
import PublicBoard from './pages/PublicBoard'
import SignIn from './pages/SignIn'
import Welcome from './pages/Welcome'
import Settings from './pages/Settings'
import LegalDraft from './pages/LegalDraft'

export default function App() {
  return (
    <div className="app">
      <Header />
      <main className="page">
        <Routes>
          <Route path="/" element={<PublicBoard />} />
          <Route path="/sign-in" element={<SignIn />} />
          <Route path="/welcome" element={<NeedsSession><Welcome /></NeedsSession>} />
          <Route path="/settings" element={<NeedsProfile><Settings /></NeedsProfile>} />
          <Route path="/terms" element={<LegalDraft title="Terms of Use" />} />
          <Route path="/privacy" element={<LegalDraft title="Privacy Policy" />} />
          <Route path="/risk" element={<LegalDraft title="Assumption of Risk and Release" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  )
}

function Header() {
  const { session, profile, signOut } = useAuth()
  return (
    <header className="site-header">
      <Link to="/" className="brand">
        <span className="brand-name">MiseryLovesCompany</span>
        <span className="brand-by">by Scissortail Running</span>
      </Link>
      <nav className="nav">
        <NavLink to="/" end>Board</NavLink>
        {session && profile && <NavLink to="/settings">Settings</NavLink>}
        {session
          ? <button type="button" className="link-button" onClick={() => void signOut()}>Sign out</button>
          : <NavLink to="/sign-in">Sign in</NavLink>}
      </nav>
    </header>
  )
}

function Footer() {
  return (
    <footer className="site-footer">
      {/* Placeholder until the Scissortail logo file is added to /public. */}
      <span className="footer-logo">Scissortail Running</span>
      <nav className="footer-links">
        <Link to="/terms">Terms</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/risk">Assumption of risk</Link>
      </nav>
    </footer>
  )
}

/** Signed in, profile or not (the welcome form). */
function NeedsSession({ children }: { children: ReactNode }) {
  const { session, profile, loading } = useAuth()
  if (loading) return <p className="muted">Loading…</p>
  if (!session) return <Navigate to="/sign-in" replace />
  if (profile) return <Navigate to="/settings" replace />
  return children
}

/** Signed in with a finished profile. */
function NeedsProfile({ children }: { children: ReactNode }) {
  const { session, profile, loading } = useAuth()
  if (loading) return <p className="muted">Loading…</p>
  if (!session) return <Navigate to="/sign-in" replace />
  if (!profile) return <Navigate to="/welcome" replace />
  return children
}
