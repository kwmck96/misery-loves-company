import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import CheckboxGroup from '../components/CheckboxGroup'
import { CONTACT_LABELS, CONTACT_TYPES, GENDERS, GENDER_LABELS, isAdult } from '../lib/format'
import type { ContactType, Gender, RunnerStatus } from '../lib/types'

export default function Welcome() {
  const { session, refreshProfile } = useAuth()
  const [firstName, setFirstName] = useState('')
  const [lastInitial, setLastInitial] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [gender, setGender] = useState<Gender | ''>('')
  const [zip, setZip] = useState('')
  const [status, setStatus] = useState<RunnerStatus>('racing')
  const [acceptFrom, setAcceptFrom] = useState<Gender[]>([])
  const [pauseInvites, setPauseInvites] = useState(false)
  const [contactType, setContactType] = useState<ContactType>('email')
  const [contactValue, setContactValue] = useState(session?.user.email ?? '')
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!session) return
    if (!gender) return setError('Choose a gender option. "Undisclosed" is fine.')
    if (!isAdult(birthDate)) return setError('You must be 18 or older to use this app.')
    if (!/^\d{5}$/.test(zip)) return setError('Enter a 5-digit ZIP code.')
    if (!pauseInvites && acceptFrom.length === 0) {
      return setError('Choose who can send you invites, or pause invites for now.')
    }
    if (!contactValue.trim()) return setError('Add at least one way for connections to reach you.')
    if (!agreed) return setError('Please agree to the terms to continue.')

    setSaving(true)
    const userId = session.user.id
    const { data: setting } = await supabase
      .from('app_settings').select('value').eq('key', 'legal_version').single()

    const profileResult = await supabase.from('profiles').insert({
      id: userId,
      first_name: firstName.trim(),
      last_initial: lastInitial.trim().toUpperCase(),
      birth_date: birthDate,
      gender,
      home_zip: zip,
      status,
      accept_invites_from: acceptFrom,
      invites_paused: pauseInvites,
    })
    if (profileResult.error) {
      setSaving(false)
      return setError(profileResult.error.message)
    }

    const [contactResult, legalResult] = await Promise.all([
      supabase.from('contact_methods').insert({ user_id: userId, type: contactType, value: contactValue.trim() }),
      supabase.from('legal_acceptances').insert({ user_id: userId, version: setting?.value ?? 'unknown' }),
    ])
    setSaving(false)
    if (contactResult.error || legalResult.error) {
      // The profile exists; the rest can be fixed in Settings.
      setError((contactResult.error ?? legalResult.error)!.message)
    }
    await refreshProfile()
  }

  return (
    <section className="card narrow">
      <h1>Welcome</h1>
      <p className="muted">A few details to set up your profile. You can change any of this later in Settings.</p>
      <form onSubmit={submit} className="form">
        <div className="row">
          <label className="field grow">
            <span>First name</span>
            <input required maxLength={50} autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </label>
          <label className="field">
            <span>Last initial</span>
            <input required maxLength={1} pattern="[A-Za-z]" className="initial" value={lastInitial} onChange={(e) => setLastInitial(e.target.value)} />
          </label>
        </div>
        <p className="hint">Other runners never see your full last name.</p>

        <div className="row">
          <label className="field">
            <span>Birthdate</span>
            <input type="date" required value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
          </label>
          <label className="field">
            <span>ZIP code</span>
            <input required inputMode="numeric" maxLength={5} pattern="\d{5}" value={zip} onChange={(e) => setZip(e.target.value)} />
          </label>
        </div>
        <p className="hint">Your birthdate is never shown. Others see only an age bracket: on invites you send, and to connections if you allow it. Your ZIP sets your approximate location; others see a distance band, never your ZIP.</p>

        <fieldset className="field">
          <legend>Gender</legend>
          <div className="chips">
            {GENDERS.map((g) => (
              <label key={g} className={`chip ${gender === g ? 'chip-on' : ''}`}>
                <input type="radio" name="gender" checked={gender === g} onChange={() => setGender(g)} />
                {GENDER_LABELS[g]}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="field">
          <legend>Right now I'm…</legend>
          <div className="chips">
            <label className={`chip ${status === 'racing' ? 'chip-on' : ''}`}>
              <input type="radio" name="status" checked={status === 'racing'} onChange={() => setStatus('racing')} />
              Training for a race
            </label>
            <label className={`chip ${status === 'just_training' ? 'chip-on' : ''}`}>
              <input type="radio" name="status" checked={status === 'just_training'} onChange={() => setStatus('just_training')} />
              Just training
            </label>
          </div>
        </fieldset>

        <CheckboxGroup
          legend="Who can see you and send you invites?"
          hint="Runners outside your choices never see your goals. Gender is self-reported, so this reduces unwanted invites but can't verify anyone."
          options={GENDERS}
          labels={GENDER_LABELS}
          value={acceptFrom}
          onChange={setAcceptFrom}
          disabled={pauseInvites}
        />
        <label className="check">
          <input type="checkbox" checked={pauseInvites} onChange={(e) => setPauseInvites(e.target.checked)} />
          Pause invites for now (you won't appear to anyone)
        </label>

        <fieldset className="field">
          <legend>How connections can reach you</legend>
          <p className="hint">Shared only with runners whose invite you accept, or who accept yours. Add more in Settings.</p>
          <div className="row">
            <select value={contactType} onChange={(e) => setContactType(e.target.value as ContactType)}>
              {CONTACT_TYPES.map((t) => <option key={t} value={t}>{CONTACT_LABELS[t]}</option>)}
            </select>
            <input className="grow" required maxLength={200} value={contactValue} onChange={(e) => setContactValue(e.target.value)} />
          </div>
        </fieldset>

        <label className="check">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <span>
            I'm 18 or older and agree to the <Link to="/terms">Terms of Use</Link>,{' '}
            <Link to="/privacy">Privacy Policy</Link> and{' '}
            <Link to="/risk">Assumption of Risk and Release</Link>.
          </span>
        </label>

        {error && <p className="error">{error}</p>}
        <button type="submit" className="button" disabled={saving}>{saving ? 'Saving…' : 'Create profile'}</button>
      </form>
    </section>
  )
}
