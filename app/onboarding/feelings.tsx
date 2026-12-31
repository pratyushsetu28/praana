import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Dimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withDelay } from 'react-native-reanimated';
import { YogaPalette } from '../../constants/theme';
import OnboardingBack from '@/components/OnboardingBack';
import { FEELING_OPTIONS, type Feeling } from '../../utils/feelings';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');
const MAX_SELECTIONS = 3;

export default function Feelings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState<Feeling[]>([]);
  const headOp = useSharedValue(0);
  const chipsOp = useSharedValue(0);

  // Restore what was picked before, so coming back doesn't lose the answers.
  useEffect(() => {
    AsyncStorage.getItem('onboarding_feelings').then(raw => {
      if (raw) { try { setSelected(JSON.parse(raw)); } catch {} }
    });
  }, []);

  useEffect(() => {
    headOp.value = withTiming(1, { duration: 500 });
    chipsOp.value = withDelay(200, withTiming(1, { duration: 500 }));
  }, []);

  const headStyle = useAnimatedStyle(() => ({
    opacity: headOp.value,
    transform: [{ translateY: (1 - headOp.value) * 15 }],
  }));
  const chipsStyle = useAnimatedStyle(() => ({ opacity: chipsOp.value }));

  const toggle = (id: Feeling) => {
    setSelected(prev => {
      if (prev.includes(id)) return prev.filter(f => f !== id);
      if (prev.length >= MAX_SELECTIONS) return prev;
      return [...prev, id];
    });
  };

  const next = async () => {
    await AsyncStorage.setItem('onboarding_feelings', JSON.stringify(selected));
    router.push('/onboarding/severity');
  };

  return (
    <View style={S.container}>
      <OnboardingBack />
      <View style={S.progress}>
        {[1, 2, 3, 4, 5, 6].map(i => (
          <View key={i} style={[S.dot, i === 1 && S.dotActive]} />
        ))}
      </View>

      <Animated.View style={headStyle}>
        <Text style={S.step}>Step 1 of 6</Text>
        <Text style={S.title}>What brings you here?</Text>
        <Text style={S.hint}>
          No judgement — just pick what resonates.{'\n'}
          Choose up to {MAX_SELECTIONS}.
        </Text>
      </Animated.View>

      <Animated.View style={[{ flex: 1 }, chipsStyle]}>
        <ScrollView contentContainerStyle={S.chips} showsVerticalScrollIndicator>
          {FEELING_OPTIONS.map(opt => {
            const active = selected.includes(opt.id);
            return (
              <TouchableOpacity
                key={opt.id}
                activeOpacity={0.7}
                onPress={() => toggle(opt.id)}
                style={[S.chip, active && S.chipActive]}
              >
                <Text style={S.chipEmoji}>{opt.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[S.chipLabel, active && S.chipLabelActive]}>{opt.label}</Text>
                  <Text style={[S.chipDesc, active && S.chipDescActive]}>{opt.description}</Text>
                </View>
                {active && <Text style={S.check}>✓</Text>}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </Animated.View>

      <TouchableOpacity
        style={[S.btn, selected.length === 0 && S.btnDisabled]}
        activeOpacity={0.8}
        disabled={selected.length === 0}
        onPress={next}
      >
        <Text style={[S.btnText, selected.length === 0 && S.btnTextDisabled]}>Continue</Text>
      </TouchableOpacity>
      {selected.length === 0 && (
        <Text style={S.btnHint}>Pick at least one to continue</Text>
      )}
      <View style={{ height: Math.max(insets.bottom, 20) + 20 }} />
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
  chips: { gap: 10, paddingBottom: 28 },
  chip: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 14, backgroundColor: YogaPalette.bgSubtle, gap: 14 },
  chipActive: { backgroundColor: YogaPalette.text },
  chipEmoji: { fontSize: 24 },
  chipLabel: { fontSize: 16, fontWeight: '600', color: YogaPalette.text },
  chipLabelActive: { color: '#FFFFFF' },
  chipDesc: { fontSize: 13, color: YogaPalette.textMuted, marginTop: 2 },
  chipDescActive: { color: 'rgba(255,255,255,0.7)' },
  check: { fontSize: 18, color: '#FFFFFF', fontWeight: '700' },
  btn: { width: width - 48, paddingVertical: 18, borderRadius: 16, backgroundColor: YogaPalette.text, alignItems: 'center', marginTop: 12 },
  // #EBEBEB on white was nearly invisible — a border keeps the button legible
  // as a button even while it is not yet usable.
  btnDisabled: {
    backgroundColor: YogaPalette.bgSubtle,
    borderWidth: 1, borderColor: YogaPalette.border,
  },
  btnHint: { fontSize: 13, color: YogaPalette.textMuted, textAlign: 'center', marginTop: 10 },
  btnText: { fontSize: 17, fontWeight: '600', color: '#FFFFFF' },
  btnTextDisabled: { color: YogaPalette.textMuted },
});
