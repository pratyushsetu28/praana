import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, withDelay,
  withRepeat, Easing, interpolate,
} from 'react-native-reanimated';
import { YogaPalette } from '../../constants/theme';

const { width } = Dimensions.get('window');

export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<'intro' | 'breathe' | 'done'>('intro');

  // Intro animations
  const titleOp = useSharedValue(0);
  const subtitleOp = useSharedValue(0);
  const btnOp = useSharedValue(0);
  const orbScale = useSharedValue(0.6);
  const orbOp = useSharedValue(0);

  // Breath exercise
  const breathProgress = useSharedValue(0);
  const [breathLabel, setBreathLabel] = useState('Breathe in...');

  useEffect(() => {
    orbOp.value = withTiming(1, { duration: 800 });
    orbScale.value = withDelay(400, withRepeat(
      withTiming(1.15, { duration: 3000, easing: Easing.inOut(Easing.ease) }),
      -1, true
    ));
    titleOp.value = withDelay(600, withTiming(1, { duration: 700 }));
    subtitleOp.value = withDelay(1000, withTiming(1, { duration: 700 }));
    btnOp.value = withDelay(1400, withTiming(1, { duration: 700 }));
  }, []);

  const orbStyle = useAnimatedStyle(() => ({
    opacity: orbOp.value,
    transform: [{ scale: orbScale.value }],
  }));
  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOp.value,
    transform: [{ translateY: (1 - titleOp.value) * 20 }],
  }));
  const subtitleStyle = useAnimatedStyle(() => ({
    opacity: subtitleOp.value,
    transform: [{ translateY: (1 - subtitleOp.value) * 15 }],
  }));
  const btnStyle = useAnimatedStyle(() => ({
    opacity: btnOp.value,
    transform: [{ translateY: (1 - btnOp.value) * 20 }],
  }));

  const startBreathExercise = () => {
    setPhase('breathe');
    breathProgress.value = 0;
    let cycle = 0;
    const runCycle = () => {
      if (cycle >= 3) { setPhase('done'); return; }
      setBreathLabel('Breathe in...');
      breathProgress.value = withTiming(1, { duration: 4000, easing: Easing.inOut(Easing.sin) });
      setTimeout(() => {
        setBreathLabel('Breathe out...');
        breathProgress.value = withTiming(0, { duration: 6000, easing: Easing.inOut(Easing.sin) });
        setTimeout(() => { cycle++; runCycle(); }, 6000);
      }, 4000);
    };
    runCycle();
  };

  const breathOrbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(breathProgress.value, [0, 1], [0.7, 1.3]) }],
    opacity: interpolate(breathProgress.value, [0, 0.5, 1], [0.5, 0.9, 1]),
  }));

  if (phase === 'breathe') {
    return (
      <View style={S.container}>
        <View style={S.breathCenter}>
          <Animated.View style={[S.breathOrb, breathOrbStyle]}>
            <Text style={S.breathOrbText}>◉</Text>
          </Animated.View>
          <Text style={S.breathLabelText}>{breathLabel}</Text>
          <Text style={S.breathHint}>Follow the circle with your breath</Text>
        </View>
      </View>
    );
  }

  if (phase === 'done') {
    return (
      <View style={S.container}>
        <View style={S.top}>
          <Text style={S.doneEmoji}>✨</Text>
          <Text style={S.doneTitle}>Feel that?</Text>
          <Text style={S.doneSubtitle}>
            Just 30 seconds of conscious breathing{'\n'}
            and your body already responded.
          </Text>

          {/* The camera coaching is the one thing no other breathing app does.
              Users were never told it existed — this is where they find out. */}
          <View style={S.featureCard}>
            <Text style={S.featureTitle}>What makes Praana different</Text>
            <View style={S.featureRow}>
              <Text style={S.featureIcon}>◉</Text>
              <Text style={S.featureText}>
                <Text style={S.featureBold}>Your camera watches your posture</Text> and corrects
                you out loud, like a teacher in the room.
              </Text>
            </View>
            <View style={S.featureRow}>
              <Text style={S.featureIcon}>✦</Text>
              <Text style={S.featureText}>
                Six traditional pranayamas, taught properly — mudras, ratios and all.
              </Text>
            </View>
            <View style={S.featureRow}>
              <Text style={S.featureIcon}>⌂</Text>
              <Text style={S.featureText}>
                <Text style={S.featureBold}>Nothing is recorded.</Text> Video never leaves your
                phone, and the app works offline.
              </Text>
            </View>
          </View>
        </View>
        <View style={S.btnWrap}>
          <TouchableOpacity style={S.btn} activeOpacity={0.8} onPress={() => router.push('/onboarding/feelings')}>
            <Text style={S.btnText}>Let&apos;s Personalize Your Practice</Text>
          </TouchableOpacity>
          <Text style={S.footer}>Takes about 2 minutes</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={S.container}>
      <View style={S.top}>
        <Animated.View style={[S.orb, orbStyle]}>
          <Text style={S.orbText}>◉</Text>
        </Animated.View>
        <Animated.Text style={[S.title, titleStyle]}>Welcome to Praana</Animated.Text>
        <Animated.Text style={[S.subtitle, subtitleStyle]}>
          Before we set anything up,{'\n'}
          let&apos;s take a breath together.{'\n\n'}
          <Text style={{ fontWeight: '600' }}>Just 30 seconds. Ready?</Text>
        </Animated.Text>
      </View>
      <Animated.View style={[S.btnWrap, btnStyle]}>
        <TouchableOpacity style={S.btn} activeOpacity={0.8} onPress={startBreathExercise}>
          <Text style={S.btnText}>Breathe With Me</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ marginTop: 16 }} activeOpacity={0.7} onPress={() => router.push('/onboarding/feelings')}>
          <Text style={S.skipText}>Skip to setup →</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const S = StyleSheet.create({
  container: {
    flex: 1, backgroundColor: YogaPalette.bg,
    justifyContent: 'space-between', paddingHorizontal: 32, paddingTop: 120, paddingBottom: 80,
  },
  top: { alignItems: 'center' },
  orb: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: YogaPalette.bgSubtle, alignItems: 'center', justifyContent: 'center', marginBottom: 40,
  },
  orbText: { fontSize: 36, color: YogaPalette.text },
  title: { fontSize: 32, fontWeight: '700', color: YogaPalette.text, textAlign: 'center', marginBottom: 20, letterSpacing: -0.5 },
  subtitle: { fontSize: 17, color: YogaPalette.textSoft, textAlign: 'center', lineHeight: 26 },
  featureCard: {
    marginTop: 28, paddingHorizontal: 4, gap: 14, alignSelf: 'stretch',
  },
  featureTitle: {
    fontSize: 12, fontWeight: '700', letterSpacing: 0.8,
    color: YogaPalette.textMuted, textTransform: 'uppercase', marginBottom: 2,
  },
  featureRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  featureIcon: { fontSize: 15, color: YogaPalette.anulomColor, width: 18, marginTop: 1 },
  featureText: { flex: 1, fontSize: 14, color: YogaPalette.textSoft, lineHeight: 21 },
  featureBold: { fontWeight: '700', color: YogaPalette.text },

  btnWrap: { alignItems: 'center' },
  btn: { width: width - 64, paddingVertical: 18, borderRadius: 16, backgroundColor: YogaPalette.text, alignItems: 'center' },
  btnText: { fontSize: 18, fontWeight: '600', color: '#FFFFFF' },
  skipText: { fontSize: 15, color: YogaPalette.textMuted },
  footer: { marginTop: 16, fontSize: 14, color: YogaPalette.textMuted },
  breathCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  breathOrb: {
    width: 140, height: 140, borderRadius: 70,
    backgroundColor: 'rgba(90,143,163,0.12)', borderWidth: 2, borderColor: 'rgba(90,143,163,0.3)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 32,
  },
  breathOrbText: { fontSize: 48, color: '#5A8FA3' },
  breathLabelText: { fontSize: 22, fontWeight: '600', color: YogaPalette.text, marginBottom: 12 },
  breathHint: { fontSize: 14, color: YogaPalette.textMuted },
  doneEmoji: { fontSize: 48, marginBottom: 20 },
  doneTitle: { fontSize: 28, fontWeight: '700', color: YogaPalette.text, textAlign: 'center', marginBottom: 16 },
  doneSubtitle: { fontSize: 17, color: YogaPalette.textSoft, textAlign: 'center', lineHeight: 26 },
});
