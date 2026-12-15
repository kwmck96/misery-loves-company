import type { AlertFrequency, ContactType, Gender, RunWindow, Weekday } from './types'

export const GENDERS: Gender[] = ['female', 'male', 'non_binary', 'undisclosed']
export const GENDER_LABELS: Record<Gender, string> = {
  female: 'Female',
  male: 'Male',
  non_binary: 'Non-binary',
  undisclosed: 'Undisclosed',
}

export const RUN_WINDOWS: RunWindow[] = ['early_morning', 'morning', 'afternoon', 'evening', 'late_evening']
export const RUN_WINDOW_LABELS: Record<RunWindow, string> = {
  early_morning: 'Early morning',
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  late_evening: 'Late evening',
}

export const WEEKDAYS: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
export const WEEKDAY_LABELS: Record<Weekday, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
}

export const CONTACT_TYPES: ContactType[] = [
  'email', 'phone', 'whatsapp', 'strava', 'instagram', 'facebook', 'snapchat',
]
export const CONTACT_LABELS: Record<ContactType, string> = {
  email: 'Email',
  phone: 'Mobile phone',
  whatsapp: 'WhatsApp',
  strava: 'Strava',
  instagram: 'Instagram',
  facebook: 'Facebook',
  snapchat: 'Snapchat',
}

export const ALERT_LABELS: Record<AlertFrequency, string> = {
  instant: 'As they happen',
  weekly: 'Weekly digest',
  off: 'Off',
}

/** 12000 -> "3:20:00", 1500 -> "25:00" */
export function formatDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = Math.round(totalSeconds % 60)
  const mm = String(m).padStart(h > 0 ? 2 : 1, '0')
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

/** Seconds per mile -> "8:45" */
export function formatPace(secondsPerMile: number): string {
  return formatDuration(Math.round(secondsPerMile))
}

/** "8:45" -> 525; returns null if it is not m:ss. */
export function parsePace(input: string): number | null {
  const match = input.trim().match(/^(\d{1,2}):([0-5]\d)$/)
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

/** "2027-04-25" -> "Apr 25, 2027" (date only, no time-zone shift) */
export function formatDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/** True if the birthdate is at least 18 years ago. The database checks this too. */
export function isAdult(birthDate: string): boolean {
  const birth = new Date(`${birthDate}T00:00:00`)
  const cutoff = new Date()
  cutoff.setFullYear(cutoff.getFullYear() - 18)
  return birth <= cutoff
}
