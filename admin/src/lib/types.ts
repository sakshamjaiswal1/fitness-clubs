export type Gender = 'male' | 'female' | 'other'
export type FeeStatus = 'paid' | 'due' | 'overdue'
export type Validity = 'upcoming' | 'active' | 'expired'
export type MemberStatus = 'active' | 'expiring' | 'expired' | 'new' | 'archived'
export type PayMethod = 'cash' | 'upi' | 'card' | 'other'

export interface Settings {
  id: number
  gym_name: string
  phone: string
  address: string
  admission_fee: number
  close_time: string
  upi_id?: string
}

export interface Plan {
  id: string
  name: string
  tag: string
  monthly_price: number
  sort: number
  active: boolean
}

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
}

export interface DailyVisits { day: string; visits: number; members: number }
export interface MonthlyCollection { month: string; total: number; cash: number; upi: number; other: number; payments: number }
