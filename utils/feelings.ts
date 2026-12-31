// ─────────────────────────────────────────────────────────────────────────────
// Feeling → Pranayama mapping & wellness profile archetypes
// Clinical evidence-based weights from RCTs and systematic reviews
// ─────────────────────────────────────────────────────────────────────────────

export type Feeling =
  | 'anxious'
  | 'overwhelmed'
  | 'angry'
  | 'stressed'
  | 'low_energy'
  | 'cant_sleep'
  | 'hard_to_focus'
  | 'feeling_low';

export type Severity = 'occasionally' | 'often' | 'always';

export type ProfileType =
  | 'calm_seeker'
  | 'energy_awakener'
  | 'focused_mind'
  | 'peaceful_sleeper'
  | 'balanced_spirit';

export interface FeelingOption {
  id: Feeling;
  label: string;
  emoji: string;
  description: string;
}

export const FEELING_OPTIONS: FeelingOption[] = [
  { id: 'anxious',        label: 'Anxious',        emoji: '🌊', description: 'Racing thoughts, worry, restlessness' },
  { id: 'overwhelmed',    label: 'Overwhelmed',    emoji: '🌀', description: 'Too much on your plate, can\'t cope' },
  { id: 'angry',          label: 'Angry',          emoji: '🔥', description: 'Irritable, frustrated, short-tempered' },
  { id: 'stressed',       label: 'Stressed',       emoji: '⚡', description: 'Tension, burnout, pressure' },
  { id: 'low_energy',     label: 'Low Energy',     emoji: '🔋', description: 'Tired, sluggish, unmotivated' },
  { id: 'cant_sleep',     label: 'Can\'t Sleep',   emoji: '🌙', description: 'Insomnia, restless nights' },
  { id: 'hard_to_focus',  label: 'Hard to Focus',  emoji: '🎯', description: 'Scattered, distracted, foggy' },
  { id: 'feeling_low',    label: 'Feeling Low',    emoji: '🌧️', description: 'Sad, unmotivated, withdrawn' },
];

// ─────────────────────────────────────────────────────────────────────────────
// Pranayama weights per feeling (6 pranayamas, sum = 1.0)
//
// Clinical basis:
// - Anulom Vilom (Nadi Shodhana): parasympathetic activation, cortisol ↓30%
// - Bhramari: vagus nerve stimulation via humming, cortisol ↓17.9%, sleep ↑
// - Ujjayi: slow oceanic breath, anxiety ↓, focus ↑, HRV ↑
// - Sheetali: cooling breath, pitta reduction, anger/heat ↓, BP safe
// - Kapalabhati: sympathetic activation, alertness ↑, gamma brainwaves ↑
// - Bhastrika: full bellows, energy ↑, depression ↓, serotonin pathways
// ─────────────────────────────────────────────────────────────────────────────

export type PranayamaId = 'anulom' | 'kapalabhati' | 'bhastrika' | 'bhramari' | 'sheetali' | 'ujjayi';
type PranayamaWeights = Record<PranayamaId, number>;

const FEELING_WEIGHTS: Record<Feeling, PranayamaWeights> = {
  //                       anulom  kapal  bhast  bhram  sheet  ujjai
  anxious:       { anulom: 0.30, kapalabhati: 0.00, bhastrika: 0.05, bhramari: 0.35, sheetali: 0.10, ujjayi: 0.20 },
  overwhelmed:   { anulom: 0.30, kapalabhati: 0.05, bhastrika: 0.05, bhramari: 0.25, sheetali: 0.15, ujjayi: 0.20 },
  angry:         { anulom: 0.20, kapalabhati: 0.05, bhastrika: 0.10, bhramari: 0.15, sheetali: 0.35, ujjayi: 0.15 },
  stressed:      { anulom: 0.25, kapalabhati: 0.05, bhastrika: 0.10, bhramari: 0.25, sheetali: 0.10, ujjayi: 0.25 },
  low_energy:    { anulom: 0.10, kapalabhati: 0.35, bhastrika: 0.30, bhramari: 0.05, sheetali: 0.00, ujjayi: 0.20 },
  cant_sleep:    { anulom: 0.25, kapalabhati: 0.00, bhastrika: 0.00, bhramari: 0.40, sheetali: 0.15, ujjayi: 0.20 },
  hard_to_focus: { anulom: 0.20, kapalabhati: 0.30, bhastrika: 0.10, bhramari: 0.10, sheetali: 0.05, ujjayi: 0.25 },
  feeling_low:   { anulom: 0.10, kapalabhati: 0.30, bhastrika: 0.25, bhramari: 0.10, sheetali: 0.05, ujjayi: 0.20 },
};

const SEVERITY_MULTIPLIER: Record<Severity, number> = {
  occasionally: 0.6,
  often: 0.8,
  always: 1.0,
};

// ─────────────────────────────────────────────────────────────────────────────
// Compute blended weights from user's feelings + severities
// ─────────────────────────────────────────────────────────────────────────────

const ALL_PRANAYAMA_IDS: PranayamaId[] = ['anulom', 'kapalabhati', 'bhastrika', 'bhramari', 'sheetali', 'ujjayi'];

export function computePranayamaWeights(
  feelings: Feeling[],
  severities: Partial<Record<Feeling, Severity>>,
): PranayamaWeights {
  const result: PranayamaWeights = { anulom: 0, kapalabhati: 0, bhastrika: 0, bhramari: 0, sheetali: 0, ujjayi: 0 };
  let totalWeight = 0;

  for (const f of feelings) {
    const sev = severities[f] ?? 'often';
    const mult = SEVERITY_MULTIPLIER[sev];
    const w = FEELING_WEIGHTS[f];
    for (const id of ALL_PRANAYAMA_IDS) {
      result[id] += w[id] * mult;
    }
    totalWeight += mult;
  }

  if (totalWeight > 0) {
    for (const id of ALL_PRANAYAMA_IDS) {
      result[id] /= totalWeight;
    }
  }

  return result;
}

// ─────────────────────────────────────────────────────────────────────────────
// Wellness profile archetype
// ─────────────────────────────────────────────────────────────────────────────

export interface WellnessProfile {
  type: ProfileType;
  title: string;
  subtitle: string;
  calm: number;    // 0-100 baseline
  energy: number;
  focus: number;
}

const PROFILE_MAP: Record<ProfileType, Omit<WellnessProfile, 'calm' | 'energy' | 'focus'>> = {
  calm_seeker:      { type: 'calm_seeker',      title: 'The Calm Seeker',      subtitle: 'Your breath will become your anchor' },
  energy_awakener:  { type: 'energy_awakener',  title: 'The Energy Awakener',  subtitle: 'Your vitality is about to surge' },
  focused_mind:     { type: 'focused_mind',     title: 'The Focused Mind',     subtitle: 'Clarity is just a few breaths away' },
  peaceful_sleeper: { type: 'peaceful_sleeper', title: 'The Peaceful Sleeper', subtitle: 'Deep rest begins with deep breath' },
  balanced_spirit:  { type: 'balanced_spirit',  title: 'The Balanced Spirit',  subtitle: 'Harmony through the power of breath' },
};

export function deriveProfile(feelings: Feeling[], severities: Partial<Record<Feeling, Severity>>): WellnessProfile {
  const calmFeelings: Feeling[] = ['anxious', 'overwhelmed', 'stressed'];
  const energyFeelings: Feeling[] = ['low_energy', 'feeling_low'];
  const focusFeelings: Feeling[] = ['hard_to_focus'];
  const sleepFeelings: Feeling[] = ['cant_sleep'];

  let calmScore = 0, energyScore = 0, focusScore = 0, sleepScore = 0;
  for (const f of feelings) {
    const sev = SEVERITY_MULTIPLIER[severities[f] ?? 'often'];
    if (calmFeelings.includes(f)) calmScore += sev;
    if (energyFeelings.includes(f)) energyScore += sev;
    if (focusFeelings.includes(f)) focusScore += sev;
    if (sleepFeelings.includes(f)) sleepScore += sev;
  }

  let profileType: ProfileType = 'balanced_spirit';
  const max = Math.max(calmScore, energyScore, focusScore, sleepScore);
  if (max === 0) profileType = 'balanced_spirit';
  else if (calmScore === max) profileType = 'calm_seeker';
  else if (energyScore === max) profileType = 'energy_awakener';
  else if (focusScore === max) profileType = 'focused_mind';
  else if (sleepScore === max) profileType = 'peaceful_sleeper';

  const hasCalm = feelings.some(f => calmFeelings.includes(f));
  const hasEnergy = feelings.some(f => energyFeelings.includes(f));
  const hasFocus = feelings.some(f => focusFeelings.includes(f));

  return {
    ...PROFILE_MAP[profileType],
    calm: hasCalm ? 30 : 65,
    energy: hasEnergy ? 25 : 60,
    focus: hasFocus ? 35 : 60,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Health condition safety filters
// Based on clinical contraindication data:
// - Kapalabhati & fast Bhastrika: contraindicated for hypertension, pregnancy,
//   heart disease, hernia, epilepsy
// - Sheetali, Bhramari, Ujjayi, Anulom Vilom: safe for all conditions
// ─────────────────────────────────────────────────────────────────────────────

export type HealthCondition = 'high_bp' | 'pregnancy' | 'respiratory' | 'heart' | 'none';

export const HEALTH_OPTIONS: { id: HealthCondition; label: string }[] = [
  { id: 'none',        label: 'None of these' },
  { id: 'high_bp',     label: 'High blood pressure' },
  { id: 'pregnancy',   label: 'Pregnancy' },
  { id: 'respiratory', label: 'Asthma / Respiratory' },
  { id: 'heart',       label: 'Heart condition' },
];

export function safePranayamas(conditions: HealthCondition[]): PranayamaId[] {
  if (conditions.includes('none') || conditions.length === 0) {
    return ALL_PRANAYAMA_IDS;
  }
  const unsafe = new Set<PranayamaId>();
  if (conditions.includes('high_bp') || conditions.includes('pregnancy')) {
    unsafe.add('kapalabhati');
    unsafe.add('bhastrika');
  }
  if (conditions.includes('heart')) {
    unsafe.add('bhastrika');
    unsafe.add('kapalabhati');
  }
  // Anulom Vilom, Bhramari, Sheetali, Ujjayi are always safe
  return ALL_PRANAYAMA_IDS.filter(p => !unsafe.has(p));
}

// ─────────────────────────────────────────────────────────────────────────────
// Wellness goals — skin, digestion, diet & body-focused intentions
//
// IMPORTANT FRAMING: these are TRADITIONAL yogic associations, not medical
// claims. Pranayama is not a treatment for acne, digestive disease, or any
// clinical condition. Copy shown to the user must stay hedged ("traditionally
// practiced for", "may support") and always defer to a clinician for
// persistent symptoms. See GOAL_DISCLAIMER below — show it wherever goals
// or their outcomes are displayed.
//
// Traditional basis (Hatha Yoga Pradipika, Gheranda Samhita) + general
// mechanisms that ARE evidence-supported (stress reduction, parasympathetic
// activation, sleep quality) which plausibly mediate skin/gut effects via the
// stress axis — but the effect on any specific condition is not established.
// ─────────────────────────────────────────────────────────────────────────────

export type WellnessGoal =
  | 'skin_glow'
  | 'digestion'
  | 'mindful_eating'
  | 'weight_balance'
  | 'detox_breath'
  | 'immunity';

export interface WellnessGoalOption {
  id: WellnessGoal;
  label: string;
  emoji: string;
  description: string;
  /** Hedged, non-clinical phrasing safe to display to users */
  traditionalNote: string;
}

export const GOAL_DISCLAIMER =
  'These reflect traditional yogic practice, not medical treatment. ' +
  'Pranayama may support overall wellbeing, but it is not a cure for any condition. ' +
  'Please see a doctor for persistent skin, digestive, or other health concerns.';

export const WELLNESS_GOAL_OPTIONS: WellnessGoalOption[] = [
  {
    id: 'skin_glow',
    label: 'Skin & Glow',
    emoji: '✨',
    description: 'Clearer, calmer-looking skin',
    traditionalNote:
      'Traditionally, cooling and balancing breath is practised for a calm complexion. ' +
      'Modern evidence supports breathwork for stress, which can influence skin — but it is not an acne treatment.',
  },
  {
    id: 'digestion',
    label: 'Digestion & Gut',
    emoji: '🌿',
    description: 'Comfort after meals, less bloating',
    traditionalNote:
      'Abdominal breathing is traditionally practised to kindle "agni" (digestive fire). ' +
      'Slow breathing can ease stress-related gut discomfort; it does not treat digestive disease.',
  },
  {
    id: 'mindful_eating',
    label: 'Mindful Eating',
    emoji: '🍵',
    description: 'Pause before you eat, notice fullness',
    traditionalNote:
      'A few slow breaths before eating is a traditional way to settle the body and eat with awareness.',
  },
  {
    id: 'weight_balance',
    label: 'Body Balance',
    emoji: '⚖️',
    description: 'Support an active, steady routine',
    traditionalNote:
      'Energising breath is traditionally paired with an active lifestyle. ' +
      'It supports consistency, not weight loss on its own.',
  },
  {
    id: 'detox_breath',
    label: 'Cleansing Breath',
    emoji: '💨',
    description: 'Feel refreshed and clear',
    traditionalNote:
      'Kapalabhati is classically described as a cleansing kriya. ' +
      'The body detoxifies via the liver and kidneys — this is about feeling refreshed, not detoxification.',
  },
  {
    id: 'immunity',
    label: 'Everyday Resilience',
    emoji: '🛡️',
    description: 'Steadier energy, fewer run-down days',
    traditionalNote:
      'Regular practice is traditionally linked to resilience. ' +
      'Evidence supports breathwork for stress and sleep, which matter for overall health.',
  },
];

/**
 * Pranayama weights per wellness goal.
 * Mirrors FEELING_WEIGHTS so goals blend into the same scoring model.
 */
const GOAL_WEIGHTS: Record<WellnessGoal, PranayamaWeights> = {
  //                         anulom  kapal  bhast  bhram  sheet  ujjai
  skin_glow:      { anulom: 0.25, kapalabhati: 0.15, bhastrika: 0.05, bhramari: 0.15, sheetali: 0.30, ujjayi: 0.10 },
  digestion:      { anulom: 0.20, kapalabhati: 0.35, bhastrika: 0.15, bhramari: 0.05, sheetali: 0.15, ujjayi: 0.10 },
  mindful_eating: { anulom: 0.30, kapalabhati: 0.05, bhastrika: 0.00, bhramari: 0.20, sheetali: 0.15, ujjayi: 0.30 },
  weight_balance: { anulom: 0.15, kapalabhati: 0.30, bhastrika: 0.30, bhramari: 0.05, sheetali: 0.05, ujjayi: 0.15 },
  detox_breath:   { anulom: 0.20, kapalabhati: 0.40, bhastrika: 0.25, bhramari: 0.05, sheetali: 0.05, ujjayi: 0.05 },
  immunity:       { anulom: 0.30, kapalabhati: 0.20, bhastrika: 0.15, bhramari: 0.15, sheetali: 0.05, ujjayi: 0.15 },
};

/**
 * Blend feelings and wellness goals into one set of pranayama weights.
 * Feelings stay dominant (they carry clinical evidence); goals nudge the plan.
 */
export function computeCombinedWeights(
  feelings: Feeling[],
  severities: Partial<Record<Feeling, Severity>>,
  goals: WellnessGoal[] = [],
  goalInfluence = 0.35,
): PranayamaWeights {
  const feelingWeights = computePranayamaWeights(feelings, severities);
  if (goals.length === 0) return feelingWeights;

  const goalWeights: PranayamaWeights = {
    anulom: 0, kapalabhati: 0, bhastrika: 0, bhramari: 0, sheetali: 0, ujjayi: 0,
  };
  for (const g of goals) {
    const w = GOAL_WEIGHTS[g];
    for (const id of ALL_PRANAYAMA_IDS) goalWeights[id] += w[id];
  }
  for (const id of ALL_PRANAYAMA_IDS) goalWeights[id] /= goals.length;

  // If the user picked no feelings, goals carry the whole plan.
  const blend = feelings.length === 0 ? 1 : goalInfluence;
  const result: PranayamaWeights = {
    anulom: 0, kapalabhati: 0, bhastrika: 0, bhramari: 0, sheetali: 0, ujjayi: 0,
  };
  for (const id of ALL_PRANAYAMA_IDS) {
    result[id] = feelingWeights[id] * (1 - blend) + goalWeights[id] * blend;
  }
  return result;
}

/** Hedged note for a goal, safe to render directly. */
export function goalNote(goal: WellnessGoal): string {
  return WELLNESS_GOAL_OPTIONS.find(g => g.id === goal)?.traditionalNote ?? '';
}
