import client from '#client'
import { localReview } from '@config/website'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ClubReel, InstagramSyncProvider, InstagramSyncStatus } from '@config/instagram'
import type { Website } from '@config/website'
import { supabase } from '@clubs/api/src/supabase'
import { addDaysISO, istDayStart, todayISO } from './format'
import type {
  Attendance,
  BulkCheckInResult,
  BulkCheckOutResult,
  DailyVisits,
  Expense,
  ExpenseCategory,
  ExpenseMethod,
  Gender,
  HourlyAttendance,
  Lead,
  LeadSource,
  LeadStatus,
  Member,
  MemberMetric,
  MemberNutritionLog,
  MemberOverview,
  MemberProgram,
  MembershipFreeze,
  MembershipStatus,
  MonthlyCollection,
  MonthlyExpense,
  Payment,
  PayMethod,
  Plan,
  PreferredSlot,
  ProgramBlock,
  ProgramKind,
  ProgramLevel,
  ProgramTemplate,
  Settings,
  Trainer,
  TrainerClientAssignment,
  TrainerShift,
} from './types'
import type { FitnessGoal } from '@config/fitnessMath'
import type { LoggedFoodEntry, ProgramMeta } from '@config/nutritionEngine'

const unwrap = <T>(res: { data: T | null; error: { message: string } | null }): T => {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

/* ---------- reads ---------- */

export const useSettings = () =>
  useQuery({
    queryKey: ['settings'],
    queryFn: async () => {
      const data = unwrap<Settings>(await supabase.from('settings').select('*').single())
      return { ...data, gym_name: data.gym_name || client.name }
    },
    staleTime: 5 * 60_000,
  })

export const usePlans = () =>
  useQuery({
    queryKey: ['plans'],
    queryFn: async () => unwrap<Plan[]>(await supabase.from('plans').select('*').order('sort')),
    staleTime: 5 * 60_000,
  })

export const useMembers = () =>
  useQuery({
    queryKey: ['members'],
    queryFn: async () => {
      const all: MemberOverview[] = []
      for (let from = 0; ; from += 1000) {
        const page = unwrap<MemberOverview[]>(
          await supabase
            .from('member_overview')
            .select('*')
            .order('full_name')
            .order('id')
            .range(from, from + 999),
        )
        all.push(...page)
        if (page.length < 1000) break
      }
      return all
    },
  })

export const useMember = (id: string | undefined) =>
  useQuery({
    queryKey: ['member', id],
    enabled: !!id,
    queryFn: async () =>
      unwrap<MemberOverview>(await supabase.from('member_overview').select('*').eq('id', id!).single()),
  })

export const useMemberships = (memberId: string | undefined) =>
  useQuery({
    queryKey: ['memberships', memberId],
    enabled: !!memberId,
    queryFn: async () =>
      unwrap<MembershipStatus[]>(
        await supabase
          .from('membership_status')
          .select('*')
          .eq('member_id', memberId!)
          .order('start_date', { ascending: false }),
      ),
  })

export const useMemberPayments = (memberId: string | undefined) =>
  useQuery({
    queryKey: ['payments', 'member', memberId],
    enabled: !!memberId,
    queryFn: async () =>
      unwrap<Payment[]>(
        await supabase
          .from('payments')
          .select('*')
          .eq('member_id', memberId!)
          .order('paid_on', { ascending: false })
          .order('receipt_no', { ascending: false }),
      ),
  })

export const useMemberAttendance = (memberId: string | undefined, days = 182) =>
  useQuery({
    queryKey: ['attendance', 'member', memberId, days],
    enabled: !!memberId,
    queryFn: async () =>
      unwrap<Attendance[]>(
        await supabase
          .from('attendance')
          .select('*')
          .eq('member_id', memberId!)
          .gte('check_in', istDayStart(addDaysISO(todayISO(), -days)))
          .order('check_in', { ascending: false }),
      ),
  })

export type DueRow = MembershipStatus & {
  members: Pick<Member, 'id' | 'full_name' | 'phone' | 'member_no' | 'gender' | 'archived'>
}

export const useDues = () =>
  useQuery({
    queryKey: ['dues'],
    queryFn: async () =>
      unwrap<DueRow[]>(
        await supabase
          .from('membership_status')
          .select('*, members(id, full_name, phone, member_no, gender, archived)')
          .gt('balance', 0)
          .order('due_date'),
      ),
  })

export type PaymentRow = Payment & { members: Pick<Member, 'id' | 'full_name' | 'member_no' | 'gender'> }

export const useRecentPayments = (limit = 8) =>
  useQuery({
    queryKey: ['payments', 'recent', limit],
    queryFn: async () =>
      unwrap<PaymentRow[]>(
        await supabase
          .from('payments')
          .select('*, members(id, full_name, member_no, gender)')
          .order('created_at', { ascending: false })
          .order('receipt_no', { ascending: false })
          .limit(limit),
      ),
  })

export type AttendanceRow = Attendance & {
  members: Pick<Member, 'id' | 'full_name' | 'member_no' | 'gender' | 'phone'>
}

export const useTodayAttendance = () =>
  useQuery({
    queryKey: ['attendance', 'today'],
    queryFn: async () => {
      if (!localReview) {
        try {
          await supabase.rpc('auto_checkout')
        } catch {
          /* auto checkout is best-effort during live polling */
        }
      }
      return unwrap<AttendanceRow[]>(
        await supabase
          .from('attendance')
          .select('*, members(id, full_name, member_no, gender, phone)')
          .gte('check_in', istDayStart())
          .order('check_in', { ascending: false }),
      )
    },
    refetchInterval: 60_000,
  })

export const useDailyVisits = (days = 30) =>
  useQuery({
    queryKey: ['daily_visits', days],
    queryFn: async () =>
      unwrap<DailyVisits[]>(
        await supabase
          .from('daily_visits')
          .select('*')
          .gte('day', addDaysISO(todayISO(), -days + 1))
          .order('day'),
      ),
  })

export const useMonthlyCollections = (months = 6) =>
  useQuery({
    queryKey: ['monthly_collections', months],
    queryFn: async () =>
      unwrap<MonthlyCollection[]>(
        await supabase.from('monthly_collections').select('*').order('month', { ascending: false }).limit(months),
      ),
  })

export type ReceiptData = Payment & {
  members: Member
  memberships: MembershipStatus
  priorPaid: number
}

export const useReceipt = (receiptNo: number) =>
  useQuery({
    queryKey: ['receipt', receiptNo],
    enabled: Number.isInteger(receiptNo) && receiptNo > 0,
    queryFn: async () => {
      const p = unwrap<Payment & { members: Member }>(
        await supabase.from('payments').select('*, members(*)').eq('receipt_no', receiptNo).single(),
      )
      const ms = unwrap<MembershipStatus>(
        await supabase.from('membership_status').select('*').eq('id', p.membership_id).single(),
      )
      const others = unwrap<Pick<Payment, 'amount' | 'receipt_no'>[]>(
        await supabase
          .from('payments')
          .select('amount, receipt_no')
          .eq('membership_id', p.membership_id)
          .lt('receipt_no', receiptNo),
      )
      return { ...p, memberships: ms, priorPaid: others.reduce((s, x) => s + x.amount, 0) } as ReceiptData
    },
  })

/* ---------- writes ---------- */

const useInvalidate = () => {
  const qc = useQueryClient()
  return () => qc.invalidateQueries()
}

export type MemberInput = Pick<Member, 'full_name' | 'phone' | 'gender' | 'dob' | 'address' | 'joined_on' | 'notes'>

export const useSaveMember = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, values }: { id?: string; values: MemberInput }) => {
      const q = id
        ? supabase.from('members').update(values).eq('id', id).select().single()
        : supabase.from('members').insert(values).select().single()
      return unwrap<Member>(await q)
    },
    onSuccess: invalidate,
  })
}

export const useArchiveMember = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, archived }: { id: string; archived: boolean }) =>
      unwrap(await supabase.from('members').update({ archived }).eq('id', id).select().single()),
    onSuccess: invalidate,
  })
}

export const useDeleteMember = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('members').delete().eq('id', id).select().single()),
    onSuccess: invalidate,
  })
}

export interface MembershipInput {
  request_id: string
  member_id: string
  plan_id: string
  months: number
  start_date: string
  end_date: string
  due_date: string
  monthly_price: number
  base_amount: number
  discount: number
  admission_fee: number
  note: string | null
}

export interface PaymentInput {
  membership_id: string
  member_id: string
  amount: number
  paid_on: string
  method: PayMethod
  note: string | null
}

export const useCreateMembership = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({
      membership,
      payment,
    }: {
      membership: MembershipInput
      payment?: Omit<PaymentInput, 'membership_id'>
    }) => {
      return unwrap<{ membershipId: string; receiptNo: number | null }>(
        await supabase.rpc('record_sale', {
          request_id: membership.request_id,
          membership,
          payment: payment ?? null,
        }),
      )
    },
    onSuccess: invalidate,
  })
}

export const useRecordPayment = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (payment: PaymentInput & { request_id: string }) =>
      unwrap<{ payment: Payment }>(
        await supabase.rpc('record_sale', { request_id: payment.request_id, membership: null, payment }),
      ).payment,
    onSuccess: invalidate,
  })
}

export const useDeletePayment = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('payments').delete().eq('id', id).select().single()),
    onSuccess: invalidate,
  })
}

export const useCheckIn = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (memberId: string) =>
      unwrap<Attendance>(await supabase.from('attendance').insert({ member_id: memberId }).select().single()),
    onSuccess: invalidate,
  })
}

export const useCheckOut = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (attendanceId: string) =>
      unwrap<BulkCheckOutResult>(await supabase.rpc('bulk_check_out', { p_attendance_ids: [attendanceId] })),
    onSuccess: invalidate,
  })
}

export const useBulkCheckIn = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (memberIds: string[]) =>
      unwrap<BulkCheckInResult>(await supabase.rpc('bulk_check_in', { p_member_ids: memberIds })),
    onSuccess: invalidate,
  })
}

export const useBulkCheckOut = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (attendanceIds: string[]) =>
      unwrap<BulkCheckOutResult>(await supabase.rpc('bulk_check_out', { p_attendance_ids: attendanceIds })),
    onSuccess: invalidate,
  })
}

export const useAutoCheckout = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async () => unwrap<number>(await supabase.rpc('auto_checkout')),
    onSuccess: invalidate,
  })
}

export const useSaveSettings = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (values: Partial<Settings>) => {
      const { organization_id, ...fields } = values
      if (!organization_id) throw Error('Missing organization')
      const payload = { ...fields, updated_at: new Date().toISOString() }
      return unwrap(
        await supabase.from('settings').update(payload).eq('organization_id', organization_id).select().single(),
      )
    },
    onSuccess: invalidate,
  })
}

export const useSavePlan = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, monthly_price, active }: Pick<Plan, 'id' | 'monthly_price' | 'active'>) =>
      unwrap(await supabase.from('plans').update({ monthly_price, active }).eq('id', id).select().single()),
    onSuccess: invalidate,
  })
}

export const runAutoCheckout = async (): Promise<number> => {
  const res = await supabase.rpc('auto_checkout')
  if (res.error) return 0
  return Number(res.data ?? 0)
}

export const useDirectory = (needle: string, category: string, page_no: number) =>
  useQuery({
    queryKey: ['directory', needle, category, page_no],
    queryFn: async () =>
      unwrap<{ counts: Record<string, number>; total: number; rows: MemberOverview[] }>(
        await supabase.rpc('directory', { needle, category, page_no }),
      ),
  })

/* ---------- Leads & Trials CRM ---------- */

export const useLeads = () =>
  useQuery({
    queryKey: ['leads'],
    queryFn: async () =>
      unwrap<Lead[]>(await supabase.from('leads').select('*').order('created_at', { ascending: false })),
  })

export interface LeadInput {
  full_name: string
  phone: string
  goal: FitnessGoal
  preferred_slot: PreferredSlot
  interested_plan: string | null
  source: LeadSource
  status: LeadStatus
  follow_up_on: string | null
  notes: string | null
}

export const useSaveLead = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, values }: { id?: string; values: Partial<LeadInput> }) => {
      const payload = id ? { ...values, updated_at: new Date().toISOString() } : values
      const q = id
        ? supabase.from('leads').update(payload).eq('id', id).select().single()
        : supabase.from('leads').insert(payload).select().single()
      return unwrap<Lead>(await q)
    },
    onSuccess: invalidate,
  })
}

export const useDeleteLead = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('leads').delete().eq('id', id).select().single()),
    onSuccess: invalidate,
  })
}

export const useConvertLead = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ leadId, gender = 'male' }: { leadId: string; gender?: Gender }) =>
      unwrap<{ lead_id: string; member_id: string; member_no?: number; already_converted: boolean }>(
        await supabase.rpc('convert_lead', { p_lead_id: leadId, p_gender: gender }),
      ),
    onSuccess: invalidate,
  })
}

/* ---------- Body Metrics & Lift PRs ---------- */

export const useMemberMetrics = (memberId: string | undefined) =>
  useQuery({
    queryKey: ['member_metrics', memberId],
    enabled: !!memberId,
    queryFn: async () =>
      unwrap<MemberMetric[]>(
        await supabase
          .from('member_metrics')
          .select('*')
          .eq('member_id', memberId!)
          .order('recorded_on', { ascending: false })
          .order('created_at', { ascending: false }),
      ),
  })

export interface MetricInput {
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
}

export const useSaveMetric = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (values: MetricInput) =>
      unwrap<MemberMetric>(await supabase.from('member_metrics').insert(values).select().single()),
    onSuccess: invalidate,
  })
}

export const useDeleteMetric = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('member_metrics').delete().eq('id', id).select().single()),
    onSuccess: invalidate,
  })
}

/* ---------- Trainers & Workout / Diet Programs ---------- */

export const useTrainers = () =>
  useQuery({
    queryKey: ['trainers'],
    queryFn: async () => unwrap<Trainer[]>(await supabase.from('trainers').select('*').order('full_name')),
  })

export interface SaveTrainerValues {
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
}

export const useSaveTrainer = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({
      id,
      values,
    }: {
      id?: string
      values: SaveTrainerValues
    }) => {
      const q = id
        ? supabase.from('trainers').update(values).eq('id', id).select().single()
        : supabase.from('trainers').insert(values).select().single()
      return unwrap<Trainer>(await q)
    },
    onSuccess: invalidate,
  })
}

export const useTrainerAssignments = () =>
  useQuery({
    queryKey: ['trainer_assignments'],
    queryFn: async () => {
      const res = await supabase
        .from('member_programs')
        .select('id, trainer_id, member_id, kind, title, assigned_on, members(id, full_name, member_no, phone)')
        .not('trainer_id', 'is', null)
        .order('assigned_on', { ascending: false })
        .limit(200)
      if (res.error) throw new Error(res.error.message)
      return ((res.data ?? []) as unknown[]).map((row) => {
        const r = row as Record<string, unknown>
        const m = Array.isArray(r.members) ? r.members[0] : r.members
        return {
          ...r,
          members: (m ?? null) as TrainerClientAssignment['members'],
        } as TrainerClientAssignment
      })
    },
  })

export const useDeleteTrainer = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('trainers').delete().eq('id', id).select().single()),
    onSuccess: invalidate,
  })
}

export const useProgramTemplates = () =>
  useQuery({
    queryKey: ['program_templates'],
    queryFn: async () =>
      unwrap<ProgramTemplate[]>(
        await supabase.from('program_templates').select('*').order('kind').order('created_at', { ascending: false }),
      ),
  })

export interface ProgramTemplateInput {
  kind: ProgramKind
  title: string
  goal: FitnessGoal
  level: ProgramLevel
  summary: string
  schedule: ProgramBlock[]
  meta?: ProgramMeta
  active: boolean
}

export const useSaveProgramTemplate = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, values }: { id?: string; values: ProgramTemplateInput }) => {
      const q = id
        ? supabase.from('program_templates').update(values).eq('id', id).select().single()
        : supabase.from('program_templates').insert(values).select().single()
      return unwrap<ProgramTemplate>(await q)
    },
    onSuccess: invalidate,
  })
}

export const useDeleteProgramTemplate = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(await supabase.from('program_templates').delete().eq('id', id).select().single()),
    onSuccess: invalidate,
  })
}

export const useMemberPrograms = (memberId: string | undefined) =>
  useQuery({
    queryKey: ['member_programs', memberId],
    enabled: !!memberId,
    queryFn: async () =>
      unwrap<MemberProgram[]>(
        await supabase
          .from('member_programs')
          .select('*, trainers(id, full_name, specialty)')
          .eq('member_id', memberId!)
          .order('created_at', { ascending: false }),
      ),
  })

export const useAssignMemberProgram = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({
      replaceId,
      ...values
    }: {
      member_id: string
      template_id: string | null
      trainer_id: string | null
      kind: ProgramKind
      title: string
      schedule: ProgramBlock[]
      meta?: ProgramMeta
      notes: string | null
      replaceId?: string | null
    }) =>
      unwrap<MemberProgram>(
        await supabase.rpc('assign_member_program', {
          p_member_id: values.member_id,
          p_template_id: values.template_id,
          p_trainer_id: values.trainer_id,
          p_kind: values.kind,
          p_title: values.title,
          p_schedule: values.schedule,
          p_meta: values.meta ?? {},
          p_notes: values.notes,
          p_replace_id: replaceId ?? null,
        }),
      ),
    onSuccess: invalidate,
  })
}

export const useDeleteMemberProgram = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(await supabase.from('member_programs').delete().eq('id', id).select().single()),
    onSuccess: invalidate,
  })
}

/* ---------- Member Daily Calorie & Macro Logs ---------- */

export const useMemberNutritionLogs = (memberId: string | undefined, days = 14) =>
  useQuery({
    queryKey: ['member_nutrition_logs', memberId, days],
    enabled: !!memberId,
    queryFn: async () =>
      unwrap<MemberNutritionLog[]>(
        await supabase
          .from('member_nutrition_logs')
          .select('*')
          .eq('member_id', memberId!)
          .gte('logged_on', addDaysISO(todayISO(), -days + 1))
          .order('logged_on', { ascending: false }),
      ),
  })

export interface NutritionLogInput {
  id?: string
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
}

export const useSaveNutritionLog = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, ...values }: NutritionLogInput) => {
      const payload = { ...values, updated_at: new Date().toISOString() }
      const q = id
        ? supabase.from('member_nutrition_logs').update(payload).eq('id', id).select().single()
        : supabase.from('member_nutrition_logs').insert(payload).select().single()
      return unwrap<MemberNutritionLog>(await q)
    },
    onSuccess: invalidate,
  })
}

export const useDeleteNutritionLog = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(await supabase.from('member_nutrition_logs').delete().eq('id', id).select().single()),
    onSuccess: invalidate,
  })
}

/* ---------- Expenses & Profit Ledger (Owner-only) ---------- */

export const useExpenses = (enabled = true) =>
  useQuery({
    queryKey: ['expenses'],
    enabled,
    queryFn: async () =>
      unwrap<Expense[]>(await supabase.from('expenses').select('*').order('spent_on', { ascending: false }).limit(200)),
  })

export const useMonthlyExpenses = (months = 6, enabled = true) =>
  useQuery({
    queryKey: ['monthly_expenses', months],
    enabled,
    queryFn: async () =>
      unwrap<MonthlyExpense[]>(
        await supabase.from('monthly_expenses').select('*').order('month', { ascending: false }).limit(months),
      ),
  })

export const useSaveExpense = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (values: {
      category: ExpenseCategory
      title: string
      amount: number
      spent_on: string
      method: ExpenseMethod
      note: string | null
    }) => unwrap<Expense>(await supabase.from('expenses').insert(values).select().single()),
    onSuccess: invalidate,
  })
}

export const useDeleteExpense = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('expenses').delete().eq('id', id).select().single()),
    onSuccess: invalidate,
  })
}

/* ---------- Membership Freeze & Peak Hours ---------- */

export const useMemberFreezes = (memberId: string | undefined) =>
  useQuery({
    queryKey: ['membership_freezes', memberId],
    enabled: !!memberId,
    queryFn: async () =>
      unwrap<MembershipFreeze[]>(
        await supabase
          .from('membership_freezes')
          .select('*')
          .eq('member_id', memberId!)
          .order('created_at', { ascending: false }),
      ),
  })

export const useFreezeMembership = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({
      membershipId,
      days,
      reason,
      requestId,
    }: {
      membershipId: string
      days: number
      reason: string
      requestId?: string
    }) =>
      unwrap<{ membership_id: string; old_end_date: string; new_end_date: string; days: number }>(
        await supabase.rpc('freeze_membership', {
          p_membership_id: membershipId,
          p_days: days,
          p_reason: reason,
          p_request_id: requestId ?? null,
        }),
      ),
    onSuccess: invalidate,
  })
}

export const useHourlyAttendance = () =>
  useQuery({
    queryKey: ['hourly_attendance'],
    queryFn: async () => unwrap<HourlyAttendance[]>(await supabase.from('hourly_attendance').select('*')),
  })

/* ---------- Instagram Reels Auto-Sync (Owner-Only Vault + Edge Function) ---------- */

export const useInstagramSyncStatus = (enabled = true) =>
  useQuery({
    queryKey: ['instagram_sync_status'],
    enabled,
    queryFn: async () => {
      const res = await supabase.rpc('instagram_sync_status')
      if (res.error) return null
      return res.data as InstagramSyncStatus
    },
    staleTime: 60_000,
  })

export const useSaveInstagramSyncConfig = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: {
      provider: InstagramSyncProvider | 'none'
      feedUrl?: string
      accessToken?: string
    }) =>
      unwrap<InstagramSyncStatus>(
        await supabase.rpc('save_instagram_sync_config', {
          p_provider: input.provider,
          p_feed_url: input.feedUrl ?? '',
          p_access_token: input.accessToken ?? '',
        }),
      ),
    onSuccess: invalidate,
  })
}

export const useSyncInstagramReels = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (fallbackWebsite?: Website) => {
      const { data, error } = await supabase.functions.invoke<{
        ok: boolean
        synced: number
        totalReels: number
        reels: ClubReel[]
        status: InstagramSyncStatus
        error?: string
      }>('sync-instagram-reels', {
        body: fallbackWebsite ? { fallbackWebsite } : {},
      })
      if (error) {
        let message = error.message
        const ctx = (error as { context?: Response }).context
        if (ctx && typeof ctx.json === 'function') {
          const parsed = await ctx.json().catch(() => null)
          if (parsed && typeof parsed.error === 'string' && parsed.error) message = parsed.error
        }
        throw new Error(message || 'Instagram sync failed')
      }
      if (!data?.ok) throw new Error(data?.error || 'Instagram sync failed')
      return data
    },
    onSuccess: invalidate,
  })
}
