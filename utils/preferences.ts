/**
 * User preferences for coach voice and ambient music.
 * Stored locally so a session starts the way the user left it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const COACH_KEY = 'pref_coach_enabled';
const MUSIC_KEY = 'pref_music_enabled';
const TRACK_KEY = 'pref_music_track';

export async function getCoachEnabled(): Promise<boolean> {
  const v = await AsyncStorage.getItem(COACH_KEY);
  return v === null ? true : v === 'true';
}

export async function setCoachEnabled(on: boolean): Promise<void> {
  await AsyncStorage.setItem(COACH_KEY, String(on));
}

export async function getMusicEnabled(): Promise<boolean> {
  const v = await AsyncStorage.getItem(MUSIC_KEY);
  return v === null ? true : v === 'true';
}

export async function setMusicEnabled(on: boolean): Promise<void> {
  await AsyncStorage.setItem(MUSIC_KEY, String(on));
}

export async function getMusicTrack(): Promise<string | null> {
  return AsyncStorage.getItem(TRACK_KEY);
}

export async function setMusicTrack(trackId: string): Promise<void> {
  await AsyncStorage.setItem(TRACK_KEY, trackId);
}

const REMINDER_HOUR_KEY = 'pref_reminder_hour';

/** Exact hour (0-23) for the daily reminder. */
export async function getReminderHour(): Promise<number | null> {
  const v = await AsyncStorage.getItem(REMINDER_HOUR_KEY);
  return v === null ? null : Number(v);
}

export async function setReminderHour(hour: number): Promise<void> {
  await AsyncStorage.setItem(REMINDER_HOUR_KEY, String(hour));
}

/** Fallback hour derived from the coarse onboarding bucket. */
export function hourForPreferredTime(t?: string): number {
  return t === 'morning' ? 7 : t === 'evening' ? 19 : 9;
}

export function formatHour(h: number): string {
  const ampm = h < 12 ? 'AM' : 'PM';
  const display = h % 12 === 0 ? 12 : h % 12;
  return `${display}:00 ${ampm}`;
}

const GUEST_KEY = 'pref_guest_mode';

/** True when the user chose to practise without an account. */
export async function isGuest(): Promise<boolean> {
  return (await AsyncStorage.getItem(GUEST_KEY)) === 'true';
}

export async function setGuest(on: boolean): Promise<void> {
  if (on) await AsyncStorage.setItem(GUEST_KEY, 'true');
  else await AsyncStorage.removeItem(GUEST_KEY);
}
