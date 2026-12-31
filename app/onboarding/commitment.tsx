import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withDelay } from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { YogaPalette } from '../../constants/theme';
import OnboardingBack from '@/components/OnboardingBack';
import TimePickerModal, { from24Hour } from '@/components/TimePickerModal';

const { width } = Dimensions.get('window');

const TIME_OPTIONS = [
  { minutes: 5 as const,  emoji: '⚡', label: '5 min',   desc: 'A mindful reset between tasks' },
  { minutes: 10 as const, emoji: '🌿', label: '10 min',  desc: 'The sweet spot for daily practice' },
  { minutes: 15 as const, emoji: '🧘', label: '15 min',  desc: 'Deep enough to feel the shift' },
  { minutes: 20 as const, emoji: '🪷', label: '20+ min', desc: 'Full immersion — transformative' },
];

const TIMES_OF_DAY = [
  { id: 'morning' as const,  emoji: '🌅', label: 'Morning', desc: 'Start your day centered' },
  { id: 'evening' as const,  emoji: '🌙', label: 'Evening', desc: 'Unwind and release the day' },
  { id: 'anytime' as const,  emoji: '🕐', label: 'Flexible', desc: 'Whenever feels right' },
];


export default function Commitment() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Pre-selected so the whole step can be passed with zero taps; every choice
  // here is adjustable later in Settings.
  const [minutes, setMinutes] = useState<5 | 10 | 15 | 20>(10);
  const [time, setTime] = useState<'morning' | 'evening' | 'anytime'>('anytime');
  // On by default: a daily practice app with no reminder is a practice app
  // people forget. Still one tap to turn off.
  const [reminderSet, setReminderSet] = useState(true);
  // Tracks a deliberate "turn off" so the time-of-day effect can't undo it.
  const userChoseRef = useRef(false);
  const [showClock, setShowClock] = useState(false);


  // Saved display values
  const [savedHour, setSavedHour] = useState(7);
  const [savedMin, setSavedMin] = useState(0);
  const [savedAmPm, setSavedAmPm] = useState<'AM' | 'PM'>('AM');

  const headOp = useSharedValue(0);
  const contentOp = useSharedValue(0);

  // Restore duration / time-of-day / reminder when navigating back.
  useEffect(() => {
    AsyncStorage.getItem('onboarding_commitment').then(raw => {
      if (!raw) return;
      try {
        const c = JSON.parse(raw);
        if (c.dailyMinutes) setMinutes(c.dailyMinutes);
        if (c.preferredTime) setTime(c.preferredTime);
        if (c.remindersEnabled && c.reminderHour != null) {
          const { hour, ampm } = from24Hour(c.reminderHour);
          setSavedHour(hour);
          setSavedAmPm(ampm);
          setSavedMin(c.reminderMinute ?? 0);
          setReminderSet(true);
        } else if (c.remindersEnabled === false) {
          // They turned it off on purpose — don't switch it back on.
          setReminderSet(false);
          userChoseRef.current = true;
        }
      } catch {}
    });
  }, []);

  useEffect(() => {
    headOp.value = withTiming(1, { duration: 500 });
    contentOp.value = withDelay(200, withTiming(1, { duration: 500 }));
  }, []);

  // Choosing a practice slot sets the reminder to match it, and switches the
  // reminder on. Changing the slot re-times an already-on reminder.
  useEffect(() => {
    if (time === 'morning') {
      setSavedHour(7); setSavedMin(0); setSavedAmPm('AM');
    } else if (time === 'evening') {
      setSavedHour(7); setSavedMin(0); setSavedAmPm('PM');
    } else if (time === 'anytime') {
      setSavedHour(8); setSavedMin(0); setSavedAmPm('AM');
    }
    // Only auto-enable if the user hasn't explicitly turned it off.
    if (!userChoseRef.current) setReminderSet(true);
  }, [time]);

  const headStyle = useAnimatedStyle(() => ({
    opacity: headOp.value,
    transform: [{ translateY: (1 - headOp.value) * 15 }],
  }));
  const contentStyle = useAnimatedStyle(() => ({ opacity: contentOp.value }));

  // Nothing on this step is mandatory — sensible defaults are pre-selected.
  const canContinue = true;

  const get24Hour = (h: number, ap: string) => {
    if (ap === 'AM') return h === 12 ? 0 : h;
    return h === 12 ? 12 : h + 12;
  };

  const next = async () => {
    await AsyncStorage.setItem('onboarding_commitment', JSON.stringify({
      dailyMinutes: minutes,
      preferredTime: time,
      // Absent when the user skipped the reminder — no notification is scheduled.
      reminderHour: reminderSet ? get24Hour(savedHour, savedAmPm) : null,
      reminderMinute: reminderSet ? savedMin : null,
      remindersEnabled: reminderSet,
    }));
    router.push('/onboarding/profile');
  };

  const displayTime = `${savedHour}:${savedMin.toString().padStart(2, '0')} ${savedAmPm}`;

  return (
    <View style={S.container}>
      <OnboardingBack />
      <View style={S.progress}>
        {[1, 2, 3, 4, 5, 6].map(i => (
          <View key={i} style={[S.dot, i <= 5 && S.dotActive]} />
        ))}
      </View>

      <Animated.View style={headStyle}>
        <Text style={S.step}>Step 5 of 6</Text>
        <Text style={S.title}>Your daily commitment</Text>
        <Text style={S.hint}>
          There&apos;s no wrong answer — and you can change{'\n'}
          any of this later in Settings.
        </Text>
      </Animated.View>

      <Animated.View style={[{ flex: 1 }, contentStyle]}>
        <ScrollView showsVerticalScrollIndicator contentContainerStyle={{ paddingBottom: 20 }}>
          <View style={S.options}>
            {TIME_OPTIONS.map(opt => {
              const active = minutes === opt.minutes;
              return (
                <TouchableOpacity
                  key={opt.minutes}
                  style={[S.option, active && S.optionActive]}
                  activeOpacity={0.7}
                  onPress={() => setMinutes(opt.minutes)}
                >
                  <Text style={S.optEmoji}>{opt.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[S.optLabel, active && S.optLabelActive]}>{opt.label}</Text>
                    <Text style={[S.optDesc, active && S.optDescActive]}>{opt.desc}</Text>
                  </View>
                  {active && <Text style={S.check}>✓</Text>}
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={S.section}>When do you usually practice?</Text>
          <View style={S.timeRow}>
            {TIMES_OF_DAY.map(t => {
              const active = time === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  style={[S.timeCard, active && S.timeCardActive]}
                  activeOpacity={0.7}
                  onPress={() => setTime(t.id)}
                >
                  <Text style={S.timeEmoji}>{t.emoji}</Text>
                  <Text style={[S.timeLabel, active && S.timeLabelActive]}>{t.label}</Text>
                  <Text style={[S.timeDesc, active && S.timeDescActive]}>{t.desc}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <>
              <Text style={S.section}>Remind me <Text style={S.optional}>· optional</Text></Text>
              <TouchableOpacity
                style={S.reminderBtn}
                activeOpacity={0.7}
                onPress={() => setShowClock(true)}
              >
                <Text style={S.bellEmoji}>🔔</Text>
                <Text style={S.reminderText}>
                  {reminderSet ? `Every day at ${displayTime}` : 'No daily reminder'}
                </Text>
                <Text style={S.reminderAction}>{reminderSet ? 'Change' : 'Set'}</Text>
              </TouchableOpacity>
              {reminderSet ? (
                <TouchableOpacity
                  onPress={() => { userChoseRef.current = true; setReminderSet(false); }}
                  style={S.clearReminder}
                  activeOpacity={0.7}
                >
                  <Text style={S.clearReminderText}>Turn off reminder</Text>
                </TouchableOpacity>
              ) : (
                <Text style={S.reminderHint}>
                  Tap to pick a time, or leave it off — you can change this later in Settings.
                </Text>
              )}
          </>
        </ScrollView>
      </Animated.View>

      <TouchableOpacity
        style={[S.btn, !canContinue && S.btnDisabled]}
        activeOpacity={0.8}
        disabled={!canContinue}
        onPress={next}
      >
        <Text style={[S.btnText, !canContinue && S.btnTextDisabled]}>Continue</Text>
      </TouchableOpacity>
      <View style={{ height: Math.max(insets.bottom, 20) + 20 }} />

      <TimePickerModal
        visible={showClock}
        initialHour24={get24Hour(savedHour, savedAmPm)}
        initialMinute={savedMin}
        onCancel={() => setShowClock(false)}
        onConfirm={(h24, m) => {
          const { hour, ampm } = from24Hour(h24);
          setSavedHour(hour);
          setSavedMin(m);
          setSavedAmPm(ampm);
          setReminderSet(true);
          setShowClock(false);
        }}
      />
    </View>
  );
}

const S = StyleSheet.create({
  container: { flex: 1, backgroundColor: YogaPalette.bg, paddingHorizontal: 24, paddingTop: 60 },
  progress: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 32 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: YogaPalette.bgDeep },
  dotActive: { backgroundColor: YogaPalette.text, width: 24 },
  step: { fontSize: 14, color: YogaPalette.textMuted, marginBottom: 8 },
  title: { fontSize: 28, fontWeight: '700', color: YogaPalette.text, letterSpacing: -0.5, marginBottom: 8 },
  hint: { fontSize: 15, color: YogaPalette.textMuted, marginBottom: 24, lineHeight: 22 },
  section: { fontSize: 17, fontWeight: '600', color: YogaPalette.text, marginTop: 28, marginBottom: 14 },

  options: { gap: 10 },
  option: {
    padding: 16, borderRadius: 14, backgroundColor: YogaPalette.bgSubtle,
    flexDirection: 'row', alignItems: 'center', gap: 14,
  },
  optionActive: { backgroundColor: YogaPalette.text },
  optEmoji: { fontSize: 22 },
  optLabel: { fontSize: 17, fontWeight: '600', color: YogaPalette.text },
  optLabelActive: { color: '#FFFFFF' },
  optDesc: { fontSize: 13, color: YogaPalette.textMuted, marginTop: 2 },
  optDescActive: { color: 'rgba(255,255,255,0.7)' },
  check: { fontSize: 18, color: '#FFFFFF', fontWeight: '700' },

  timeRow: { flexDirection: 'row', gap: 10 },
  timeCard: {
    flex: 1, paddingVertical: 16, paddingHorizontal: 8, borderRadius: 14,
    backgroundColor: YogaPalette.bgSubtle, alignItems: 'center', gap: 6,
  },
  timeCardActive: { backgroundColor: YogaPalette.text },
  timeEmoji: { fontSize: 26 },
  timeLabel: { fontSize: 14, fontWeight: '600', color: YogaPalette.text },
  timeLabelActive: { color: '#FFFFFF' },
  timeDesc: { fontSize: 10, color: YogaPalette.textMuted, textAlign: 'center', marginTop: 2 },
  timeDescActive: { color: 'rgba(255,255,255,0.6)' },

  optional: { fontSize: 12, color: YogaPalette.textMuted, fontWeight: '400' },
  reminderHint: { fontSize: 12, color: YogaPalette.textMuted, marginTop: 8, lineHeight: 18 },
  clearReminder: { paddingVertical: 10, alignItems: 'center' },
  clearReminderText: { fontSize: 13, color: YogaPalette.textMuted },

  reminderBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: 16, borderRadius: 14, backgroundColor: YogaPalette.bgSubtle,
  },
  bellEmoji: { fontSize: 22 },
  reminderText: { flex: 1, fontSize: 18, fontWeight: '600', color: YogaPalette.text },
  reminderAction: { fontSize: 14, color: YogaPalette.textMuted },

  btn: { width: width - 48, paddingVertical: 18, borderRadius: 16, backgroundColor: YogaPalette.text, alignItems: 'center' },
  btnDisabled: { backgroundColor: YogaPalette.bgDeep },
  btnText: { fontSize: 17, fontWeight: '600', color: '#FFFFFF' },
  btnTextDisabled: { color: YogaPalette.textMuted },
});
