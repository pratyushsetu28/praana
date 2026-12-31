/**
 * Streak manager — tracks practice streaks, streak shields, and milestones.
 * Persists to AsyncStorage.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const STREAK_KEY = 'practice_streak';

export interface StreakData {
  currentStreak: number;
  longestStreak: number;
  lastPracticeDate: string; // YYYY-MM-DD
  shieldAvailable: boolean;
  shieldUsedDate: string | null; // date shield was used
  milestonesShown: string[]; // milestone IDs already celebrated
}

const DEFAULT: StreakData = {
  currentStreak: 0,
  longestStreak: 0,
  lastPracticeDate: '',
  shieldAvailable: false,
  shieldUsedDate: null,
  milestonesShown: [],
};

export async function getStreakData(): Promise<StreakData> {
  const raw = await AsyncStorage.getItem(STREAK_KEY);
  return raw ? { ...DEFAULT, ...JSON.parse(raw) } : { ...DEFAULT };
}

async function save(data: StreakData): Promise<void> {
  await AsyncStorage.setItem(STREAK_KEY, JSON.stringify(data));
}

/** Call after each completed session */
export async function recordPractice(): Promise<{
  streak: StreakData;
  milestone: MilestoneType | null;
}> {
  const data = await getStreakData();
  const today = new Date().toISOString().slice(0, 10);

  if (data.lastPracticeDate === today) {
    return { streak: data, milestone: null }; // already counted today
  }

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().slice(0, 10);

  if (data.lastPracticeDate === yesterdayStr) {
    // Consecutive day
    data.currentStreak += 1;
  } else if (data.lastPracticeDate && data.lastPracticeDate !== today) {
    // Missed a day — check shield
    const daysBetween = Math.floor(
      (new Date(today).getTime() - new Date(data.lastPracticeDate).getTime()) / 86400000
    );
    if (daysBetween === 2 && data.shieldAvailable) {
      // Shield saves the streak (missed exactly 1 day)
      data.currentStreak += 2; // count missed day + today
      data.shieldAvailable = false;
      data.shieldUsedDate = today;
    } else {
      // Streak broken
      data.currentStreak = 1;
    }
  } else {
    data.currentStreak = 1;
  }

  data.lastPracticeDate = today;
  if (data.currentStreak > data.longestStreak) {
    data.longestStreak = data.currentStreak;
  }

  // Earn shield at 7-day streak
  if (data.currentStreak >= 7 && !data.shieldAvailable) {
    data.shieldAvailable = true;
  }

  // Check milestones
  const milestone = checkMilestone(data);
  if (milestone) {
    data.milestonesShown.push(milestone);
  }

  await save(data);
  return { streak: data, milestone };
}

export type MilestoneType =
  | 'first_session'
  | 'streak_3'
  | 'streak_7'
  | 'streak_14'
  | 'streak_21'
  | 'streak_30';

function checkMilestone(data: StreakData): MilestoneType | null {
  const s = data.currentStreak;
  const shown = data.milestonesShown;

  if (s >= 1 && !shown.includes('first_session')) return 'first_session';
  if (s >= 3 && !shown.includes('streak_3')) return 'streak_3';
  if (s >= 7 && !shown.includes('streak_7')) return 'streak_7';
  if (s >= 14 && !shown.includes('streak_14')) return 'streak_14';
  if (s >= 21 && !shown.includes('streak_21')) return 'streak_21';
  if (s >= 30 && !shown.includes('streak_30')) return 'streak_30';
  return null;
}

export const MILESTONE_INFO: Record<MilestoneType, { title: string; subtitle: string; symbol: string }> = {
  first_session: { title: 'First Breath', subtitle: 'Your journey begins', symbol: '🌱' },
  streak_3: { title: '3 Days Strong', subtitle: 'A habit is forming', symbol: '🌿' },
  streak_7: { title: 'One Week', subtitle: 'Shield earned — you\'re protected', symbol: '🛡️' },
  streak_14: { title: 'Two Weeks', subtitle: 'Your practice is taking root', symbol: '🌳' },
  streak_21: { title: 'Twenty-One Days', subtitle: 'They say this makes a habit', symbol: '🪷' },
  streak_30: { title: 'One Month', subtitle: 'You\'ve transformed', symbol: '✦' },
};
