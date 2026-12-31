import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Dimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withDelay } from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { YogaPalette } from '../../constants/theme';
import OnboardingBack from '@/components/OnboardingBack';
import { HEALTH_OPTIONS, type HealthCondition } from '../../utils/feelings';

const { width } = Dimensions.get('window');

const AGE_GROUPS = [
  { value: '18-25', emoji: '🌱', label: '18–25' },
  { value: '26-35', emoji: '🌿', label: '26–35' },
  { value: '36-50', emoji: '🌳', label: '36–50' },
  { value: '50+',   emoji: '🏔', label: '50+' },
] as const;

const EXPERIENCE_LEVELS = [
  { id: 'none' as const, emoji: '🌱', label: 'Brand new', desc: 'Never done breathwork before' },
  { id: 'some' as const, emoji: '🌿', label: 'Tried a few times', desc: 'I know the basics but not consistent' },
  { id: 'regular' as const, emoji: '🧘', label: 'Regular practitioner', desc: 'Breathwork is part of my routine' },
];

const HEALTH_DISPLAY: Record<string, { emoji: string; desc: string }> = {
  none:        { emoji: '✅', desc: 'All clear' },
  high_bp:     { emoji: '💓', desc: 'We\'ll skip intense techniques' },
  pregnancy:   { emoji: '🤰', desc: 'Gentle practices only' },
  respiratory: { emoji: '🫁', desc: 'We\'ll adjust breath ratios' },
  heart:       { emoji: '❤️', desc: 'Safe, calming exercises only' },
};

export default function AboutYou() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [age, setAge] = useState<string | null>(null);
  const [experience, setExperience] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthCondition[]>([]);

  const headOp = useSharedValue(0);
  const contentOp = useSharedValue(0);

  // Restore age / experience / health when navigating back.
  useEffect(() => {
    AsyncStorage.getItem('onboarding_about').then(raw => {
      if (!raw) return;
      try {
        const a = JSON.parse(raw);
        if (a.ageGroup) setAge(a.ageGroup);
        if (a.experience) setExperience(a.experience);
        if (Array.isArray(a.healthConditions)) setHealth(a.healthConditions);
      } catch {}
    });
  }, []);

  useEffect(() => {
    headOp.value = withTiming(1, { duration: 500 });
    contentOp.value = withDelay(200, withTiming(1, { duration: 500 }));
  }, []);

  const headStyle = useAnimatedStyle(() => ({
    opacity: headOp.value,
    transform: [{ translateY: (1 - headOp.value) * 15 }],
  }));
  const contentStyle = useAnimatedStyle(() => ({ opacity: contentOp.value }));

  const toggleHealth = (id: HealthCondition) => {
    if (id === 'none') { setHealth(['none']); return; }
    setHealth(prev => {
      const without = prev.filter(h => h !== 'none');
      if (without.includes(id)) return without.filter(h => h !== id);
      return [...without, id];
    });
  };

  const canContinue = age && experience;

  const next = async () => {
    await AsyncStorage.setItem('onboarding_about', JSON.stringify({
      ageGroup: age,
      experience,
      healthConditions: health.length === 0 ? ['none'] : health,
    }));
    router.push('/onboarding/commitment');
  };

  return (
    <View style={S.container}>
      <OnboardingBack />
      <View style={S.progress}>
        {[1, 2, 3, 4, 5, 6].map(i => (
          <View key={i} style={[S.dot, i <= 4 && S.dotActive]} />
        ))}
      </View>

      <Animated.View style={headStyle}>
        <Text style={S.step}>Step 4 of 6</Text>
        <Text style={S.title}>Let&apos;s get to know you</Text>
        <Text style={S.hint}>This helps us personalize your practice safely.</Text>
      </Animated.View>

      <Animated.View style={[{ flex: 1 }, contentStyle]}>
        <ScrollView showsVerticalScrollIndicator contentContainerStyle={{ paddingBottom: 100 }}>
          <Text style={S.section}>Your age</Text>
          <View style={S.ageRow}>
            {AGE_GROUPS.map(g => (
              <TouchableOpacity
                key={g.value}
                style={[S.ageCard, age === g.value && S.ageCardActive]}
                activeOpacity={0.7}
                onPress={() => setAge(g.value)}
              >
                <Text style={S.ageEmoji}>{g.emoji}</Text>
                <Text style={[S.ageLabel, age === g.value && S.ageLabelActive]}>{g.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={S.section}>Your breathing experience</Text>
          <View style={S.options}>
            {EXPERIENCE_LEVELS.map(exp => (
              <TouchableOpacity
                key={exp.id}
                style={[S.option, experience === exp.id && S.optionActive]}
                activeOpacity={0.7}
                onPress={() => setExperience(exp.id)}
              >
                <Text style={S.optEmoji}>{exp.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[S.optLabel, experience === exp.id && S.optLabelActive]}>{exp.label}</Text>
                  <Text style={[S.optDesc, experience === exp.id && S.optDescActive]}>{exp.desc}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={S.section}>Anything we should know?</Text>
          <Text style={S.healthHint}>We&apos;ll adjust your plan to keep you safe</Text>
          <View style={S.options}>
            {HEALTH_OPTIONS.map(h => {
              const active = health.includes(h.id);
              const display = HEALTH_DISPLAY[h.id];
              return (
                <TouchableOpacity
                  key={h.id}
                  style={[S.option, active && S.optionActive]}
                  activeOpacity={0.7}
                  onPress={() => toggleHealth(h.id)}
                >
                  <Text style={S.optEmoji}>{display?.emoji ?? '•'}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[S.optLabel, active && S.optLabelActive]}>{h.label}</Text>
                    {active && h.id !== 'none' && (
                      <Text style={[S.optDesc, active && S.optDescActive]}>{display?.desc}</Text>
                    )}
                  </View>
                  {active && <Text style={S.check}>✓</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </Animated.View>

      <View style={S.btnContainer}>
        <TouchableOpacity
          style={[S.btn, !canContinue && S.btnDisabled]}
          activeOpacity={0.8}
          disabled={!canContinue}
          onPress={next}
        >
          <Text style={[S.btnText, !canContinue && S.btnTextDisabled]}>Continue</Text>
        </TouchableOpacity>
        {!canContinue && (
          <Text style={S.btnHint}>
            {!age ? 'Choose your age group' : 'Choose your experience level'}
          </Text>
        )}
      </View>
      <View style={{ height: Math.max(insets.bottom, 20) }} />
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
  hint: { fontSize: 15, color: YogaPalette.textMuted, marginBottom: 16 },
  section: { fontSize: 17, fontWeight: '600', color: YogaPalette.text, marginTop: 24, marginBottom: 12 },
  healthHint: { fontSize: 13, color: YogaPalette.textMuted, marginBottom: 12, marginTop: -4 },

  ageRow: { flexDirection: 'row', gap: 10 },
  ageCard: {
    flex: 1, paddingVertical: 16, borderRadius: 14,
    backgroundColor: YogaPalette.bgSubtle, alignItems: 'center', gap: 6,
  },
  ageCardActive: { backgroundColor: YogaPalette.text },
  ageEmoji: { fontSize: 24 },
  ageLabel: { fontSize: 14, fontWeight: '600', color: YogaPalette.text },
  ageLabelActive: { color: '#FFFFFF' },

  options: { gap: 10 },
  option: {
    padding: 16, borderRadius: 14, backgroundColor: YogaPalette.bgSubtle,
    flexDirection: 'row', alignItems: 'center', gap: 14,
  },
  optionActive: { backgroundColor: YogaPalette.text },
  optEmoji: { fontSize: 22 },
  optLabel: { fontSize: 16, fontWeight: '600', color: YogaPalette.text },
  optLabelActive: { color: '#FFFFFF' },
  optDesc: { fontSize: 13, color: YogaPalette.textMuted, marginTop: 2 },
  optDescActive: { color: 'rgba(255,255,255,0.7)' },
  check: { fontSize: 18, color: '#FFFFFF', fontWeight: '700' },

  btnContainer: { paddingBottom: 20, paddingTop: 12 },
  btn: { width: width - 48, paddingVertical: 18, borderRadius: 16, backgroundColor: YogaPalette.text, alignItems: 'center' },
  btnDisabled: {
    backgroundColor: YogaPalette.bgSubtle,
    borderWidth: 1, borderColor: YogaPalette.border,
  },
  btnHint: { fontSize: 13, color: YogaPalette.textMuted, textAlign: 'center', marginTop: 10 },
  btnText: { fontSize: 17, fontWeight: '600', color: '#FFFFFF' },
  btnTextDisabled: { color: YogaPalette.textMuted },
});
