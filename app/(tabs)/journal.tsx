import { journalDay } from '@/utils/journalDate';
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Animated as RNAnimated,
  Dimensions,
  Vibration,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import Animated, {
  FadeIn, FadeInDown, FadeInUp,
  useSharedValue, useAnimatedStyle, withRepeat, withTiming,
  interpolate, Easing, withSequence, withDelay,
} from 'react-native-reanimated';
import { YogaPalette } from '@/constants/theme';
import {
  MOODS,
  CHECK_INS,
  checkInColor,
  checkInLabel,
  checkInForMood,
  type CheckIn,
  type Mood,
  type JournalEntry,
  saveEntry,
  getEntries,
  getJournalPrompt,
  getMoodTrend,
} from '@/utils/journalStorage';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ---------------------------------------------------------------------------
// Constants & Helpers
// ---------------------------------------------------------------------------

const SCREEN_WIDTH = Dimensions.get('window').width;
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const THREE_THINGS_KEY = 'journal_three_things';

function todayISO(): string {
  return journalDay();
}

function formatDateHeader(iso: string): string {
  const d = new Date(iso + 'T12:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

function moodColor(key: string): string {
  return MOODS.find((m) => m.key === key)?.color ?? YogaPalette.textMuted;
}

function moodLabel(key: string): string {
  return MOODS.find((m) => m.key === key)?.label ?? '';
}

function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function isoForDay(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function calculateStreak(entries: JournalEntry[]): number {
  if (entries.length === 0) return 0;
  const dates = new Set(entries.map((e) => journalDay(e.date)));
  let streak = 0;
  const d = new Date();
  const todayStr = todayISO();
  if (!dates.has(todayStr)) {
    d.setDate(d.getDate() - 1);
    if (!dates.has(journalDay(d))) return 0;
    streak = 1;
    d.setDate(d.getDate() - 1);
  } else {
    streak = 1;
    d.setDate(d.getDate() - 1);
  }
  while (dates.has(journalDay(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

// Reframing questions for Heavy/Restless moods
const REFRAME_QUESTIONS = [
  'Is there another way to see this?',
  'What would you tell a friend feeling this way?',
  'What small truth lives underneath this feeling?',
  'If this feeling were a weather pattern, what would follow it?',
  'What part of this is yours to carry, and what can you set down?',
];

// ---------------------------------------------------------------------------
// Breathing Gate — 3-breath animation before writing
// ---------------------------------------------------------------------------

function BreathingGate({ onComplete, color }: { onComplete: () => void; color: string }) {
  const breathCount = useRef(0);
  const scale = useSharedValue(0.6);
  const opacity = useSharedValue(0.3);
  const textOp = useSharedValue(1);
  const [label, setLabel] = useState('Breathe in...');

  useEffect(() => {
    const breathCycle = () => {
      // Inhale
      scale.value = withTiming(1.0, { duration: 3000, easing: Easing.inOut(Easing.sin) });
      opacity.value = withTiming(0.6, { duration: 3000 });
      setLabel('Breathe in...');
      textOp.value = withSequence(withTiming(0, { duration: 200 }), withTiming(1, { duration: 300 }));

      setTimeout(() => {
        // Exhale
        scale.value = withTiming(0.6, { duration: 4000, easing: Easing.inOut(Easing.sin) });
        opacity.value = withTiming(0.2, { duration: 4000 });
        setLabel('...and let go');
        textOp.value = withSequence(withTiming(0, { duration: 200 }), withTiming(1, { duration: 300 }));

        setTimeout(() => {
          breathCount.current++;
          if (breathCount.current >= 3) {
            Vibration.vibrate(Platform.OS === 'ios' ? [0, 10] : 50);
            onComplete();
          } else {
            breathCycle();
          }
        }, 4000);
      }, 3200);
    };
    breathCycle();
  }, []);

  const circleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));
  const labelStyle = useAnimatedStyle(() => ({ opacity: textOp.value }));

  return (
    <View style={S.gateContainer}>
      <Animated.View style={[S.gateCircle, { borderColor: color }, circleStyle]} />
      <Animated.Text style={[S.gateLabel, labelStyle]}>{label}</Animated.Text>
      <TouchableOpacity onPress={onComplete} style={S.gateSkip} activeOpacity={0.6}>
        <Text style={S.gateSkipText}>Skip</Text>
      </TouchableOpacity>
    </View>
  );
}



// ---------------------------------------------------------------------------
// Mood calendar — a month of daily check-ins as a colour grid.
// The whole point of the 1-5 scale: a month should be readable at a glance.
// ---------------------------------------------------------------------------

function MoodCalendar({ entries, selectedDate, onSelectDate }: {
  entries: JournalEntry[];
  selectedDate: string;
  onSelectDate: (iso: string) => void;
}) {
  const [monthOffset, setMonthOffset] = useState(0);
  useEffect(() => {
    const selected = new Date(selectedDate + 'T12:00:00');
    const now = new Date();
    setMonthOffset((selected.getFullYear() - now.getFullYear()) * 12 + selected.getMonth() - now.getMonth());
  }, [selectedDate]);

  const { cells, label, counts } = useMemo(() => {
    const now = new Date();
    const base = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const year = base.getFullYear();
    const month = base.getMonth();

    const byDate: Record<string, JournalEntry> = {};
    for (const e of entries) byDate[journalDay(e.date)] ??= e;

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Monday-first offset
    const firstDow = (new Date(year, month, 1).getDay() + 6) % 7;

    const out: ({ day: number; iso: string; entry?: JournalEntry } | null)[] = [];
    for (let i = 0; i < firstDow; i++) out.push(null);
    const tally: Record<number, number> = {};
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const entry = byDate[iso];
      if (entry) {
        const v = entry.checkIn ?? checkInForMood(entry.mood);
        tally[v] = (tally[v] ?? 0) + 1;
      }
      out.push({ day: d, iso, entry });
    }
    return {
      cells: out,
      label: base.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      counts: tally,
    };
  }, [entries, monthOffset]);

  const logged = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <Animated.View entering={FadeInDown.duration(300)} style={S.calCard}>
      <View style={S.calHead}>
        <TouchableOpacity onPress={() => setMonthOffset(m => m - 1)} hitSlop={12}>
          <Text style={S.calNav}>‹</Text>
        </TouchableOpacity>
        <Text style={S.calMonth}>{label}</Text>
        <TouchableOpacity
          onPress={() => setMonthOffset(m => Math.min(0, m + 1))}
          hitSlop={12}
          disabled={monthOffset >= 0}
        >
          <Text style={[S.calNav, monthOffset >= 0 && { opacity: 0.25 }]}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={S.calDowRow}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <Text key={i} style={S.calDow}>{d}</Text>
        ))}
      </View>

      <View style={S.calGrid}>
        {cells.map((c, i) => {
          if (!c) return <View key={`e${i}`} style={S.calCell} />;
          const v = c.entry ? (c.entry.checkIn ?? checkInForMood(c.entry.mood)) : null;
          const isToday = c.iso === todayISO();
          return (
            <TouchableOpacity
              key={c.iso}
              style={S.calCell}
              activeOpacity={c.entry ? 0.7 : 1}
              disabled={!c.entry && !isToday}
              accessibilityLabel={isToday ? 'Today' : formatDateHeader(c.iso)}
              accessibilityState={{ selected: selectedDate === c.iso }}
              onPress={() => onSelectDate(c.iso)}
            >
              <View style={[
                S.calDot,
                { backgroundColor: v ? checkInColor(v) : YogaPalette.bgDeep },
                isToday && S.calDotToday,
                selectedDate === c.iso && { borderWidth: 2, borderColor: YogaPalette.text },
              ]}>
                <Text style={[S.calDay, v && { color: '#FFFFFF', fontWeight: '700' }]}>{c.day}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {logged > 0 ? (
        <View style={S.calLegend}>
          {CHECK_INS.map(c => (
            <View key={c.value} style={S.calLegendItem}>
              <View style={[S.calLegendSwatch, { backgroundColor: c.color }]} />
              <Text style={S.calLegendText}>{counts[c.value] ?? 0}</Text>
            </View>
          ))}
          <Text style={S.calLegendTotal}>{logged} day{logged === 1 ? '' : 's'} logged</Text>
        </View>
      ) : (
        <Text style={S.calEmpty}>No check-ins yet this month.</Text>
      )}
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------
// Three Good Things (quick entry mode)
// ---------------------------------------------------------------------------

function ThreeGoodThings({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [things, setThings] = useState(['', '', '']);
  const [saved, setSaved] = useState(false);

  const update = (i: number, val: string) => {
    const next = [...things];
    next[i] = val;
    setThings(next);
  };

  const handleSave = async () => {
    const filled = things.filter(t => t.trim().length > 0);
    if (filled.length === 0) return;
    const entry: JournalEntry = {
      id: `3gt-${todayISO()}`,
      date: new Date().toISOString(),
      mood: 'grateful' as Mood,
      prompt: 'Three good things',
      text: filled.map((t, i) => `${i + 1}. ${t}`).join('\n'),
      tags: ['three-good-things'],
    };
    await saveEntry(entry);
    Vibration.vibrate(Platform.OS === 'ios' ? [0, 10] : 50);
    setSaved(true);
    setTimeout(() => { setOpen(false); setSaved(false); setThings(['', '', '']); onDone(); }, 900);
  };

  // Collapsed by default — opening the journal should show one clear task
  // (write today's entry), not every option at once.
  if (!open) {
    return (
      <TouchableOpacity
        style={S.tgtCollapsed}
        activeOpacity={0.7}
        onPress={() => setOpen(true)}
      >
        <Text style={S.tgtCollapsedIcon}>✦</Text>
        <View style={{ flex: 1 }}>
          <Text style={S.tgtCollapsedTitle}>Three good things</Text>
          <Text style={S.tgtCollapsedSub}>A quick gratitude note</Text>
        </View>
        <Text style={S.tgtCollapsedArrow}>+</Text>
      </TouchableOpacity>
    );
  }

  return (
    <Animated.View entering={FadeInDown.duration(300)} style={S.tgtCard}>
      <View style={S.tgtHeaderRow}>
        <View style={{ flex: 1 }}>
          <Text style={S.tgtTitle}>Three good things</Text>
          <Text style={S.tgtHint}>Name three things — big or small — from today</Text>
        </View>
        <TouchableOpacity onPress={() => setOpen(false)} hitSlop={12}>
          <Text style={S.tgtClose}>×</Text>
        </TouchableOpacity>
      </View>
      {[0, 1, 2].map(i => (
        <View key={i} style={S.tgtRow}>
          <Text style={S.tgtNum}>{i + 1}</Text>
          <TextInput
            style={S.tgtInput}
            value={things[i]}
            onChangeText={v => update(i, v)}
            placeholder={i === 0 ? 'The morning light...' : i === 1 ? 'A kind word...' : 'A moment of quiet...'}
            placeholderTextColor={YogaPalette.textMuted}
            maxLength={150}
          />
        </View>
      ))}
      <TouchableOpacity
        style={[S.tgtSave, things.every(t => !t.trim()) && S.btnDisabled]}
        onPress={handleSave}
        disabled={things.every(t => !t.trim()) || saved}
        activeOpacity={0.8}
      >
        <Text style={S.tgtSaveText}>{saved ? 'Saved' : 'Save'}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------
// Weekly Insight Card
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// "On This Day" card
// ---------------------------------------------------------------------------

function OnThisDay({ entries }: { entries: JournalEntry[] }) {
  const match = useMemo(() => {
    const todayMD = todayISO().slice(5); // MM-DD
    // Find entries from same date in previous months/years
    return entries.find(e => {
      const eMD = e.date.slice(5, 10);
      const eDate = journalDay(e.date);
      return eMD === todayMD && eDate !== todayISO();
    });
  }, [entries]);

  if (!match) return null;

  const ago = (() => {
    const then = new Date(match.date);
    const now = new Date();
    const months = (now.getFullYear() - then.getFullYear()) * 12 + (now.getMonth() - then.getMonth());
    if (months >= 12) return `${Math.floor(months / 12)} year${months >= 24 ? 's' : ''} ago`;
    return `${months} month${months > 1 ? 's' : ''} ago`;
  })();

  return (
    <Animated.View entering={FadeIn.duration(500)} style={S.otdCard}>
      <Text style={S.otdLabel}>{ago}, you wrote:</Text>
      <View style={S.otdMoodRow}>
        <View style={[S.otdMoodDot, { backgroundColor: moodColor(match.mood) }]} />
        <Text style={S.otdMoodLabel}>{moodLabel(match.mood)}</Text>
      </View>
      <Text style={S.otdText} numberOfLines={4}>{match.text}</Text>
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export default function JournalScreen() {
  // ---- Breathing gate ----
  const [gateComplete, setGateComplete] = useState(false);
  const [gateSkipped, setGateSkipped] = useState(false);

  // ---- Mode: 'full' | 'three-things' ----

  const today = useMemo(() => new Date(), []);
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const scrollRef = useRef<ScrollView>(null);
  const isToday = selectedDate === todayISO();

  // ---- Entry state ----
  const [selectedMood, setSelectedMood] = useState<Mood | null>(null);
  const [checkIn, setCheckIn] = useState<CheckIn | null>(null);
  const [text, setText] = useState('');
  const [prompt, setPrompt] = useState('');
  const [aiReflection, setAiReflection] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [entryId, setEntryId] = useState<string>(todayISO());
  const [showReframe, setShowReframe] = useState(false);
  const [reframeQ, setReframeQ] = useState('');

  // ---- Writing warmth animation ----
  const warmth = useSharedValue(0);
  const warmthStyle = useAnimatedStyle(() => ({
    borderColor: `rgba(90,143,163,${interpolate(warmth.value, [0, 1], [0, 0.2])})`,
    borderWidth: interpolate(warmth.value, [0, 1], [0, 1.5]),
  }));
  // Quantize the glow so it re-animates every ~20 characters instead of
  // restarting a 2s animation on every keystroke (that made typing feel laggy).
  const warmthStep = text.length > 20 ? Math.min(10, Math.floor(text.length / 20)) : 0;
  useEffect(() => {
    if (warmthStep > 0) {
      warmth.value = withTiming(Math.min(1, (warmthStep * 20) / 200), { duration: 2000, easing: Easing.out(Easing.quad) });
    } else {
      warmth.value = withTiming(0, { duration: 1000 });
    }
  }, [warmthStep, warmth]);

  // ---- All entries (for calendar dots) ----
  const [allEntries, setAllEntries] = useState<JournalEntry[]>([]);
  const entryMap = useMemo(() => {
    const map: Record<string, JournalEntry> = {};
    allEntries.forEach((e) => { map[journalDay(e.date)] ??= e; });
    return map;
  }, [allEntries]);


  // ---- Streak ----
  const streak = useMemo(() => calculateStreak(allEntries), [allEntries]);

  // ---- Animations ----
  const reflectionOpacity = useRef(new RNAnimated.Value(0)).current;

  // ---- Load on mount ----
  useEffect(() => {
    // Check if gate was shown recently
    AsyncStorage.getItem('journal_gate_date').then(d => {
      if (d === todayISO()) {
        setGateComplete(true);
        setGateSkipped(true);
      }
    });
    (async () => {
      const all = await getEntries();
      setAllEntries(all);
      loadEntryForDate(todayISO(), all);
    })();
  }, []);

  // Re-fetch entries when tab gains focus (e.g. after saving from Sathi)
  useFocusEffect(
    useCallback(() => {
      (async () => {
        const all = await getEntries();
        setAllEntries(all);
        setSelectedDate(todayISO());
        loadEntryForDate(todayISO(), all);
      })();
    }, [])
  );

  const loadEntryForDate = useCallback((dateISO: string, entries?: JournalEntry[]) => {
    const list = entries ?? allEntries;
    const entry = list.find((e) => journalDay(e.date) === dateISO);
    if (entry) {
      setEntryId(entry.id);
      setCheckIn(entry.checkIn ?? checkInForMood(entry.mood));
      setSelectedMood(entry.mood as Mood);
      setText(entry.text);
      setPrompt(entry.prompt);
      setAiReflection(entry.aiReflection ?? null);
    } else {
      setEntryId(dateISO);
      setCheckIn(null);
      setSelectedMood(null);
      setText('');
      setPrompt('');
      setAiReflection(null);
    }
  }, [allEntries]);

  const handleSelectDate = useCallback((dateISO: string) => {
    setSelectedDate(dateISO);
    loadEntryForDate(dateISO);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [loadEntryForDate]);

  useEffect(() => {
    if (selectedMood && isToday) {
      const hour = new Date().getHours();
      setPrompt(getJournalPrompt(selectedMood, hour));
    }
  }, [selectedMood, isToday]);

  useEffect(() => {
    if (aiReflection) {
      RNAnimated.timing(reflectionOpacity, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    } else {
      reflectionOpacity.setValue(0);
    }
  }, [aiReflection]);

  // ---- Save handler ----
  const handleSave = async () => {
    // Used to return silently, so tapping Save appeared to do nothing.
    if (!checkIn || !selectedMood) {
      Alert.alert('How was today?', 'Tap one of the colours above, then save.');
      return;
    }
    if (text.trim().length <= 10) {
      Alert.alert('A little more', 'Write a few more words before saving.');
      return;
    }
    setSaving(true);

    const entry: JournalEntry = {
      id: entryId,
      date: new Date().toISOString(),
      mood: selectedMood,
      checkIn,
      prompt,
      text,
      tags: [],
    };

    if (aiReflection) {
      entry.aiReflection = aiReflection;
    }

    await saveEntry(entry);

    // Gentle haptic on save — like placing a stone on a cairn
    Vibration.vibrate(Platform.OS === 'ios' ? [0, 10] : 50);

    setSaving(false);

    // Show reframe question for heavy/restless
    if (selectedMood === 'heavy' || selectedMood === 'restless') {
      setReframeQ(REFRAME_QUESTIONS[Math.floor(Math.random() * REFRAME_QUESTIONS.length)]);
      setShowReframe(true);
    }

    const all = await getEntries();
    setAllEntries(all);

    // Visible confirmation — saving used to happen silently.
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2500);
  };

  const handleGateComplete = () => {
    setGateComplete(true);
    AsyncStorage.setItem('journal_gate_date', todayISO());
  };


  const writingBg = selectedMood
    ? hexToRgba(moodColor(selectedMood), 0.05)
    : YogaPalette.bgSubtle;

  const canSave = !!checkIn && text.trim().length > 10;
  const viewingPastEntry = !isToday && entryMap[selectedDate];
  // Last 14 entries, newest first — replaces month-grid browsing
  const recentEntries = useMemo(
    () => [...allEntries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14),
    [allEntries],
  );

  // ---- Breathing gate (only for today, first time) ----
  if (!gateComplete && isToday) {
    const gateColor = selectedMood ? moodColor(selectedMood) : YogaPalette.sage;
    return (
      <SafeAreaView style={S.safe} edges={['top']}>
        <BreathingGate onComplete={handleGateComplete} color={gateColor} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={S.safe} edges={['top']}>
      <ScrollView
        ref={scrollRef}
        style={S.scroll}
        contentContainerStyle={S.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ---- Header ---- */}
        <Animated.View entering={FadeIn.duration(400)} style={S.topRow}>
          <Text style={S.headerTitle}>Journal</Text>
          <View style={S.headerRight}>
            {!isToday && (
              <TouchableOpacity onPress={() => handleSelectDate(todayISO())} hitSlop={12} accessibilityLabel="Return to today">
                <Text style={{ color: YogaPalette.anulomColor, fontWeight: '600' }}>Today</Text>
              </TouchableOpacity>
            )}
            {streak > 0 && (
              <View style={S.streakBadge}>
                <Text style={S.streakText}>{streak} day{streak > 1 ? 's' : ''}</Text>
              </View>
            )}
          </View>
        </Animated.View>

        {/* ---- Weekly Insight ---- */}

        {/* ---- On This Day ---- */}
        {isToday && <OnThisDay entries={allEntries} />}

        {/* ---- Date label ---- */}
        {(
          <Animated.View entering={FadeIn.duration(300)}>
            <Text style={S.dateHeader}>{formatDateHeader(selectedDate)}</Text>
          </Animated.View>
        )}

        {/* ---- Past entry (read-only) ---- */}
        {viewingPastEntry ? (
          <Animated.View entering={FadeIn.duration(300)}>
            <View style={S.pastViewCard}>
              <View style={S.pastViewMoodRow}>
                <View style={[S.pastViewMoodDot, { backgroundColor: moodColor(viewingPastEntry.mood) }]} />
                <Text style={S.pastViewMoodLabel}>{moodLabel(viewingPastEntry.mood)}</Text>
              </View>
              {viewingPastEntry.prompt ? (
                <Text style={S.pastViewPrompt}>{viewingPastEntry.prompt}</Text>
              ) : null}
              <Text style={S.pastViewText}>{viewingPastEntry.text}</Text>
              {viewingPastEntry.aiReflection && (
                <View style={S.pastViewReflection}>
                  <Text style={S.pastViewReflectionLabel}>Reflection</Text>
                  <Text style={S.pastViewReflectionText}>{viewingPastEntry.aiReflection}</Text>
                </View>
              )}
            </View>
          </Animated.View>
        ) : !isToday && !entryMap[selectedDate] ? (
          <Animated.View entering={FadeIn.duration(300)} style={S.emptyDay}>
            <Text style={S.emptyDayText}>No entry for this day</Text>
            <Text style={S.emptyDayHint}>Your story is written one day at a time</Text>
          </Animated.View>
        ) : isToday ? (
          <>
            <Animated.View entering={FadeInDown.duration(300).delay(200)}>
              <Text style={S.sectionLabel}>How was today?</Text>
              <View style={S.scaleRow}>
                {CHECK_INS.map((c) => {
                  const active = checkIn === c.value;
                  return (
                    <TouchableOpacity
                      key={c.value}
                      style={S.scaleItem}
                      activeOpacity={0.8}
                      onPress={() => {
                        setCheckIn(c.value);
                        setSelectedMood(c.mood as Mood);
                      }}
                    >
                      <View style={[
                        S.scaleSwatch,
                        { backgroundColor: c.color },
                        active && S.scaleSwatchActive,
                      ]} />
                      <Text style={[S.scaleLabel, active && S.scaleLabelActive]}>{c.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Animated.View>

            {/* ---- Prompt ---- */}
            {selectedMood && prompt ? (
              <Animated.View entering={FadeIn.duration(400)} style={S.promptContainer}>
                <Text style={S.promptText}>{prompt}</Text>
              </Animated.View>
            ) : null}

            {/* ---- Writing area with warmth glow ---- */}
            <Animated.View entering={FadeInDown.duration(300).delay(300)}>
              <Animated.View style={[{ borderRadius: 14 }, warmthStyle]}>
                <View style={[S.writingArea, { backgroundColor: writingBg }]}>
                  <TextInput
                    style={S.writingInput}
                    value={text}
                    onChangeText={setText}
                    placeholder="Write freely..."
                    placeholderTextColor={YogaPalette.textMuted}
                    multiline textAlignVertical="top" scrollEnabled={false}
                  />
                  {text.length > 0 && (
                    <Text style={S.wordCount}>{text.split(/\s+/).filter(Boolean).length} words</Text>
                  )}
                </View>
              </Animated.View>
            </Animated.View>

            {/* ---- Save ---- */}
            {/* Always present: it used to fade in and out as you typed, which
                pulled attention away from writing. Quiet until it is usable. */}
            <View style={S.saveRow}>
              <TouchableOpacity
                style={[
                  S.saveBtn,
                  canSave ? S.saveBtnReady : S.saveBtnIdle,
                  justSaved && S.saveBtnSaved,
                ]}
                onPress={handleSave}
                disabled={saving}
                activeOpacity={0.85}
              >
                <Text style={[
                  S.saveBtnText,
                  canSave ? S.saveBtnTextReady : S.saveBtnTextIdle,
                ]}>
                  {justSaved ? 'Saved' : saving ? 'Saving…' : 'Save entry'}
                </Text>
              </TouchableOpacity>
              {!canSave && (
                <Text style={S.saveHint}>
                  {!checkIn ? 'Choose how today felt' : 'Write a few words'}
                </Text>
              )}
            </View>

            {/* ---- AI Reflection ---- */}
            {aiReflection && (
              <Animated.View entering={FadeInUp.duration(400)} style={S.reflectionCard}>
                <View style={S.reflectionHeader}>
                  <Text style={S.reflectionTitle}>Reflection</Text>
                  <TouchableOpacity
                    onPress={() => setAiReflection(null)}
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  >
                    <Text style={S.reflectionDismiss}>×</Text>
                  </TouchableOpacity>
                </View>
                <Text style={S.reflectionText}>{aiReflection}</Text>
              </Animated.View>
            )}

            {/* ---- Cognitive reframe (for heavy/restless) ---- */}
            {showReframe && (
              <Animated.View entering={FadeInUp.duration(500).delay(300)} style={S.reframeCard}>
                <Text style={S.reframeLabel}>A question to sit with</Text>
                <Text style={S.reframeText}>{reframeQ}</Text>
                <TouchableOpacity onPress={() => setShowReframe(false)} style={S.reframeDismiss}>
                  <Text style={S.reframeDismissText}>Thank you</Text>
                </TouchableOpacity>
              </Animated.View>
            )}
          </>
        ) : null}

        {/* ---- Past entries — below the writing flow, not above it ---- */}
        {allEntries.length > 0 && <Text style={S.pastLabel}>Your month</Text>}
        {allEntries.length > 0 && (
          <MoodCalendar entries={allEntries} selectedDate={selectedDate} onSelectDate={handleSelectDate} />
        )}

        {recentEntries.length > 0 && <Text style={S.pastLabel}>Earlier entries</Text>}
        {recentEntries.length > 0 && (
          <Animated.View entering={FadeInDown.duration(300)} style={S.recentWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={S.recentRow}
            >
              {recentEntries.map(e => {
                const iso = journalDay(e.date);
                const isSelected = selectedDate === iso;
                const d = new Date(e.date);
                return (
                  <TouchableOpacity
                    key={e.id}
                    activeOpacity={0.7}
                    onPress={() => handleSelectDate(iso)}
                    style={[S.recentChip, isSelected && S.recentChipActive]}
                  >
                    <View style={[S.recentDot, { backgroundColor: moodColor(e.mood) }]} />
                    <Text style={[S.recentChipText, isSelected && S.recentChipTextActive]}>
                      {iso === todayISO() ? 'Today' : `${d.getDate()} ${MONTH_NAMES[d.getMonth()].slice(0, 3)}`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Animated.View>
        )}


        {/* ---- Three good things — same screen, below the writing area ---- */}
        {isToday && !viewingPastEntry && (
          <ThreeGoodThings onDone={async () => {
            const all = await getEntries();
            setAllEntries(all);
          }} />
        )}

        <View style={{ height: 48 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const S = StyleSheet.create({
  safe: { flex: 1, backgroundColor: YogaPalette.bg },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 32 },

  // ---- Top row ----
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  headerTitle: { fontSize: 28, fontWeight: '300', color: YogaPalette.text, letterSpacing: 0.3 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  streakBadge: { backgroundColor: hexToRgba('#A0C4B8', 0.15), paddingVertical: 4, paddingHorizontal: 12, borderRadius: 16 },
  streakText: { fontSize: 12, fontWeight: '600', color: '#6B9E8E' },

  // ---- Mode toggle ----

  // ---- Breathing gate ----
  gateContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  gateCircle: {
    width: 180, height: 180, borderRadius: 90, borderWidth: 2,
    backgroundColor: 'transparent',
  },
  gateLabel: { fontSize: 18, fontWeight: '300', color: YogaPalette.textSoft, marginTop: 32, letterSpacing: 0.5 },
  gateSkip: { position: 'absolute', bottom: 60, paddingVertical: 8, paddingHorizontal: 20 },
  gateSkipText: { fontSize: 14, color: YogaPalette.textMuted },

  // ---- Calendar ----
  calCard: {
    backgroundColor: YogaPalette.bgSubtle, borderRadius: 16,
    padding: 14, marginBottom: 20,
  },
  calHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  calNav: { fontSize: 22, color: YogaPalette.textSoft, paddingHorizontal: 8 },
  calMonth: { fontSize: 14, fontWeight: '700', color: YogaPalette.text },
  calDowRow: { flexDirection: 'row', marginBottom: 6 },
  calDow: { flex: 1, textAlign: 'center', fontSize: 10, color: YogaPalette.textMuted },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calCell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 3 },
  calDot: {
    flex: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: 'transparent',
  },
  calDotToday: { borderColor: YogaPalette.text },
  calDay: { fontSize: 11, color: YogaPalette.textMuted },
  calLegend: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' },
  calLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  calLegendSwatch: { width: 10, height: 10, borderRadius: 3 },
  calLegendText: { fontSize: 11, color: YogaPalette.textMuted },
  calLegendTotal: { fontSize: 11, color: YogaPalette.textMuted, marginLeft: 'auto' },
  calEmpty: { fontSize: 12, color: YogaPalette.textMuted, marginTop: 10 },

  recentWrap: { marginBottom: 20 },
  pastLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, color: YogaPalette.textMuted, textTransform: 'uppercase', marginBottom: 10, marginTop: 4 },
  recentRow: { gap: 8, paddingRight: 4 },
  recentChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
    backgroundColor: YogaPalette.bgSubtle,
  },
  recentChipActive: { backgroundColor: YogaPalette.text },
  recentChipText: { fontSize: 13, color: YogaPalette.textSoft, fontWeight: '600' },
  recentChipTextActive: { color: '#FFFFFF' },
  recentDot: { width: 7, height: 7, borderRadius: 4 },

  calendarCard: { backgroundColor: YogaPalette.bgSubtle, borderRadius: 16, padding: 16, marginBottom: 20 },
  calMonthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  calArrow: { fontSize: 28, color: YogaPalette.textSoft, fontWeight: '300', paddingHorizontal: 4 },
  calMonthLabel: { fontSize: 15, fontWeight: '600', color: YogaPalette.text },
  calDayNamesRow: { flexDirection: 'row', marginBottom: 6 },
  calDayName: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '500', color: YogaPalette.textMuted },
  calWeekRow: { flexDirection: 'row', marginBottom: 2 },
  calDayCell: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 42 },
  calDayInner: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  calDaySelected: { backgroundColor: YogaPalette.sage },
  calDayToday: { borderWidth: 1.5, borderColor: YogaPalette.sage },
  calDayText: { fontSize: 13, color: YogaPalette.text, fontWeight: '400' },
  calDayTextSelected: { color: '#FFFFFF', fontWeight: '600' },
  calMoodDot: { width: 4, height: 4, borderRadius: 2, position: 'absolute', bottom: 4 },

  // ---- Mood terrain ----
  terrainContainer: { position: 'relative', marginTop: 4 },
  terrainTitle: { fontSize: 11, color: YogaPalette.textMuted, letterSpacing: 0.5, marginBottom: 8 },
  terrainDate: { position: 'absolute', bottom: 0, fontSize: 9, color: YogaPalette.textMuted },

  // ---- Date header ----
  dateHeader: { fontSize: 20, fontWeight: '300', color: YogaPalette.text, letterSpacing: 0.3, marginBottom: 16 },

  // ---- Past entry view ----
  pastViewCard: { backgroundColor: YogaPalette.bgSubtle, borderRadius: 16, padding: 20 },
  pastViewMoodRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  pastViewMoodDot: { width: 10, height: 10, borderRadius: 5 },
  pastViewMoodLabel: { fontSize: 14, fontWeight: '600', color: YogaPalette.textSoft },
  pastViewPrompt: { fontSize: 14, fontStyle: 'italic', color: YogaPalette.textMuted, lineHeight: 22, marginBottom: 12 },
  pastViewText: { fontSize: 15, color: YogaPalette.text, lineHeight: 24 },
  pastViewReflection: { marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: YogaPalette.border },
  pastViewReflectionLabel: { fontSize: 11, fontWeight: '600', color: YogaPalette.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 },
  pastViewReflectionText: { fontSize: 14, fontStyle: 'italic', color: YogaPalette.textSoft, lineHeight: 22 },

  // ---- Empty day ----
  emptyDay: { alignItems: 'center', paddingTop: 40, paddingBottom: 20 },
  emptyDayText: { fontSize: 15, color: YogaPalette.textMuted, marginBottom: 6 },
  emptyDayHint: { fontSize: 13, fontStyle: 'italic', color: YogaPalette.textMuted, opacity: 0.6 },


  // ---- Mood ----
  sectionLabel: { fontSize: 13, fontWeight: '500', color: YogaPalette.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 14, marginTop: 8 },
  scaleRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  scaleItem: { flex: 1, alignItems: 'center', gap: 8 },
  scaleSwatch: {
    width: '100%', height: 44, borderRadius: 12,
    borderWidth: 2, borderColor: 'transparent', opacity: 0.55,
  },
  scaleSwatchActive: { opacity: 1, borderColor: YogaPalette.text },
  scaleLabel: { fontSize: 11, color: YogaPalette.textMuted },
  scaleLabelActive: { color: YogaPalette.text, fontWeight: '700' },

  moodRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24, gap: 4 },
  moodItem: { alignItems: 'center', width: 44 },
  moodCircle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  moodDot: { width: 8, height: 8, borderRadius: 4 },
  moodLabel: { fontSize: 10, color: YogaPalette.textMuted, marginTop: 6, textAlign: 'center' },

  // ---- Prompt ----
  promptContainer: { marginBottom: 16 },
  promptText: { fontSize: 17, fontStyle: 'italic', color: YogaPalette.textMuted, lineHeight: 26 },

  // ---- Writing area ----
  writingArea: { borderRadius: 14, padding: 16, minHeight: 200, marginBottom: 16 },
  writingInput: { fontSize: 16, lineHeight: 26, color: YogaPalette.text, minHeight: 180, padding: 0 },
  wordCount: { fontSize: 11, color: YogaPalette.textMuted, textAlign: 'right', marginTop: 8 },

  // ---- Save ----
  saveRow: { marginBottom: 24, marginTop: 8, alignItems: 'center' },
  saveBtn: {
    alignSelf: 'stretch',
    paddingVertical: 16, borderRadius: 14, alignItems: 'center',
    borderWidth: 1,
  },
  saveBtnIdle: { backgroundColor: 'transparent', borderColor: YogaPalette.border },
  saveBtnReady: { backgroundColor: YogaPalette.text, borderColor: YogaPalette.text },
  saveBtnSaved: { backgroundColor: '#7FB77E', borderColor: '#7FB77E' },
  saveBtnText: { fontSize: 15, fontWeight: '600', letterSpacing: 0.2 },
  saveBtnTextIdle: { color: YogaPalette.textMuted },
  saveBtnTextReady: { color: '#FFFFFF' },
  saveHint: { fontSize: 12, color: YogaPalette.textMuted, marginTop: 10 },
  btnDisabled: { opacity: 0.45 },

  // ---- Reflection card ----
  reflectionCard: { backgroundColor: YogaPalette.bgSubtle, borderRadius: 14, padding: 18, marginBottom: 16 },
  reflectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  reflectionTitle: { fontSize: 12, fontWeight: '600', color: YogaPalette.textMuted, textTransform: 'uppercase', letterSpacing: 0.8 },
  reflectionDismiss: { fontSize: 18, color: YogaPalette.textMuted, fontWeight: '300' },
  reflectionText: { fontSize: 15, fontStyle: 'italic', color: YogaPalette.textSoft, lineHeight: 24 },

  // ---- Reframe card ----
  reframeCard: {
    backgroundColor: hexToRgba('#B8A0C4', 0.08), borderRadius: 14, padding: 18,
    marginBottom: 16, borderWidth: 1, borderColor: hexToRgba('#B8A0C4', 0.15),
  },
  reframeLabel: { fontSize: 11, fontWeight: '600', color: '#9A85AD', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },
  reframeText: { fontSize: 16, fontStyle: 'italic', color: YogaPalette.textSoft, lineHeight: 24 },
  reframeDismiss: { marginTop: 12, alignSelf: 'flex-start' },
  reframeDismissText: { fontSize: 13, color: YogaPalette.textMuted },

  // ---- Three Good Things ----
  tgtCollapsed: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: 16, borderRadius: 14,
    backgroundColor: YogaPalette.bgSubtle,
    marginBottom: 16,
  },
  tgtCollapsedIcon: { fontSize: 16, color: YogaPalette.textMuted },
  tgtCollapsedTitle: { fontSize: 15, fontWeight: '600', color: YogaPalette.text },
  tgtCollapsedSub: { fontSize: 12, color: YogaPalette.textMuted, marginTop: 2 },
  tgtCollapsedArrow: { fontSize: 20, color: YogaPalette.textMuted, fontWeight: '300' },
  tgtHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 4 },
  tgtClose: { fontSize: 22, color: YogaPalette.textMuted, lineHeight: 24 },

  tgtCard: { backgroundColor: YogaPalette.bgSubtle, borderRadius: 16, padding: 20, marginBottom: 20 },
  tgtTitle: { fontSize: 18, fontWeight: '600', color: YogaPalette.text, marginBottom: 4 },
  tgtHint: { fontSize: 13, color: YogaPalette.textMuted, marginBottom: 16, lineHeight: 18 },
  tgtRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  tgtNum: { fontSize: 16, fontWeight: '300', color: YogaPalette.textMuted, width: 20, textAlign: 'center' },
  tgtInput: {
    flex: 1, fontSize: 15, color: YogaPalette.text, backgroundColor: '#FFFFFF',
    borderRadius: 10, padding: 12, borderWidth: 1, borderColor: YogaPalette.border,
  },
  tgtSave: {
    marginTop: 8, alignSelf: 'center', backgroundColor: YogaPalette.sage,
    paddingVertical: 10, paddingHorizontal: 28, borderRadius: 24,
  },
  tgtSaveText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },

  // ---- Weekly Insight ----
  insightCard: {
    backgroundColor: hexToRgba('#5A8FA3', 0.06), borderRadius: 14, padding: 16,
    marginBottom: 16, borderWidth: 1, borderColor: hexToRgba('#5A8FA3', 0.12),
  },
  insightHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  insightLabel: { fontSize: 11, fontWeight: '600', color: '#5A8FA3', textTransform: 'uppercase', letterSpacing: 0.8 },
  insightDismiss: { fontSize: 18, color: YogaPalette.textMuted, fontWeight: '300' },
  insightText: { fontSize: 14, fontStyle: 'italic', color: YogaPalette.textSoft, lineHeight: 22 },

  // ---- On This Day ----
  otdCard: {
    backgroundColor: hexToRgba('#D4A574', 0.08), borderRadius: 14, padding: 16,
    marginBottom: 16, borderWidth: 1, borderColor: hexToRgba('#D4A574', 0.15),
  },
  otdLabel: { fontSize: 12, fontWeight: '600', color: '#C49A6C', marginBottom: 8 },
  otdMoodRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  otdMoodDot: { width: 8, height: 8, borderRadius: 4 },
  otdMoodLabel: { fontSize: 12, color: YogaPalette.textMuted },
  otdText: { fontSize: 14, color: YogaPalette.textSoft, lineHeight: 21, fontStyle: 'italic' },
});
