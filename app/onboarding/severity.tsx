import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { YogaPalette } from '../../constants/theme';
import OnboardingBack from '@/components/OnboardingBack';
import { FEELING_OPTIONS, type Feeling, type Severity } from '../../utils/feelings';

const { width } = Dimensions.get('window');
const SEVERITY_LEVELS: { id: Severity; emoji: string; label: string; desc: string }[] = [
  { id: 'occasionally', emoji: '🌤', label: 'Sometimes', desc: 'It comes and goes' },
  { id: 'often',        emoji: '🌥', label: 'Most Days', desc: 'It\'s a regular thing' },
  { id: 'always',       emoji: '🌧', label: 'All the Time', desc: 'It\'s always there' },
];

export default function SeverityScreen() {
  const router = useRouter();
  const [feelings, setFeelings] = useState<Feeling[]>([]);
  const [severities, setSeverities] = useState<Partial<Record<Feeling, Severity>>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const fadeOp = useSharedValue(1);

  useEffect(() => {
    AsyncStorage.getItem('onboarding_feelings').then(raw => {
      if (raw) setFeelings(JSON.parse(raw));
    });
    // Restore answers given before, so returning here doesn't wipe them.
    AsyncStorage.getItem('onboarding_severities').then(raw => {
      if (raw) { try { setSeverities(JSON.parse(raw)); } catch {} }
    });
  }, []);

  const fadeStyle = useAnimatedStyle(() => ({
    opacity: fadeOp.value,
    transform: [{ translateX: (1 - fadeOp.value) * 30 }],
  }));

  const currentFeeling = feelings[currentIdx];
  const feelingInfo = FEELING_OPTIONS.find(f => f.id === currentFeeling);

  const select = (sev: Severity) => {
    if (!currentFeeling) return;
    const next = { ...severities, [currentFeeling]: sev };
    setSeverities(next);
    // Persist on every answer; leaving half-way should not discard progress.
    AsyncStorage.setItem('onboarding_severities', JSON.stringify(next)).catch(() => {});

    if (currentIdx < feelings.length - 1) {
      fadeOp.value = 0;
      setTimeout(() => {
        setCurrentIdx(i => i + 1);
        fadeOp.value = withTiming(1, { duration: 300 });
      }, 150);
    } else {
      AsyncStorage.setItem('onboarding_severities', JSON.stringify(next));
      router.push('/onboarding/goals');
    }
  };

  if (!currentFeeling || !feelingInfo) return null;

  return (
    <View style={S.container}>
      <OnboardingBack
        onPress={() => {
          // This screen is a wizard: step back through the feelings one at a
          // time, and only leave once we're past the first.
          if (currentIdx > 0) {
            fadeOp.value = 0;
            setCurrentIdx(i => i - 1);
            fadeOp.value = withTiming(1, { duration: 300 });
          } else if (router.canGoBack()) {
            router.back();
          }
        }}
      />
      <View style={S.progress}>
        {[1, 2, 3, 4, 5, 6].map(i => (
          <View key={i} style={[S.dot, i <= 2 && S.dotActive]} />
        ))}
      </View>

      <Text style={S.step}>Step 2 of 6</Text>
      <Text style={S.title}>How much does this{'\n'}affect your day?</Text>

      <Animated.View style={[S.card, fadeStyle]}>
        <Text style={S.cardEmoji}>{feelingInfo.emoji}</Text>
        <Text style={S.cardLabel}>{feelingInfo.label}</Text>
        <Text style={S.cardCount}>{currentIdx + 1} of {feelings.length}</Text>
      </Animated.View>

      <View style={S.options}>
        {SEVERITY_LEVELS.map(sev => (
          <TouchableOpacity
            key={sev.id}
            style={[S.option, severities[currentFeeling] === sev.id && S.optionActive]}
            activeOpacity={0.7}
            onPress={() => select(sev.id)}
          >
            <Text style={S.optEmoji}>{sev.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[S.optLabel, severities[currentFeeling] === sev.id && S.optLabelActive]}>
                {sev.label}
              </Text>
              <Text style={[S.optDesc, severities[currentFeeling] === sev.id && S.optDescActive]}>
                {sev.desc}
              </Text>
            </View>
            {severities[currentFeeling] === sev.id && <Text style={S.optCheck}>✓</Text>}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const S = StyleSheet.create({
  container: { flex: 1, backgroundColor: YogaPalette.bg, paddingHorizontal: 24, paddingTop: 60 },
  progress: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 32 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: YogaPalette.bgDeep },
  dotActive: { backgroundColor: YogaPalette.text, width: 24 },
  step: { fontSize: 14, color: YogaPalette.textMuted, marginBottom: 8 },
  title: { fontSize: 28, fontWeight: '700', color: YogaPalette.text, letterSpacing: -0.5, marginBottom: 40 },
  card: { alignItems: 'center', paddingVertical: 32, marginBottom: 40 },
  cardEmoji: { fontSize: 48, marginBottom: 12 },
  cardLabel: { fontSize: 22, fontWeight: '600', color: YogaPalette.text, marginBottom: 8 },
  cardCount: { fontSize: 14, color: YogaPalette.textMuted },
  options: { gap: 12 },
  option: {
    padding: 20, borderRadius: 14, backgroundColor: YogaPalette.bgSubtle,
    flexDirection: 'row', alignItems: 'center', gap: 14,
  },
  optionActive: { backgroundColor: YogaPalette.text },
  optLabelActive: { color: '#FFFFFF' },
  optDescActive: { color: 'rgba(255,255,255,0.7)' },
  optCheck: { fontSize: 18, color: '#FFFFFF', fontWeight: '700' },
  optEmoji: { fontSize: 28 },
  optLabel: { fontSize: 17, fontWeight: '600', color: YogaPalette.text },
  optDesc: { fontSize: 14, color: YogaPalette.textMuted, marginTop: 2 },
});
