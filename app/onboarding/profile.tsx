import type { SharedValue } from 'react-native-reanimated';
import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, withDelay, withSpring,
  withSequence, Easing,
} from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { YogaPalette } from '../../constants/theme';
import OnboardingBack from '@/components/OnboardingBack';
import { deriveProfile, computeCombinedWeights, safePranayamas, type Feeling, type Severity, type HealthCondition, type PranayamaId, type WellnessGoal } from '../../utils/feelings';
import { saveProfile, savePlan, type UserProfile } from '../../utils/planStorage';
import { generatePlan } from '../../utils/planGenerator';

const { width } = Dimensions.get('window');

const PRANAYAMA_INFO: Record<PranayamaId, { name: string; emoji: string; benefit: string; color: string }> = {
  anulom:      { name: 'Anulom Vilom',  emoji: '∞',  benefit: 'Balances & calms',     color: '#5A8FA3' },
  kapalabhati: { name: 'Kapalabhati',   emoji: '☀',  benefit: 'Energizes & clears',   color: '#C4845A' },
  bhastrika:   { name: 'Bhastrika',     emoji: '◈',  benefit: 'Awakens vitality',      color: '#8B7AB8' },
  bhramari:    { name: 'Bhramari',      emoji: '🐝', benefit: 'Deep calm & sleep',     color: '#6B9E78' },
  sheetali:    { name: 'Sheetali',      emoji: '❄',  benefit: 'Cools & soothes',       color: '#4AADAD' },
  ujjayi:      { name: 'Ujjayi',        emoji: '🌊', benefit: 'Focus & inner heat',    color: '#A3785A' },
};

export default function ProfileScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<ReturnType<typeof deriveProfile> | null>(null);
  const [topPranayamas, setTopPranayamas] = useState<PranayamaId[]>([]);
  const [loading, setLoading] = useState(true);

  const cardOp = useSharedValue(0);
  const scoreScale = useSharedValue(0);
  const meterCalm = useSharedValue(0);
  const meterEnergy = useSharedValue(0);
  const meterFocus = useSharedValue(0);
  const pranayamaOp = useSharedValue(0);
  const btnOp = useSharedValue(0);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    const feelingsRaw = await AsyncStorage.getItem('onboarding_feelings');
    const sevRaw = await AsyncStorage.getItem('onboarding_severities');
    const aboutRaw = await AsyncStorage.getItem('onboarding_about');
    const goalsRaw = await AsyncStorage.getItem('onboarding_goals');
    const feelings: Feeling[] = feelingsRaw ? JSON.parse(feelingsRaw) : [];
    const severities: Partial<Record<Feeling, Severity>> = sevRaw ? JSON.parse(sevRaw) : {};
    const goals: WellnessGoal[] = goalsRaw ? JSON.parse(goalsRaw) : [];
    const about = aboutRaw ? JSON.parse(aboutRaw) : { healthConditions: ['none'] };

    const wp = deriveProfile(feelings, severities);
    setProfile(wp);

    // Compute which pranayamas will be in their plan
    const weights = computeCombinedWeights(feelings, severities, goals);
    const safe = safePranayamas(about.healthConditions ?? ['none']);
    const safeSet = new Set(safe);
    const allIds: PranayamaId[] = ['anulom', 'kapalabhati', 'bhastrika', 'bhramari', 'sheetali', 'ujjayi'];
    const ranked = allIds
      .filter(id => safeSet.has(id) && weights[id] > 0.05)
      .sort((a, b) => weights[b] - weights[a])
      .slice(0, 4);
    setTopPranayamas(ranked);
    setLoading(false);

    // Staggered animations
    cardOp.value = withTiming(1, { duration: 600 });
    scoreScale.value = withDelay(300, withSequence(
      withSpring(1.15, { damping: 8, stiffness: 100 }),
      withSpring(1, { damping: 12 }),
    ));
    meterCalm.value = withDelay(500, withSpring(wp.calm / 100, { damping: 15 }));
    meterEnergy.value = withDelay(650, withSpring(wp.energy / 100, { damping: 15 }));
    meterFocus.value = withDelay(800, withSpring(wp.focus / 100, { damping: 15 }));
    pranayamaOp.value = withDelay(1000, withTiming(1, { duration: 500 }));
    btnOp.value = withDelay(1300, withTiming(1, { duration: 500 }));
  };

  const cardStyle = useAnimatedStyle(() => ({
    opacity: cardOp.value,
    transform: [{ scale: 0.9 + cardOp.value * 0.1 }],
  }));
  const scoreStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scoreScale.value }],
  }));
  const pranayamaStyle = useAnimatedStyle(() => ({
    opacity: pranayamaOp.value,
    transform: [{ translateY: (1 - pranayamaOp.value) * 20 }],
  }));
  const btnStyle = useAnimatedStyle(() => ({
    opacity: btnOp.value,
    transform: [{ translateY: (1 - btnOp.value) * 20 }],
  }));

  const startJourney = async () => {
    const feelingsRaw = await AsyncStorage.getItem('onboarding_feelings');
    const sevRaw = await AsyncStorage.getItem('onboarding_severities');
    const aboutRaw = await AsyncStorage.getItem('onboarding_about');
    const commitRaw = await AsyncStorage.getItem('onboarding_commitment');
    const goalsRaw = await AsyncStorage.getItem('onboarding_goals');

    const feelings: Feeling[] = feelingsRaw ? JSON.parse(feelingsRaw) : [];
    const severities = sevRaw ? JSON.parse(sevRaw) : {};
    const goals: WellnessGoal[] = goalsRaw ? JSON.parse(goalsRaw) : [];
    const about = aboutRaw ? JSON.parse(aboutRaw) : { ageGroup: '26-35', experience: 'none', healthConditions: ['none'] };
    const commit = commitRaw ? JSON.parse(commitRaw) : { dailyMinutes: 10, preferredTime: 'anytime' };

    const wp = deriveProfile(feelings, severities);

    const userProfile: UserProfile = {
      createdAt: new Date().toISOString(),
      feelings,
      severities,
      goals,
      ageGroup: about.ageGroup,
      experience: about.experience,
      dailyMinutes: commit.dailyMinutes,
      preferredTime: commit.preferredTime,
      healthConditions: about.healthConditions,
      profileType: wp.type,
      baselineScores: { calm: wp.calm, energy: wp.energy, focus: wp.focus },
    };

    await saveProfile(userProfile);
    const plan = generatePlan(userProfile);
    await savePlan(plan);

    await AsyncStorage.multiRemove([
      'onboarding_feelings', 'onboarding_severities', 'onboarding_goals',
      'onboarding_about', 'onboarding_commitment',
    ]);

    // Schedule a reminder only if the user actually asked for one.
    // remindersEnabled is undefined for profiles created before this was optional,
    // so fall back to "did they pick an hour".
    const wantsReminder = commit.remindersEnabled ?? (commit.reminderHour != null);
    if (wantsReminder) {
      try {
        const { registerForPushNotifications, scheduleDailyReminder } = require('@/utils/notifications');
        await registerForPushNotifications();
        const hour = commit.reminderHour ?? (userProfile.preferredTime === 'morning' ? 7 : userProfile.preferredTime === 'evening' ? 19 : 9);
        // Persist it so Settings shows (and can change) the exact hour chosen here.
        const { setReminderHour } = require('@/utils/preferences');
        await setReminderHour(hour);
        await scheduleDailyReminder(hour);
      } catch (e) {
        console.log('[Onboarding] Notification setup skipped:', e);
      }
    }

    router.replace('/(tabs)');
  };

  if (loading || !profile) {
    return (
      <View style={[S.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={S.loadingEmoji}>🧘</Text>
        <Text style={S.loadingText}>Creating your personal journey...</Text>
      </View>
    );
  }

  const wellnessScore = Math.round((profile.calm + profile.energy + profile.focus) / 3);

  return (
    <View style={S.container}>
      <OnboardingBack />
      <ScrollView showsVerticalScrollIndicator contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={S.progress}>
          {[1, 2, 3, 4, 5, 6].map(i => (
            <View key={i} style={[S.dot, S.dotActive]} />
          ))}
        </View>

        <Text style={S.headerLabel}>Your Wellness Profile</Text>

        <Animated.View style={[S.card, cardStyle]}>
          {/* Profile archetype */}
          <Text style={S.profileTitle}>{profile.title}</Text>
          <Text style={S.profileSubtitle}>{profile.subtitle}</Text>

          {/* Wellness score circle */}
          <Animated.View style={[S.scoreCircle, scoreStyle]}>
            <Text style={S.scoreNumber}>{wellnessScore}</Text>
            <Text style={S.scoreLabel}>baseline</Text>
          </Animated.View>

          {/* Meters */}
          <View style={S.meters}>
            <MeterBar label="Calm" value={meterCalm} color="#5A8FA3" />
            <MeterBar label="Energy" value={meterEnergy} color="#C4845A" />
            <MeterBar label="Focus" value={meterFocus} color="#8B7AB8" />
          </View>

          <Text style={S.meterHint}>
            Your starting point — watch these grow over 30 days.
          </Text>
        </Animated.View>

        {/* Pranayama preview */}
        <Animated.View style={pranayamaStyle}>
          <Text style={S.sectionTitle}>Your personalized practices</Text>
          <Text style={S.sectionDesc}>Selected based on your needs from 6 ancient techniques</Text>
          <View style={S.pranayamaGrid}>
            {topPranayamas.map((id, i) => {
              const info = PRANAYAMA_INFO[id];
              return (
                <View key={id} style={[S.pranayamaCard, { borderLeftColor: info.color }]}>
                  <Text style={S.pranayamaEmoji}>{info.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={S.pranayamaName}>{info.name}</Text>
                    <Text style={S.pranayamaBenefit}>{info.benefit}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </Animated.View>
      </ScrollView>

      <Animated.View style={[S.btnWrap, btnStyle]}>
        <TouchableOpacity style={S.btn} activeOpacity={0.8} onPress={startJourney}>
          <Text style={S.btnText}>Start My 30-Day Journey</Text>
        </TouchableOpacity>
        <Text style={S.footer}>Your personalized plan is ready</Text>
      </Animated.View>
    </View>
  );
}

function MeterBar({ label, value, color }: { label: string; value: SharedValue<number>; color: string }) {
  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(value.value * 100)}%`,
  }));
  return (
    <View style={S.meterRow}>
      <Text style={S.meterLabel}>{label}</Text>
      <View style={S.meterTrack}>
        <Animated.View style={[S.meterFill, { backgroundColor: color }, fillStyle]} />
      </View>
    </View>
  );
}

const S = StyleSheet.create({
  container: { flex: 1, backgroundColor: YogaPalette.bg, paddingHorizontal: 24, paddingTop: 60 },
  progress: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 24 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: YogaPalette.bgDeep },
  dotActive: { backgroundColor: YogaPalette.text, width: 24 },
  headerLabel: { fontSize: 14, color: YogaPalette.textMuted, marginBottom: 20, textAlign: 'center' },

  loadingEmoji: { fontSize: 48, marginBottom: 16 },
  loadingText: { fontSize: 17, color: YogaPalette.textMuted },

  card: {
    backgroundColor: YogaPalette.bgSubtle, borderRadius: 20, padding: 28, alignItems: 'center',
    marginBottom: 24,
  },
  profileTitle: { fontSize: 26, fontWeight: '700', color: YogaPalette.text, marginBottom: 6, textAlign: 'center' },
  profileSubtitle: { fontSize: 15, color: YogaPalette.textSoft, textAlign: 'center', marginBottom: 24, lineHeight: 22 },

  scoreCircle: {
    width: 90, height: 90, borderRadius: 45,
    borderWidth: 3, borderColor: YogaPalette.text,
    alignItems: 'center', justifyContent: 'center', marginBottom: 24,
  },
  scoreNumber: { fontSize: 32, fontWeight: '800', color: YogaPalette.text },
  scoreLabel: { fontSize: 10, color: YogaPalette.textMuted, letterSpacing: 1, textTransform: 'uppercase' },

  meters: { width: '100%', gap: 14 },
  meterRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  meterLabel: { fontSize: 14, fontWeight: '600', color: YogaPalette.textSoft, width: 55 },
  meterTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: YogaPalette.bgDeep, overflow: 'hidden' },
  meterFill: { height: '100%', borderRadius: 5 },
  meterHint: { fontSize: 13, color: YogaPalette.textMuted, textAlign: 'center', marginTop: 18, lineHeight: 18 },

  sectionTitle: { fontSize: 18, fontWeight: '700', color: YogaPalette.text, marginBottom: 4 },
  sectionDesc: { fontSize: 13, color: YogaPalette.textMuted, marginBottom: 14 },

  pranayamaGrid: { gap: 10 },
  pranayamaCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    padding: 16, borderRadius: 14, backgroundColor: '#FFFFFF',
    borderLeftWidth: 3, borderWidth: 1, borderColor: YogaPalette.border,
  },
  pranayamaEmoji: { fontSize: 24 },
  pranayamaName: { fontSize: 15, fontWeight: '600', color: YogaPalette.text },
  pranayamaBenefit: { fontSize: 12, color: YogaPalette.textMuted, marginTop: 2 },

  btnWrap: { paddingBottom: 60 },
  btn: { width: width - 48, paddingVertical: 18, borderRadius: 16, backgroundColor: YogaPalette.text, alignItems: 'center' },
  btnText: { fontSize: 17, fontWeight: '600', color: '#FFFFFF' },
  footer: { marginTop: 14, fontSize: 14, color: YogaPalette.textMuted, textAlign: 'center' },
});
