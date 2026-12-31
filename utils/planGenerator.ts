// ─────────────────────────────────────────────────────────────────────────────
// 30-Day Pranayama Plan Generator
// Evidence-based dosage from RCTs and systematic reviews
// ─────────────────────────────────────────────────────────────────────────────

import type { UserProfile, PranayamaPlan, PlanDay, PlanExercise } from './planStorage';
import { computeCombinedWeights, safePranayamas, type PranayamaId } from './feelings';

const NAMES: Record<PranayamaId, string> = {
  anulom: 'Anulom Vilom',
  kapalabhati: 'Kapalabhati',
  bhastrika: 'Bhastrika',
  bhramari: 'Bhramari',
  sheetali: 'Sheetali',
  ujjayi: 'Ujjayi',
};

// Clinical dosage: minutes per round for each pranayama
// Based on standard practice protocols from yoga therapy literature
const MINS_PER_ROUND: Record<PranayamaId, number> = {
  anulom: 1.5,       // ~90s per round (inhale + hold + exhale both sides)
  kapalabhati: 1.2,   // ~72s per set (30 pumps + hold + rest)
  bhastrika: 1.0,     // ~60s per round (10 breaths + rest)
  bhramari: 1.0,      // ~60s per round (deep inhale + extended hum)
  sheetali: 0.8,      // ~48s per round (inhale through tongue + exhale)
  ujjayi: 1.2,        // ~72s per round (slow oceanic breath with holds)
};

// ─────────────────────────────────────────────────────────────────────────────
// Starting rounds by experience (from clinical protocol progressions)
// ─────────────────────────────────────────────────────────────────────────────

const BASE_ROUNDS: Record<string, number> = {
  none: 3,
  some: 5,
  regular: 7,
};

const ROUND_INCREMENT: Record<string, number> = {
  none: 1,
  some: 1.5,
  regular: 2,
};

// ─────────────────────────────────────────────────────────────────────────────
// Motivational notes — research-informed micro-coaching
// ─────────────────────────────────────────────────────────────────────────────

const NOTES: string[] = [
  "Every journey begins with a single breath.",
  "Show up today. That's all that matters.",
  "Your breath is your most powerful tool.",
  "Three days in. You're building something real.",
  "Notice how your body feels different already.",
  "Consistency beats intensity. Keep going.",
  "Six days of practice. Tomorrow is a lighter day.",
  "Lighter day. Let your body integrate what it's learned.",
  "Week two begins. You're no longer a beginner.",
  "Each breath is a conversation with your nervous system.",
  "You're rewiring your stress response, one session at a time.",
  "The hardest part was starting. You've already done that.",
  "Your practice is becoming a part of who you are.",
  "Two weeks. That's when habits start to stick.",
  "Lighter day. You've earned it. Breathe naturally today.",
  "Halfway through. Notice the changes in your mind.",
  "The breath you take now is different from day one.",
  "Your body remembers what your mind sometimes forgets.",
  "Almost three weeks. This is no longer new — it's you.",
  "Deep breaths are your superpower in any situation.",
  "Lighter day. Reflect on how far you've come.",
  "Final week approaching. You're in the mastery phase.",
  "Your nervous system has been quietly transforming.",
  "These last days are about ownership, not just practice.",
  "Twenty-five days. Most people never make it this far.",
  "You carry your practice with you everywhere now.",
  "Three more days. Finish what you started.",
  "Lighter day. Tomorrow, we bring it all together.",
  "The second-to-last day. Give it everything you've got.",
  "Day 30. You did it. Your breath, your power, your peace.",
];

// ─────────────────────────────────────────────────────────────────────────────
// Phase assignment
// ─────────────────────────────────────────────────────────────────────────────

function phaseForDay(day: number): PlanDay['phase'] {
  if (day <= 7) return 'foundation';
  if (day <= 14) return 'building';
  if (day <= 22) return 'deepening';
  return 'mastery';
}

function isRestDay(day: number): boolean {
  return day === 7 || day === 14 || day === 21 || day === 28;
}

// ─────────────────────────────────────────────────────────────────────────────
// Core generator — now supports 6 pranayamas with clinical progression
//
// Phase progression (based on 8-week yoga therapy protocols):
// Foundation (1-7):  Primary only — learn form, build habit
// Building (8-14):   Add secondary — introduce variety
// Deepening (15-22): Add tertiary — longer sessions, breath ratios improve
// Mastery (23-30):   Top 3-4 pranayamas — full practice within time budget
// ─────────────────────────────────────────────────────────────────────────────

export function generatePlan(profile: UserProfile): PranayamaPlan {
  const weights = computeCombinedWeights(profile.feelings, profile.severities, profile.goals ?? []);
  const safe = safePranayamas(profile.healthConditions);

  // Zero out unsafe pranayamas and re-normalize
  const safeSet = new Set(safe);
  const allIds: PranayamaId[] = ['anulom', 'kapalabhati', 'bhastrika', 'bhramari', 'sheetali', 'ujjayi'];
  for (const id of allIds) {
    if (!safeSet.has(id)) (weights as any)[id] = 0;
  }
  const total = allIds.reduce((s, id) => s + weights[id], 0);
  if (total > 0) {
    for (const id of allIds) weights[id] /= total;
  } else {
    weights.anulom = 1;
  }

  // Rank pranayamas by weight — pick top ones for the plan
  const ranked = allIds
    .map(id => ({ id, weight: weights[id] }))
    .filter(p => p.weight > 0.02) // ignore negligible weights
    .sort((a, b) => b.weight - a.weight);

  const primary = ranked[0]?.id ?? 'anulom';
  const secondary = ranked[1]?.id;
  const tertiary = ranked[2]?.id;
  const quaternary = ranked[3]?.id;

  const baseRounds = BASE_ROUNDS[profile.experience] ?? 3;
  const increment = ROUND_INCREMENT[profile.experience] ?? 1;
  const meditationMinutes = Math.max(2, Math.min(5, Math.floor(profile.dailyMinutes / 4)));
  const budget = profile.dailyMinutes - meditationMinutes;

  const days: PlanDay[] = [];

  for (let d = 1; d <= 30; d++) {
    const phase = phaseForDay(d);
    const rest = isRestDay(d);
    const week = Math.ceil(d / 7);
    const exercises: PlanExercise[] = [];

    const weekRounds = Math.round(baseRounds + (week - 1) * increment);
    const restMultiplier = rest ? 0.5 : 1;

    if (phase === 'foundation') {
      // Primary only — build form and habit
      const rounds = Math.max(2, Math.round(weekRounds * restMultiplier));
      exercises.push(makeExercise(primary, rounds, budget));
    } else if (phase === 'building') {
      if (secondary && !rest) {
        if (d % 2 === 0) {
          const r1 = Math.round(weekRounds * 0.6 * restMultiplier);
          const r2 = Math.round(weekRounds * 0.4 * restMultiplier);
          exercises.push(makeExercise(primary, Math.max(2, r1), budget * 0.6));
          exercises.push(makeExercise(secondary, Math.max(1, r2), budget * 0.4));
        } else {
          exercises.push(makeExercise(primary, Math.max(2, Math.round(weekRounds * restMultiplier)), budget));
        }
      } else {
        exercises.push(makeExercise(primary, Math.max(2, Math.round(weekRounds * restMultiplier)), budget));
      }
    } else if (phase === 'deepening') {
      const r1 = Math.round(weekRounds * 0.45 * restMultiplier);
      exercises.push(makeExercise(primary, Math.max(2, r1), budget * 0.45));
      if (secondary && !rest) {
        const r2 = Math.round(weekRounds * 0.3 * restMultiplier);
        exercises.push(makeExercise(secondary, Math.max(1, r2), budget * 0.3));
      }
      if (tertiary && !rest) {
        const r3 = Math.round(weekRounds * 0.25 * restMultiplier);
        exercises.push(makeExercise(tertiary, Math.max(1, r3), budget * 0.25));
      }
    } else {
      // Mastery — top 3-4 pranayamas
      const r1 = Math.round(weekRounds * 0.35 * restMultiplier);
      exercises.push(makeExercise(primary, Math.max(2, r1), budget * 0.35));
      if (secondary) {
        const r2 = Math.round(weekRounds * 0.30 * restMultiplier);
        exercises.push(makeExercise(secondary, Math.max(1, r2), budget * 0.30));
      }
      if (tertiary && !rest) {
        const r3 = Math.round(weekRounds * 0.20 * restMultiplier);
        exercises.push(makeExercise(tertiary, Math.max(1, r3), budget * 0.20));
      }
      if (quaternary && !rest && budget >= 15) {
        const r4 = Math.round(weekRounds * 0.15 * restMultiplier);
        exercises.push(makeExercise(quaternary, Math.max(1, r4), budget * 0.15));
      }
    }

    exercises.push({ pranayamaId: 'meditation', pranayamaName: 'Meditation', rounds: 1, minutes: meditationMinutes });

    const totalMinutes = exercises.reduce((sum, e) => sum + e.minutes, 0);

    days.push({
      dayNumber: d,
      phase,
      exercises,
      totalMinutes: Math.round(totalMinutes),
      note: NOTES[d - 1] ?? '',
      isRestDay: rest,
    });
  }

  return {
    startDate: new Date().toISOString().split('T')[0],
    days,
  };
}

function makeExercise(id: PranayamaId, rounds: number, budgetMinutes: number): PlanExercise {
  const maxRoundsByTime = Math.max(1, Math.floor(budgetMinutes / MINS_PER_ROUND[id]));
  const finalRounds = Math.min(rounds, maxRoundsByTime);
  return {
    pranayamaId: id,
    pranayamaName: NAMES[id],
    rounds: finalRounds,
    minutes: Math.round(finalRounds * MINS_PER_ROUND[id]),
  };
}
