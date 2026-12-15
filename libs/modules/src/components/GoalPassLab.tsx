import { useMemo, useState } from 'react'
import { ArrowUpRight, Flame, ShieldCheck, Sparkles } from 'lucide-react'
import { calculateFitnessProfile, type FitnessGoal } from '@config/fitnessMath'
import { formatINR, type Plan } from '@config/site'

const GOALS: { id: FitnessGoal; label: string }[] = [
  { id: 'fat_loss', label: 'Fat Loss' },
  { id: 'muscle_gain', label: 'Muscle Gain' },
  { id: 'strength', label: 'Strength' },
  { id: 'mobility', label: 'Fitness & Mobility' },
]

export default function GoalPassLab({
  site,
  plans,
  motion = true,
  onClaimTrial,
}: {
  site: { name: string; shortName: string; prefix: string; logo: string }
  plans: Plan[]
  motion?: boolean
  onClaimTrial?: (preset: { name?: string; goal: FitnessGoal; plan?: string }) => void
}) {
  const [goal, setGoal] = useState<FitnessGoal>('fat_loss')
  const [sex, setSex] = useState<'male' | 'female'>('male')
  const [age, setAge] = useState(26)
  const [heightCm, setHeightCm] = useState(172)
  const [weightKg, setWeightKg] = useState(74)
  const [daysPerWeek, setDaysPerWeek] = useState(4)
  const [visitorName, setVisitorName] = useState('')
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 })

  const profile = useMemo(
    () => calculateFitnessProfile({ goal, sex, age, heightCm, weightKg, daysPerWeek }),
    [goal, sex, age, heightCm, weightKg, daysPerWeek],
  )

  const recommendedPlan = useMemo(() => {
    if (!plans.length) return null
    if (plans.length === 1) return plans[0]
    if (profile.preferCardio) {
      return plans.find((p) => p.id === 'complete' || p.featured) ?? plans[0]
    }
    return plans.find((p) => p.id === 'strength') ?? plans[0]
  }, [plans, profile.preferCardio])

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!motion) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width
    const y = (e.clientY - rect.top) / rect.height
    setTilt({
      rx: (0.5 - y) * 18,
      ry: (x - 0.5) * 22,
      gx: Math.round(x * 100),
      gy: Math.round(y * 100),
    })
  }

  const resetTilt = () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })

  const goalLabel = GOALS.find((g) => g.id === goal)?.label ?? 'All-Round Fitness'

  return (
    <div className="goal-lab-grid">
      <div className="goal-calc-card">
        <div className="lab-rm-head">
          <Flame size={16} />
          <span>Goal, BMI &amp; Macro Planner</span>
        </div>

        <div className="goal-pill-row" role="radiogroup" aria-label="Select your fitness goal">
          {GOALS.map((g) => (
            <button
              key={g.id}
              type="button"
              role="radio"
              aria-checked={goal === g.id}
              className={'zone-pill' + (goal === g.id ? ' active' : '')}
              onClick={() => setGoal(g.id)}
            >
              {g.label}
            </button>
          ))}
        </div>

        <div className="goal-sliders">
          <div className="goal-sex-row">
            <span>Profile</span>
            <div className="goal-sex-toggle">
              {(['male', 'female'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={sex === s}
                  className={sex === s ? 'active' : ''}
                  onClick={() => setSex(s)}
                >
                  {s === 'male' ? 'Male' : 'Female'}
                </button>
              ))}
            </div>
          </div>

          <label className="goal-range-field">
            <div>
              <span>Age</span>
              <strong>{age} yrs</strong>
            </div>
            <input type="range" min={16} max={68} value={age} onChange={(e) => setAge(Number(e.target.value))} />
          </label>

          <label className="goal-range-field">
            <div>
              <span>Height</span>
              <strong>{heightCm} cm</strong>
            </div>
            <input type="range" min={140} max={210} value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value))} />
          </label>

          <label className="goal-range-field">
            <div>
              <span>Weight</span>
              <strong>{weightKg} kg</strong>
            </div>
            <input type="range" min={40} max={145} value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} />
          </label>

          <label className="goal-range-field">
            <div>
              <span>Workouts / week</span>
              <strong>{daysPerWeek} days</strong>
            </div>
            <input type="range" min={2} max={6} value={daysPerWeek} onChange={(e) => setDaysPerWeek(Number(e.target.value))} />
          </label>
        </div>

        <div className="goal-metrics-strip">
          <div>
            <span>BMI</span>
            <strong>{profile.bmi}</strong>
            <small>{profile.bmiBand}</small>
          </div>
          <div>
            <span>Daily Target</span>
            <strong>{profile.targetCalories}</strong>
            <small>kcal / day</small>
          </div>
          <div>
            <span>Protein Goal</span>
            <strong>{profile.proteinGrams}g</strong>
            <small>per day</small>
          </div>
        </div>
        <p className="goal-summary">{profile.summary}</p>
      </div>

      <div className="pass-preview-col">
        <div className="pass-name-field">
          <label htmlFor="pass-preview-name">
            <Sparkles size={14} /> Preview your interactive 3D Club Pass
          </label>
          <input
            id="pass-preview-name"
            type="text"
            maxLength={32}
            placeholder="Type your name to engrave pass..."
            value={visitorName}
            onChange={(e) => setVisitorName(e.target.value)}
          />
        </div>

        <div className="pass-3d-stage" onPointerMove={handleMove} onPointerLeave={resetTilt}>
          <div
            className="club-id-card3d"
            style={{
              transform: motion
                ? `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
                : undefined,
              ['--gx' as string]: `${tilt.gx}%`,
              ['--gy' as string]: `${tilt.gy}%`,
            }}
          >
            <div className="club-id-sheen" aria-hidden="true" />
            <div className="club-id-top">
              <div className="club-id-brand">
                <img src={'/' + site.logo} alt="" />
                <div>
                  <strong>{site.shortName}</strong>
                  <span>DIGITAL TRIAL PASS</span>
                </div>
              </div>
              <span className="club-id-code">{site.prefix}-TRIAL</span>
            </div>

            <div className="club-id-middle">
              <small>MEMBER PREVIEW</small>
              <div className="club-id-holder">{visitorName.trim() || 'YOUR NAME HERE'}</div>
              <div className="club-id-tags">
                <span>{goalLabel}</span>
                <span>{profile.targetCalories} kcal</span>
                <span>{profile.proteinGrams}g protein</span>
              </div>
            </div>

            <div className="club-id-bottom">
              <div>
                <small>RECOMMENDED PLAN</small>
                <strong>
                  {recommendedPlan
                    ? `${recommendedPlan.name} · ${formatINR(recommendedPlan.monthly * profile.recommendedMonths)} / ${profile.recommendedMonths} mo`
                    : `${profile.recommendedMonths} Months Program`}
                </strong>
              </div>
              <span className="club-id-verified">
                <ShieldCheck size={16} /> 1-Day Free Trial
              </span>
            </div>
          </div>
        </div>

        {onClaimTrial && (
          <button
            type="button"
            className="club-button pass-claim-btn"
            onClick={() =>
              onClaimTrial({
                name: visitorName.trim() || undefined,
                goal,
                plan: recommendedPlan
                  ? `${recommendedPlan.name} (${profile.recommendedMonths} mo)`
                  : undefined,
              })
            }
          >
            Claim Free Trial &amp; Coaching Session <ArrowUpRight size={19} />
          </button>
        )}
      </div>
    </div>
  )
}
