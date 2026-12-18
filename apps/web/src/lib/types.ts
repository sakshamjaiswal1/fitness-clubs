import type { GymRows } from '@clubs/api/src/schema'
import type { FitnessGoal } from '@config/fitnessMath'
import type { LoggedFoodEntry, ProgramMeta, RichProgramBlock } from '@config/nutritionEngine'

export type Gender = 'male' | 'female' | 'other'
export type FeeStatus = 'paid' | 'due' | 'overdue'
export type Validity = 'upcoming' | 'active' | 'expired'
export type MemberStatus = 'active' | 'expiring' | 'expired' | 'new' | 'archived'
export type PayMethod = 'cash' | 'upi' | 'card' | 'other'
export type ExpenseMethod = 'cash' | 'upi' | 'card' | 'bank' | 'other'
export type LeadSource = 'website' | 'walk_in' | 'phone' | 'referral' | 'instagram'
export type LeadStatus = 'new' | 'contacted' | 'trial_booked' | 'visited' | 'converted' | 'lost'
export type PreferredSlot = 'morning' | 'midday' | 'evening' | 'flexible'
export type ProgramKind = 'workout' | 'diet'
export type ProgramLevel = 'beginner' | 'intermediate' | 'advanced' | 'all'
export type ExpenseCategory =
  | 'rent'
  | 'electricity'
  | 'equipment'
  | 'salary'
  | 'supplements'
  | 'maintenance'
  | 'marketing'
  | 'other'
export type MessageLang = 'en' | 'hi' | 'both'

export type Settings = GymRows['settings']
export type Plan = GymRows['plans']

export interface Member {
  id: string
  member_no: number
  full_name: string
  phone: string
  gender: Gender
  dob: string | null
  address: string | null
  joined_on: string
  notes: string | null
  archived: boolean
  created_at: string
}

export interface MemberOverview extends Member {
  membership_id: string | null
  plan_id: string | null
  plan_name: string | null
  months: number | null
  start_date: string | null
  end_date: string | null
  validity: Validity | null
  days_left: number | null
  current_fee_status: FeeStatus | null
  outstanding: number
  overdue_amount: number
  status: MemberStatus
  last_check_in: string | null
}

export interface MembershipStatus {
  id: string
  member_id: string
  plan_id: string
  plan_name: string
  months: number
  start_date: string
  end_date: string
  due_date: string
  monthly_price: number
  base_amount: number
  discount: number
  admission_fee: number
  total: number
  note: string | null
  created_at: string
  paid: number
  balance: number
  fee_status: FeeStatus
  validity: Validity
  days_left: number
}

export interface Payment {
  id: string
  receipt_no: number
  membership_id: string
  member_id: string
  amount: number
  paid_on: string
  method: PayMethod
  note: string | null
  created_at: string
}

export interface Attendance {
  id: string
  member_id: string
  check_in: string
  check_out: string | null
  auto_checked_out?: boolean
}

export interface BulkCheckInResult {
  checked_in: number
  already_in: number
  skipped: number
  ids: string[]
  member_ids: string[]
}

export interface BulkCheckOutResult {
  checked_out: number
  skipped: number
  ids: string[]
}

export interface DailyVisits {
  day: string
  visits: number
  members: number
}

export interface MonthlyCollection {
  month: string
  total: number
  cash: number
  upi: number
  other: number
  payments: number
}

export interface Lead {
  id: string
  full_name: string
  phone: string
  goal: FitnessGoal
  preferred_slot: PreferredSlot
  interested_plan: string | null
  source: LeadSource
  status: LeadStatus
  follow_up_on: string | null
  notes: string | null
  converted_member_id: string | null
  created_at: string
  updated_at: string
}

export interface MemberMetric {
  id: string
  member_id: string
  recorded_on: string
  weight_kg: number | null
  height_cm: number | null
  body_fat_pct: number | null
  chest_cm: number | null
  waist_cm: number | null
  arms_cm: number | null
  thighs_cm: number | null
  bench_kg: number | null
  squat_kg: number | null
  deadlift_kg: number | null
  notes: string | null
  created_at: string
}

export type TrainerShift = 'morning' | 'evening' | 'both'

export interface Trainer {
  id: string
  full_name: string
  phone: string
  specialty: string
  shift?: TrainerShift
  experience_years?: number
  certifications?: string
  pt_monthly_fee?: number
  max_pt_clients?: number
  bio?: string
  active: boolean
  created_at: string
}

export interface TrainerClientAssignment {
  id: string
  trainer_id: string | null
  member_id: string
  kind: ProgramKind
  title: string
  assigned_on: string
  members?: {
    id: string
    full_name: string
    member_no: number
    phone: string
    status?: MemberStatus
  } | null
}

export type ProgramBlock = RichProgramBlock

export interface ProgramTemplate {
  id: string
  kind: ProgramKind
  title: string
  goal: FitnessGoal
  level: ProgramLevel
  summary: string
  schedule: ProgramBlock[]
  meta?: ProgramMeta | null
  active: boolean
  created_at: string
}

export interface MemberProgram {
  id: string
  member_id: string
  template_id: string | null
  trainer_id: string | null
  kind: ProgramKind
  title: string
  schedule: ProgramBlock[]
  meta?: ProgramMeta | null
  assigned_on: string
  notes: string | null
  active: boolean
  created_at: string
  trainers?: Pick<Trainer, 'id' | 'full_name' | 'specialty'> | null
}

export interface MemberNutritionLog {
  id: string
  member_id: string
  logged_on: string
  target_kcal: number
  target_protein_g: number
  target_carbs_g: number
  target_fat_g: number
  target_water_l: number
  water_l: number
  target_steps?: number
  steps?: number
  walking_mins?: number
  meals: LoggedFoodEntry[]
  total_kcal: number
  total_protein_g: number
  total_carbs_g: number
  total_fat_g: number
  notes: string | null
  updated_at: string
}

export interface Expense {
  id: string
  category: ExpenseCategory
  title: string
  amount: number
  spent_on: string
  method: ExpenseMethod
  note: string | null
  created_at: string
}

export interface MonthlyExpense {
  month: string
  total: number
  entries: number
}

export interface MembershipFreeze {
  id: string
  membership_id: string
  member_id: string
  days: number
  old_end_date: string
  new_end_date: string
  reason: string
  created_at: string
}

export interface HourlyAttendance {
  dow: number
  hour: number
  visits: number
}
