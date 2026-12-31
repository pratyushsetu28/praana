import { useState, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { YogaPalette } from '@/constants/theme';
import { getTodayWisdom } from '@/utils/wisdomDrops';
import { selectPranayama } from './(tabs)/index';

const DONE_COLOR = '#7FB77E';      // light green — finished
const PARTIAL_COLOR = '#D9B26F';   // amber — started but short
import { getPlan, getProgress, getTodayDayNumber, type PranayamaPlan, type PlanDay, type PlanProgress } from '@/utils/planStorage';

const PHASE_COLORS: Record<string, string> = {
  foundation: '#8B9E8B',
  building: '#6B8E6B',
  deepening: '#4A7A4A',
  mastery: '#2E6B2E',
};

const PHASE_LABELS: Record<string, string> = {
  foundation: 'Foundation',
  building: 'Building',
  deepening: 'Deepening',
  mastery: 'Mastery',
};

const PRANAYAMA_COLORS: Record<string, string> = {
  anulom: YogaPalette.anulomColor,
  kapalabhati: YogaPalette.kapalColor,
  bhastrika: YogaPalette.bhastrikaColor,
};

export default function PlanScreen() {
  const router = useRouter();
  const [plan, setPlan] = useState<PranayamaPlan | null>(null);
  const [progress, setProgress] = useState<PlanProgress | null>(null);
  // Start in a loading state: plan is null while AsyncStorage resolves, which
  // used to flash "No plan generated yet" on every open.
  const [loading, setLoading] = useState(true);
  const wisdom = useMemo(() => getTodayWisdom(), []);

  // Reload on focus so a plan created during onboarding shows up immediately.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        const p = await getPlan();
        const pr = await getProgress();
        if (!alive) return;
        setPlan(p);
        setProgress(pr);
        setLoading(false);
      })();
      return () => { alive = false; };
    }, []),
  );

  const startExercise = useCallback((pranayamaId: string, minutes: number) => {
    if (pranayamaId === 'meditation') {
      router.push({ pathname: '/meditate', params: { minutes: String(minutes) } });
      return;
    }
    // begin=true starts the session outright rather than just landing on the tab.
    selectPranayama(pranayamaId, true);
    router.push('/(tabs)');
  }, [router]);

  if (loading) {
    return (
      <View style={S.root}>
        <SafeAreaView style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 32 }}>
          <Text style={S.loadQuote}>&quot;{wisdom.text}&quot;</Text>
          <Text style={S.loadSource}>— {wisdom.source}</Text>
        </SafeAreaView>
      </View>
    );
  }

  if (!plan) {
    return (
      <View style={S.root}>
        <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={S.emptyText}>No plan generated yet.</Text>
          <Text style={S.emptyHint}>Complete the onboarding to get your personalized 30-day plan.</Text>
        </SafeAreaView>
      </View>
    );
  }

  const todayNum = plan ? getTodayDayNumber(plan) : null;

  const completedDayNums = new Set(
    (progress?.completedDays ?? []).filter(d => d.completionPct >= 100).map(d => d.dayNumber)
  );

  const phases = ['foundation', 'building', 'deepening', 'mastery'];

  return (
    <View style={S.root}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={S.header}>
          {router.canGoBack() && (
            <TouchableOpacity onPress={() => router.back()} style={S.backBtn}>
              <Text style={S.backText}>←</Text>
            </TouchableOpacity>
          )}
          <View>
            <Text style={S.headerTitle}>Your 30-Day Plan</Text>
            <Text style={S.headerSub}>
              {completedDayNums.size}/30 days completed
            </Text>
          </View>
        </View>

        <ScrollView style={S.scroll} contentContainerStyle={S.scrollContent}>
          {phases.map(phase => {
            const phaseDays = plan.days.filter(d => d.phase === phase);
            if (phaseDays.length === 0) return null;
            return (
              <View key={phase} style={S.phaseSection}>
                <View style={[S.phaseBadge, { backgroundColor: PHASE_COLORS[phase] }]}>
                  <Text style={S.phaseLabel}>{PHASE_LABELS[phase]}</Text>
                  <Text style={S.phaseRange}>
                    Days {phaseDays[0].dayNumber}–{phaseDays[phaseDays.length - 1].dayNumber}
                  </Text>
                </View>

                {phaseDays.map(day => {
                  const done = completedDayNums.has(day.dayNumber);
                  return (
                    <View key={day.dayNumber} style={[S.dayCard, done && S.dayCardDone]}>
                      <View style={S.dayHeader}>
                        <View style={S.dayNumRow}>
                          {done && <Text style={S.checkmark}>✓</Text>}
                          <Text style={[S.dayNum, done && S.dayNumDone]}>
                            Day {day.dayNumber}
                          </Text>
                          {day.isRestDay && (
                            <View style={S.restBadge}>
                              <Text style={S.restText}>Rest</Text>
                            </View>
                          )}
                        </View>
                        <Text style={S.dayMins}>~{day.totalMinutes} min</Text>
                      </View>

                      <View style={S.exercises}>
                        {day.exercises.map((ex, i) => {
                          const rec = progress?.completedDays
                            .find(d => d.dayNumber === day.dayNumber)?.exercises
                            .find(e => e.pranayamaId === ex.pranayamaId);
                          const exDone = rec?.completed === true;
                          // Started but stopped short of the target — "partial",
                          // distinct from both done and untouched.
                          const exPartial = !!rec && !rec.completed && rec.actualDurationSeconds > 0;
                          const isToday = day.dayNumber === todayNum;

                          return (
                            <TouchableOpacity
                              key={i}
                              activeOpacity={isToday ? 0.7 : 1}
                              disabled={!isToday}
                              onPress={() => startExercise(ex.pranayamaId, ex.minutes)}
                              style={[
                                S.exRow,
                                exDone && S.exRowDone,
                                exPartial && S.exRowPartial,
                              ]}
                            >
                              <View style={[S.exDot, {
                                backgroundColor: exDone
                                  ? DONE_COLOR
                                  : exPartial
                                    ? PARTIAL_COLOR
                                    : (PRANAYAMA_COLORS[ex.pranayamaId] || YogaPalette.text),
                              }]} />
                              <Text style={[S.exName, exDone && S.exNameDone]}>
                                {ex.pranayamaName}
                              </Text>
                              {exDone ? (
                                <Text style={S.exStatusDone}>✓ done</Text>
                              ) : exPartial ? (
                                <Text style={S.exStatusPartial}>partial</Text>
                              ) : (
                                <Text style={S.exRounds}>{ex.pranayamaId === 'meditation' ? `${ex.minutes} min` : `${ex.rounds} rounds`}</Text>
                              )}
                              {isToday && !exDone && <Text style={S.exGo}>›</Text>}
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      {day.note ? (
                        <Text style={S.note}>&quot;{day.note}&quot;</Text>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            );
          })}

          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const S = StyleSheet.create({
  root: { flex: 1, backgroundColor: YogaPalette.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: YogaPalette.border,
  },
  backBtn: { padding: 8 },
  exRowDone: { backgroundColor: 'rgba(127,183,126,0.14)', borderRadius: 8 },
  exRowPartial: { backgroundColor: 'rgba(217,178,111,0.16)', borderRadius: 8 },
  exNameDone: { color: YogaPalette.textMuted, textDecorationLine: 'line-through' },
  exStatusDone: { fontSize: 12, color: DONE_COLOR, fontWeight: '700' },
  exStatusPartial: { fontSize: 12, color: PARTIAL_COLOR, fontWeight: '700' },
  exGo: { fontSize: 18, color: YogaPalette.textMuted, marginLeft: 6 },
  loadQuote: {
    fontSize: 17, lineHeight: 27, color: YogaPalette.text,
    fontStyle: 'italic', textAlign: 'center',
  },
  loadSource: {
    fontSize: 12, color: YogaPalette.textMuted, textAlign: 'center', marginTop: 14,
  },
  backText: { fontSize: 24, color: YogaPalette.text },
  headerTitle: { fontSize: 18, fontWeight: '700', color: YogaPalette.text },
  headerSub: { fontSize: 12, color: YogaPalette.textMuted, marginTop: 1 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16 },
  emptyText: { fontSize: 18, fontWeight: '600', color: YogaPalette.text },
  emptyHint: { fontSize: 14, color: YogaPalette.textMuted, marginTop: 8, textAlign: 'center', paddingHorizontal: 40 },

  phaseSection: { marginBottom: 24 },
  phaseBadge: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  phaseLabel: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  phaseRange: { fontSize: 13, color: 'rgba(255,255,255,0.8)' },

  dayCard: {
    backgroundColor: YogaPalette.bgSubtle,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: YogaPalette.border,
  },
  dayCardDone: { opacity: 0.6 },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  dayNumRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dayNum: { fontSize: 15, fontWeight: '700', color: YogaPalette.text },
  dayNumDone: { textDecorationLine: 'line-through' },
  dayMins: { fontSize: 12, color: YogaPalette.textMuted },
  checkmark: { fontSize: 16, fontWeight: '700', color: '#4CAF50' },
  restBadge: {
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  restText: { fontSize: 11, fontWeight: '600', color: '#1565C0' },

  exercises: { gap: 4, marginBottom: 6 },
  exRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  exDot: { width: 8, height: 8, borderRadius: 4 },
  exName: { fontSize: 13, color: YogaPalette.text, flex: 1 },
  exRounds: { fontSize: 12, color: YogaPalette.textMuted },

  note: {
    fontSize: 12,
    fontStyle: 'italic',
    color: YogaPalette.textMuted,
    marginTop: 4,
    lineHeight: 16,
  },
});
