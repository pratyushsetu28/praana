import { journalDay } from './journalDate';
import AsyncStorage from '@react-native-async-storage/async-storage';

const ENTRIES_KEY = 'journal_entries';
const SANKALPA_KEY = 'weekly_sankalpa';

export type Mood = 'still' | 'light' | 'heavy' | 'restless' | 'grateful' | 'tender' | 'energized';

export interface JournalEntry {
  id: string;
  date: string;
  mood: Mood;
  /** 1-5 daily check-in; absent on entries written before the scale existed. */
  checkIn?: CheckIn;
  prompt: string;
  text: string;
  aiReflection?: string;
  tags: string[];
  linkedPractice?: { type: string; durationSeconds: number; date: string };
  sankalpa?: string;
}

export interface WeeklySankalpa {
  text: string;
  weekStart: string;
}

/**
 * Daily check-in scale — an ordered 1..5 ramp from hard to good.
 * Unlike MOODS (qualitative states in unrelated colours), these are designed
 * to be scanned: the colour alone tells you how a day went, so a month of
 * them reads as a trend.
 */
export type CheckIn = 1 | 2 | 3 | 4 | 5;

export const CHECK_INS: {
  value: CheckIn; label: string; color: string; mood: Mood;
}[] = [
  { value: 1, label: 'Hard',    color: '#B06A6A', mood: 'heavy' },
  { value: 2, label: 'Low',     color: '#C99A72', mood: 'restless' },
  { value: 3, label: 'Okay',    color: '#C9C08A', mood: 'still' },
  { value: 4, label: 'Good',    color: '#9DBE84', mood: 'light' },
  { value: 5, label: 'Great',   color: '#6FA283', mood: 'grateful' },
];

export function checkInColor(v?: CheckIn | null): string {
  return CHECK_INS.find(c => c.value === v)?.color ?? '#E3E3E3';
}

export function checkInLabel(v?: CheckIn | null): string {
  return CHECK_INS.find(c => c.value === v)?.label ?? '';
}

/** Map a legacy mood onto the 1-5 scale so old entries still chart. */
export function checkInForMood(mood: Mood): CheckIn {
  const direct = CHECK_INS.find(c => c.mood === mood);
  if (direct) return direct.value;
  // tender / energized have no 1:1 slot
  if (mood === 'energized') return 4;
  if (mood === 'tender') return 3;
  return 3;
}

export const MOODS: { key: Mood; label: string; color: string; valence: number }[] = [
  { key: 'still', label: 'Still', color: '#8BA4B8', valence: 0.3 },
  { key: 'light', label: 'Light', color: '#C4D4A0', valence: 0.7 },
  { key: 'heavy', label: 'Heavy', color: '#7A7A8E', valence: -0.5 },
  { key: 'restless', label: 'Restless', color: '#C49A6C', valence: -0.3 },
  { key: 'grateful', label: 'Grateful', color: '#D4A574', valence: 0.9 },
  { key: 'tender', label: 'Tender', color: '#B8A0C4', valence: 0.1 },
  { key: 'energized', label: 'Energized', color: '#A0C4B8', valence: 0.8 },
];

type TimeOfDay = 'morning' | 'afternoon' | 'evening';

function timeOfDay(hour: number): TimeOfDay {
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

const PROMPTS: Record<Mood, Record<TimeOfDay, string[]>> = {
  still: {
    morning: [
      'What silence are you carrying from your dreams?',
      'In the stillness before the day begins, what do you notice?',
      'What is the quality of your quiet this morning?',
      'Before the world asks anything of you, what is already here?',
    ],
    afternoon: [
      'What calm have you found in the middle of your day?',
      'Where does stillness live in you right now?',
      'What has settled in you since morning?',
      'In the pause between efforts, what remains unmoved?',
    ],
    evening: [
      'What stillness are you bringing into the night?',
      'As the day grows quiet, what do you hear inside?',
      'What part of today felt most like rest?',
      'Let the silence hold you. What does it say?',
    ],
  },
  light: {
    morning: [
      'What lightness woke with you today?',
      'What feels possible this morning?',
      'Where does this brightness come from?',
      'The morning light mirrors something in you. What is it?',
    ],
    afternoon: [
      'What is keeping your spirit buoyant today?',
      'Where in your body do you feel this lightness?',
      'What small joy visited you today?',
      'Lightness is a gift. Who or what offered it?',
    ],
    evening: [
      'What made today feel easy?',
      'Carry this lightness into your dreams. What image comes?',
      'What are you grateful felt effortless today?',
      'As the day softens, what floats to the surface?',
    ],
  },
  heavy: {
    morning: [
      'What weight did you wake up with?',
      'Can you name what feels dense this morning?',
      'What would it mean to carry this gently today?',
      'Even heaviness has something to teach. What is it offering?',
    ],
    afternoon: [
      'What are you holding that is not yours to hold?',
      'Where in your body does the weight gather?',
      'What would soften if you breathed into it?',
      'Heaviness is sometimes depth. What is deep in you today?',
    ],
    evening: [
      'What would you like to set down before sleep?',
      'Name one thing you can release tonight.',
      'The earth can hold what you cannot. What will you return to it?',
      'Before rest, what deserves to be acknowledged and laid down?',
    ],
  },
  restless: {
    morning: [
      'Where does the restlessness live in your body?',
      'What is the restlessness trying to move you toward?',
      'Can you meet the agitation without becoming it?',
      'What would your restless energy create if you gave it form?',
    ],
    afternoon: [
      'What is unsettled in you right now?',
      'If restlessness had a direction, where would it point?',
      'What are you resisting that wants to move?',
      'Can you let the fidgeting be a kind of honesty?',
    ],
    evening: [
      'What kept you from settling today?',
      'Before sleep, can you name what still stirs?',
      'What would help the restlessness feel heard?',
      'Give the unease a shape, a color. What does it look like?',
    ],
  },
  grateful: {
    morning: [
      'What are you thankful for before the day has even asked?',
      'Gratitude rose with you this morning. What fed it?',
      'What quiet blessing do you notice right now?',
      'Name three things your body is grateful for this morning.',
    ],
    afternoon: [
      'What moment today deserves a silent thank-you?',
      'What did your body teach you today?',
      'Who or what has been generous with you today?',
      'What ordinary thing revealed itself as extraordinary?',
    ],
    evening: [
      'What are you most grateful for as this day ends?',
      'What did today give you that you did not expect?',
      'Gratitude is a kind of prayer. What is yours tonight?',
      'Name something beautiful that almost went unnoticed today.',
    ],
  },
  tender: {
    morning: [
      'What feels soft and open in you this morning?',
      'Tenderness is courage. What are you brave enough to feel?',
      'What part of you needs gentle attention today?',
      'Where does your heart feel most exposed right now?',
    ],
    afternoon: [
      'What touched you today that you did not expect?',
      'Where are the tender edges of your afternoon?',
      'What memory or moment brought softness today?',
      'Can you stay open even when it aches?',
    ],
    evening: [
      'What tenderness will you carry into your dreams?',
      'What was the most vulnerable moment of your day?',
      'Softness is not weakness. What did it protect today?',
      'Before sleep, place a hand on your heart. What do you feel?',
    ],
  },
  energized: {
    morning: [
      'What is alive in you this morning?',
      'Where does this energy want to go?',
      'What spark ignited before the day began?',
      'Your vitality is a message. What does it say?',
    ],
    afternoon: [
      'What is fueling you right now?',
      'How can this energy serve something larger than yourself?',
      'What are you building with this aliveness?',
      'Where in your body does the energy pulse strongest?',
    ],
    evening: [
      'What did you pour your energy into today?',
      'How will you honor this vitality as you rest?',
      'What did your energy make possible today?',
      'Can you let the charge settle without losing the glow?',
    ],
  },
};

const AFTER_PRACTICE_PROMPTS: Record<Mood, string[]> = {
  still: [
    'What did the practice reveal in the quiet?',
    'Your body found stillness on the mat. What did your mind find?',
    'What shifted between the first breath and the last?',
  ],
  light: [
    'What lightness did the practice unlock?',
    'Movement became ease. Where do you feel it now?',
    'What did your practice dissolve?',
  ],
  heavy: [
    'Did the practice meet your heaviness with kindness?',
    'What did your body hold during practice that it can now release?',
    'Sometimes practice does not fix; it witnesses. What was witnessed?',
  ],
  restless: [
    'Did the movement give the restlessness somewhere to go?',
    'What did your body want to say during practice?',
    'Has the agitation changed shape after moving?',
  ],
  grateful: [
    'What did your body teach you today?',
    'What moment on the mat filled you with thanks?',
    'Gratitude after practice is the body bowing to itself. What are you honoring?',
  ],
  tender: [
    'What did the practice soften in you?',
    'Where did you feel most vulnerable during practice?',
    'Movement can be a kind of holding. What did yours hold?',
  ],
  energized: [
    'What energy did the practice awaken?',
    'Your body is humming. What frequency is it on?',
    'What will you carry from the mat into the world?',
  ],
};

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function getJournalPrompt(mood: Mood, hour: number, lastPractice?: string): string {
  if (lastPractice) {
    return pickRandom(AFTER_PRACTICE_PROMPTS[mood]);
  }
  return pickRandom(PROMPTS[mood][timeOfDay(hour)]);
}

export async function saveEntry(entry: JournalEntry): Promise<void> {
  const entries = await getEntries();
  const idx = entries.findIndex((e) => e.id === entry.id);
  if (idx >= 0) {
    entries[idx] = entry;
  } else {
    entries.unshift(entry);
  }
  await AsyncStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
}

export async function getEntries(): Promise<JournalEntry[]> {
  const raw = await AsyncStorage.getItem(ENTRIES_KEY);
  if (!raw) return [];
  const entries: JournalEntry[] = JSON.parse(raw);
  return entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

/** Append text to today's journal entry, or create a new one */
export async function appendToTodayEntry(text: string): Promise<void> {
  const today = journalDay();
  const existing = await getEntryByDate(today);
  if (existing) {
    existing.text = existing.text
      ? existing.text + '\n\n--- from Sathi ---\n' + text
      : '--- from Sathi ---\n' + text;
    await saveEntry(existing);
  } else {
    const entry: JournalEntry = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      mood: 'still',
      prompt: '',
      text: '--- from Sathi ---\n' + text,
      tags: ['sathi'],
    };
    await saveEntry(entry);
  }
}

export async function getEntryByDate(date: string): Promise<JournalEntry | null> {
  const target = journalDay(date);
  const entries = await getEntries();
  return entries.find((e) => journalDay(e.date) === target) ?? null;
}

export async function getEntriesForMonth(year: number, month: number): Promise<JournalEntry[]> {
  const entries = await getEntries();
  return entries.filter((e) => {
    const d = new Date(e.date);
    return d.getFullYear() === year && d.getMonth() + 1 === month;
  });
}

export async function getSankalpa(): Promise<WeeklySankalpa | null> {
  const raw = await AsyncStorage.getItem(SANKALPA_KEY);
  if (!raw) return null;
  const sankalpa: WeeklySankalpa = JSON.parse(raw);
  const now = new Date();
  const weekStart = new Date(sankalpa.weekStart);
  const diffDays = (now.getTime() - weekStart.getTime()) / (1000 * 60 * 60 * 24);
  if (diffDays >= 7) return null;
  return sankalpa;
}

export async function setSankalpa(text: string): Promise<void> {
  const now = new Date();
  const day = now.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);
  monday.setHours(0, 0, 0, 0);
  const sankalpa: WeeklySankalpa = {
    text,
    weekStart: monday.toISOString(),
  };
  await AsyncStorage.setItem(SANKALPA_KEY, JSON.stringify(sankalpa));
}

export async function getMoodTrend(days: number): Promise<{ date: string; valence: number }[]> {
  const entries = await getEntries();
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const valenceMap = Object.fromEntries(MOODS.map((m) => [m.key, m.valence]));
  return entries
    .filter((e) => new Date(e.date) >= cutoff)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map((e) => ({
      date: journalDay(e.date),
      valence: valenceMap[e.mood] ?? 0,
    }));
}

/** Save the post-meditation feedback into the same daily entry as journal notes. */
export async function saveMeditationReflection({ note, mood, checkIn, durationSeconds, date = new Date().toISOString() }: {
  note: string; mood: Mood; checkIn: CheckIn; durationSeconds: number; date?: string;
}): Promise<void> {
  const existing = await getEntryByDate(journalDay(date));
  const addition = note.trim() ? `After meditation\n${note.trim()}` : '';
  await saveEntry({
    ...(existing ?? { id: journalDay(date), date, prompt: 'After meditation' }),
    mood,
    checkIn,
    text: [existing?.text, addition].filter(Boolean).join('\n\n'),
    tags: [...new Set([...(existing?.tags ?? []), 'meditation'])],
    linkedPractice: { type: 'Meditation', durationSeconds, date },
  });
}
