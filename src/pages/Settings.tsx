import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import CheckboxGroup from '../components/CheckboxGroup'
import {
  ALERT_LABELS, CONTACT_LABELS, CONTACT_TYPES, GENDERS, GENDER_LABELS, RUN_WINDOWS, RUN_WINDOW_LABELS,
  WEEKDAYS, WEEKDAY_LABELS, formatPace, parsePace,
} from '../lib/format'
import type {
  AlertFrequency, ContactMethod, ContactType, Gender, NameFormat, Profile, ProfileUpdate, RunWindow,
  RunnerStatus, Weekday,
} from '../lib/types'

export default function Settings() {
  const { profile } = useAuth()
  if (!profile) return null
  return (
    <div className="stack">
      <h1>Settings</h1>
      <ProfileSection profile={profile} />
      <InvitesSection profile={profile} />
      <PrivacySection profile={profile} />
      <ContactsSection userId={profile.id} />
      <ScheduleSection userId={profile.id} />
    </div>
  )
}

// Shared bits -----------------------------------------------------------------

type SaveState = { saving: boolean; message: string | null; error: string | null }
const idle: SaveState = { saving: false, message: null, error: null }

function Section({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {intro && <p className="muted">{intro}</p>}
      {children}
    </section>
  )
}

function SaveRow({ state, label = 'Save' }: { state: SaveState; label?: string }) {
  return (
    <div className="save-row">
      <button type="submit" className="button" disabled={state.saving}>{state.saving ? 'Saving…' : label}</button>
      {state.message && <span className="ok">{state.message}</span>}
      {state.error && <span className="error">{state.error}</span>}
    </div>
  )
}

/** Updates the signed-in profile and reloads it. */
function useProfileSave(profileId: string) {
  const { refreshProfile } = useAuth()
  const [state, setState] = useState<SaveState>(idle)
  async function save(changes: ProfileUpdate) {
    setState({ saving: true, message: null, error: null })
    const { error } = await supabase.from('profiles').update(changes).eq('id', profileId)
    if (error) return setState({ saving: false, message: null, error: error.message })
    await refreshProfile()
    setState({ saving: false, message: 'Saved', error: null })
  }
  return { state, save }
}

// Profile ---------------------------------------------------------------------

function ProfileSection({ profile }: { profile: Profile }) {
  const { state, save } = useProfileSave(profile.id)
  const [firstName, setFirstName] = useState(profile.first_name)
  const [lastInitial, setLastInitial] = useState(profile.last_initial ?? '')
  const [gender, setGender] = useState<Gender>(profile.gender)
  const [zip, setZip] = useState(profile.home_zip ?? '')
  const [radius, setRadius] = useState(profile.radius_mi)
  const [virtual, setVirtual] = useState(profile.open_to_virtual)
  const [status, setStatus] = useState<RunnerStatus>(profile.status)
  const [breakUntil, setBreakUntil] = useState(profile.break_until ?? '')
  const [alerts, setAlerts] = useState<AlertFrequency>(profile.alert_frequency)

  function submit(e: FormEvent) {
    e.preventDefault()
    void save({
      first_name: firstName.trim(),
      last_initial: lastInitial.trim().toUpperCase() || null,
      gender,
      home_zip: zip || null,
      radius_mi: radius,
      open_to_virtual: virtual,
      status,
      break_until: status === 'on_break' && breakUntil ? breakUntil : null,
      alert_frequency: alerts,
    })
  }

  return (
    <Section title="Profile">
      <form onSubmit={submit} className="form">
        <div className="row">
          <label className="field grow">
            <span>First name</span>
            <input required maxLength={50} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </label>
          <label className="field">
            <span>Last initial</span>
            <input maxLength={1} pattern="[A-Za-z]" className="initial" value={lastInitial} onChange={(e) => setLastInitial(e.target.value)} />
          </label>
        </div>

        <fieldset className="field">
          <legend>Gender</legend>
          <div className="chips">
            {GENDERS.map((g) => (
              <label key={g} className={`chip ${gender === g ? 'chip-on' : ''}`}>
                <input type="radio" name="profile-gender" checked={gender === g} onChange={() => setGender(g)} />
                {GENDER_LABELS[g]}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="row">
          <label className="field">
            <span>ZIP code</span>
            <input inputMode="numeric" maxLength={5} pattern="\d{5}" value={zip} onChange={(e) => setZip(e.target.value)} />
          </label>
          <label className="field">
            <span>Local radius (miles)</span>
            <input type="number" min={1} max={250} value={radius} onChange={(e) => setRadius(Number(e.target.value))} />
          </label>
        </div>
        <label className="check">
          <input type="checkbox" checked={virtual} onChange={(e) => setVirtual(e.target.checked)} />
          Open to virtual training partners outside my radius
        </label>

        <fieldset className="field">
          <legend>Status</legend>
          <div className="chips">
            {(['racing', 'just_training', 'on_break'] as RunnerStatus[]).map((s) => (
              <label key={s} className={`chip ${status === s ? 'chip-on' : ''}`}>
                <input type="radio" name="status" checked={status === s} onChange={() => setStatus(s)} />
                {{ racing: 'Training for a race', just_training: 'Just training', on_break: 'Taking a break' }[s]}
              </label>
            ))}
          </div>
          {status === 'on_break' && (
            <label className="field">
              <span>Remind me to come back on (optional)</span>
              <input type="date" value={breakUntil} onChange={(e) => setBreakUntil(e.target.value)} />
            </label>
          )}
          <p className="hint">Taking a break hides you from results and alerts, and stops new invites.</p>
        </fieldset>

        <label className="field">
          <span>Match alert emails</span>
          <select value={alerts} onChange={(e) => setAlerts(e.target.value as AlertFrequency)}>
            {(Object.keys(ALERT_LABELS) as AlertFrequency[]).map((a) => (
              <option key={a} value={a}>{ALERT_LABELS[a]}</option>
            ))}
          </select>
        </label>

        <SaveRow state={state} />
      </form>
    </Section>
  )
}

// Invites ---------------------------------------------------------------------

function InvitesSection({ profile }: { profile: Profile }) {
  const { state, save } = useProfileSave(profile.id)
  const [acceptFrom, setAcceptFrom] = useState<Gender[]>(profile.accept_invites_from)
  const [paused, setPaused] = useState(profile.invites_paused)

  function submit(e: FormEvent) {
    e.preventDefault()
    void save({ accept_invites_from: acceptFrom, invites_paused: paused })
  }

  return (
    <Section
      title="Who can see you and send you invites"
      intro="Runners outside your choices never see your goals. Which runners you see on the board is a separate filter on the board itself."
    >
      <form onSubmit={submit} className="form">
        <CheckboxGroup
          legend="Receive invites from"
          options={GENDERS}
          labels={GENDER_LABELS}
          value={acceptFrom}
          onChange={setAcceptFrom}
          disabled={paused}
        />
        <label className="check">
          <input type="checkbox" checked={paused} onChange={(e) => setPaused(e.target.checked)} />
          Pause invites (you won't appear to anyone)
        </label>
        {!paused && acceptFrom.length === 0 && (
          <p className="warning">With nothing selected, nobody can see or invite you.</p>
        )}
        <SaveRow state={state} />
      </form>
    </Section>
  )
}

// Privacy ---------------------------------------------------------------------

function PrivacySection({ profile }: { profile: Profile }) {
  const { state, save } = useProfileSave(profile.id)
  const [publicBoard, setPublicBoard] = useState(profile.show_on_public_board)
  const [nameFormat, setNameFormat] = useState<NameFormat>(profile.invite_name_format)
  const [scheduleInvites, setScheduleInvites] = useState(profile.share_schedule_with_invites)
  const [ageConnections, setAgeConnections] = useState(profile.share_age_with_connections)
  const [scheduleConnections, setScheduleConnections] = useState(profile.share_schedule_with_connections)

  const initial = profile.last_initial ? ` ${profile.last_initial.toUpperCase()}.` : ''
  const nameExamples: Record<NameFormat, string> = {
    first_last_initial: `${profile.first_name}${initial}`,
    initials: `${profile.first_name.charAt(0).toUpperCase()}.${initial}`,
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    void save({
      show_on_public_board: publicBoard,
      invite_name_format: nameFormat,
      share_schedule_with_invites: scheduleInvites,
      share_age_with_connections: ageConnections,
      share_schedule_with_connections: scheduleConnections,
    })
  }

  return (
    <Section title="Privacy">
      <form onSubmit={submit} className="form">
        <label className="check">
          <input type="checkbox" checked={publicBoard} onChange={(e) => setPublicBoard(e.target.checked)} />
          <span>
            List my goals on the public board
            <span className="hint block">Signed-out visitors see only the race date, distance and goal time. Never your race name, name or anything else.</span>
          </span>
        </label>

        <fieldset className="field">
          <legend>Name on invites I send</legend>
          <div className="chips">
            {(Object.keys(nameExamples) as NameFormat[]).map((f) => (
              <label key={f} className={`chip ${nameFormat === f ? 'chip-on' : ''}`}>
                <input type="radio" name="name-format" checked={nameFormat === f} onChange={() => setNameFormat(f)} />
                {nameExamples[f]}
              </label>
            ))}
          </div>
          <p className="hint">After an invite is accepted, both of you see first name and last initial.</p>
        </fieldset>

        <label className="check">
          <input type="checkbox" checked={scheduleInvites} onChange={(e) => setScheduleInvites(e.target.checked)} />
          Send my training schedule with invites
        </label>

        <p className="subhead">After an invite is accepted</p>
        <label className="check">
          <input type="checkbox" checked={ageConnections} onChange={(e) => setAgeConnections(e.target.checked)} />
          Share my age bracket with connections
        </label>
        <label className="check">
          <input type="checkbox" checked={scheduleConnections} onChange={(e) => setScheduleConnections(e.target.checked)} />
          Share my training schedule with connections
        </label>
        <p className="hint">Invites you send always show your age bracket. It never appears on the board.</p>

        <SaveRow state={state} />
      </form>
    </Section>
  )
}

// Contact methods ---------------------------------------------------------------

function ContactsSection({ userId }: { userId: string }) {
  const [contacts, setContacts] = useState<ContactMethod[]>([])
  const [type, setType] = useState<ContactType>('phone')
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function load() {
    const { data } = await supabase.from('contact_methods').select('*').order('created_at')
    setContacts(data ?? [])
  }
  useEffect(() => { void load() }, [])

  const sharedCount = contacts.filter((c) => c.share_on_accept).length

  async function add(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const { error: err } = await supabase.from('contact_methods').insert({ user_id: userId, type, value: value.trim() })
    if (err) return setError(err.code === '23505' ? 'You already added that.' : err.message)
    setValue('')
    await load()
  }

  async function toggleShare(c: ContactMethod) {
    setError(null)
    if (c.share_on_accept && sharedCount <= 1) return setError('Keep at least one contact method shared.')
    await supabase.from('contact_methods').update({ share_on_accept: !c.share_on_accept }).eq('id', c.id)
    await load()
  }

  async function remove(c: ContactMethod) {
    setError(null)
    if (c.share_on_accept && sharedCount <= 1) return setError('Keep at least one contact method shared.')
    await supabase.from('contact_methods').delete().eq('id', c.id)
    await load()
  }

  return (
    <Section
      title="Contact methods"
      intro="Shared only with runners whose invite you accept, or who accept yours. At least one must be shared."
    >
      <ul className="list">
        {contacts.map((c) => (
          <li key={c.id} className="list-row">
            <span className="grow"><strong>{CONTACT_LABELS[c.type]}</strong> {c.value}</span>
            <label className="check inline">
              <input type="checkbox" checked={c.share_on_accept} onChange={() => void toggleShare(c)} />
              Share
            </label>
            <button type="button" className="link-button" onClick={() => void remove(c)}>Remove</button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="row">
        <select value={type} onChange={(e) => setType(e.target.value as ContactType)}>
          {CONTACT_TYPES.map((t) => <option key={t} value={t}>{CONTACT_LABELS[t]}</option>)}
        </select>
        <input className="grow" required maxLength={200} placeholder="Number, handle or link" value={value} onChange={(e) => setValue(e.target.value)} />
        <button type="submit" className="button secondary">Add</button>
      </form>
      {type === 'strava' && (
        <p className="hint">Strava activity maps can show where you live unless you set a privacy zone in Strava.</p>
      )}
      {error && <p className="error">{error}</p>}
    </Section>
  )
}

// Training schedule -------------------------------------------------------------

function ScheduleSection({ userId }: { userId: string }) {
  const [loaded, setLoaded] = useState(false)
  const [mileage, setMileage] = useState('')
  const [easyFast, setEasyFast] = useState('')
  const [easySlow, setEasySlow] = useState('')
  const [windows, setWindows] = useState<RunWindow[]>([])
  const [workoutDays, setWorkoutDays] = useState<Weekday[]>([])
  const [longRunDay, setLongRunDay] = useState<Weekday | ''>('')
  const [showOnBoard, setShowOnBoard] = useState(false)
  const [state, setState] = useState<SaveState>(idle)

  useEffect(() => {
    supabase.from('training_schedules').select('*').maybeSingle().then(({ data }) => {
      if (data) {
        setMileage(data.weekly_mileage_mi?.toString() ?? '')
        setEasyFast(data.easy_pace_min_s ? formatPace(data.easy_pace_min_s) : '')
        setEasySlow(data.easy_pace_max_s ? formatPace(data.easy_pace_max_s) : '')
        setWindows(data.run_windows)
        setWorkoutDays(data.workout_days)
        setLongRunDay(data.long_run_day ?? '')
        setShowOnBoard(data.show_on_board)
      }
      setLoaded(true)
    })
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const fast = easyFast ? parsePace(easyFast) : null
    const slow = easySlow ? parsePace(easySlow) : null
    if ((easyFast && fast === null) || (easySlow && slow === null)) {
      return setState({ ...idle, error: 'Enter easy pace as minutes:seconds, like 8:45.' })
    }
    if ((fast === null) !== (slow === null)) {
      return setState({ ...idle, error: 'Enter both ends of your easy pace range, or neither.' })
    }
    const [lo, hi] = fast !== null && slow !== null ? [Math.min(fast, slow), Math.max(fast, slow)] : [null, null]
    setState({ saving: true, message: null, error: null })
    const { error } = await supabase.from('training_schedules').upsert({
      user_id: userId,
      weekly_mileage_mi: mileage ? Number(mileage) : null,
      easy_pace_min_s: lo,
      easy_pace_max_s: hi,
      run_windows: windows,
      workout_days: workoutDays,
      long_run_day: longRunDay || null,
      show_on_board: showOnBoard,
    })
    setState(error ? { ...idle, error: error.message } : { ...idle, message: 'Saved' })
  }

  if (!loaded) return null
  return (
    <Section
      title="Training schedule"
      intro="Optional. It helps runners decide whether your training fits theirs. Easy pace is used for matching, but never changes your fitness score."
    >
      <form onSubmit={submit} className="form">
        <div className="row">
          <label className="field">
            <span>Weekly mileage</span>
            <input type="number" min={0} max={250} value={mileage} onChange={(e) => setMileage(e.target.value)} />
          </label>
          <label className="field">
            <span>Easy pace, faster end (min/mi)</span>
            <input placeholder="8:30" value={easyFast} onChange={(e) => setEasyFast(e.target.value)} />
          </label>
          <label className="field">
            <span>Easy pace, slower end</span>
            <input placeholder="9:15" value={easySlow} onChange={(e) => setEasySlow(e.target.value)} />
          </label>
        </div>
        <CheckboxGroup legend="Preferred run times" options={RUN_WINDOWS} labels={RUN_WINDOW_LABELS} value={windows} onChange={setWindows} />
        <CheckboxGroup legend="Workout days" options={WEEKDAYS} labels={WEEKDAY_LABELS} value={workoutDays} onChange={setWorkoutDays} />
        <label className="field">
          <span>Long run day</span>
          <select value={longRunDay} onChange={(e) => setLongRunDay(e.target.value as Weekday | '')}>
            <option value="">Not set</option>
            {WEEKDAYS.map((d) => <option key={d} value={d}>{WEEKDAY_LABELS[d]}</option>)}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={showOnBoard} onChange={(e) => setShowOnBoard(e.target.checked)} />
          Show my schedule on the board to signed-in runners who can see me
        </label>
        <SaveRow state={state} />
      </form>
    </Section>
  )
}
