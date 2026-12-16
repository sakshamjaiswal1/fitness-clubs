import type { DietType } from './nutritionEngine'

export type ExerciseAnimKind =
  | 'squat'
  | 'bench'
  | 'deadlift'
  | 'row'
  | 'pulldown'
  | 'ohp'
  | 'curl'
  | 'lunge'
  | 'plank'
  | 'walk'

export type ExerciseModelId =
  | 'back_squat'
  | 'squat'
  | 'deadlift'
  | 'romanian_deadlift'
  | 'bent_over_row'
  | 'overhead_press'
  | 'dumbbell_shoulder_press'
  | 'lateral_raise'
  | 'bicep_curl'
  | 'hammer_curl'
  | 'overhead_tricep_extension'
  | 'push_up'
  | 'lunge'
  | 'plank'
  | 'crunch'
  | 'calf_raise'
  | 'walk'
  | 'run'
  | 'kettlebell_swing'

export interface ExerciseModelMeta {
  id: ExerciseModelId
  label: string
  modelUrl: string
  thumbUrl: string
}

const MODEL_LABELS: Record<ExerciseModelId, string> = {
  back_squat: 'Barbell Back Squat',
  squat: 'Bodyweight / Goblet Squat',
  deadlift: 'Barbell Deadlift',
  romanian_deadlift: 'Romanian Deadlift (RDL)',
  bent_over_row: 'Bent-Over Row',
  overhead_press: 'Barbell Overhead Press',
  dumbbell_shoulder_press: 'Dumbbell Shoulder Press',
  lateral_raise: 'Dumbbell Lateral Raise',
  bicep_curl: 'Dumbbell Bicep Curl',
  hammer_curl: 'Dumbbell Hammer Curl',
  overhead_tricep_extension: 'Overhead Tricep Extension',
  push_up: 'Push-Up / Chest Press',
  lunge: 'Walking Lunge',
  plank: 'Forearm Plank Hold',
  crunch: 'Core Ab Crunch',
  calf_raise: 'Standing Calf Raise',
  walk: 'Brisk Walk / Treadmill',
  run: 'Zone-2 Run / Jog',
  kettlebell_swing: 'Kettlebell Swing',
}

export const EXERCISE_MODELS: Record<ExerciseModelId, ExerciseModelMeta> = (
  Object.keys(MODEL_LABELS) as ExerciseModelId[]
).reduce(
  (acc, id) => {
    acc[id] = {
      id,
      label: MODEL_LABELS[id],
      modelUrl: `/models/exercises/${id}.glb`,
      thumbUrl: `/models/thumbs/${id}.png`,
    }
    return acc
  },
  {} as Record<ExerciseModelId, ExerciseModelMeta>,
)

const ANIM_TO_DEFAULT_MODEL: Record<ExerciseAnimKind, ExerciseModelId> = {
  squat: 'back_squat',
  bench: 'push_up',
  deadlift: 'deadlift',
  row: 'bent_over_row',
  pulldown: 'bent_over_row',
  ohp: 'overhead_press',
  curl: 'bicep_curl',
  lunge: 'lunge',
  plank: 'plank',
  walk: 'walk',
}

export function getExerciseModelMeta(
  modelId?: ExerciseModelId,
  fallbackAnim: ExerciseAnimKind = 'squat',
): ExerciseModelMeta {
  if (modelId && EXERCISE_MODELS[modelId]) return EXERCISE_MODELS[modelId]
  return EXERCISE_MODELS[ANIM_TO_DEFAULT_MODEL[fallbackAnim] ?? 'back_squat']
}

export type ExerciseVideoId =
  | 'back_squat'
  | 'squat'
  | 'bench_press'
  | 'incline_press'
  | 'deadlift'
  | 'bent_over_row'
  | 'lat_pulldown'
  | 'pull_ups'
  | 'shoulder_press'
  | 'hanging_crunches'
  | 'leg_raises'
  | 'burpee'
  | 'farmer_walk'

export interface ExerciseVideoMeta {
  id: ExerciseVideoId
  label: string
  videoUrl: string
  credit: string
}

export const EXERCISE_VIDEOS: Record<ExerciseVideoId, ExerciseVideoMeta> = {
  back_squat: {
    id: 'back_squat',
    label: 'Barbell Back Squat Video',
    videoUrl: '/videos/exercises/back_squat.webm',
    credit: 'Your Move · CC BY-SA 4.0',
  },
  squat: {
    id: 'squat',
    label: 'Squat Form Demonstration',
    videoUrl: '/videos/exercises/squat.webm',
    credit: 'FitnessScape · CC BY 3.0',
  },
  bench_press: {
    id: 'bench_press',
    label: 'Barbell Bench Press Video',
    videoUrl: '/videos/exercises/bench_press.webm',
    credit: 'Your Move · CC BY-SA 4.0',
  },
  incline_press: {
    id: 'incline_press',
    label: 'Incline Chest Press Video',
    videoUrl: '/videos/exercises/incline_press.webm',
    credit: 'FitnessScape · CC BY 3.0',
  },
  deadlift: {
    id: 'deadlift',
    label: 'Barbell Deadlift Video',
    videoUrl: '/videos/exercises/deadlift.webm',
    credit: 'FitnessScape · CC BY 3.0',
  },
  bent_over_row: {
    id: 'bent_over_row',
    label: 'Bent-Over Row Video',
    videoUrl: '/videos/exercises/bent_over_row.webm',
    credit: 'FitnessScape · CC BY 3.0',
  },
  lat_pulldown: {
    id: 'lat_pulldown',
    label: 'Lat Pulldown Video',
    videoUrl: '/videos/exercises/lat_pulldown.webm',
    credit: 'Your Move · CC BY-SA 4.0',
  },
  pull_ups: {
    id: 'pull_ups',
    label: 'Pull-Ups Video',
    videoUrl: '/videos/exercises/pull_ups.webm',
    credit: 'FitnessScape · CC BY 3.0',
  },
  shoulder_press: {
    id: 'shoulder_press',
    label: 'Overhead Shoulder Press Video',
    videoUrl: '/videos/exercises/shoulder_press.webm',
    credit: 'FitnessScape · CC BY 3.0',
  },
  hanging_crunches: {
    id: 'hanging_crunches',
    label: 'Hanging Core Crunches Video',
    videoUrl: '/videos/exercises/hanging_crunches.webm',
    credit: 'FitnessScape · CC BY 3.0',
  },
  leg_raises: {
    id: 'leg_raises',
    label: 'Core Leg Raises Video',
    videoUrl: '/videos/exercises/leg_raises.webm',
    credit: 'FitnessScape · CC BY 3.0',
  },
  burpee: {
    id: 'burpee',
    label: 'Conditioning Burpee Video',
    videoUrl: '/videos/exercises/burpee.webm',
    credit: 'Taco Fleur · CC BY-SA 4.0',
  },
  farmer_walk: {
    id: 'farmer_walk',
    label: 'Loaded Walk & Gait Video',
    videoUrl: '/videos/exercises/farmer_walk.webm',
    credit: 'Taco Fleur · CC BY-SA 4.0',
  },
}

const MODEL_TO_VIDEO: Record<ExerciseModelId, ExerciseVideoId> = {
  back_squat: 'back_squat',
  squat: 'squat',
  deadlift: 'deadlift',
  romanian_deadlift: 'deadlift',
  bent_over_row: 'bent_over_row',
  overhead_press: 'shoulder_press',
  dumbbell_shoulder_press: 'shoulder_press',
  lateral_raise: 'shoulder_press',
  bicep_curl: 'pull_ups',
  hammer_curl: 'pull_ups',
  overhead_tricep_extension: 'incline_press',
  push_up: 'bench_press',
  lunge: 'squat',
  plank: 'leg_raises',
  crunch: 'hanging_crunches',
  calf_raise: 'squat',
  walk: 'farmer_walk',
  run: 'burpee',
  kettlebell_swing: 'deadlift',
}

export function inferExerciseVideo(text: string, fallbackModel?: ExerciseModelId): ExerciseVideoMeta {
  const s = text.toLowerCase()
  if (/incline.*press|incline.*db|incline.*bench/.test(s)) return EXERCISE_VIDEOS.incline_press
  if (/bench|chest press|pec|fly|crossover|push[- ]?up|dip/.test(s)) return EXERCISE_VIDEOS.bench_press
  if (/lat pulldown|pulldown/.test(s)) return EXERCISE_VIDEOS.lat_pulldown
  if (/pull[- ]?up|chin[- ]?up/.test(s)) return EXERCISE_VIDEOS.pull_ups
  if (/row|t-bar|face pull|rear delt/.test(s)) return EXERCISE_VIDEOS.bent_over_row
  if (/back squat|barbell.*squat/.test(s)) return EXERCISE_VIDEOS.back_squat
  if (/deadlift|rdl|hinge|kettlebell|swing/.test(s)) return EXERCISE_VIDEOS.deadlift
  if (/shoulder|overhead|ohp|lateral|arnold|military/.test(s)) return EXERCISE_VIDEOS.shoulder_press
  if (/hanging|crunch|woodchop/.test(s)) return EXERCISE_VIDEOS.hanging_crunches
  if (/leg raise|plank|dead bug|core/.test(s)) return EXERCISE_VIDEOS.leg_raises
  if (/burpee|hiit|climber|sprint|run|jog/.test(s)) return EXERCISE_VIDEOS.burpee
  if (/walk|step|treadmill|12-3-30|carry/.test(s)) return EXERCISE_VIDEOS.farmer_walk
  if (/squat|lunge|split|leg press|calf/.test(s)) return EXERCISE_VIDEOS.squat
  const mId = fallbackModel ?? inferExerciseModelId(text)
  return EXERCISE_VIDEOS[MODEL_TO_VIDEO[mId] ?? 'back_squat']
}

export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Legs'
  | 'Shoulders'
  | 'Arms'
  | 'Core'
  | 'Walking & Cardio'

export interface ExerciseCatalogItem {
  id: string
  name: string
  hindiName?: string
  muscleGroup: MuscleGroup
  secondaryMuscles: string
  equipment: string
  animationType: ExerciseAnimKind
  defaultSets: number
  defaultReps: string
  defaultRest: string
  cue: string
  hindiCue?: string
  image: string
  estBurnPerSetKcal: number
}

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Arms',
  'Core',
  'Walking & Cardio',
]

export const MUSCLE_GROUP_LABELS_HI: Record<MuscleGroup, string> = {
  Chest: 'छाती (चेस्ट)',
  Back: 'पीठ (बैक)',
  Legs: 'पैर (लेग्स)',
  Shoulders: 'कंधे (शोल्डर्स)',
  Arms: 'बाजुएँ (आर्म्स)',
  Core: 'पेट व कोर (एब्स)',
  'Walking & Cardio': 'वॉकिंग व कार्डियो',
}

export const ANIMATION_LABELS: Record<ExerciseAnimKind, string> = {
  squat: 'Squat Mechanics',
  bench: 'Horizontal Press',
  deadlift: 'Hip Hinge / Deadlift',
  row: 'Horizontal Row',
  pulldown: 'Vertical Pull / Lat',
  ohp: 'Overhead Press',
  curl: 'Bicep / Arm Isolation',
  lunge: 'Split Squat / Lunge',
  plank: 'Core Stability / Plank',
  walk: 'Treadmill & Brisk Walk',
}

export const EXERCISE_LIBRARY: ExerciseCatalogItem[] = [
  // Chest
  {
    id: 'bench-barbell',
    name: 'Barbell Flat Bench Press',
    hindiName: 'बारबेल फ्लैट बेंच प्रेस',
    muscleGroup: 'Chest',
    secondaryMuscles: 'Front Delts, Triceps',
    equipment: 'Olympic Barbell & Flat Bench',
    animationType: 'bench',
    defaultSets: 4,
    defaultReps: '6–8',
    defaultRest: '120s',
    cue: 'Retract shoulder blades, lower bar softly to mid-chest, drive feet into the floor.',
    hindiCue: 'कंधों के ब्लेड पीछे सटाएँ, बार को धीरे-धीरे छाती के बीच लाएँ और पैरों से ज़मीन दबाकर ऊपर उठाएँ।',
    image: '/images/equipment.jpg',
    estBurnPerSetKcal: 18,
  },
  {
    id: 'incline-db-press',
    name: 'Incline Dumbbell Press',
    hindiName: 'इन्क्लाइन डंबल प्रेस',
    muscleGroup: 'Chest',
    secondaryMuscles: 'Upper Chest, Triceps',
    equipment: '30° Incline Bench & Dumbbells',
    animationType: 'bench',
    defaultSets: 4,
    defaultReps: '8–10',
    defaultRest: '90s',
    cue: 'Keep elbows angled ~45° from torso, control 2-second descent, press cleanly without clanging bells.',
    hindiCue: 'कोहनियों को शरीर से ~45° कोण पर रखें, 2 सेकंड में धीरे नीचे लाएँ और बिना डंबल टकराए ऊपर प्रेस करें।',
    image: '/images/dumbbells.jpg',
    estBurnPerSetKcal: 16,
  },
  {
    id: 'machine-chest-press',
    name: 'Machine Chest Press',
    hindiName: 'मशीन चेस्ट प्रेस',
    muscleGroup: 'Chest',
    secondaryMuscles: 'Triceps, Front Delts',
    equipment: 'Chest Press Machine',
    animationType: 'bench',
    defaultSets: 3,
    defaultReps: '10–12',
    defaultRest: '75s',
    cue: 'Adjust seat so handles align with mid-chest; squeeze chest smoothly without locking elbows hard.',
    hindiCue: 'सीट ऐसे सेट करें कि हैंडल छाती के बीच रहें; कोहनियाँ झटके से लॉक किए बिना चेस्ट स्क्वीज़ करें।',
    image: '/images/equipment.jpg',
    estBurnPerSetKcal: 14,
  },
  {
    id: 'cable-chest-fly',
    name: 'Cable Crossover / Pec Deck Fly',
    hindiName: 'केबल क्रॉसओवर / पेक डेक फ्लाई',
    muscleGroup: 'Chest',
    secondaryMuscles: 'Inner Chest, Front Delts',
    equipment: 'Cable Tower / Pec Deck',
    animationType: 'bench',
    defaultSets: 3,
    defaultReps: '12–15',
    defaultRest: '60s',
    cue: 'Keep a soft bend in elbows, hug a big tree across your chest and pause 1 second at peak squeeze.',
    hindiCue: 'कोहनियों में हल्का मोड़ रखें, छाती के सामने हाथ मिलाकर 1 सेकंड रोकें और धीरे वापस लाएँ।',
    image: '/images/training.jpg',
    estBurnPerSetKcal: 12,
  },
  {
    id: 'pushups',
    name: 'Push-Ups (Standard / Incline)',
    hindiName: 'पुश-अप्स (स्टैंडर्ड / इन्क्लाइन)',
    muscleGroup: 'Chest',
    secondaryMuscles: 'Core, Triceps',
    equipment: 'Bodyweight',
    animationType: 'plank',
    defaultSets: 3,
    defaultReps: '12–15',
    defaultRest: '60s',
    cue: 'Brace abs like a plank, lower chest within an inch of floor, push evenly through palms.',
    hindiCue: 'शरीर को प्लैंक की तरह सीधा रखें, छाती को फ़र्श के पास लाएँ और हथेलियों से बराबर ज़ोर लगाकर ऊपर आएँ।',
    image: '/images/training.jpg',
    estBurnPerSetKcal: 12,
  },
  {
    id: 'db-flat-press',
    name: 'Flat Dumbbell Bench Press',
    hindiName: 'फ्लैट डंबल बेंच प्रेस',
    muscleGroup: 'Chest',
    secondaryMuscles: 'Triceps, Front Delts',
    equipment: 'Flat Bench & Dumbbells',
    animationType: 'bench',
    defaultSets: 4,
    defaultReps: '10',
    defaultRest: '75s',
    cue: 'Lower bells to chest level with forearms vertical, drive straight up and keep wrists stacked.',
    hindiCue: 'डंबल को छाती के स्तर तक लाएँ, कलाइयाँ सीधी रखें और सीधे ऊपर प्रेस करें।',
    image: '/images/dumbbells.jpg',
    estBurnPerSetKcal: 16,
  },

  // Back
  {
    id: 'lat-pulldown',
    name: 'Wide-Grip Lat Pulldown',
    hindiName: 'वाइड-ग्रिप लैट पुलडाउन',
    muscleGroup: 'Back',
    secondaryMuscles: 'Biceps, Rear Delts',
    equipment: 'Lat Pulldown Cable Stack',
    animationType: 'pulldown',
    defaultSets: 4,
    defaultReps: '10–12',
    defaultRest: '75s',
    cue: 'Lean back slightly (~15°), drive elbows straight down toward hips, pull bar to upper collarbone.',
    hindiCue: 'थोड़ा पीछे झुकें (~15°), कोहनियों को नीचे कमर की ओर खींचें और बार को ऊपरी छाती तक लाएँ।',
    image: '/images/training.jpg',
    estBurnPerSetKcal: 15,
  },
  {
    id: 'pullups',
    name: 'Pull-Ups / Assisted Pull-Ups',
    hindiName: 'पुल-अप्स / असिस्टेड पुल-अप्स',
    muscleGroup: 'Back',
    secondaryMuscles: 'Lats, Biceps, Forearms',
    equipment: 'Pull-Up Bar / Assisted Rig',
    animationType: 'pulldown',
    defaultSets: 4,
    defaultReps: '6–10',
    defaultRest: '120s',
    cue: 'Start from a dead hang, depress shoulders first, pull chest toward bar without swinging legs.',
    hindiCue: 'पूरे लटकने से शुरू करें, कंधे नीचे दबाकर बिना पैर झुलाए छाती को बार तक ऊपर खींचें।',
    image: '/images/training.jpg',
    estBurnPerSetKcal: 18,
  },
  {
    id: 'seated-cable-row',
    name: 'Seated Cable Row (Neutral Grip)',
    hindiName: 'सीटेड केबल रो',
    muscleGroup: 'Back',
    secondaryMuscles: 'Mid-Back, Rhomboids, Biceps',
    equipment: 'Seated Cable Row',
    animationType: 'row',
    defaultSets: 4,
    defaultReps: '10–12',
    defaultRest: '75s',
    cue: 'Keep spine tall, pull handle to lower ribs, squeeze shoulder blades together for 1 second.',
    hindiCue: 'रीढ़ सीधी रखें, हैंडल को निचली पसलियों की ओर खींचें और पीठ के ब्लेड 1 सेकंड सटाकर रोकें।',
    image: '/images/equipment.jpg',
    estBurnPerSetKcal: 15,
  },
  {
    id: 'barbell-row',
    name: 'Bent-Over Barbell Row',
    hindiName: 'बेंट-ओवर बारबेल रो',
    muscleGroup: 'Back',
    secondaryMuscles: 'Lats, Lower Back, Rear Delts',
    equipment: 'Olympic Barbell',
    animationType: 'row',
    defaultSets: 4,
    defaultReps: '8–10',
    defaultRest: '90s',
    cue: 'Hinge torso to ~45° with flat back, row bar into belly button without jerking lower back.',
    hindiCue: 'पीठ सीधी रखकर ~45° आगे झुकें और बिना कमर झटकाए बार को नाभि की ओर खींचें।',
    image: '/images/deadlift.jpg',
    estBurnPerSetKcal: 18,
  },
  {
    id: 'single-arm-db-row',
    name: 'Single-Arm Dumbbell Row',
    hindiName: 'सिंगल-आर्म डंबल रो',
    muscleGroup: 'Back',
    secondaryMuscles: 'Lats, Core, Biceps',
    equipment: 'Dumbbell & Bench',
    animationType: 'row',
    defaultSets: 3,
    defaultReps: '10–12 / side',
    defaultRest: '60s',
    cue: 'Support one hand on bench, sweep dumbbell back toward hip pocket rather than straight up.',
    hindiCue: 'एक हाथ बेंच पर टिकाएँ और डंबल को सीधे ऊपर नहीं बल्कि पीछे कमर की जेब की ओर खींचें।',
    image: '/images/dumbbells.jpg',
    estBurnPerSetKcal: 15,
  },
  {
    id: 'tbar-row',
    name: 'Chest-Supported T-Bar Row',
    hindiName: 'चेस्ट-सपोर्टेड टी-बार रो',
    muscleGroup: 'Back',
    secondaryMuscles: 'Mid-Back, Traps, Rear Delts',
    equipment: 'T-Bar / Incline Bench',
    animationType: 'row',
    defaultSets: 3,
    defaultReps: '10',
    defaultRest: '90s',
    cue: 'Keep chest pinned to pad to eliminate momentum; pull elbows wide and pause at top.',
    hindiCue: 'छाती को पैड से सटाकर रखें, कोहनियाँ पीछे खींचें और ऊपर 1 सेकंड रोककर पीठ पर दबाव महसूस करें।',
    image: '/images/equipment.jpg',
    estBurnPerSetKcal: 15,
  },

  // Legs
  {
    id: 'barbell-back-squat',
    name: 'Barbell Back Squat',
    hindiName: 'बारबेल बैक स्क्वाट',
    muscleGroup: 'Legs',
    secondaryMuscles: 'Quads, Glutes, Core',
    equipment: 'Squat Rack & Olympic Barbell',
    animationType: 'squat',
    defaultSets: 4,
    defaultReps: '6–8',
    defaultRest: '150s',
    cue: 'Brace core, sit hips back and down till thighs reach parallel, knees tracking smoothly over toes.',
    hindiCue: 'कोर टाइट करें, कूल्हे पीछे कर जाँघें समानांतर होने तक बैठें और घुटने पंजों की सीध में रखें।',
    image: '/images/squat.jpg',
    estBurnPerSetKcal: 24,
  },
  {
    id: 'goblet-squat',
    name: 'Dumbbell Goblet Squat',
    hindiName: 'डंबल गॉबलेट स्क्वाट',
    muscleGroup: 'Legs',
    secondaryMuscles: 'Quads, Glutes, Upper Back',
    equipment: 'Single Dumbbell / Kettlebell',
    animationType: 'squat',
    defaultSets: 4,
    defaultReps: '10–12',
    defaultRest: '90s',
    cue: 'Hold dumbbell tight against chest, keep elbows tucked inside knees at bottom, drive through full foot.',
    hindiCue: 'डंबल छाती से सटाकर पकड़ें, नीचे जाते समय कोहनियाँ घुटनों के अंदर रखें और पूरे पैर से उठें।',
    image: '/images/squat.jpg',
    estBurnPerSetKcal: 18,
  },
  {
    id: 'conventional-deadlift',
    name: 'Conventional Barbell Deadlift',
    hindiName: 'कन्वेंशनल बारबेल डेडलिफ्ट',
    muscleGroup: 'Legs',
    secondaryMuscles: 'Hamstrings, Glutes, Back, Grip',
    equipment: 'Olympic Barbell & Bumper Plates',
    animationType: 'deadlift',
    defaultSets: 4,
    defaultReps: '5',
    defaultRest: '180s',
    cue: 'Bar over mid-foot, pull slack out of bar with lats tight, push floor away and lock hips cleanly.',
    hindiCue: 'बार पैरों के बीच ऊपर रखें, पीठ सीधी व लैट्स टाइट कर पैरों से ज़मीन दबाएँ और सीधे खड़े हों।',
    image: '/images/deadlift.jpg',
    estBurnPerSetKcal: 26,
  },
  {
    id: 'romanian-deadlift',
    name: 'Romanian Deadlift (Barbell / DB)',
    hindiName: 'रोमानियन डेडलिफ्ट (RDL)',
    muscleGroup: 'Legs',
    secondaryMuscles: 'Hamstrings, Glutes, Lower Back',
    equipment: 'Barbell or Dumbbells',
    animationType: 'deadlift',
    defaultSets: 4,
    defaultReps: '8–10',
    defaultRest: '90s',
    cue: 'Keep soft knees, push hips straight back keeping weights close to thighs till deep hamstring stretch.',
    hindiCue: 'घुटने हल्के मोड़ें, वजन जाँघों के पास रखते हुए कूल्हे पीछे ले जाएँ जब तक हैमस्ट्रिंग में खिंचाव न आए।',
    image: '/images/deadlift.jpg',
    estBurnPerSetKcal: 20,
  },
  {
    id: 'leg-press',
    name: '45° Leg Press',
    hindiName: '45° लेग प्रेस',
    muscleGroup: 'Legs',
    secondaryMuscles: 'Quads, Glutes',
    equipment: 'Leg Press Machine',
    animationType: 'squat',
    defaultSets: 4,
    defaultReps: '10–12',
    defaultRest: '90s',
    cue: 'Keep lower back glued to pad throughout; lower sled slowly and stop just before full knee lock.',
    hindiCue: 'निचली पीठ पैड से चिपकाकर रखें; प्लेट धीरे नीचे लाएँ और ऊपर घुटने पूरी तरह लॉक न करें।',
    image: '/images/squat.jpg',
    estBurnPerSetKcal: 20,
  },
  {
    id: 'walking-lunges',
    name: 'Dumbbell Walking Lunges',
    hindiName: 'डंबल वॉकिंग लंजेस',
    muscleGroup: 'Legs',
    secondaryMuscles: 'Glutes, Quads, Balance',
    equipment: 'Dumbbells / Bodyweight',
    animationType: 'lunge',
    defaultSets: 3,
    defaultReps: '12 steps / leg',
    defaultRest: '75s',
    cue: 'Take controlled stride, drop back knee softly toward floor, drive up through front heel.',
    hindiCue: 'नियंत्रित कदम बढ़ाएँ, पिछला घुटना धीरे नीचे लाएँ और अगली एड़ी से ज़ोर लगाकर उठें।',
    image: '/images/squat.jpg',
    estBurnPerSetKcal: 18,
  },
  {
    id: 'bulgarian-split-squat',
    name: 'Bulgarian Split Squat',
    hindiName: 'बुल्गारियन स्प्लिट स्क्वाट',
    muscleGroup: 'Legs',
    secondaryMuscles: 'Quads, Glutes, Hip Stabilizers',
    equipment: 'Flat Bench & Dumbbells',
    animationType: 'lunge',
    defaultSets: 3,
    defaultReps: '10 / leg',
    defaultRest: '90s',
    cue: 'Rest rear laces on bench, lean torso slightly forward for glutes, descend smoothly to 90° knee bend.',
    hindiCue: 'पिछला पैर बेंच पर टिकाएँ, हल्का आगे झुककर अगले घुटने को 90° तक धीरे नीचे ले जाएँ।',
    image: '/images/squat.jpg',
    estBurnPerSetKcal: 18,
  },

  // Shoulders
  {
    id: 'seated-db-ohp',
    name: 'Seated Dumbbell Shoulder Press',
    hindiName: 'सीटेड डंबल शोल्डर प्रेस',
    muscleGroup: 'Shoulders',
    secondaryMuscles: 'Triceps, Upper Chest',
    equipment: 'Upright Bench & Dumbbells',
    animationType: 'ohp',
    defaultSets: 4,
    defaultReps: '8–10',
    defaultRest: '90s',
    cue: 'Keep elbows slightly forward of shoulder line (scapular plane), press straight overhead without arching back.',
    hindiCue: 'कोहनियाँ कंधों से थोड़ी आगे रखें और कमर को ज़्यादा मोड़े बिना सीधे सिर के ऊपर प्रेस करें।',
    image: '/images/dumbbells.jpg',
    estBurnPerSetKcal: 16,
  },
  {
    id: 'standing-barbell-ohp',
    name: 'Standing Barbell Overhead Press',
    hindiName: 'स्टैंडिंग बारबेल ओवरहेड प्रेस',
    muscleGroup: 'Shoulders',
    secondaryMuscles: 'Triceps, Core, Upper Back',
    equipment: 'Olympic Barbell',
    animationType: 'ohp',
    defaultSets: 4,
    defaultReps: '6–8',
    defaultRest: '120s',
    cue: 'Squeeze glutes and abs hard, press bar vertically past chin and finish stacked directly over ears.',
    hindiCue: 'ग्लूट्स और पेट टाइट रखें, बार को ठोड़ी के पास से सीधे ऊपर कानों की सीध में प्रेस करें।',
    image: '/images/equipment.jpg',
    estBurnPerSetKcal: 18,
  },
  {
    id: 'db-lateral-raise',
    name: 'Dumbbell Lateral Raises',
    hindiName: 'डंबल लैटरल रेज़',
    muscleGroup: 'Shoulders',
    secondaryMuscles: 'Side Delts, Traps',
    equipment: 'Light–Medium Dumbbells',
    animationType: 'ohp',
    defaultSets: 4,
    defaultReps: '12–15',
    defaultRest: '60s',
    cue: 'Lead with elbows up to shoulder height with slight forward lean; lower slowly over 2 seconds.',
    hindiCue: 'हल्का आगे झुककर कोहनियों को कंधे की ऊँचाई तक उठाएँ और 2 सेकंड में धीरे नीचे लाएँ।',
    image: '/images/dumbbells.jpg',
    estBurnPerSetKcal: 11,
  },
  {
    id: 'cable-face-pull',
    name: 'Cable Rope Face Pulls',
    hindiName: 'केबल रोप फेस पुल्स',
    muscleGroup: 'Shoulders',
    secondaryMuscles: 'Rear Delts, Rotator Cuff, Posture',
    equipment: 'Cable Pulley + Rope',
    animationType: 'row',
    defaultSets: 3,
    defaultReps: '15',
    defaultRest: '60s',
    cue: 'Pull rope toward forehead while pulling handles apart and externally rotating thumbs backward.',
    hindiCue: 'रस्सी को माथे की ओर खींचें, दोनों छोर बाहर फैलाएँ और अंगूठे पीछे की तरफ घुमाएँ।',
    image: '/images/training.jpg',
    estBurnPerSetKcal: 10,
  },
  {
    id: 'rear-delt-fly',
    name: 'Reverse Pec Deck / Rear Delt Fly',
    hindiName: 'रिवर्स पेक डेक / रियर डेल्ट फ्लाई',
    muscleGroup: 'Shoulders',
    secondaryMuscles: 'Rear Delts, Upper Back',
    equipment: 'Reverse Fly Machine / DBs',
    animationType: 'row',
    defaultSets: 3,
    defaultReps: '15',
    defaultRest: '60s',
    cue: 'Sweep hands outward without shrugging traps; focus on squeezing back of shoulders.',
    hindiCue: 'कंधे ऊपर उचकाए बिना हाथों को बाहर की ओर ले जाएँ और कंधों के पिछले हिस्से को दबाएँ।',
    image: '/images/equipment.jpg',
    estBurnPerSetKcal: 10,
  },

  // Arms
  {
    id: 'ez-bar-curl',
    name: 'Standing EZ-Bar / DB Bicep Curl',
    hindiName: 'बायसेप कर्ल (EZ-बार / डंबल)',
    muscleGroup: 'Arms',
    secondaryMuscles: 'Biceps, Forearms',
    equipment: 'EZ-Bar or Dumbbells',
    animationType: 'curl',
    defaultSets: 3,
    defaultReps: '10–12',
    defaultRest: '60s',
    cue: 'Pin elbows gently at your sides, curl smoothly without swinging torso, control full eccentric stretch.',
    hindiCue: 'कोहनियाँ कमर के पास स्थिर रखें, बिना शरीर झुलाए ऊपर कर्ल करें और धीरे पूरा नीचे लाएँ।',
    image: '/images/dumbbells.jpg',
    estBurnPerSetKcal: 11,
  },
  {
    id: 'hammer-curl',
    name: 'Dumbbell Hammer Curls',
    hindiName: 'डंबल हैमर कर्ल्स',
    muscleGroup: 'Arms',
    secondaryMuscles: 'Brachialis, Forearms, Biceps',
    equipment: 'Dumbbells',
    animationType: 'curl',
    defaultSets: 3,
    defaultReps: '12',
    defaultRest: '60s',
    cue: 'Keep thumbs pointing upward (neutral grip) to build thicker arms and stronger grip.',
    hindiCue: 'अंगूठे ऊपर की ओर (न्यूट्रल ग्रिप) रखकर कर्ल करें — इससे बाजू और कलाई मज़बूत होती है।',
    image: '/images/dumbbells.jpg',
    estBurnPerSetKcal: 11,
  },
  {
    id: 'tricep-rope-pushdown',
    name: 'Cable Rope Tricep Pushdown',
    hindiName: 'केबल रोप ट्रायसेप पुशडाउन',
    muscleGroup: 'Arms',
    secondaryMuscles: 'Triceps Lateral & Long Head',
    equipment: 'High Cable + Rope',
    animationType: 'curl',
    defaultSets: 3,
    defaultReps: '12–15',
    defaultRest: '60s',
    cue: 'Lock elbows at ribcage, extend fully downward and flare rope ends apart at the bottom.',
    hindiCue: 'कोहनियाँ पसलियों के पास स्थिर रखें, नीचे पूरा सीधा करें और अंत में रस्सी को बाहर फैलाएँ।',
    image: '/images/training.jpg',
    estBurnPerSetKcal: 11,
  },
  {
    id: 'overhead-tricep-ext',
    name: 'Overhead Cable / DB Tricep Extension',
    hindiName: 'ओवरहेड ट्रायसेप एक्सटेंशन',
    muscleGroup: 'Arms',
    secondaryMuscles: 'Triceps Long Head',
    equipment: 'Cable Rope or Dumbbell',
    animationType: 'ohp',
    defaultSets: 3,
    defaultReps: '12',
    defaultRest: '60s',
    cue: 'Keep elbows tucked close to ears for deep long-head stretch, extend cleanly overhead.',
    hindiCue: 'कोहनियों को कानों के पास सटाकर रखें, पीछे पूरा स्ट्रेच लें और सिर के ऊपर सीधा करें।',
    image: '/images/dumbbells.jpg',
    estBurnPerSetKcal: 11,
  },
  {
    id: 'parallel-dips',
    name: 'Parallel Bar / Bench Dips',
    hindiName: 'पैरेलल बार / बेंच डिप्स',
    muscleGroup: 'Arms',
    secondaryMuscles: 'Triceps, Lower Chest',
    equipment: 'Dip Bars / Bench',
    animationType: 'bench',
    defaultSets: 3,
    defaultReps: '8–12',
    defaultRest: '75s',
    cue: 'Keep shoulders down away from ears, descend to 90° elbow bend and drive smoothly upward.',
    hindiCue: 'कंधों को कानों से नीचे रखें, कोहनियाँ 90° मुड़ने तक नीचे जाएँ और धीरे ऊपर पुश करें।',
    image: '/images/equipment.jpg',
    estBurnPerSetKcal: 14,
  },

  // Core
  {
    id: 'forearm-plank',
    name: 'Forearm Plank Hold',
    hindiName: 'फोरआर्म प्लैंक होल्ड',
    muscleGroup: 'Core',
    secondaryMuscles: 'Transverse Abs, Glutes, Shoulders',
    equipment: 'Exercise Mat',
    animationType: 'plank',
    defaultSets: 3,
    defaultReps: '45–60s',
    defaultRest: '45s',
    cue: 'Tuck pelvis slightly, squeeze glutes & abs, form one straight line from head to heels.',
    hindiCue: 'पेट व ग्लूट्स टाइट रखें, सिर से एड़ी तक शरीर एक सीधी रेखा में रखें और सामान्य सांस लें।',
    image: '/images/training.jpg',
    estBurnPerSetKcal: 10,
  },
  {
    id: 'hanging-knee-raise',
    name: 'Hanging Knee / Leg Raises',
    hindiName: 'हैंगिंग नी / लेग रेज़',
    muscleGroup: 'Core',
    secondaryMuscles: 'Lower Abs, Hip Flexors, Grip',
    equipment: 'Pull-Up Bar / Captain Chair',
    animationType: 'pulldown',
    defaultSets: 3,
    defaultReps: '12–15',
    defaultRest: '60s',
    cue: 'Curl pelvis up toward ribs rather than just swinging legs; lower slowly to avoid momentum.',
    hindiCue: 'पैर झुलाने के बजाय कूल्हों को ऊपर मोड़ते हुए घुटने उठाएँ और धीरे-धीरे नीचे लाएँ।',
    image: '/images/training.jpg',
    estBurnPerSetKcal: 12,
  },
  {
    id: 'cable-woodchopper',
    name: 'Cable Woodchoppers',
    hindiName: 'केबल वुडचॉपर (ओब्लिक कोर)',
    muscleGroup: 'Core',
    secondaryMuscles: 'Obliques, Rotational Core',
    equipment: 'Cable Pulley',
    animationType: 'row',
    defaultSets: 3,
    defaultReps: '12 / side',
    defaultRest: '45s',
    cue: 'Rotate cleanly through upper torso while keeping hips grounded and arms nearly straight.',
    hindiCue: 'कमर का निचला हिस्सा स्थिर रखें और हाथों को सीधा रखकर ऊपरी धड़ से रोटेट करें।',
    image: '/images/training.jpg',
    estBurnPerSetKcal: 11,
  },
  {
    id: 'mountain-climbers',
    name: 'Mountain Climbers / Dead Bug',
    hindiName: 'माउंटेन क्लाइंबर्स / डेड बग',
    muscleGroup: 'Core',
    secondaryMuscles: 'Abs, Conditioning',
    equipment: 'Mat / Bodyweight',
    animationType: 'plank',
    defaultSets: 3,
    defaultReps: '30s',
    defaultRest: '45s',
    cue: 'Keep hands directly under shoulders and drive knees swiftly without bouncing hips high.',
    hindiCue: 'हाथ कंधों के ठीक नीचे रखें और कूल्हे ऊपर उछाले बिना घुटनों को तेज़ी से छाती की ओर लाएँ।',
    image: '/images/cardio.jpg',
    estBurnPerSetKcal: 14,
  },

  // Walking & Cardio
  {
    id: 'incline-treadmill-walk',
    name: '12-3-30 Incline Treadmill Walk',
    hindiName: '12-3-30 इन्क्लाइन ट्रेडमिल वॉक',
    muscleGroup: 'Walking & Cardio',
    secondaryMuscles: 'Glutes, Calves, Heart Health',
    equipment: 'Treadmill (12% Incline · 4.8 km/h)',
    animationType: 'walk',
    defaultSets: 1,
    defaultReps: '30 min',
    defaultRest: '—',
    cue: 'Walk tall without holding handrails; swing arms naturally and breathe rhythmically for maximum fat burn.',
    hindiCue: 'बिना हैंडल पकड़े सीधे खड़े होकर चलें; हाथों को प्राकृतिक रूप से झुलाएँ और नियमित सांस लें।',
    image: '/images/cardio.jpg',
    estBurnPerSetKcal: 260,
  },
  {
    id: 'brisk-morning-walk',
    name: 'Brisk Outdoor / Treadmill Walk',
    hindiName: 'तेज़ मॉर्निंग / ट्रेडमिल वॉक',
    muscleGroup: 'Walking & Cardio',
    secondaryMuscles: 'Zone-2 Fat Burn, Joint Health',
    equipment: 'Treadmill or Park Track (5.5 km/h)',
    animationType: 'walk',
    defaultSets: 1,
    defaultReps: '35–45 min',
    defaultRest: '—',
    cue: 'Maintain brisk conversational pace (able to speak a sentence, not sing); land midfoot smoothly.',
    hindiCue: 'इतनी तेज़ चाल रखें कि आप बात कर सकें पर गाना न गा सकें; पैर का मध्य भाग आराम से रखें।',
    image: '/images/cardio.jpg',
    estBurnPerSetKcal: 210,
  },
  {
    id: 'post-meal-walk',
    name: 'Post-Meal Digestion Walk (After Lunch & Dinner)',
    hindiName: 'भोजन के बाद 10-मिनट पाचन वॉक',
    muscleGroup: 'Walking & Cardio',
    secondaryMuscles: 'Blood Sugar Control, NEAT Steps',
    equipment: 'Indoor / Outdoor Easy Walk',
    animationType: 'walk',
    defaultSets: 2,
    defaultReps: '10–15 min',
    defaultRest: '—',
    cue: 'Start an easy walk 10 minutes after Indian carb meals (roti/rice) to blunt glucose spikes and add 2,500+ steps effortlessly.',
    hindiCue: 'रोटी-चावल खाने के 10 मिनट बाद हल्की वॉक करें — इससे शुगर स्पाइक कम होता है और 2,500+ कदम जुड़ते हैं।',
    image: '/images/cardio.jpg',
    estBurnPerSetKcal: 65,
  },
  {
    id: 'zone2-run',
    name: 'Zone-2 Steady Treadmill Jog',
    hindiName: 'ज़ोन-2 स्टेडी ट्रेडमिल जॉगिंग',
    muscleGroup: 'Walking & Cardio',
    secondaryMuscles: 'VO2 Max, Stamina, Legs',
    equipment: 'Treadmill (7.5–8.5 km/h)',
    animationType: 'walk',
    defaultSets: 1,
    defaultReps: '20 min',
    defaultRest: '—',
    cue: 'Keep cadence quick and light, shoulders relaxed, heart rate ~65–75% of max.',
    hindiCue: 'हल्के व फुर्तीले कदम रखें, कंधे ढीले छोड़ें और आरामदायक लगातार गति बनाए रखें।',
    image: '/images/cardio.jpg',
    estBurnPerSetKcal: 220,
  },
  {
    id: 'cycle-finisher',
    name: 'Stationary Bike / Elliptical Finisher',
    hindiName: 'साइकिल / एलिप्टिकल कार्डियो फिनिशर',
    muscleGroup: 'Walking & Cardio',
    secondaryMuscles: 'Low-Impact Cardio, Quads',
    equipment: 'Spin Bike / Elliptical',
    animationType: 'walk',
    defaultSets: 1,
    defaultReps: '15 min',
    defaultRest: '—',
    cue: 'Knee-friendly conditioning: alternate 1 min moderate resistance + 1 min fast cadence.',
    hindiCue: 'घुटनों के लिए सुरक्षित कार्डियो: 1 मिनट मध्यम रेज़िस्टेंस और 1 मिनट तेज़ पेडलिंग बारी-बारी करें।',
    image: '/images/cardio.jpg',
    estBurnPerSetKcal: 150,
  },
]

export function searchExercises(query: string, muscle: 'all' | MuscleGroup = 'all'): ExerciseCatalogItem[] {
  const q = query.trim().toLowerCase()
  return EXERCISE_LIBRARY.filter((ex) => {
    if (muscle !== 'all' && ex.muscleGroup !== muscle) return false
    if (!q) return true
    return (
      ex.name.toLowerCase().includes(q) ||
      (ex.hindiName ?? '').toLowerCase().includes(q) ||
      ex.muscleGroup.toLowerCase().includes(q) ||
      ex.secondaryMuscles.toLowerCase().includes(q) ||
      ex.equipment.toLowerCase().includes(q)
    )
  })
}

export function formatExerciseLine(ex: {
  name: string
  sets?: number | string
  reps: string
  rest?: string
}): string {
  const cleanName = ex.name.trim()
  const setsStr = ex.sets !== undefined && String(ex.sets).trim() !== '' && String(ex.sets) !== '1' ? `${ex.sets} × ` : ''
  const restStr = ex.rest && ex.rest.trim() && ex.rest.trim() !== '—' ? ` · Rest ${ex.rest.trim()}` : ''
  return `${cleanName} — ${setsStr}${ex.reps.trim()}${restStr}`
}

/**
 * Infers the most accurate 3D animation pattern from any workout exercise line or title.
 */
export function inferExerciseAnimation(text: string): ExerciseAnimKind {
  const s = text.toLowerCase()
  if (/lunge|split squat|bulgarian|step-up|step up/.test(s)) return 'lunge'
  if (/walk|step|treadmill|jog|run|cardio|cycle|cycling|bike|elliptical|hiit|12-3-30|sprint/.test(s)) return 'walk'
  if (/deadlift|rdl|hinge|good morning|hip thrust/.test(s)) return 'deadlift'
  if (/squat|leg press|hack|quad|goblet|calf/.test(s)) return 'squat'
  if (/pulldown|pull-up|pullup|chin-up|chinup|lat |hanging/.test(s)) return 'pulldown'
  if (/row|face pull|rear delt|t-bar|woodchop/.test(s)) return 'row'
  if (/overhead|ohp|shoulder press|military|arnold|lateral raise|shrug/.test(s)) return 'ohp'
  if (/bench|chest press|pec|fly|crossover|dip/.test(s)) return 'bench'
  if (/curl|tricep|pushdown|bicep|hammer|skull/.test(s)) return 'curl'
  if (/plank|push-up|pushup|climber|crunch|dead bug|core|ab/.test(s)) return 'plank'
  return 'squat'
}

/**
 * Maps any workout exercise name or schedule line to the closest open-source OpenGym3D GLB model.
 */
export function inferExerciseModelId(text: string): ExerciseModelId {
  const s = text.toLowerCase()
  if (/romanian|\brdl\b|stiff[- ]leg/.test(s)) return 'romanian_deadlift'
  if (/kettlebell|kb swing|\bswing\b/.test(s)) return 'kettlebell_swing'
  if (/deadlift|good morning|hip thrust/.test(s)) return 'deadlift'
  if (/lunge|split squat|bulgarian|step[- ]up/.test(s)) return 'lunge'
  if (/calf/.test(s)) return 'calf_raise'
  if (/back squat|barbell.*squat/.test(s)) return 'back_squat'
  if (/squat|leg press|hack|goblet/.test(s)) return 'squat'
  if (/hammer/.test(s)) return 'hammer_curl'
  if (/tricep|pushdown|skull|dip/.test(s)) return 'overhead_tricep_extension'
  if (/curl|bicep/.test(s)) return 'bicep_curl'
  if (/lateral|rear delt|reverse fly/.test(s)) return 'lateral_raise'
  if (/(dumbbell|db|seated).*shoulder|arnold/.test(s)) return 'dumbbell_shoulder_press'
  if (/overhead|ohp|shoulder press|military/.test(s)) return 'overhead_press'
  if (/row|pulldown|pull[- ]?up|chin[- ]?up|lat |face pull|t-bar/.test(s)) return 'bent_over_row'
  if (/crunch|knee raise|leg raise|sit[- ]?up|woodchop/.test(s)) return 'crunch'
  if (/plank|climber|dead bug/.test(s)) return 'plank'
  if (/push[- ]?up|bench|chest|pec|crossover|fly/.test(s)) return 'push_up'
  if (/\brun\b|jog|sprint|hiit|cycle|bike|elliptical/.test(s)) return 'run'
  if (/walk|step|treadmill|12-3-30|cardio/.test(s)) return 'walk'
  return ANIM_TO_DEFAULT_MODEL[inferExerciseAnimation(text)]
}

export function inferExerciseDetails(text: string): {
  title: string
  hindiName: string
  anim: ExerciseAnimKind
  modelId: ExerciseModelId
  modelUrl: string
  thumbUrl: string
  modelLabel: string
  videoUrl: string
  videoLabel: string
  videoCredit: string
  muscleGroup: MuscleGroup
  equipment: string
  cue: string
  hindiCue: string
  image: string
} {
  const clean = text.split('—')[0]?.split('(')[0]?.trim() || text.trim() || 'Exercise Demo'
  const lower = text.toLowerCase()
  const exact = EXERCISE_LIBRARY.find(
    (ex) => lower.includes(ex.name.toLowerCase()) || ex.name.toLowerCase().includes(clean.toLowerCase()),
  )
  const modelId = inferExerciseModelId(exact ? exact.name : text)
  const modelMeta = EXERCISE_MODELS[modelId]
  const videoMeta = inferExerciseVideo(exact ? exact.name : text, modelId)
  if (exact) {
    return {
      title: text.trim(),
      hindiName: exact.hindiName || exact.name,
      anim: exact.animationType,
      modelId,
      modelUrl: modelMeta.modelUrl,
      thumbUrl: modelMeta.thumbUrl,
      modelLabel: modelMeta.label,
      videoUrl: videoMeta.videoUrl,
      videoLabel: videoMeta.label,
      videoCredit: videoMeta.credit,
      muscleGroup: exact.muscleGroup,
      equipment: exact.equipment,
      cue: exact.cue,
      hindiCue: exact.hindiCue || exact.cue,
      image: modelMeta.thumbUrl,
    }
  }
  const anim = inferExerciseAnimation(text)
  const matchByAnim = EXERCISE_LIBRARY.find((ex) => ex.animationType === anim) ?? EXERCISE_LIBRARY[0]!
  return {
    title: text.trim() || matchByAnim.name,
    hindiName: matchByAnim.hindiName || matchByAnim.name,
    anim,
    modelId,
    modelUrl: modelMeta.modelUrl,
    thumbUrl: modelMeta.thumbUrl,
    modelLabel: modelMeta.label,
    videoUrl: videoMeta.videoUrl,
    videoLabel: videoMeta.label,
    videoCredit: videoMeta.credit,
    muscleGroup: matchByAnim.muscleGroup,
    equipment: matchByAnim.equipment,
    cue: matchByAnim.cue,
    hindiCue: matchByAnim.hindiCue || matchByAnim.cue,
    image: modelMeta.thumbUrl,
  }
}

export function programCoverImage(
  kind: 'workout' | 'diet',
  title: string,
  goal?: string,
  firstItem?: string,
): string {
  const s = `${title} ${goal ?? ''} ${firstItem ?? ''}`.toLowerCase()
  if (kind === 'diet') {
    if (/egg|anda|eggetarian/.test(s)) return '/images/foods/egg_bhurji.jpg'
    if (/non[- ]?veg|chicken|fish|tandoori/.test(s)) return '/images/foods/tandoori_chicken.jpg'
    if (/budget|student|mass|bulk|muscle|rajma/.test(s)) return '/images/foods/rajma_chawal.jpg'
    if (/khichdi|recomp|lean|maint/.test(s)) return '/images/foods/dal_khichdi.jpg'
    return '/images/foods/paneer_bhurji.jpg'
  }
  if (/walk|cardio|fat|shred|hiit|treadmill|step/.test(s)) return '/images/cardio.jpg'
  if (/deadlift|power|strength|pull|back/.test(s)) return '/images/deadlift.jpg'
  if (/leg|squat|lower/.test(s)) return '/images/squat.jpg'
  if (/dumbbell|home|arm|upper|hypertrophy/.test(s)) return '/images/dumbbells.jpg'
  if (/push|ppl|bench|chest|advanced/.test(s)) return '/images/equipment.jpg'
  return '/images/training.jpg'
}

/* ---------- 10 Authentic Indian Fitness Recipes ---------- */

export const MEAL_TAG_LABELS_HI: Record<IndianRecipe['mealTag'], string> = {
  Breakfast: 'नाश्ता',
  Lunch: 'दोपहर का भोजन',
  Dinner: 'रात का भोजन',
  'Pre-Workout': 'प्री-वर्कआउट',
  'Post-Workout': 'पोस्ट-वर्कआउट',
  Snack: 'हेल्दी स्नैक',
}

export interface IndianRecipe {
  id: string
  title: string
  hindiTitle: string
  dietType: DietType
  mealTag: 'Breakfast' | 'Lunch' | 'Dinner' | 'Pre-Workout' | 'Post-Workout' | 'Snack'
  prepMins: number
  servings: string
  hindiServings?: string
  kcal: number
  protein_g: number
  carbs_g: number
  fat_g: number
  approxInr: number
  oilLimit: string
  hindiOilLimit?: string
  image: string
  ingredients: string[]
  hindiIngredients?: string[]
  steps: string[]
  hindiSteps?: string[]
  coachTip: string
  hindiCoachTip?: string
}

export const INDIAN_RECIPES: IndianRecipe[] = [
  {
    id: 'paneer-bhurji-hp',
    title: 'High-Protein Desi Paneer Bhurji',
    hindiTitle: 'हाई-प्रोटीन पनीर भुर्जी',
    dietType: 'veg',
    mealTag: 'Lunch',
    prepMins: 12,
    servings: '1 generous plate',
    hindiServings: '1 बड़ी प्लेट',
    kcal: 310,
    protein_g: 24,
    carbs_g: 10,
    fat_g: 19,
    approxInr: 55,
    oilLimit: '1 tsp mustard oil / ghee',
    hindiOilLimit: '1 छोटा चम्मच सरसों का तेल या देसी घी',
    image: '/images/foods/paneer_bhurji.jpg',
    ingredients: [
      '130g low-fat / homemade paneer (crumbled)',
      '1 medium onion, 1 tomato, ½ capsicum (finely chopped)',
      '1 green chilli, ½ tsp ginger-garlic paste, fresh dhaniya',
      '½ tsp jeera, ¼ tsp haldi, ½ tsp garam masala, rock salt',
      '1 tsp mustard oil or desi ghee',
    ],
    hindiIngredients: [
      '130 ग्राम लो-फैट या घर का बना पनीर (मैश किया हुआ)',
      '1 मध्यम प्याज़, 1 टमाटर, ½ शिमला मिर्च (बारीक कटी)',
      '1 हरी मिर्च, ½ चम्मच अदरक-लहसुन पेस्ट, ताज़ा हरा धनिया',
      '½ चम्मच जीरा, ¼ चम्मच हल्दी, ½ चम्मच गरम मसाला, सेंधा नमक',
      '1 छोटा चम्मच सरसों का तेल या देसी घी',
    ],
    steps: [
      'Heat 1 tsp oil in a non-stick kadhai and crackle jeera.',
      'Sauté chopped onion, green chilli & ginger-garlic paste for 2 mins until golden.',
      'Add tomato, capsicum, haldi & salt; cook 3 mins until soft.',
      'Fold in crumbled paneer + garam masala and toss on medium heat for 3 mins.',
      'Finish with fresh coriander & lemon squeeze. Serve hot with 1–2 phulka rotis.',
    ],
    hindiSteps: [
      'नॉन-स्टिक कड़ाही में 1 चम्मच तेल गरम करें और जीरा चटकाएँ।',
      'बारीक कटा प्याज़, हरी मिर्च और अदरक-लहसुन पेस्ट डालकर 2 मिनट सुनहरा भूनें।',
      'टमाटर, शिमला मिर्च, हल्दी और नमक डालकर 3 मिनट नरम होने तक पकाएँ।',
      'मैश किया पनीर और गरम मसाला मिलाएँ और मध्यम आँच पर 3 मिनट चलाएँ।',
      'ऊपर से हरा धनिया व नींबू का रस डालें और 1–2 फुल्का रोटी के साथ गरम परोसें।',
    ],
    coachTip: 'Swap half the paneer with 30g boiled soya granules to cut fat by 8g and boost protein to 32g!',
    hindiCoachTip: 'आधे पनीर की जगह 30 ग्राम उबले सोया ग्रैन्यूल्स मिलाने से फैट 8 ग्राम कम और प्रोटीन 32 ग्राम हो जाएगा!',
  },
  {
    id: 'moong-dal-paneer-chilla',
    title: 'Crispy Moong Dal Paneer Chilla',
    hindiTitle: 'क्रिस्पी मूंग दाल पनीर चीला',
    dietType: 'veg',
    mealTag: 'Breakfast',
    prepMins: 15,
    servings: '2 stuffed chillas',
    hindiServings: '2 भरावन वाले चीले',
    kcal: 325,
    protein_g: 22,
    carbs_g: 38,
    fat_g: 9,
    approxInr: 38,
    oilLimit: '1 tsp oil brushed on tawa',
    hindiOilLimit: 'तवे पर हल्का 1 चम्मच तेल / घी',
    image: '/images/foods/moong_chilla.jpg',
    ingredients: [
      '80g yellow moong dal (soaked 3–4 hrs) or moong/besan flour',
      '50g grated low-fat paneer + chopped onion & coriander (stuffing)',
      '½ inch ginger, 1 green chilli, pinch hing, jeera, salt',
      '1 tsp cooking oil / ghee for non-stick tawa',
    ],
    hindiIngredients: [
      '80 ग्राम पीली मूंग दाल (3–4 घंटे भिगोई) या मूंग/बेसन आटा',
      '50 ग्राम कद्दूकस लो-फैट पनीर + कटा प्याज़ व हरा धनिया (स्टफिंग)',
      '½ इंच अदरक, 1 हरी मिर्च, चुटकी हींग, जीरा, स्वादानुसार नमक',
      'नॉन-स्टिक तवे के लिए 1 छोटा चम्मच तेल या घी',
    ],
    steps: [
      'Blend soaked moong dal with ginger, chilli, salt & splash of water into smooth dosa-like batter.',
      'Heat non-stick tawa, lightly brush ½ tsp oil, spread thin circle of batter.',
      'Cook 2 mins until edges crisp, flip and cook 1 min.',
      'Spread grated paneer, chopped onion & chaat masala inside, fold and serve with mint chutney or dahi.',
    ],
    hindiSteps: [
      'भीगी मूंग दाल को अदरक, हरी मिर्च, नमक और थोड़े पानी के साथ डोसे जैसा चिकना बैटर पीस लें।',
      'नॉन-स्टिक तवा गरम करें, ½ चम्मच तेल लगाएँ और पतला चीला फैलाएँ।',
      'किनारे कुरकुरे होने तक 2 मिनट पकाएँ, फिर पलटकर 1 मिनट सेकें।',
      'अंदर कद्दूकस पनीर, प्याज़ और चाट मसाला भरें, मोड़ें और हरी चटनी या दही के साथ परोसें।',
    ],
    coachTip: 'Soak moong dal overnight for 5-minute morning prep — steady energy with zero maida!',
    hindiCoachTip: 'रात भर दाल भिगो दें ताकि सुबह 5 मिनट में बिना मैदे का हाई-प्रोटीन नाश्ता तैयार हो सके!',
  },
  {
    id: 'sattu-banana-shake',
    title: 'Desi Sattu Banana Power Shake',
    hindiTitle: 'देसी सत्तू बनाना पावर शेक',
    dietType: 'budget_desi',
    mealTag: 'Post-Workout',
    prepMins: 3,
    servings: '1 tall glass (400 ml)',
    hindiServings: '1 बड़ा गिलास (400 ml)',
    kcal: 355,
    protein_g: 19,
    carbs_g: 53,
    fat_g: 7,
    approxInr: 25,
    oilLimit: 'Zero oil · Zero refined sugar',
    hindiOilLimit: 'बिना तेल · बिना रिफाइंड चीनी',
    image: '/images/foods/sattu_drink.jpg',
    ingredients: [
      '50g roasted chana sattu (3 heaped tbsp)',
      '250ml chilled toned milk (or cold water for fat-loss cut)',
      '1 ripe medium banana',
      '¼ tsp elaichi (cardamom) powder + 2 soaked dates (optional)',
    ],
    hindiIngredients: [
      '50 ग्राम भुना चना सत्तू (3 बड़े चम्मच)',
      '250 ml ठंडा टोंड दूध (फैट लॉस के लिए ठंडा पानी लें)',
      '1 पका हुआ मध्यम केला',
      '¼ चम्मच इलायची पाउडर + 2 भीगे खजूर (वैकल्पिक)',
    ],
    steps: [
      'Add toned milk, banana, sattu and elaichi powder into a blender jar.',
      'Blend for 30 seconds until smooth and frothy.',
      'Drink immediately post-workout or as a high-protein morning fuel.',
    ],
    hindiSteps: [
      'मिक्सी के जार में टोंड दूध, केला, सत्तू और इलायची पाउडर डालें।',
      '30 सेकंड तक अच्छी तरह ब्लेंड करें जब तक शेक झागदार न हो जाए।',
      'वर्कआउट के तुरंत बाद या सुबह के हाई-प्रोटीन ड्रिंक के रूप में पिएँ।',
    ],
    coachTip: 'For fat loss, make Namkeen Sattu Cooler instead: 50g sattu + cold water + lemon + bhuna jeera + kala namak (195 kcal · 11g P · ₹10)!',
    hindiCoachTip: 'फैट लॉस के लिए नमकीन सत्तू कूलर बनाएँ: 50g सत्तू + ठंडा पानी + नींबू + भुना जीरा + काला नमक (195 kcal · 11g प्रोटीन · ₹10)!',
  },
  {
    id: 'soya-chunks-pulao',
    title: 'One-Pot Masala Soya Chunks Pulao',
    hindiTitle: 'मसाला सोया चंक्स पुलाव',
    dietType: 'budget_desi',
    mealTag: 'Lunch',
    prepMins: 20,
    servings: '1 full bowl',
    hindiServings: '1 भरा हुआ बाउल',
    kcal: 410,
    protein_g: 30,
    carbs_g: 56,
    fat_g: 6,
    approxInr: 32,
    oilLimit: '1 tsp desi ghee',
    hindiOilLimit: '1 छोटा चम्मच देसी घी',
    image: '/images/foods/soya_pulao.jpg',
    ingredients: [
      '50g dry soya chunks (boiled 5 min in salted water & squeezed dry)',
      '60g raw basmati / brown rice (washed & soaked 15 min)',
      '1 onion, 1 tomato, ½ cup peas/beans/carrot',
      '1 tsp ghee, jeera, 1 bay leaf, ½ tsp biryani/garam masala, salt',
    ],
    hindiIngredients: [
      '50 ग्राम सूखे सोया चंक्स (नमक के पानी में 5 मिनट उबालकर निचोड़े हुए)',
      '60 ग्राम कच्चा बासमती या ब्राउन राइस (15 मिनट भिगोया हुआ)',
      '1 प्याज़, 1 टमाटर, ½ कप मटर/बीन्स/गाजर',
      '1 चम्मच घी, जीरा, 1 तेजपत्ता, ½ चम्मच गरम/बिरयानी मसाला, नमक',
    ],
    steps: [
      'Boil soya chunks in salted water for 5 mins, rinse in cold water and squeeze completely dry.',
      'Heat 1 tsp ghee in cooker; temper jeera, bay leaf & sliced onions until translucent.',
      'Toss in vegetables, squeezed soya chunks & spices; roast 2 mins so chunks absorb masala.',
      'Add soaked rice + 1.25 cups water + salt; pressure cook 2 whistles. Pair with cucumber raita!',
    ],
    hindiSteps: [
      'सोया चंक्स को नमक वाले पानी में 5 मिनट उबालें, ठंडे पानी से धोकर पूरा पानी निचोड़ लें।',
      'कुकर में 1 चम्मच घी गरम करें; जीरा, तेजपत्ता और कटा प्याज़ हल्का भूनें।',
      'सब्ज़ियाँ, निचोड़े सोया चंक्स और मसाले डालकर 2 मिनट भूनें ताकि स्वाद अंदर जाए।',
      'भीगे चावल + 1.25 कप पानी + नमक डालकर 2 सीटी लगाएँ। खीरे के रायते के साथ खाएँ!',
    ],
    coachTip: 'Cheapest 30g complete veg protein meal in India (~₹32) — ideal for students & muscle-gain lunches.',
    hindiCoachTip: 'भारत का सबसे किफायती 30g शाकाहारी प्रोटीन मील (~₹32) — छात्रों और मसल गेन लंच के लिए बेहतरीन!',
  },
  {
    id: 'chana-sprouts-chaat',
    title: 'Desi Bhuna Chana & Sprouts Chaat',
    hindiTitle: 'देसी भुना चना और अंकुरित चाट',
    dietType: 'budget_desi',
    mealTag: 'Pre-Workout',
    prepMins: 5,
    servings: '1 hearty bowl',
    hindiServings: '1 बड़ा कटोरा',
    kcal: 255,
    protein_g: 17,
    carbs_g: 41,
    fat_g: 3,
    approxInr: 20,
    oilLimit: 'Zero oil · 100% no-cook',
    hindiOilLimit: 'जीरो तेल · बिना पकाए तैयार',
    image: '/images/foods/sprouts_chaat.jpg',
    ingredients: [
      '40g roasted chana (bhuna chana)',
      '100g steamed moong + kala chana sprouts',
      'Finely chopped onion, tomato, cucumber, green chilli & coriander',
      '½ fresh lemon, ½ tsp chaat masala, kala namak',
    ],
    hindiIngredients: [
      '40 ग्राम भुना चना',
      '100 ग्राम हल्के उबले (स्टीम) मूंग व काले चने के अंकुर',
      'बारीक कटा प्याज़, टमाटर, खीरा, हरी मिर्च और हरा धनिया',
      '½ ताज़ा नींबू, ½ चम्मच चाट मसाला, काला नमक',
    ],
    steps: [
      'Lightly steam sprouts for 3 mins (easier digestion) or use fresh rinsed sprouts.',
      'Toss sprouts, crunchy bhuna chana, onion, tomato & cucumber in a mixing bowl.',
      'Squeeze lemon, dust chaat masala & kala namak, mix well and eat fresh 45 min pre-workout.',
    ],
    hindiSteps: [
      'अंकुरित दालों को 3 मिनट हल्का भाप दें (आसानी से पचता है) या ताज़ा धोकर इस्तेमाल करें।',
      'एक बाउल में अंकुरित चना-मूंग, भुना चना, प्याज़, टमाटर और खीरा मिलाएँ।',
      'नींबू निचोड़ें, चाट मसाला व काला नमक छिड़कें और वर्कआउट से 45 मिनट पहले खाएँ।',
    ],
    coachTip: 'Replaces evening samosa/biscuits effortlessly while delivering 17g protein and high gut-friendly fiber.',
    hindiCoachTip: 'शाम के समोसे और बिस्किट का सबसे बढ़िया विकल्प — 17 ग्राम प्रोटीन और भरपूर फाइबर के साथ!',
  },
  {
    id: 'high-protein-masala-oats',
    title: 'High-Protein Desi Masala Oats',
    hindiTitle: 'हाई-प्रोटीन देसी मसाला ओट्स',
    dietType: 'veg',
    mealTag: 'Breakfast',
    prepMins: 10,
    servings: '1 hot bowl',
    hindiServings: '1 गरम बाउल',
    kcal: 315,
    protein_g: 19,
    carbs_g: 42,
    fat_g: 7,
    approxInr: 30,
    oilLimit: '½ tsp oil',
    hindiOilLimit: '½ छोटा चम्मच तेल',
    image: '/images/foods/masala_oats.jpg',
    ingredients: [
      '50g plain rolled oats (never sugary flavored packets)',
      '30g boiled soya granules OR 50g crumbled paneer',
      '½ cup mixed veggies (peas, carrot, onion, tomato)',
      '½ tsp oil, jeera, haldi, red chilli/pepper, maggi-free homemade garam masala',
    ],
    hindiIngredients: [
      '50 ग्राम सादे रोल्ड ओट्स (पैकेट वाले मसाला ओट्स से बचें)',
      '30 ग्राम उबले सोया ग्रैन्यूल्स या 50 ग्राम मैश पनीर',
      '½ कप मिक्स सब्ज़ियाँ (मटर, गाजर, प्याज़, टमाटर)',
      '½ चम्मच तेल, जीरा, हल्दी, काली मिर्च और घर का गरम मसाला',
    ],
    steps: [
      'Sauté jeera, onion, tomato & mixed veggies in ½ tsp oil for 3 mins.',
      'Add rolled oats, soya granules/paneer, spices and 1.5 cups water.',
      'Simmer 5 mins stirring occasionally until creamy; top with fresh coriander & lemon.',
    ],
    hindiSteps: [
      '½ चम्मच तेल में जीरा, प्याज़, टमाटर और मिक्स सब्ज़ियाँ 3 मिनट भूनें।',
      'रोल्ड ओट्स, सोया ग्रैन्यूल्स या पनीर, मसाले और 1.5 कप पानी मिलाएँ।',
      'धीमी आँच पर 5 मिनट गाढ़ा होने तक पकाएँ; ऊपर से हरा धनिया व नींबू डालकर परोसें।',
    ],
    coachTip: 'Slow-release beta-glucan fiber keeps you full for 4+ hours during fat loss.',
    hindiCoachTip: 'ओट्स का धीमे पचने वाला फाइबर फैट लॉस के दौरान 4+ घंटे तक पेट भरा रखता है।',
  },
  {
    id: 'palak-moong-khichdi',
    title: 'Palak Moong Dal Protein Khichdi',
    hindiTitle: 'पालक मूंग दाल प्रोटीन खिचड़ी',
    dietType: 'veg',
    mealTag: 'Dinner',
    prepMins: 20,
    servings: '1 comfort bowl + dahi',
    hindiServings: '1 बाउल खिचड़ी + दही',
    kcal: 375,
    protein_g: 20,
    carbs_g: 54,
    fat_g: 7,
    approxInr: 35,
    oilLimit: '1 tsp desi ghee tadka',
    hindiOilLimit: '1 चम्मच देसी घी का तड़का',
    image: '/images/foods/dal_khichdi.jpg',
    ingredients: [
      '60g yellow moong dal + 40g rice (higher dal-to-rice ratio!)',
      '1 cup chopped fresh palak (spinach)',
      '1 tsp desi ghee, jeera, 2 cloves garlic, haldi, hing, salt',
      '100g low-fat dahi on the side',
    ],
    hindiIngredients: [
      '60 ग्राम पीली मूंग दाल + 40 ग्राम चावल (दाल ज़्यादा, चावल कम!)',
      '1 कप बारीक कटा ताज़ा पालक',
      '1 चम्मच देसी घी, जीरा, 2 कली लहसुन, हल्दी, हींग, नमक',
      'साथ में 100 ग्राम लो-फैट घर का दही',
    ],
    steps: [
      'Wash moong dal & rice together; pressure cook with palak, haldi, salt & 3 cups water for 3 whistles.',
      'Prepare a 1-tsp desi ghee tadka with jeera, hing & crushed garlic; pour on top.',
      'Serve warm with 100g dahi — light on stomach, rich in iron and clean amino acids.',
    ],
    hindiSteps: [
      'मूंग दाल व चावल धोकर पालक, हल्दी, नमक और 3 कप पानी के साथ कुकर में 3 सीटी पकाएँ।',
      '1 चम्मच देसी घी में जीरा, हींग और कुटे लहसुन का तड़का बनाकर ऊपर से डालें।',
      '100 ग्राम दही के साथ गरम खाएँ — पेट के लिए हल्का और आयरन व प्रोटीन से भरपूर।',
    ],
    coachTip: 'Using 60% dal + 40% rice flips traditional khichdi into a recovery-friendly high-protein dinner.',
    hindiCoachTip: '60% दाल और 40% चावल रखने से साधारण खिचड़ी हाई-प्रोटीन रिकवरी डिनर बन जाती है।',
  },
  {
    id: 'desi-egg-bhurji',
    title: 'Desi High-Protein Egg Bhurji (2W + 3Wh)',
    hindiTitle: 'देसी हाई-प्रोटीन अंडा भुर्जी (2 पूरे + 3 सफेदी)',
    dietType: 'eggetarian',
    mealTag: 'Breakfast',
    prepMins: 10,
    servings: '1 large plate',
    hindiServings: '1 बड़ी प्लेट',
    kcal: 250,
    protein_g: 25,
    carbs_g: 6,
    fat_g: 14,
    approxInr: 38,
    oilLimit: '1 tsp oil / butter',
    hindiOilLimit: '1 छोटा चम्मच तेल या मक्खन',
    image: '/images/foods/egg_bhurji.jpg',
    ingredients: [
      '2 whole eggs + 3 egg whites (whisked with pinch salt & black pepper)',
      '1 small onion, 1 tomato, 1 green chilli, fresh dhaniya',
      '¼ tsp haldi, ¼ tsp pav bhaji or garam masala, 1 tsp oil',
    ],
    hindiIngredients: [
      '2 पूरे अंडे + 3 अंडों का सफेद भाग (नमक व काली मिर्च डालकर फेंटा हुआ)',
      '1 छोटा प्याज़, 1 टमाटर, 1 हरी मिर्च, ताज़ा हरा धनिया',
      '¼ चम्मच हल्दी, ¼ चम्मच गरम या पाव भाजी मसाला, 1 चम्मच तेल',
    ],
    steps: [
      'Heat 1 tsp oil on medium flame; sauté onion & green chilli 2 mins.',
      'Add chopped tomato & spices, cook 2 mins till moisture reduces.',
      'Pour whisked eggs in and scramble softly for 2–3 mins until fluffy (do not overcook).',
      'Garnish with dhaniya; pair with 2 phulkas or 2 multigrain toasts.',
    ],
    hindiSteps: [
      'मध्यम आँच पर 1 चम्मच तेल गरम करें; प्याज़ व हरी मिर्च 2 मिनट भूनें।',
      'टमाटर और मसाले डालकर 2 मिनट पकाएँ जब तक नमी सूख न जाए।',
      'फेंटा हुआ अंडा डालें और 2–3 मिनट हल्के हाथ से चलाकर नरम भुर्जी बनाएँ (ज़्यादा न सुखाएँ)।',
      'हरा धनिया डालें और 2 फुल्का रोटी या मल्टीग्रेन टोस्ट के साथ खाएँ।',
    ],
    coachTip: '2 whole + 3 whites gives all the yolk micronutrients while doubling protein per calorie.',
    hindiCoachTip: '2 पूरे अंडे + 3 सफेदी से ज़रूरी विटामिन भी मिलते हैं और कम कैलोरी में दोगुना प्रोटीन मिलता है।',
  },
  {
    id: 'tandoori-tawa-chicken',
    title: 'Tandoori Tawa Chicken Breast',
    hindiTitle: 'तंदूरी तवा चिकन ब्रेस्ट',
    dietType: 'non_veg',
    mealTag: 'Dinner',
    prepMins: 18,
    servings: '150g cooked (200g raw)',
    hindiServings: '150 ग्राम पका हुआ (200 ग्राम कच्चा)',
    kcal: 255,
    protein_g: 43,
    carbs_g: 4,
    fat_g: 6,
    approxInr: 70,
    oilLimit: '1 tsp oil brushed on tawa',
    hindiOilLimit: 'तवे पर 1 छोटा चम्मच तेल',
    image: '/images/foods/tandoori_chicken.jpg',
    ingredients: [
      '200g boneless skinless chicken breast (sliced thin / scored)',
      '2 tbsp thick curd (dahi), 1 tsp ginger-garlic paste, ½ lemon',
      '½ tsp Kashmiri red chilli, ¼ tsp haldi, ½ tsp tandoori/garam masala, kasuri methi, salt',
      '1 tsp oil for non-stick / cast-iron tawa',
    ],
    hindiIngredients: [
      '200 ग्राम बोनलेस चिकन ब्रेस्ट (पतले स्लाइस या कट लगे हुए)',
      '2 बड़े चम्मच गाढ़ा दही, 1 चम्मच अदरक-लहसुन पेस्ट, ½ नींबू',
      '½ चम्मच कश्मीरी लाल मिर्च, ¼ चम्मच हल्दी, ½ चम्मच तंदूरी/गरम मसाला, कसूरी मेथी, नमक',
      'नॉन-स्टिक या लोहे के तवे के लिए 1 छोटा चम्मच तेल',
    ],
    steps: [
      'Mix dahi, spices, ginger-garlic paste & lemon; marinate chicken strips 20 mins (or overnight in fridge).',
      'Brush 1 tsp oil on hot tawa; sear chicken 4 mins per side covered so it stays juicy inside.',
      'Uncover last 2 mins on high heat for smoky tandoori char; serve with green mint chutney & onion rings.',
    ],
    hindiSteps: [
      'दही, मसाले, अदरक-लहसुन पेस्ट और नींबू मिलाकर चिकन को 20 मिनट (या रात भर फ्रिज में) मैरिनेट करें।',
      'गरम तवे पर 1 चम्मच तेल लगाएँ; चिकन को ढककर दोनों तरफ 4-4 मिनट पकाएँ ताकि अंदर से जूसी रहे।',
      'आखिरी 2 मिनट तेज़ आँच पर खुला सेकें ताकि तंदूरी स्वाद आए; हरी चटनी व प्याज़ के साथ परोसें।',
    ],
    coachTip: 'Marinate 600g on Sunday night — cooks fresh on tawa in 8 mins flat for 3 straight days!',
    hindiCoachTip: 'रविवार रात 600 ग्राम मैरिनेट करके फ्रिज में रख लें — अगले 3 दिन रोज़ सिर्फ 8 मिनट में ताज़ा तैयार!',
  },
  {
    id: 'masala-tawa-fish-tikka',
    title: 'Masala Tawa Fish Tikka (Rohu / Basa)',
    hindiTitle: 'मसाला तवा फिश टिक्का (रोहू / बासा)',
    dietType: 'non_veg',
    mealTag: 'Dinner',
    prepMins: 18,
    servings: '150g fillet',
    hindiServings: '150 ग्राम फिले',
    kcal: 245,
    protein_g: 35,
    carbs_g: 3,
    fat_g: 9,
    approxInr: 85,
    oilLimit: '1 tsp mustard oil',
    hindiOilLimit: '1 छोटा चम्मच सरसों का तेल',
    image: '/images/foods/fish_tikka.jpg',
    ingredients: [
      '180g boneless fish fillet (Rohu / Basa / Surmai)',
      '1 tsp mustard oil, ½ tsp ajwain, ½ tsp ginger-garlic paste, ½ lemon',
      '¼ tsp haldi, ½ tsp red chilli, ½ tsp dhaniya powder, salt',
    ],
    hindiIngredients: [
      '180 ग्राम बोनलेस मछली फिले (रोहू / बासा / सुरमई)',
      '1 छोटा चम्मच सरसों का तेल, ½ चम्मच अजवाइन, ½ चम्मच अदरक-लहसुन पेस्ट, ½ नींबू',
      '¼ चम्मच हल्दी, ½ चम्मच लाल मिर्च, ½ चम्मच धनिया पाउडर, नमक',
    ],
    steps: [
      'Pat fish dry, rub with mustard oil, ajwain, lemon, ginger-garlic & spices; rest 15 mins.',
      'Pan-sear on hot non-stick tawa 3–4 mins per side until crisp outside and flaky inside.',
      'Serve with sautéed veggies or kachumber salad for an omega-3 rich dinner.',
    ],
    hindiSteps: [
      'मछली को सुखाकर सरसों का तेल, अजवाइन, नींबू, अदरक-लहसुन और मसाले लगाकर 15 मिनट रखें।',
      'गरम नॉन-स्टिक तवे पर दोनों ओर 3–4 मिनट सेकें जब तक बाहर से कुरकुरी न हो जाए।',
      'हल्की भुनी सब्ज़ियों या कचूमर सलाद के साथ ओमेगा-3 से भरपूर डिनर के रूप में खाएँ।',
    ],
    coachTip: 'Rich in natural omega-3 fatty acids that reduce gym joint soreness and improve sleep quality.',
    hindiCoachTip: 'प्राकृतिक ओमेगा-3 से भरपूर — जोड़ों के दर्द को कम करता है और गहरी नींद में मदद करता है।',
  },
]

/* ---------- Walking, Daily Steps & Cardio Activity Protocols ---------- */

export interface WalkingPlan {
  id: string
  title: string
  hindiTitle: string
  level: 'beginner' | 'intermediate' | 'advanced'
  goal: string
  hindiGoal?: string
  dailySteps: number
  durationMins: number
  paceKmh: number
  inclinePct: number
  bestTime: string
  hindiBestTime?: string
  schedule: string[]
  hindiSchedule?: string[]
  coachTips: string[]
  hindiCoachTips?: string[]
  image: string
}

export function stepsToKm(steps: number): number {
  if (!Number.isFinite(steps) || steps <= 0) return 0
  return Math.round(steps * 0.00076 * 10) / 10
}

/**
 * Estimates kcal burned for walking steps adjusted by bodyweight & treadmill incline.
 * Baseline: ~40 kcal per 1,000 steps at 70 kg on flat ground; +6.5% per 1% incline.
 */
export function estimateWalkingBurnKcal(steps: number, weightKg = 70, inclinePct = 0): number {
  if (!Number.isFinite(steps) || steps <= 0) return 0
  const safeWeight = Math.max(40, Math.min(180, weightKg || 70))
  const safeIncline = Math.max(0, Math.min(20, inclinePct || 0))
  const kcal = steps * 0.04 * (safeWeight / 70) * (1 + safeIncline * 0.065)
  return Math.round(kcal)
}

export const WALKING_PLANS: WalkingPlan[] = [
  {
    id: 'beginner-7k-fatloss',
    title: 'Beginner 7,000 Steps Daily Fat-Loss Walk',
    hindiTitle: 'शुरुआती 7,000 कदम डेली फैट-लॉस वॉक',
    level: 'beginner',
    goal: 'Fat Loss & Stamina',
    hindiGoal: 'फैट लॉस व स्टैमिना',
    dailySteps: 7000,
    durationMins: 45,
    paceKmh: 4.8,
    inclinePct: 0,
    bestTime: 'Morning 6:30 AM OR Evening 6:30 PM',
    hindiBestTime: 'सुबह 6:30 बजे या शाम 6:30 बजे',
    schedule: [
      'Morning: 25 min steady walk (~3,000 steps) at comfortable pace',
      'After Lunch: 10 min light walk (~1,200 steps) around home/office',
      'After Dinner: 15 min relaxed walk (~1,800 steps) + daily routine (~1,000 steps)',
    ],
    hindiSchedule: [
      'सुबह: आरामदायक गति से 25 मिनट लगातार वॉक (~3,000 कदम)',
      'दोपहर के भोजन के बाद: घर या ऑफिस में 10 मिनट हल्की वॉक (~1,200 कदम)',
      'रात के भोजन के बाद: 15 मिनट आराम से वॉक (~1,800 कदम) + दिनभर की चहलकदमी (~1,000 कदम)',
    ],
    coachTips: [
      'Wear cushioned walking shoes and start with a 3-minute easy warm-up.',
      'Consistency beats speed — complete 6 days/week before increasing steps.',
      'Track steps on your phone health app or smartwatch and log daily in club tracker.',
    ],
    hindiCoachTips: [
      'आरामदायक वॉकिंग शूज़ पहनें और पहले 3 मिनट धीमी चाल से वॉर्म-अप करें।',
      'स्पीड से ज़्यादा नियमितता ज़रूरी है — कदम बढ़ाने से पहले हफ्ते में 6 दिन पूरा करें।',
      'फोन या स्मार्टवॉच में रोज़ाना कदम गिनें और क्लब ट्रैकर में दर्ज करें।',
    ],
    image: '/images/cardio.jpg',
  },
  {
    id: 'desi-10k-postmeal',
    title: '10,000 Steps + Triple Post-Meal Desi Walk',
    hindiTitle: '10,000 कदम + भोजन के बाद 10-मिनट देसी वॉक',
    level: 'intermediate',
    goal: 'Belly Fat & Sugar Control',
    hindiGoal: 'पेट की चर्बी व शुगर कंट्रोल',
    dailySteps: 10000,
    durationMins: 65,
    paceKmh: 5.2,
    inclinePct: 0,
    bestTime: 'Morning + 10 mins after Breakfast, Lunch & Dinner',
    hindiBestTime: 'सुबह + नाश्ते, लंच और डिनर के बाद 10-10 मिनट',
    schedule: [
      'Morning Brisk Walk: 30 min (~3,800 steps) at 5.2–5.5 km/h',
      'Post-Breakfast Walk: 10 min (~1,100 steps) — wakes up metabolism',
      'Post-Lunch Walk: 10 min (~1,100 steps) — prevents afternoon sleepiness',
      'Post-Dinner Walk: 15 min (~1,800 steps) + regular daily movement (~2,200 steps)',
    ],
    hindiSchedule: [
      'सुबह की तेज़ वॉक: 5.2–5.5 km/h पर 30 मिनट (~3,800 कदम)',
      'नाश्ते के बाद: 10 मिनट वॉक (~1,100 कदम) — मेटाबॉलिज़्म सक्रिय रहता है',
      'लंच के बाद: 10 मिनट वॉक (~1,100 कदम) — दोपहर की सुस्ती दूर होती है',
      'डिनर के बाद: 15 मिनट वॉक (~1,800 कदम) + दिनभर के कदम (~2,200 कदम)',
    ],
    coachTips: [
      'Walking 10 mins after Indian roti/rice meals improves digestion & lowers blood sugar spikes.',
      'Pair with 3.5L water and calorie-deficit Indian diet for 0.5–0.7 kg weekly fat loss.',
    ],
    hindiCoachTips: [
      'रोटी या चावल खाने के 10 मिनट बाद टहलने से पाचन सुधरता है और ब्लड शुगर कंट्रोल रहता है।',
      'रोज़ 3.5 लीटर पानी और कैलोरी-डेफिसिट डाइट के साथ हफ्ते में 0.5–0.7 किलो फैट कम होगा।',
    ],
    image: '/images/cardio.jpg',
  },
  {
    id: 'treadmill-12-3-30',
    title: '12-3-30 Incline Treadmill Fat Burner',
    hindiTitle: '12-3-30 इन्क्लाइन ट्रेडमिल फैट बर्नर',
    level: 'intermediate',
    goal: 'High-Burn Low-Impact Cardio',
    hindiGoal: 'हाई-बर्न लो-इम्पैक्ट कार्डियो',
    dailySteps: 4200,
    durationMins: 30,
    paceKmh: 4.8,
    inclinePct: 12,
    bestTime: 'Post-Weight Training OR Dedicated Cardio Session',
    hindiBestTime: 'वेट ट्रेनिंग के बाद या अलग कार्डियो सेशन में',
    schedule: [
      'Min 0–3: Warm-up at 3% incline · 4.2 km/h',
      'Min 3–27: Main Block — 12% incline · 4.8 km/h (3.0 mph) hands-free!',
      'Min 27–30: Cool-down at 1% incline · 3.8 km/h + calf stretch',
    ],
    hindiSchedule: [
      'मिनट 0–3: 3% इन्क्लाइन और 4.2 km/h पर वॉर्म-अप',
      'मिनट 3–27: मुख्य ब्लॉक — 12% इन्क्लाइन · 4.8 km/h बिना हैंडल पकड़े!',
      'मिनट 27–30: 1% इन्क्लाइन · 3.8 km/h पर कूल-डाउन + काफ स्ट्रेच',
    ],
    coachTips: [
      'NEVER hold the treadmill handrails — holding cuts calorie burn by ~30% and hurts posture.',
      'Beginners can start at 6–8% incline for week 1 and build up to 12% safely.',
      'Burns nearly double the calories of flat walking with zero knee pounding.',
    ],
    hindiCoachTips: [
      'ट्रेडमिल के हैंडल बिल्कुल न पकड़ें — पकड़ने से कैलोरी बर्न 30% कम हो जाता है और पोस्चर बिगड़ता है।',
      'शुरुआती लोग पहले हफ्ते 6–8% इन्क्लाइन से शुरू करें और धीरे-धीरे 12% तक लाएँ।',
      'घुटनों पर झटका दिए बिना सामान्य वॉक से लगभग दोगुनी कैलोरी बर्न करता है।',
    ],
    image: '/images/cardio.jpg',
  },
  {
    id: 'morning-zone2-brisk',
    title: '45-Min Morning Zone-2 Brisk Park Walk',
    hindiTitle: '45-मिनट मॉर्निंग ज़ोन-2 ब्रिस्क पार्क वॉक',
    level: 'beginner',
    goal: 'Heart Health & Stress Relief',
    hindiGoal: 'दिल की सेहत व तनाव से राहत',
    dailySteps: 6000,
    durationMins: 45,
    paceKmh: 5.6,
    inclinePct: 0,
    bestTime: 'Early Morning 6:00 AM (Fresh Sunlight)',
    hindiBestTime: 'सुबह 6:00 बजे (ताज़ी धूप में)',
    schedule: [
      'Min 0–5: Easy warm-up stride + arm circles',
      'Min 5–40: Brisk continuous walk (5.5–5.8 km/h) — arms bent 90° pumping smoothly',
      'Min 40–45: Slow cool-down walk + deep nasal breathing',
    ],
    hindiSchedule: [
      'मिनट 0–5: धीमी चाल से वॉर्म-अप और हाथों का रोटेशन',
      'मिनट 5–40: लगातार तेज़ चाल (5.5–5.8 km/h) — कोहनियाँ 90° मोड़कर चलाएँ',
      'मिनट 40–45: धीमी चाल से कूल-डाउन + गहरी सांस लें',
    ],
    coachTips: [
      'Morning sunlight within 1 hour of waking boosts sleep quality and mood all day.',
      'Drink 1 glass warm water before heading out; keep phone on silent or play podcast.',
    ],
    hindiCoachTips: [
      'उठने के 1 घंटे के भीतर सुबह की धूप लेने से रात की नींद और दिनभर का मूड बेहतर होता है।',
      'निकलने से पहले 1 गिलास गुनगुना पानी पिएँ और फोन साइलेंट रखें।',
    ],
    image: '/images/cardio.jpg',
  },
  {
    id: 'shred-12k-transformation',
    title: '12,000 Steps Transformation Shred Protocol',
    hindiTitle: '12,000 कदम ट्रांसफॉर्मेशन श्रेड प्रोटोकॉल',
    level: 'advanced',
    goal: 'Rapid Fat Shred + Muscle Retention',
    hindiGoal: 'तेज़ फैट श्रेड + मसल सुरक्षा',
    dailySteps: 12000,
    durationMins: 80,
    paceKmh: 5.5,
    inclinePct: 2,
    bestTime: 'Split AM (40 min) + PM Post-Workout / Dinner (40 min)',
    hindiBestTime: 'सुबह 40 मिनट + शाम वर्कआउट या डिनर के बाद 40 मिनट',
    schedule: [
      'Morning Fasted Walk: 35 min brisk (~4,500 steps) + black coffee',
      'Gym Post-Workout Finisher: 15 min treadmill at 6% incline (~1,800 steps)',
      'Post-Dinner Walk: 20 min (~2,400 steps) + active daytime errands (~3,300 steps)',
    ],
    hindiSchedule: [
      'सुबह खाली पेट वॉक: 35 मिनट तेज़ चाल (~4,500 कदम) + ब्लैक कॉफी',
      'जिम वर्कआउट के बाद: 6% इन्क्लाइन पर 15 मिनट ट्रेडमिल (~1,800 कदम)',
      'डिनर के बाद: 20 मिनट वॉक (~2,400 कदम) + दिनभर के काम (~3,300 कदम)',
    ],
    coachTips: [
      'High NEAT (walking) shreds fat without draining CNS recovery needed for heavy squats & bench.',
      'Keep protein at 1.8–2.0g/kg bodyweight and electrolytes topped up on hot Indian days.',
    ],
    hindiCoachTips: [
      'अधिक वॉकिंग (NEAT) से बिना भारी थकान के तेज़ी से चर्बी घटती है और हैवी लिफ्टिंग की ताकत बनी रहती है।',
      'गर्मी में प्रोटीन 1.8–2.0g प्रति किलो वजन और नींबू-नमक इलेक्ट्रोलाइट ज़रूर लें।',
    ],
    image: '/images/cardio.jpg',
  },
  {
    id: 'active-recovery-walk',
    title: 'Rest-Day Active Recovery & Mobility Walk',
    hindiTitle: 'रेस्ट-डे एक्टिव रिकवरी और मोबिलिटी वॉक',
    level: 'beginner',
    goal: 'Recovery & Soreness Relief',
    hindiGoal: 'रिकवरी व मांसपेशियों के दर्द में राहत',
    dailySteps: 5500,
    durationMins: 35,
    paceKmh: 4.2,
    inclinePct: 0,
    bestTime: 'Anytime on Rest Days (Wed / Sun)',
    hindiBestTime: 'रेस्ट डे पर किसी भी समय (बुधवार / रविवार)',
    schedule: [
      '30–35 min relaxed walk (~4,000–5,500 steps) — zero pressure on pace',
      'Finish with 8 mins hip flexor stretch, hamstring stretch & thoracic twists',
    ],
    hindiSchedule: [
      '30–35 मिनट आराम से टहलें (~4,000–5,500 कदम) — गति का कोई दबाव नहीं',
      'अंत में 8 मिनट हिप, हैमस्ट्रिंग और कमर की हल्की स्ट्रेचिंग करें',
    ],
    coachTips: [
      'Light blood flow clears lactic acid & reduces leg-day DOMS faster than sitting all day.',
    ],
    hindiCoachTips: [
      'हल्की वॉक से रक्त संचार बढ़ता है और लेग-डे के बाद होने वाला दर्द जल्दी ठीक होता है।',
    ],
    image: '/images/cardio.jpg',
  },
]
