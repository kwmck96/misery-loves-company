import type { Database } from './database.types'

type PublicSchema = Database['public']

export type Profile = PublicSchema['Tables']['profiles']['Row']
export type ProfileUpdate = PublicSchema['Tables']['profiles']['Update']
export type ContactMethod = PublicSchema['Tables']['contact_methods']['Row']
export type TrainingSchedule = PublicSchema['Tables']['training_schedules']['Row']

export type Gender = PublicSchema['Enums']['gender_option']
export type RunWindow = PublicSchema['Enums']['run_window']
export type Weekday = PublicSchema['Enums']['weekday']
export type ContactType = PublicSchema['Enums']['contact_type']
export type NameFormat = PublicSchema['Enums']['name_format']
export type RunnerStatus = PublicSchema['Enums']['runner_status']
export type AlertFrequency = PublicSchema['Enums']['alert_frequency']
