import { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, {
  useSharedValue, useAnimatedStyle, withDelay, withSpring,
  withTiming, withRepeat, interpolate, Easing,
} from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { YogaPalette } from '@/constants/theme';
import { clearProfile, getProfile } from '@/utils/planStorage';
import { useRouter } from 'expo-router';
import { getEntries } from '@/utils/journalStorage';
import CompletionRings from '@/components/CompletionRings';

interface SessionRecord {
  id: string;
  pose: string;
  poseName: string;
  symbol: string;
  color: string;
  durationSeconds: number;
  date: string;
}

const POSE_META: Record<string, { symbol: string; color: string; name: string }> = {
  anulom:      { symbol: '∞', color: YogaPalette.anulomColor,    name: 'Anulom Vilom' },
  kapalabhati: { symbol: '☀', color: YogaPalette.kapalColor,     name: 'Kapalabhati'  },
  bhastrika:   { symbol: '◈', color: YogaPalette.bhastrikaColor, name: 'Bhastrika'    },
  bhramari:    { symbol: '🐝', color: YogaPalette.bhramariColor,  name: 'Bhramari'     },
  sheetali:    { symbol: '❄', color: YogaPalette.sheetaliColor,  name: 'Sheetali'     },
  ujjayi:      { symbol: '🌊', color: YogaPalette.ujjayiColor,    name: 'Ujjayi'       },
};

function fmt(s: number) {
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60 > 0 ? `${s % 60}s` : ''}`.trim();
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

// ── Animated stat card ───────────────────────────────────────────────────────
function StatCard({ label, value, color, delay }: { label: string; value: string; color: string; delay: number }) {
  const y = useSharedValue(30);
  const op = useSharedValue(0);
  useEffect(() => {
    y.value = withDelay(delay, withSpring(0, { damping: 18, stiffness: 100 }));
    op.value = withDelay(delay, withTiming(1, { duration: 400 }));
  }, [delay, y, op]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }], opacity: op.value }));
  return (
    <Animated.View style={[H.statCard, style]}>
      <Text style={[H.statValue, { color }]}>{value}</Text>
      <Text style={H.statLabel}>{label}</Text>
    </Animated.View>
  );
}

// ── Monthly Calendar ─────────────────────────────────────────────────────────
function MonthCalendar({ sessions, month, onPrev, onNext, selectedDay, onSelectDay }: {
  sessions: SessionRecord[]; month: Date;
  onPrev: () => void; onNext: () => void;
  selectedDay: number | null; onSelectDay: (day: number | null) => void;
}) {
  const year = month.getFullYear();
  const mo = month.getMonth();
  const firstDay = new Date(year, mo, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, mo + 1, 0).getDate();
  const monthLabel = month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  // Build map of practiced day numbers → total seconds (for heatmap intensity)
  const practicedDays = new Set<number>();
  const dayMinutes: Record<number, number> = {};
  sessions.forEach(s => {
    const d = new Date(s.date);
    if (d.getFullYear() === year && d.getMonth() === mo) {
      practicedDays.add(d.getDate());
      dayMinutes[d.getDate()] = (dayMinutes[d.getDate()] ?? 0) + Math.round(s.durationSeconds / 60);
    }
  });

  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === mo;
  const todayDate = today.getDate();

  const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  // Pad to full rows
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <View style={H.calCard}>
      <View style={H.calHeader}>
        <Pressable onPress={onPrev} hitSlop={12}>
          <Text style={H.calArrow}>‹</Text>
        </Pressable>
        <Text style={H.calMonth}>{monthLabel}</Text>
        <Pressable onPress={onNext} hitSlop={12}>
          <Text style={H.calArrow}>›</Text>
        </Pressable>
      </View>

      <View style={H.calGrid}>
        {WEEKDAYS.map((d, i) => (
          <View key={`wk-${i}`} style={H.calCell}>
            <Text style={H.calWeekday}>{d}</Text>
          </View>
        ))}
        {cells.map((day, i) => {
          const practiced = day !== null && practicedDays.has(day);
          const isToday = isCurrentMonth && day === todayDate;
          // Heatmap intensity: light (< 5min), medium (5-15min), deep (15+min)
          const mins = day !== null ? (dayMinutes[day] ?? 0) : 0;
          const intensity = mins >= 15 ? 1 : mins >= 5 ? 0.7 : mins > 0 ? 0.4 : 0;
          return (
            <View key={`d-${i}`} style={H.calCell}>
              {day !== null ? (
                <Pressable
                  onPress={() => onSelectDay(selectedDay === day ? null : day)}
                  style={[
                    H.calDay,
                    practiced && { backgroundColor: `rgba(90,143,163,${intensity})` },
                    isToday && !practiced && H.calDayToday,
                    selectedDay === day && H.calDaySelected,
                  ]}
                >
                  <Text style={[
                    H.calDayText,
                    practiced && intensity >= 0.7 && H.calDayTextPracticed,
                    practiced && intensity < 0.7 && { color: YogaPalette.anulomColor, fontWeight: '600' as const },
                    isToday && !practiced && { color: YogaPalette.anulomColor },
                    selectedDay === day && { color: '#fff' },
                  ]}>{day}</Text>
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>

      <View style={H.calLegend}>
        <View style={H.calLegendItem}>
          <View style={[H.calLegendDot, { backgroundColor: 'rgba(90,143,163,0.4)' }]} />
          <View style={[H.calLegendDot, { backgroundColor: 'rgba(90,143,163,0.7)' }]} />
          <View style={[H.calLegendDot, { backgroundColor: 'rgba(90,143,163,1)' }]} />
          <Text style={H.calLegendText}>Light → Deep</Text>
        </View>
        <Text style={H.calLegendText}>
          {practicedDays.size} day{practicedDays.size !== 1 ? 's' : ''} this month
        </Text>
      </View>
    </View>
  );
}

// ── Session card with delete ─────────────────────────────────────────────────
function SessionCard({ session, index, onDelete }: {
  session: SessionRecord; index: number; onDelete: () => void;
}) {
  const meta = POSE_META[session.pose] ?? { symbol: '○', color: YogaPalette.sage, name: session.poseName ?? session.pose };
  const color = session.color ?? meta.color;
  const symbol = session.symbol ?? meta.symbol;

  // Cap the stagger: with a long history, index * 80 produced a multi-second
  // cascade and every card animated on mount.
  const enterDelay = Math.min(index, 6) * 60;
  const x = useSharedValue(40);
  const op = useSharedValue(0);
  useEffect(() => {
    x.value = withDelay(enterDelay, withSpring(0, { damping: 20, stiffness: 110 }));
    op.value = withDelay(enterDelay, withTiming(1, { duration: 350 }));
  }, [enterDelay, x, op]);

  // The pulsing ring runs forever, so only the first few (on-screen) cards get
  // one — otherwise a 50-session list keeps 50 infinite animations alive.
  const animateRing = index < 6;
  const ring = useSharedValue(1);
  useEffect(() => {
    if (!animateRing) return;
    ring.value = withRepeat(withTiming(1.3, { duration: 2200, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [animateRing, ring]);
  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ring.value }],
    opacity: interpolate(ring.value, [1, 1.3], [0.3, 0]),
  }));

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], opacity: op.value }));
  const ORB = 44;

  const renderRightActions = () => (
    <Pressable onPress={onDelete} style={H.swipeDelete}>
      <Text style={H.swipeDeleteIcon}>🗑️</Text>
    </Pressable>
  );

  return (
    <Animated.View style={cardStyle}>
      <ReanimatedSwipeable renderRightActions={renderRightActions} overshootRight={false} rightThreshold={40}>
        <View style={H.sessionCard}>
          <View style={[H.sessionAccent, { backgroundColor: color }]} />
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            {/* Orb */}
            <View style={{ width: ORB, height: ORB, alignItems: 'center', justifyContent: 'center' }}>
              <Animated.View style={[{
                position: 'absolute', width: ORB, height: ORB,
                borderRadius: ORB / 2, borderWidth: 1, borderColor: color,
              }, ringStyle]} />
              <View style={{
                width: ORB * 0.65, height: ORB * 0.65, borderRadius: ORB,
                backgroundColor: `${color}18`,
                borderWidth: 1.5, borderColor: `${color}55`,
                alignItems: 'center', justifyContent: 'center',
              }}>
                <Text style={{ color, fontSize: 14, fontWeight: '400' }}>{symbol}</Text>
              </View>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={[H.sessionName, { color }]}>{meta.name}</Text>
              <Text style={H.sessionDate}>{formatDate(session.date)} · {formatTime(session.date)}</Text>
            </View>

            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[H.sessionDuration, { color }]}>{fmt(session.durationSeconds)}</Text>
              <Text style={H.sessionDurationLabel}>duration</Text>
            </View>
          </View>
        </View>
      </ReanimatedSwipeable>
    </Animated.View>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────────
function EmptyState() {
  const scale = useSharedValue(0.8);
  const op = useSharedValue(0);
  const pulse = useSharedValue(1);
  useEffect(() => {
    scale.value = withSpring(1, { damping: 16, stiffness: 80 });
    op.value = withTiming(1, { duration: 600 });
    pulse.value = withRepeat(withTiming(1.08, { duration: 2000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [scale, op, pulse]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }], opacity: op.value }));
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return (
    <Animated.View style={[H.empty, style]}>
      <Animated.Text style={[H.emptySymbol, pulseStyle]}>☯</Animated.Text>
      <Text style={H.emptyTitle}>Your journey begins here</Text>
      <Text style={H.emptySub}>Complete your first practice on the{'\n'}Practice tab to see your history</Text>
    </Animated.View>
  );
}

export default function HistoryScreen() {
  const router = useRouter();
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [calMonth, setCalMonth] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<number | null>(new Date().getDate());
  const [dailyGoalMin, setDailyGoalMin] = useState(10);
  const [weekMinutes, setWeekMinutes] = useState(0);
  const [weekSessions, setWeekSessions] = useState(0);
  const [weekJournalEntries, setWeekJournalEntries] = useState(0);

  useFocusEffect(useCallback(() => {
    AsyncStorage.getItem('yoga_sessions').then(data => {
      if (data) setSessions(JSON.parse(data));
      else setSessions([]);
    });
    // Load weekly stats for completion rings
    AsyncStorage.getItem('yoga_sessions').then(data => {
      if (!data) return;
      const all: SessionRecord[] = JSON.parse(data);
      const weekAgo = Date.now() - 7 * 86400_000;
      const thisWeek = all.filter(s => new Date(s.date).getTime() > weekAgo);
      const totalSec = thisWeek.reduce((sum, s) => sum + s.durationSeconds, 0);
      setWeekMinutes(Math.round(totalSec / 60));
      setWeekSessions(thisWeek.length);
    });
    getEntries().then(entries => {
      const weekAgo = Date.now() - 7 * 86400_000;
      const thisWeek = entries.filter(e => new Date(e.date).getTime() > weekAgo);
      setWeekJournalEntries(thisWeek.length);
    });
    getProfile().then(p => {
      if (p) setDailyGoalMin(p.dailyMinutes * 7); // weekly goal = daily * 7
    });
  }, []));

  const deleteSession = useCallback((id: string) => {
    Alert.alert('Delete Session', 'Remove this session from your history?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: () => {
          const updated = sessions.filter(s => s.id !== id);
          setSessions(updated);
          AsyncStorage.setItem('yoga_sessions', JSON.stringify(updated));
        },
      },
    ]);
  }, [sessions]);

  // This Week: count unique days practiced in last 7 days
  const weekDays = new Set(
    sessions
      .filter(s => Date.now() - new Date(s.date).getTime() < 7 * 86400_000)
      .map(s => new Date(s.date).toDateString())
  ).size;

  // Day Streak: consecutive days practiced ending today (or yesterday)
  const streak = (() => {
    let count = 0;
    const d = new Date();
    // If no session today, check if yesterday had one (allow checking from yesterday)
    const todayStr = d.toDateString();
    const hasTodaySession = sessions.some(s => new Date(s.date).toDateString() === todayStr);
    if (!hasTodaySession) {
      d.setDate(d.getDate() - 1);
    }
    while (true) {
      const day = d.toDateString();
      if (sessions.some(s => new Date(s.date).toDateString() === day)) { count++; d.setDate(d.getDate() - 1); }
      else break;
    }
    return count;
  })();

  const filtered = selectedDay !== null
    ? sessions.filter(s => {
        const d = new Date(s.date);
        return d.getFullYear() === calMonth.getFullYear() && d.getMonth() === calMonth.getMonth() && d.getDate() === selectedDay;
      })
    : sessions;
  // These render inside a plain ScrollView, so every row mounts at once.
  // Cap the unfiltered list; picking a day still shows that day in full.
  const reversed = selectedDay !== null
    ? [...filtered].reverse()
    : [...filtered].reverse().slice(0, 50);

  return (
    <View style={{ flex: 1, backgroundColor: YogaPalette.bg }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={H.scroll} showsVerticalScrollIndicator={false}>

          {/* Reached from Settings now that Journey is not a tab — needs a way back. */}
          <Pressable onPress={() => router.back()} style={H.backRow} hitSlop={12}>
            <Text style={H.backText}>‹ Back</Text>
          </Pressable>

          <View style={H.pageHeader}>
            <Text style={H.pageSymbol}>◎</Text>
            <Text style={H.pageTitle}>Journey</Text>
            <Text style={H.pageSub}>Your path to stillness</Text>
          </View>

          {/* 30-Day Plan Progress — moved to Breathe tab TodayPlanCard */}

          {/* Completion Rings */}
          <CompletionRings
            minutesPracticed={weekMinutes}
            minutesGoal={dailyGoalMin}
            sessionsCompleted={weekSessions}
            sessionsGoal={7}
            journalEntries={weekJournalEntries}
            journalGoal={7}
          />

          <View style={H.statsRow}>
            <StatCard label="This Week" value={`${weekDays}`} color={YogaPalette.anulomColor} delay={0} />
            <StatCard label="Day Streak" value={`${streak}`} color={YogaPalette.bhastrikaColor} delay={80} />
          </View>

          {/* Monthly calendar */}
          <MonthCalendar
            sessions={sessions}
            month={calMonth}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
            onPrev={() => { setCalMonth(m => { const d = new Date(m); d.setMonth(d.getMonth() - 1); return d; }); setSelectedDay(null); }}
            onNext={() => { setCalMonth(m => { const d = new Date(m); d.setMonth(d.getMonth() + 1); return d; }); setSelectedDay(null); }}
          />

          {/* Session list */}
          {reversed.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              <Text style={H.listLabel}>
                {selectedDay !== null
                  ? `${calMonth.toLocaleDateString('en-US', { month: 'short' })} ${selectedDay}`
                  : 'Recent Sessions'}
              </Text>
              {reversed.map((s, i) => (
                <SessionCard
                  key={s.id}
                  session={s}
                  index={i}
                  onDelete={() => deleteSession(s.id)}
                />
              ))}
            </>
          )}

          <Pressable
            style={{
              marginTop: 24,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              paddingVertical: 16,
            }}
            onPress={() => Alert.alert(
              'Start fresh?',
              'Your practice history stays safe. We\'ll just update your wellness profile and create a new plan.',
              [
                { text: 'Not now', style: 'cancel' },
                { text: 'Yes, let\'s go', onPress: async () => {
                  await clearProfile();
                  router.replace('/onboarding/welcome');
                }},
              ]
            )}
          >
            <Text style={{ fontSize: 13, color: YogaPalette.textMuted }}>Things changed?</Text>
            <Text style={{ fontSize: 13, fontWeight: '600', color: YogaPalette.sage, textDecorationLine: 'underline' }}>Retake assessment</Text>
          </Pressable>

          <View style={{ height: 32 }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const H = StyleSheet.create({
  scroll: { paddingHorizontal: 16, paddingBottom: 40 },

  backRow: { paddingVertical: 8, paddingHorizontal: 4 },
  backText: { fontSize: 16, color: YogaPalette.textMuted },
  pageHeader: { alignItems: 'center', paddingTop: 8, paddingBottom: 20 },
  pageSymbol: { fontSize: 34, color: YogaPalette.sage, marginBottom: 4 },
  pageTitle: { fontSize: 30, fontWeight: '800', color: YogaPalette.text, letterSpacing: 0.5 },
  pageSub: { fontSize: 12, color: YogaPalette.textMuted, marginTop: 4, letterSpacing: 0.8, fontStyle: 'italic' },

  // Plan progress
  planCard: {
    marginBottom: 16, padding: 18, borderRadius: 16,
    backgroundColor: YogaPalette.bgSubtle, borderWidth: 1, borderColor: YogaPalette.border,
  },
  planRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  planTitle: { fontSize: 17, fontWeight: '700', color: YogaPalette.text },
  planPhase: { fontSize: 13, color: YogaPalette.textMuted, marginTop: 2 },
  planCircle: {
    width: 42, height: 42, borderRadius: 21, borderWidth: 2,
    borderColor: YogaPalette.text, alignItems: 'center', justifyContent: 'center',
  },
  planPct: { fontSize: 11, fontWeight: '700', color: YogaPalette.text },
  planBar: {
    height: 6, borderRadius: 3, backgroundColor: YogaPalette.bgDeep, overflow: 'hidden' as const, marginBottom: 8,
  },
  planBarFill: { height: 6, borderRadius: 3, backgroundColor: YogaPalette.text },
  planStreak: { fontSize: 12, color: YogaPalette.textMuted },

  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard: {
    flex: 1, borderRadius: 18, padding: 16, alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: YogaPalette.border,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  statValue: { fontSize: 30, fontWeight: '800' },
  statLabel: { fontSize: 10, color: YogaPalette.textMuted, marginTop: 3, letterSpacing: 0.8, textTransform: 'uppercase' },

  // Calendar
  calCard: {
    backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, marginBottom: 24,
    borderWidth: 1, borderColor: YogaPalette.border,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  calHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14,
  },
  calArrow: { fontSize: 28, color: YogaPalette.textMuted, paddingHorizontal: 8 },
  calMonth: { fontSize: 15, fontWeight: '700', color: YogaPalette.text, letterSpacing: 0.5 },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calCell: { width: '14.28%' as any, alignItems: 'center', paddingVertical: 4 },
  calWeekday: { fontSize: 10, fontWeight: '700', color: YogaPalette.textMuted, letterSpacing: 0.5, marginBottom: 4 },
  calDay: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
  },
  calDayText: { fontSize: 13, color: YogaPalette.textSoft },
  calDayPracticed: {
    backgroundColor: YogaPalette.anulomColor,
  },
  calDayTextPracticed: { color: '#FFFFFF', fontWeight: '700' },
  calDayToday: { borderWidth: 1.5, borderColor: YogaPalette.anulomColor },
  calDaySelected: { backgroundColor: YogaPalette.sage, borderWidth: 0 },
  calLegend: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: YogaPalette.border,
  },
  calLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  calLegendDot: { width: 10, height: 10, borderRadius: 5 },
  calLegendText: { fontSize: 11, color: YogaPalette.textMuted },

  listLabel: { fontSize: 11, fontWeight: '700', color: YogaPalette.textMuted, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 12 },

  sessionCard: {
    marginBottom: 10, borderRadius: 18, overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: YogaPalette.border,
    padding: 16,
    flexDirection: 'row', alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  sessionAccent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, borderRadius: 3 },
  sessionName: { fontSize: 15, fontWeight: '700' },
  sessionDate: { fontSize: 11, color: YogaPalette.textMuted, marginTop: 2 },
  sessionDuration: { fontSize: 18, fontWeight: '800' },

  swipeDelete: {
    width: 70, backgroundColor: '#FFFFFF', borderRadius: 18,
    alignItems: 'center', justifyContent: 'center', marginBottom: 10, marginLeft: 8,
    borderWidth: 1, borderColor: YogaPalette.border,
  },
  swipeDeleteIcon: { fontSize: 20, color: '#222' },
  sessionDurationLabel: { fontSize: 9, color: YogaPalette.textMuted, letterSpacing: 0.8, textTransform: 'uppercase' as const, marginTop: 1 },

  empty: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32 },
  emptySymbol: { fontSize: 72, color: YogaPalette.sage, marginBottom: 20 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: YogaPalette.text, textAlign: 'center', marginBottom: 10 },
  emptySub: { fontSize: 14, color: YogaPalette.textMuted, textAlign: 'center', lineHeight: 22 },
});
