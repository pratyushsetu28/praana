import { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { YogaPalette } from '@/constants/theme';
import { getPlan, getProgress, getTodayDayNumber, type PlanDay, type PlanExercise, type CompletedDay } from '@/utils/planStorage';
import { summarizePlanDay } from '@/utils/planSummary';

const PHASES: Record<string, string> = { foundation: 'Build your rhythm', building: 'Grow your practice', deepening: 'Find your focus', mastery: 'Make it your own' };
interface Props { onStartExercise: (exercise: PlanExercise) => void; refreshKey?: number }

export default function TodayPlanCard({ onStartExercise, refreshKey = 0 }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [day, setDay] = useState<PlanDay | null>(null);
  const [progress, setProgress] = useState<CompletedDay>();
  const [hasPlan, setHasPlan] = useState(false);
  const [daysCompleted, setDaysCompleted] = useState(0);
  const [error, setError] = useState(false);
  useFocusEffect(useCallback(() => {
    let alive = true;
    (async () => {
      try {
        const plan = await getPlan();
        const saved = await getProgress();
        if (!alive) return;
        const number = plan ? getTodayDayNumber(plan) : null;
        setHasPlan(Boolean(plan));
        setDay(plan?.days.find(item => item.dayNumber === number) ?? null);
        setProgress(saved.completedDays.find(item => item.dayNumber === number));
        setDaysCompleted(saved.completedDays.filter(item => item.completionPct >= 100).length);
        setError(false);
      } catch { if (alive) setError(true); }
      finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [refreshKey]));

  if (loading) return <View style={S.card}><ActivityIndicator color={YogaPalette.anulomColor} accessibilityLabel="Loading today's plan" /></View>;
  if (!day) return (
    <View style={S.card}>
      <Text style={S.eyebrow}>YOUR 30-DAY JOURNEY</Text>
      <Text style={S.title}>{error ? 'Your plan is taking a moment' : hasPlan ? 'Keep your practice growing' : 'A little direction, every day'}</Text>
      <Text style={S.description}>{error ? 'Open your plan to try again.' : hasPlan ? `${daysCompleted} days completed. Revisit your journey or choose a practice below.` : 'Build a breathing and meditation plan around your goals.'}</Text>
      <TouchableOpacity style={S.button} onPress={() => router.push(hasPlan || error ? '/(tabs)/plan' : '/onboarding/welcome')}>
        <Text style={S.buttonText}>{hasPlan || error ? 'View my plan' : 'Build my plan'} →</Text>
      </TouchableOpacity>
    </View>
  );
  const summary = summarizePlanDay(day, progress);
  return (
    <View style={S.card}>
      <View style={S.topRow}>
        <Text style={S.eyebrow}>DAY {day.dayNumber} OF 30</Text>
        <Text style={S.time}>{summary.allDone ? 'Complete' : `~${summary.remainingMinutes} min left`}</Text>
      </View>
      <Text style={S.title}>{summary.allDone ? 'You showed up for yourself' : PHASES[day.phase]}</Text>
      <Text style={S.description}>{summary.allDone ? 'Your practice is complete. Take this feeling into the rest of your day.' : day.isRestDay ? 'A lighter day. Breathe gently, then settle into stillness.' : 'Follow your breathing practice with a moment of meditation.'}</Text>
      <View style={S.progressTrack} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: day.exercises.length, now: summary.completed }}>
        <View style={[S.progressFill, { width: `${summary.completed / Math.max(1, day.exercises.length) * 100}%` }]} />
      </View>
      <Text style={S.progressText}>{summary.completed} of {day.exercises.length} practices complete today</Text>
      <View style={S.steps}>
        {summary.items.map((item, index) => {
          const isNext = summary.next === item;
          return (
            <TouchableOpacity key={item.exercise.pranayamaId} disabled={item.done} style={[S.step, isNext && S.nextStep]} onPress={() => onStartExercise(item.exercise)} accessibilityLabel={`${item.exercise.pranayamaName}, ${item.exercise.minutes} minutes${item.done ? ', completed' : ''}`}>
              <View style={[S.stepNumber, item.done && S.doneNumber]}><Text style={[S.numberText, item.done && { color: '#FFFFFF' }]}>{item.done ? '✓' : index + 1}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={[S.stepName, item.done && S.doneName]}>{item.exercise.pranayamaName}</Text>
                <Text style={S.stepDetail}>{item.exercise.minutes} min · {item.done ? 'Done' : item.actualSeconds > 0 ? 'Continue where you left off' : item.exercise.pranayamaId === 'meditation' ? 'Settle into stillness' : 'Guided breathing'}</Text>
              </View>
              {!item.done && <Text style={S.arrow}>›</Text>}
            </TouchableOpacity>
          );
        })}
      </View>
      <TouchableOpacity style={S.button} onPress={() => summary.next ? onStartExercise(summary.next.exercise) : router.push('/(tabs)/journal')} activeOpacity={0.85}>
        <Text style={S.buttonText}>{summary.allDone ? 'Reflect on today' : summary.started ? 'Continue today’s practice' : `Begin day ${day.dayNumber}`} →</Text>
      </TouchableOpacity>
      <TouchableOpacity style={S.planLink} onPress={() => router.push('/(tabs)/plan')}>
        <Text style={S.linkText}>See your 30-day plan</Text><Text style={S.journeyProgress}>{daysCompleted}/30 days complete</Text>
      </TouchableOpacity>
    </View>
  );
}
const S = StyleSheet.create({
  card: { marginHorizontal: 20, marginBottom: 24, padding: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFE8E4', borderRadius: 24 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  eyebrow: { color: YogaPalette.anulomColor, fontWeight: '700', fontSize: 11, letterSpacing: 1.5 },
  time: { color: YogaPalette.textMuted, fontSize: 12 },
  title: { color: YogaPalette.text, fontSize: 25, fontWeight: '400', lineHeight: 31, marginBottom: 8 },
  description: { color: YogaPalette.textMuted, fontSize: 14, lineHeight: 21, marginBottom: 18 },
  progressTrack: { height: 5, backgroundColor: '#EDF1EE', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 5, backgroundColor: '#6B9E78', borderRadius: 4 },
  progressText: { color: YogaPalette.textMuted, fontSize: 11, marginTop: 7, marginBottom: 15 },
  steps: { gap: 6, marginBottom: 16 },
  step: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 10, gap: 12, borderRadius: 13 },
  nextStep: { backgroundColor: '#F0F5F3' },
  stepNumber: { width: 27, height: 27, borderRadius: 14, backgroundColor: '#E8EDEA', alignItems: 'center', justifyContent: 'center' },
  doneNumber: { backgroundColor: '#6B9E78' },
  numberText: { fontSize: 12, fontWeight: '600', color: YogaPalette.text },
  stepName: { fontSize: 14, color: YogaPalette.text, fontWeight: '600' },
  doneName: { color: YogaPalette.textMuted },
  stepDetail: { fontSize: 11, color: YogaPalette.textMuted, marginTop: 4 },
  arrow: { fontSize: 23, color: YogaPalette.anulomColor },
  button: { paddingVertical: 16, paddingHorizontal: 10, borderRadius: 15, backgroundColor: YogaPalette.anulomColor, alignItems: 'center' },
  buttonText: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
  planLink: { marginTop: 16, flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  linkText: { color: YogaPalette.anulomColor, fontSize: 12, fontWeight: '600' },
  journeyProgress: { color: YogaPalette.textMuted, fontSize: 11 },
});
