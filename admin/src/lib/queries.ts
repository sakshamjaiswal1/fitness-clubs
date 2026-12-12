import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'
import { addDaysISO, istDayStart, todayISO } from './format'
import type {
  Attendance,
  DailyVisits,
  Member,
  MemberOverview,
  MembershipStatus,
  MonthlyCollection,
  Payment,
  PayMethod,
  Plan,
  Settings,
} from './types'

const unwrap = <T,>(res: { data: T | null; error: { message: string } | null }): T => {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

/* ---------- reads ---------- */

const UPI_STORAGE_KEY = 'af_upi_id'

const readLocalUpi = () => {
  try {
    return localStorage.getItem(UPI_STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

const writeLocalUpi = (upi: string) => {
  try {
    if (upi) localStorage.setItem(UPI_STORAGE_KEY, upi)
    else localStorage.removeItem(UPI_STORAGE_KEY)
  } catch {
    /* ignore storage errors */
  }
}

export const useSettings = () =>
  useQuery({
    queryKey: ['settings'],
    queryFn: async () => {
      const data = unwrap<Settings>(await supabase.from('settings').select('*').eq('id', 1).single())
      const hasDbUpi = Object.prototype.hasOwnProperty.call(data, 'upi_id')
      return { ...data, upi_id: hasDbUpi ? (data.upi_id ?? '') : readLocalUpi() }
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
          await supabase.from('member_overview').select('*').order('full_name').range(from, from + 999),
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
    queryFn: async () => unwrap<MemberOverview>(await supabase.from('member_overview').select('*').eq('id', id!).single()),
  })

export const useMemberships = (memberId: string | undefined) =>
  useQuery({
    queryKey: ['memberships', memberId],
    enabled: !!memberId,
    queryFn: async () =>
      unwrap<MembershipStatus[]>(
        await supabase.from('membership_status').select('*').eq('member_id', memberId!).order('start_date', { ascending: false }),
      ),
  })

export const useMemberPayments = (memberId: string | undefined) =>
  useQuery({
    queryKey: ['payments', 'member', memberId],
    enabled: !!memberId,
    queryFn: async () =>
      unwrap<Payment[]>(
        await supabase.from('payments').select('*').eq('member_id', memberId!).order('paid_on', { ascending: false }).order('receipt_no', { ascending: false }),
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

export type DueRow = MembershipStatus & { members: Pick<Member, 'id' | 'full_name' | 'phone' | 'member_no' | 'gender' | 'archived'> }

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

export type AttendanceRow = Attendance & { members: Pick<Member, 'id' | 'full_name' | 'member_no' | 'gender' | 'phone'> }

export const useTodayAttendance = () =>
  useQuery({
    queryKey: ['attendance', 'today'],
    queryFn: async () =>
      unwrap<AttendanceRow[]>(
        await supabase
          .from('attendance')
          .select('*, members(id, full_name, member_no, gender, phone)')
          .gte('check_in', istDayStart())
          .order('check_in', { ascending: false }),
      ),
    refetchInterval: 60_000,
  })

export const useDailyVisits = (days = 30) =>
  useQuery({
    queryKey: ['daily_visits', days],
    queryFn: async () =>
      unwrap<DailyVisits[]>(
        await supabase.from('daily_visits').select('*').gte('day', addDaysISO(todayISO(), -days + 1)).order('day'),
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
    queryFn: async () => {
      const p = unwrap<Payment & { members: Member }>(
        await supabase.from('payments').select('*, members(*)').eq('receipt_no', receiptNo).single(),
      )
      const ms = unwrap<MembershipStatus>(await supabase.from('membership_status').select('*').eq('id', p.membership_id).single())
      const others = unwrap<Pick<Payment, 'amount' | 'receipt_no'>[]>(
        await supabase.from('payments').select('amount, receipt_no').eq('membership_id', p.membership_id).lt('receipt_no', receiptNo),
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
      unwrap(await supabase.from('members').update({ archived }).eq('id', id)),
    onSuccess: invalidate,
  })
}

export const useDeleteMember = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('members').delete().eq('id', id)),
    onSuccess: invalidate,
  })
}

export interface MembershipInput {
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
    mutationFn: async ({ membership, payment }: { membership: MembershipInput; payment?: Omit<PaymentInput, 'membership_id'> }) => {
      const ms = unwrap<{ id: string }>(await supabase.from('memberships').insert(membership).select('id').single())
      let receiptNo: number | null = null
      if (payment && payment.amount > 0) {
        const p = unwrap<Payment>(await supabase.from('payments').insert({ ...payment, membership_id: ms.id }).select().single())
        receiptNo = p.receipt_no
      }
      return { membershipId: ms.id, receiptNo }
    },
    onSuccess: invalidate,
  })
}

export const useRecordPayment = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (payment: PaymentInput) => unwrap<Payment>(await supabase.from('payments').insert(payment).select().single()),
    onSuccess: invalidate,
  })
}

export const useDeletePayment = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('payments').delete().eq('id', id)),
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
      unwrap(await supabase.from('attendance').update({ check_out: new Date().toISOString() }).eq('id', attendanceId)),
    onSuccess: invalidate,
  })
}

export const useSaveSettings = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (values: Partial<Settings>) => {
      if (values.upi_id !== undefined) writeLocalUpi(values.upi_id)
      const payload = { ...values, updated_at: new Date().toISOString() }
      const res = await supabase.from('settings').update(payload).eq('id', 1)
      if (res.error && values.upi_id !== undefined && res.error.message.toLowerCase().includes('upi_id')) {
        const rest = { ...payload }
        delete rest.upi_id
        return unwrap(await supabase.from('settings').update(rest).eq('id', 1))
      }
      return unwrap(res)
    },
    onSuccess: invalidate,
  })
}

export const useSavePlan = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, monthly_price, active }: Pick<Plan, 'id' | 'monthly_price' | 'active'>) =>
      unwrap(await supabase.from('plans').update({ monthly_price, active }).eq('id', id)),
    onSuccess: invalidate,
  })
}

export const runAutoCheckout = async () => {
  await supabase.rpc('auto_checkout')
}
