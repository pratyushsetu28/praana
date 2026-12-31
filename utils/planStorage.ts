// ─────────────────────────────────────────────────────────────────────────────
// AsyncStorage helpers for user profile, plan, and progress
// ─────────────────────────────────────────────────────────────────────────────

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Feeling, Severity, HealthCondition, ProfileType, PranayamaId, WellnessGoal } from './feelings';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface UserProfile {
  createdAt: string;
  feelings: Feeling[];
  severities: Partial<Record<Feeling, Severity>>;
  /** Optional wellness goals (skin, digestion, diet...) — may be absent on older profiles */
  goals?: WellnessGoal[];
  ageGroup: '18-25' | '26-35' | '36-50' | '50+';
  experience: 'none' | 'some' | 'regular';
  dailyMinutes: 5 | 10 | 15 | 20;
  preferredTime: 'morning' | 'evening' | 'anytime';
  healthConditions: HealthCondition[];
  profileType: ProfileType;
  baselineScores: { calm: number; energy: number; focus: number };
}

export interface PlanExercise {
  pranayamaId: PranayamaId | 'meditation';
  pranayamaName: string;
  rounds: number;
  minutes: number;
}

export interface PlanDay {
  dayNumber: number;
  phase: 'foundation' | 'building' | 'deepening' | 'mastery';
  exercises: PlanExercise[];
  totalMinutes: number;
  note: string;
  isRestDay: boolean;
}

export interface PranayamaPlan {
  startDate: string;
  days: PlanDay[];
}

export interface CompletedExercise {
  pranayamaId: string;
  completed: boolean;
  actualDurationSeconds: number;
}

export interface CompletedDay {
  dayNumber: number;
  date: string;
  exercises: CompletedExercise[];
  completionPct: number;
}

export interface PlanProgress {
  completedDays: CompletedDay[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Storage keys
// ─────────────────────────────────────────────────────────────────────────────

const KEYS = {
  profile: 'user_profile',
  plan: 'pranayama_plan',
  progress: 'plan_progress',
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// Profile
// ─────────────────────────────────────────────────────────────────────────────

export async function getProfile(): Promise<UserProfile | null> {
  const raw = await AsyncStorage.getItem(KEYS.profile);
  return raw ? JSON.parse(raw) : null;
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  await AsyncStorage.setItem(KEYS.profile, JSON.stringify(profile));
}

export async function clearProfile(): Promise<void> {
  await AsyncStorage.multiRemove([KEYS.profile, KEYS.plan, KEYS.progress]);
}

// ─────────────────────────────────────────────────────────────────────────────
// Plan
// ─────────────────────────────────────────────────────────────────────────────

export async function getPlan(): Promise<PranayamaPlan | null> {
  const raw = await AsyncStorage.getItem(KEYS.plan);
  if (!raw) return null;
  const plan: PranayamaPlan = JSON.parse(raw);
  let changed = false;
  for (const day of plan.days) {
    if (!day.exercises.some(ex => ex.pranayamaId === 'meditation')) {
      day.exercises.push({ pranayamaId: 'meditation', pranayamaName: 'Meditation', rounds: 1, minutes: 2 });
      day.totalMinutes = Math.round(day.exercises.reduce((sum, ex) => sum + ex.minutes, 0));
      changed = true;
    }
  }
  if (changed) {
    await savePlan(plan);
    const progress = await getProgress();
    for (const completed of progress.completedDays) {
      const day = plan.days.find(d => d.dayNumber === completed.dayNumber);
      if (day) completed.completionPct = Math.round(100 * day.exercises.filter(ex => completed.exercises.some(done => done.pranayamaId === ex.pranayamaId && done.completed)).length / day.exercises.length);
    }
    await saveProgress(progress);
  }
  return plan;
}

export async function savePlan(plan: PranayamaPlan): Promise<void> {
  await AsyncStorage.setItem(KEYS.plan, JSON.stringify(plan));
}

// ─────────────────────────────────────────────────────────────────────────────
// Progress
// ─────────────────────────────────────────────────────────────────────────────

export async function getProgress(): Promise<PlanProgress> {
  const raw = await AsyncStorage.getItem(KEYS.progress);
  return raw ? JSON.parse(raw) : { completedDays: [] };
}

export async function saveProgress(progress: PlanProgress): Promise<void> {
  await AsyncStorage.setItem(KEYS.progress, JSON.stringify(progress));
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Get today's plan day (1-indexed), or null if plan expired / not started */
export function getTodayDayNumber(plan: PranayamaPlan): number | null {
  const start = new Date(plan.startDate);
  start.setHours(0, 0, 0, 0);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diff = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  const dayNum = diff + 1; // 1-indexed
  if (dayNum < 1 || dayNum > 30) return null;
  return dayNum;
}

/** Get today's PlanDay */
export function getTodayPlan(plan: PranayamaPlan): PlanDay | null {
  const dayNum = getTodayDayNumber(plan);
  if (dayNum === null) return null;
  return plan.days[dayNum - 1] ?? null;
}

/** Check if a specific exercise was completed today */
export function isExerciseCompletedToday(
  progress: PlanProgress,
  dayNumber: number,
  pranayamaId: string,
): boolean {
  const day = progress.completedDays.find(d => d.dayNumber === dayNumber);
  if (!day) return false;
  return day.exercises.some(e => e.pranayamaId === pranayamaId && e.completed);
}

/** Mark an exercise as completed for today.
 *  Only marks 'completed' if actual duration >= 60% of planned minutes. */
export async function markExerciseCompleted(
  dayNumber: number,
  pranayamaId: string,
  durationSeconds: number,
  totalExercisesInDay: number,
  plannedMinutes?: number,
): Promise<void> {
  const progress = await getProgress();
  let day = progress.completedDays.find(d => d.dayNumber === dayNumber);
  if (!day) {
    day = {
      dayNumber,
      date: new Date().toISOString(),
      exercises: [],
      completionPct: 0,
    };
    progress.completedDays.push(day);
  }

  // Require at least 60% of planned time to mark complete
  const requiredSeconds = plannedMinutes ? plannedMinutes * 60 * 0.6 : 30;
  const isComplete = durationSeconds >= requiredSeconds;

  const existing = day.exercises.find(e => e.pranayamaId === pranayamaId);
  if (existing) {
    // Accumulate duration across multiple attempts
    existing.actualDurationSeconds += durationSeconds;
    existing.completed = existing.actualDurationSeconds >= requiredSeconds;
  } else {
    day.exercises.push({ pranayamaId, completed: isComplete, actualDurationSeconds: durationSeconds });
  }

  const completedCount = day.exercises.filter(e => e.completed).length;
  day.completionPct = Math.round((completedCount / totalExercisesInDay) * 100);

  await saveProgress(progress);
}

/** Calculate overall plan completion percentage */
export function planCompletionPct(progress: PlanProgress): number {
  if (progress.completedDays.length === 0) return 0;
  const daysWithAnyCompletion = progress.completedDays.filter(d => d.completionPct > 0).length;
  return Math.round((daysWithAnyCompletion / 30) * 100);
}

/** Calculate current streak */
export function planStreak(progress: PlanProgress): number {
  if (progress.completedDays.length === 0) return 0;

  const completedSet = new Set(
    progress.completedDays
      .filter(d => d.completionPct > 0)
      .map(d => d.dayNumber)
  );

  // Find the highest completed day number
  const maxDay = Math.max(...completedSet);
  let streak = 0;
  for (let d = maxDay; d >= 1; d--) {
    if (completedSet.has(d)) streak++;
    else break;
  }
  return streak;
}

/**
 * Erase every trace of the user from this device.
 * clearProfile() only drops profile/plan/progress — deleting an account must
 * also remove journal entries, sessions, streaks, preferences and one-time
 * flags, or the next sign-in inherits the previous user's data.
 */
export async function clearAllLocalData(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  // Keep nothing except the Supabase auth token, which signOut() clears itself.
  const keep = (k: string) => k.startsWith('sb-') && k.includes('-auth-token');
  const toRemove = keys.filter(k => !keep(k));
  if (toRemove.length) await AsyncStorage.multiRemove(toRemove);
}
