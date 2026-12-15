export type FitnessGoal = 'fat_loss' | 'muscle_gain' | 'strength' | 'mobility' | 'general'

export const PLATE_SIZES = [25, 20, 15, 10, 5, 2.5] as const
export type PlateKg = (typeof PLATE_SIZES)[number]

export interface PlateLoad {
  barKg: number
  requestedKg: number
  actualKg: number
  perSide: PlateKg[]
}

/** Break total barbell weight into realistic Olympic bumper plates per side. */
export function plateBreakdown(totalKg: number, barKg = 20): PlateLoad {
  const clamped = Math.max(barKg, Math.min(320, Math.round(totalKg / 5) * 5))
  let remainingPerSide = (clamped - barKg) / 2
  const perSide: PlateKg[] = []
  for (const plate of PLATE_SIZES) {
    while (remainingPerSide >= plate - 0.001 && perSide.length < 7) {
      perSide.push(plate)
      remainingPerSide -= plate
    }
  }
  const actualKg = barKg + perSide.reduce((sum, p) => sum + p * 2, 0)
  return { barKg, requestedKg: totalKg, actualKg, perSide }
}

/** Epley 1-Rep Max estimate + target working sets. */
export function calculate1RM(weightKg: number, reps: number) {
  const w = Math.max(20, Math.min(400, weightKg))
  const r = Math.max(1, Math.min(20, Math.round(reps)))
  const oneRm = r === 1 ? w : Math.round(w * (1 + r / 30))
  const snap5 = (v: number) => Math.max(20, Math.round(v / 5) * 5)
  return {
    oneRm,
    zones: [
      { id: 'strength', label: 'Strength (3–5 reps)', pct: 85, kg: snap5(oneRm * 0.85) },
      { id: 'hypertrophy', label: 'Hypertrophy (8–12 reps)', pct: 75, kg: snap5(oneRm * 0.75) },
      { id: 'endurance', label: 'Endurance (15+ reps)', pct: 60, kg: snap5(oneRm * 0.6) },
    ] as const,
  }
}

export interface FitnessProfileInput {
  goal: FitnessGoal
  sex: 'male' | 'female'
  age: number
  heightCm: number
  weightKg: number
  daysPerWeek: number
}

export interface FitnessProfileResult {
  bmi: number
  bmiBand: 'Underweight' | 'Healthy' | 'Overweight' | 'Elevated'
  bmr: number
  tdee: number
  targetCalories: number
  proteinGrams: number
  recommendedMonths: 1 | 3 | 6
  preferCardio: boolean
  summary: string
}

export function calculateFitnessProfile(input: FitnessProfileInput): FitnessProfileResult {
  const heightM = Math.max(1.2, Math.min(2.3, input.heightCm / 100))
  const weight = Math.max(30, Math.min(220, input.weightKg))
  const age = Math.max(14, Math.min(80, input.age))
  const days = Math.max(1, Math.min(7, input.daysPerWeek))

  const bmi = Math.round((weight / (heightM * heightM)) * 10) / 10
  const bmiBand: FitnessProfileResult['bmiBand'] =
    bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Healthy' : bmi < 30 ? 'Overweight' : 'Elevated'

  const bmr = Math.round(10 * weight + 6.25 * (heightM * 100) - 5 * age + (input.sex === 'male' ? 5 : -161))
  const activityFactor = days <= 2 ? 1.32 : days <= 4 ? 1.5 : 1.65
  const tdee = Math.round(bmr * activityFactor)

  const delta =
    input.goal === 'fat_loss'
      ? -400
      : input.goal === 'muscle_gain'
        ? 275
        : input.goal === 'strength'
          ? 200
          : 0
  const targetCalories = Math.max(1250, Math.round((tdee + delta) / 25) * 25)

  const proteinFactor =
    input.goal === 'muscle_gain' || input.goal === 'strength'
      ? 1.9
      : input.goal === 'fat_loss'
        ? 1.75
        : 1.5
  const proteinGrams = Math.round(Math.min(240, Math.max(55, weight * proteinFactor)))

  const recommendedMonths: 1 | 3 | 6 =
    input.goal === 'fat_loss' || input.goal === 'muscle_gain' ? 3 : input.goal === 'strength' ? 6 : 3
  const preferCardio = input.goal === 'fat_loss' || input.goal === 'general' || input.goal === 'mobility'

  const summary =
    input.goal === 'fat_loss'
      ? 'Moderate deficit with high protein preserves lean muscle while trimming body fat.'
      : input.goal === 'muscle_gain'
        ? 'Clean surplus paired with progressive compound lifts builds lean size steadily.'
        : input.goal === 'strength'
          ? 'Focused compound progression and recovery fuel heavier lifts every 4 weeks.'
          : 'Balanced resistance, cardio and mobility work keeps energy and posture sharp.'

  return {
    bmi,
    bmiBand,
    bmr,
    tdee,
    targetCalories,
    proteinGrams,
    recommendedMonths,
    preferCardio,
    summary,
  }
}
