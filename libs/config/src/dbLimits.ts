/**
 * Single source of truth for per-club & per-member save quotas enforced in BOTH
 * the client UI and Postgres triggers (20261216170000_db_quotas_and_trainer_profiles.sql).
 * Keeps Supabase storage, row growth, and query egress tightly bounded per club.
 */
export const DB_LIMITS = {
  workoutTemplatesPerClub: 15,
  dietTemplatesPerClub: 15,
  trainersPerClub: 10,
  memberWorkoutsPerMember: 3,
  memberDietsPerMember: 3,
  scheduleBlocksPerPlan: 14,
  mealsPerDailyLog: 25,
  localCustomCardsMax: 6,
} as const

export interface QuotaStatus {
  used: number
  max: number
  remaining: number
  pct: number
  nearLimit: boolean
  atLimit: boolean
}

export function getQuotaStatus(used: number, max: number): QuotaStatus {
  const safeMax = Math.max(1, max)
  const safeUsed = Math.max(0, used)
  const remaining = Math.max(0, safeMax - safeUsed)
  const pct = Math.min(100, Math.round((safeUsed / safeMax) * 100))
  return {
    used: safeUsed,
    max: safeMax,
    remaining,
    pct,
    nearLimit: pct >= 80 && remaining > 0,
    atLimit: safeUsed >= safeMax,
  }
}

export function templateLimitForKind(kind: 'workout' | 'diet'): number {
  return kind === 'diet' ? DB_LIMITS.dietTemplatesPerClub : DB_LIMITS.workoutTemplatesPerClub
}

export function memberPlanLimitForKind(kind: 'workout' | 'diet'): number {
  return kind === 'diet' ? DB_LIMITS.memberDietsPerMember : DB_LIMITS.memberWorkoutsPerMember
}
