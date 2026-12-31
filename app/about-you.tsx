import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { YogaPalette } from '@/constants/theme';
import { getProfile, type UserProfile } from '@/utils/planStorage';
import {
  FEELING_OPTIONS,
  WELLNESS_GOAL_OPTIONS,
  HEALTH_OPTIONS,
  GOAL_DISCLAIMER,
  deriveProfile,
  safePranayamas,
  type WellnessProfile,
} from '@/utils/feelings';

const PRANAYAMA_NAMES: Record<string, string> = {
  anulom: 'Anulom Vilom',
  kapalabhati: 'Kapalabhati',
  bhastrika: 'Bhastrika',
  bhramari: 'Bhramari',
  sheetali: 'Sheetali',
  ujjayi: 'Ujjayi',
};

function Meter({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={S.meterRow}>
      <Text style={S.meterLabel}>{label}</Text>
      <View style={S.meterTrack}>
        <View style={[S.meterFill, { width: `${Math.max(0, Math.min(100, value))}%`, backgroundColor: color }]} />
      </View>
      <Text style={S.meterValue}>{value}</Text>
    </View>
  );
}

export default function AboutYou() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [wellness, setWellness] = useState<WellnessProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getProfile()
      .then(p => {
        setProfile(p);
        if (p) setWellness(deriveProfile(p.feelings, p.severities));
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <SafeAreaView style={S.container}>
        <Text style={S.empty}>Loading…</Text>
      </SafeAreaView>
    );
  }

  if (!profile || !wellness) {
    return (
      <SafeAreaView style={S.container}>
        <View style={S.header}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={12}>
            <Text style={S.back}>‹ Back</Text>
          </TouchableOpacity>
        </View>
        <Text style={S.empty}>
          Complete the assessment to see your wellness profile here.
        </Text>
      </SafeAreaView>
    );
  }

  const feelingLabels = profile.feelings
    .map(f => FEELING_OPTIONS.find(o => o.id === f))
    .filter(Boolean);
  const goalOptions = (profile.goals ?? [])
    .map(g => WELLNESS_GOAL_OPTIONS.find(o => o.id === g))
    .filter(Boolean);
  const conditionLabels = (profile.healthConditions ?? [])
    .filter(c => c !== 'none')
    .map(c => HEALTH_OPTIONS.find(o => o.id === c)?.label)
    .filter(Boolean);
  const safe = safePranayamas(profile.healthConditions ?? ['none']);
  const excluded = Object.keys(PRANAYAMA_NAMES).filter(id => !safe.includes(id as any));

  const joined = new Date(profile.createdAt);
  const daysPracticing = Math.max(
    1,
    Math.floor((Date.now() - joined.getTime()) / (1000 * 60 * 60 * 24)) + 1,
  );

  return (
    <SafeAreaView style={S.container} edges={['top']}>
      <View style={S.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12}>
          <Text style={S.back}>‹ Back</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 48 }}>
        <Text style={S.title}>About You</Text>

        {/* Archetype */}
        <Animated.View entering={FadeInDown.duration(300)} style={S.card}>
          <Text style={S.archetype}>{wellness.title}</Text>
          <Text style={S.archetypeSub}>{wellness.subtitle}</Text>

          <View style={S.meters}>
            <Meter label="Calm" value={wellness.calm} color="#5A8FA3" />
            <Meter label="Energy" value={wellness.energy} color="#C4845A" />
            <Meter label="Focus" value={wellness.focus} color="#8B7AB8" />
          </View>
          <Text style={S.note}>
            This was your starting point when you joined, {daysPracticing} day
            {daysPracticing === 1 ? '' : 's'} ago.
          </Text>
        </Animated.View>

        {/* What brought you here */}
        {feelingLabels.length > 0 && (
          <Animated.View entering={FadeInDown.duration(300).delay(80)} style={S.card}>
            <Text style={S.sectionTitle}>What brought you here</Text>
            {feelingLabels.map(f => (
              <View key={f!.id} style={S.listRow}>
                <Text style={S.listEmoji}>{f!.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={S.listLabel}>{f!.label}</Text>
                  <Text style={S.listDesc}>
                    {f!.description}
                    {profile.severities?.[f!.id] ? ` · ${profile.severities[f!.id]}` : ''}
                  </Text>
                </View>
              </View>
            ))}
          </Animated.View>
        )}

        {/* Wellness goals */}
        {goalOptions.length > 0 && (
          <Animated.View entering={FadeInDown.duration(300).delay(160)} style={S.card}>
            <Text style={S.sectionTitle}>What you&apos;re working on</Text>
            {goalOptions.map(g => (
              <View key={g!.id} style={S.listRow}>
                <Text style={S.listEmoji}>{g!.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={S.listLabel}>{g!.label}</Text>
                  <Text style={S.listDesc}>{g!.traditionalNote}</Text>
                </View>
              </View>
            ))}
            <Text style={S.disclaimer}>{GOAL_DISCLAIMER}</Text>
          </Animated.View>
        )}

        {/* Practice setup */}
        <Animated.View entering={FadeInDown.duration(300).delay(240)} style={S.card}>
          <Text style={S.sectionTitle}>Your practice</Text>
          <View style={S.kvRow}>
            <Text style={S.kvKey}>Daily commitment</Text>
            <Text style={S.kvValue}>{profile.dailyMinutes} min</Text>
          </View>
          <View style={S.kvRow}>
            <Text style={S.kvKey}>Preferred time</Text>
            <Text style={S.kvValue}>{profile.preferredTime}</Text>
          </View>
          <View style={S.kvRow}>
            <Text style={S.kvKey}>Experience</Text>
            <Text style={S.kvValue}>{profile.experience}</Text>
          </View>
          <View style={S.kvRow}>
            <Text style={S.kvKey}>Age group</Text>
            <Text style={S.kvValue}>{profile.ageGroup}</Text>
          </View>
        </Animated.View>

        {/* Safety */}
        <Animated.View entering={FadeInDown.duration(300).delay(320)} style={S.card}>
          <Text style={S.sectionTitle}>Safety</Text>
          {conditionLabels.length > 0 ? (
            <>
              <Text style={S.listDesc}>You told us about: {conditionLabels.join(', ')}.</Text>
              {excluded.length > 0 && (
                <Text style={[S.listDesc, { marginTop: 8 }]}>
                  Because of this, your plan leaves out{' '}
                  {excluded.map(id => PRANAYAMA_NAMES[id]).join(' and ')} — these are
                  more forceful practices.
                </Text>
              )}
            </>
          ) : (
            <Text style={S.listDesc}>
              You reported no health conditions, so all six pranayamas are available to you.
            </Text>
          )}
          <Text style={S.disclaimer}>
            Always stop if you feel dizzy or unwell, and check with a doctor before
            starting a new breathing practice if you have a medical condition.
          </Text>
        </Animated.View>

        <TouchableOpacity
          style={S.retakeBtn}
          activeOpacity={0.8}
          onPress={() => router.push('/onboarding/feelings')}
        >
          <Text style={S.retakeText}>Retake assessment</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const S = StyleSheet.create({
  container: { flex: 1, backgroundColor: YogaPalette.bg, paddingHorizontal: 20 },
  header: { paddingVertical: 12 },
  back: { fontSize: 16, color: YogaPalette.textMuted },
  title: { fontSize: 30, fontWeight: '300', letterSpacing: -0.5, color: YogaPalette.text, marginBottom: 20 },
  empty: { fontSize: 15, color: YogaPalette.textMuted, textAlign: 'center', marginTop: 40, lineHeight: 22 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20, marginBottom: 14,
    borderWidth: 1, borderColor: YogaPalette.border,
  },
  archetype: { fontSize: 22, fontWeight: '700', color: YogaPalette.text },
  archetypeSub: { fontSize: 14, color: YogaPalette.textMuted, marginTop: 4, marginBottom: 18 },
  meters: { gap: 12 },
  meterRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  meterLabel: { width: 54, fontSize: 13, color: YogaPalette.textSoft },
  meterTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: YogaPalette.bgDeep, overflow: 'hidden' },
  meterFill: { height: 6, borderRadius: 3 },
  meterValue: { width: 28, textAlign: 'right', fontSize: 13, fontWeight: '600', color: YogaPalette.text },
  note: { fontSize: 12, color: YogaPalette.textMuted, marginTop: 14, lineHeight: 18 },
  sectionTitle: { fontSize: 13, fontWeight: '700', letterSpacing: 0.6, color: YogaPalette.textMuted, marginBottom: 14, textTransform: 'uppercase' },
  listRow: { flexDirection: 'row', gap: 12, marginBottom: 14, alignItems: 'flex-start' },
  listEmoji: { fontSize: 20 },
  listLabel: { fontSize: 15, fontWeight: '600', color: YogaPalette.text },
  listDesc: { fontSize: 13, color: YogaPalette.textSoft, marginTop: 2, lineHeight: 19 },
  kvRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  kvKey: { fontSize: 14, color: YogaPalette.textSoft },
  kvValue: { fontSize: 14, fontWeight: '600', color: YogaPalette.text, textTransform: 'capitalize' },
  disclaimer: { fontSize: 11, color: YogaPalette.textMuted, lineHeight: 16, marginTop: 12 },
  retakeBtn: {
    marginTop: 6, paddingVertical: 16, borderRadius: 14,
    borderWidth: 1, borderColor: YogaPalette.border, alignItems: 'center',
  },
  retakeText: { fontSize: 15, fontWeight: '600', color: YogaPalette.text },
});
