import React, { useCallback, useEffect, useRef, useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, Vibration, ScrollView, Platform, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat, withTiming,
  Easing, FadeIn, FadeInDown,
} from 'react-native-reanimated';
import { ambientMusic, MUSIC_TRACKS } from '@/models/AmbientMusic';
import { getMusicTrack, setMusicTrack } from '@/utils/preferences';
import { saveMeditationReflection, CHECK_INS, type Mood, type CheckIn } from '@/utils/journalStorage';
import { getMeditationQuote } from '@/utils/wisdomDrops';
import { getPlan, getTodayPlan, getTodayDayNumber, markExerciseCompleted } from '@/utils/planStorage';
import { recordPractice } from '@/utils/streakManager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

const DURATIONS = [5, 10, 15, 20] as const;
type Phase = 'setup' | 'session' | 'reflect';

function formatTime(total: number) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ── Slow breathing orb — the only moving thing on screen ────────────────────
function MeditationOrb({ paused }: { paused: boolean }) {
  const scale = useSharedValue(0.82);
  const glow = useSharedValue(0.25);

  useEffect(() => {
    if (paused) return;
    // ~11s cycle: long, slow, easy to follow without instruction
    scale.value = withRepeat(
      withTiming(1.12, { duration: 5500, easing: Easing.inOut(Easing.sin) }),
      -1, true,
    );
    glow.value = withRepeat(
      withTiming(0.5, { duration: 5500, easing: Easing.inOut(Easing.sin) }),
      -1, true,
    );
  }, [paused, scale, glow]);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: glow.value,
  }));
  const coreStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value * 0.72 }],
  }));

  return (
    <View style={S.orbWrap}>
      <Animated.View style={[S.orbGlow, orbStyle]} />
      <Animated.View style={[S.orbCore, coreStyle]} />
    </View>
  );
}

export default function Meditate() {
  const router = useRouter();
  const params = useLocalSearchParams<{ minutes?: string }>();
  const plannedMinutes = Number(params.minutes);
  const initialMinutes = Number.isFinite(plannedMinutes) && plannedMinutes > 0 && plannedMinutes <= 60 ? plannedMinutes : 10;
  const durations = [...new Set([initialMinutes, ...DURATIONS])].sort((a, b) => a - b);
  const [phase, setPhase] = useState<Phase>('setup');
  const [minutes, setMinutes] = useState<number>(initialMinutes);
  const [remaining, setRemaining] = useState(0);
  const [paused, setPaused] = useState(false);
  const [trackId, setTrackId] = useState<string>(MUSIC_TRACKS[0].id);
  const [showControls, setShowControls] = useState(true);
  // One quote for the whole sitting — it should feel steady, not shuffle.
  // Meditation-specific: DROPS mixes in clinical citations about pranayama,
  // which read wrong on a dark, silent screen.
  const quote = useMemo(() => getMeditationQuote(), []);

  // Reflection
  const [mood, setMood] = useState<Mood | null>(null);
  const [checkIn, setCheckIn] = useState<CheckIn | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const elapsedRef = useRef(0);
  const recordedRef = useRef(false);
  const recordSitting = useCallback(async () => {
    if (recordedRef.current) return;
    recordedRef.current = true;
    const seconds = elapsedRef.current;
    if (seconds < 1) return;
    try {
      const raw = await AsyncStorage.getItem('yoga_sessions');
      const previous = raw ? JSON.parse(raw) : [];
      await AsyncStorage.setItem('yoga_sessions', JSON.stringify([{
        id: `med-${Date.now()}`, pose: 'meditation', poseName: 'Meditation',
        symbol: '☾', color: '#5A8FA3', durationSeconds: seconds, date: new Date().toISOString(),
      }, ...previous]));
      const plan = await getPlan();
      if (plan) {
        const day = getTodayPlan(plan);
        const number = getTodayDayNumber(plan);
        const meditation = day?.exercises.find(ex => ex.pranayamaId === 'meditation');
        if (day && number && meditation) await markExerciseCompleted(number, 'meditation', seconds, day.exercises.length, meditation.minutes);
      }
      if (seconds >= 10) await recordPractice();
    } catch (error) {
      console.warn('Could not record meditation progress:', error);
    }
  }, []);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hideRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Warm the audio while the user is still choosing a duration
  useEffect(() => {
    getMusicTrack().then(id => {
      const chosen = id ?? MUSIC_TRACKS[0].id;
      setTrackId(chosen);
      ambientMusic.preload(chosen);
    });
    // Only stop on a real exit — pause leaves the loaded sound intact so
    // practice sessions can reuse it without re-downloading.
    return () => { ambientMusic.pause().catch(() => {}); };
  }, []);

  // Hold the screen awake for the sitting, and release it afterwards.
  useEffect(() => {
    if (phase !== 'session') return;
    activateKeepAwakeAsync('meditation').catch(() => {});
    return () => { deactivateKeepAwake('meditation'); };
  }, [phase]);

  // Countdown
  useEffect(() => {
    if (phase !== 'session' || paused) return;
    timerRef.current = setInterval(() => {
      setRemaining(r => {
        if (r <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          finish();
          return 0;
        }
        return r - 1;
      });
      elapsedRef.current += 1;
      setElapsedSeconds(elapsedRef.current);
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [phase, paused]);

  // Fade the controls away so the screen is just the orb
  useEffect(() => {
    if (phase !== 'session' || !showControls) return;
    hideRef.current = setTimeout(() => setShowControls(false), 4000);
    return () => { if (hideRef.current) clearTimeout(hideRef.current); };
  }, [phase, showControls]);

  const begin = useCallback(async () => {
    // Start audio FIRST: the setState calls below trigger a re-render, and
    // queueing play() behind them delayed the first note noticeably.
    ambientMusic.play(trackId).catch(() => {});
    setRemaining(minutes * 60);
    setElapsedSeconds(0);
    elapsedRef.current = 0;
    recordedRef.current = false;
    setPhase('session');
    setShowControls(true);
  }, [minutes, trackId]);

  const finish = useCallback(() => {
    Vibration.vibrate(Platform.OS === 'ios' ? [0, 60, 120, 60] : [0, 80, 120, 80]);
    ambientMusic.stop().catch(() => {});
    void recordSitting();
    setPhase('reflect');
  }, [recordSitting]);

  const endEarly = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    ambientMusic.stop().catch(() => {});
    void recordSitting();
    setPhase('reflect');
  }, [recordSitting]);

  const togglePause = useCallback(() => {
    setPaused(p => {
      const next = !p;
      if (next) ambientMusic.pause(); else ambientMusic.play(trackId).catch(() => {});
      return next;
    });
  }, [trackId]);

  const saveReflection = useCallback(async () => {
    if (!checkIn || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await saveMeditationReflection({ note, mood: mood ?? 'still', checkIn, durationSeconds: elapsedSeconds });
      router.replace('/(tabs)');
    } catch {
      Alert.alert('Could not save', 'Your note is still here. Please try saving again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [mood, checkIn, note, elapsedSeconds, router]);

  // ── Setup ────────────────────────────────────────────────────────────────
  if (phase === 'setup') {
    return (
      <SafeAreaView style={S.setupSafe}>
        <ScrollView contentContainerStyle={S.setupScroll} showsVerticalScrollIndicator>
          <TouchableOpacity onPress={() => router.back()} hitSlop={12} style={S.closeRow}>
            <Text style={S.close}>✕</Text>
          </TouchableOpacity>

          <Text style={S.setupTitle}>Meditation</Text>
          <Text style={S.setupSub}>Just music and stillness. No camera, no coaching.</Text>

          <Text style={S.label}>How long?</Text>
          <View style={S.durRow}>
            {durations.map(d => (
              <TouchableOpacity
                key={d}
                activeOpacity={0.8}
                onPress={() => setMinutes(d)}
                style={[S.durChip, minutes === d && S.durChipActive]}
              >
                <Text style={[S.durNum, minutes === d && S.durNumActive]}>{d}</Text>
                <Text style={[S.durUnit, minutes === d && S.durUnitActive]}>min</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={S.label}>Sound</Text>
          <View style={S.trackList}>
            {MUSIC_TRACKS.map(t => (
              <TouchableOpacity
                key={t.id}
                activeOpacity={0.8}
                onPress={() => { setTrackId(t.id); setMusicTrack(t.id); ambientMusic.preload(t.id); }}
                style={[S.trackRow, trackId === t.id && S.trackRowActive]}
              >
                <Text style={[S.trackIcon, trackId === t.id && S.trackTextActive]}>{t.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[S.trackName, trackId === t.id && S.trackTextActive]}>{t.name}</Text>
                  <Text style={[S.trackDesc, trackId === t.id && S.trackDescActive]} numberOfLines={2}>
                    {t.description}
                  </Text>
                </View>
                {trackId === t.id && <Text style={S.trackCheck}>✓</Text>}
              </TouchableOpacity>
            ))}
          </View>

        </ScrollView>

        {/* Pinned, not scrolled: with six tracks listed the Begin button fell
            below the fold and users couldn't find it. */}
        <View style={S.footerBar}>
          <TouchableOpacity
            style={S.dndRow}
            activeOpacity={0.7}
            onPress={() => {
              Alert.alert(
                'Silence your phone',
                Platform.OS === 'android'
                  ? 'Praana keeps the screen awake, but it can’t switch on Do Not Disturb for you \u2014 Android reserves that.\n\nSwipe down and tap Do Not Disturb before you begin.'
                  : 'Praana keeps the screen awake, but it can’t switch on a Focus mode for you \u2014 iOS reserves that.\n\nOpen Control Centre and tap Focus before you begin.',
                [{ text: 'Got it' }],
              );
            }}
          >
            <Text style={S.dndText}>☽  Silence your phone first</Text>
          </TouchableOpacity>
          <TouchableOpacity style={S.beginBtn} activeOpacity={0.85} onPress={begin}>
            <Text style={S.beginText}>Begin {minutes} min</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ── Session ──────────────────────────────────────────────────────────────
  if (phase === 'session') {
    return (
      <View style={S.sessionRoot}>
        <TouchableOpacity
          activeOpacity={1}
          style={StyleSheet.absoluteFill}
          onPress={() => setShowControls(true)}
        >
          <View style={S.sessionCenter}>
            <MeditationOrb paused={paused} />
            {showControls ? (
              <Animated.Text entering={FadeIn.duration(400)} style={S.sessionTime}>
                {formatTime(remaining)}
              </Animated.Text>
            ) : (
              <Animated.View entering={FadeIn.duration(1400)} style={S.sessionQuoteWrap}>
                <Text style={S.sessionQuote}>&quot;{quote.text}&quot;</Text>
                <Text style={S.sessionQuoteSource}>— {quote.source}</Text>
              </Animated.View>
            )}
          </View>
        </TouchableOpacity>

        {showControls && (
          <Animated.View entering={FadeIn.duration(300)} style={S.sessionControls}>
            <TouchableOpacity onPress={togglePause} style={S.sessionBtn} activeOpacity={0.7}>
              <Text style={S.sessionBtnText}>{paused ? 'Resume' : 'Pause'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={endEarly} style={S.sessionBtn} activeOpacity={0.7}>
              <Text style={S.sessionBtnText}>End</Text>
            </TouchableOpacity>
          </Animated.View>
        )}
      </View>
    );
  }

  // ── Reflect ──────────────────────────────────────────────────────────────
  const meditatedFor = Math.max(1, Math.round(elapsedSeconds / 60));
  return (
    <SafeAreaView style={S.setupSafe}>
      <ScrollView contentContainerStyle={S.setupScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
        <Animated.View entering={FadeInDown.duration(400)}>
          <Text style={S.sessionEndQuote}>&quot;{quote.text}&quot;</Text>
          <Text style={S.sessionEndSource}>— {quote.source}</Text>
          <Text style={S.setupTitle}>How was that?</Text>
          <Text style={S.setupSub}>
            You sat for {meditatedFor} minute{meditatedFor === 1 ? '' : 's'}. Write it down if you&apos;d like — it&apos;ll be in your journal.
          </Text>

          <Text style={S.label}>How do you feel?</Text>
          <View style={S.moodRow}>
            {CHECK_INS.map(c => (
              <TouchableOpacity
                key={c.value}
                activeOpacity={0.8}
                onPress={() => { setCheckIn(c.value); setMood(c.mood); }}
                style={[S.moodChip, checkIn === c.value && { backgroundColor: c.color, borderColor: c.color }]}
              >
                <Text style={[S.moodText, checkIn === c.value && { color: '#FFFFFF' }]}>{c.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={S.label}>Anything to note?</Text>
          <TextInput
            style={S.input}
            placeholder="What came up, what settled…"
            placeholderTextColor="#999"
            multiline
            textAlignVertical="top"
            value={note}
            onChangeText={setNote}
          />

          <TouchableOpacity
            style={[S.beginBtn, (!checkIn || saving) && S.beginBtnDisabled]}
            activeOpacity={0.85}
            disabled={!checkIn || saving}
            onPress={saveReflection}
          >
            <Text style={S.beginText}>{saving ? 'Saving…' : 'Save & finish'}</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.back()} style={S.skip} activeOpacity={0.7}>
            <Text style={S.skipText}>Skip</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const DARK = '#0B1015';

const S = StyleSheet.create({
  // Setup / reflect
  setupSafe: { flex: 1, backgroundColor: '#FFFFFF' },
  setupScroll: { padding: 24, paddingBottom: 24 },
  closeRow: { alignItems: 'flex-end', marginBottom: 8 },
  close: { fontSize: 22, color: '#888' },
  setupTitle: { fontSize: 30, fontWeight: '300', letterSpacing: -0.5, color: '#0A0A0A', marginBottom: 6 },
  setupSub: { fontSize: 15, color: '#888', lineHeight: 22, marginBottom: 28 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, color: '#888', textTransform: 'uppercase', marginBottom: 12 },

  durRow: { flexDirection: 'row', gap: 10, marginBottom: 28 },
  durChip: {
    flex: 1, paddingVertical: 16, borderRadius: 14, alignItems: 'center',
    backgroundColor: '#F5F5F5',
  },
  durChipActive: { backgroundColor: '#0A0A0A' },
  durNum: { fontSize: 22, fontWeight: '700', color: '#0A0A0A' },
  durNumActive: { color: '#FFFFFF' },
  durUnit: { fontSize: 11, color: '#888', marginTop: 2 },
  durUnitActive: { color: 'rgba(255,255,255,0.7)' },

  trackList: { gap: 8, marginBottom: 28 },
  trackRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: 14, borderRadius: 14, backgroundColor: '#F5F5F5',
  },
  trackRowActive: { backgroundColor: '#0A0A0A' },
  trackIcon: { fontSize: 18, color: '#0A0A0A', width: 20, textAlign: 'center' },
  trackName: { fontSize: 15, fontWeight: '600', color: '#0A0A0A' },
  trackDesc: { fontSize: 12, color: '#888', marginTop: 2, lineHeight: 17 },
  trackTextActive: { color: '#FFFFFF' },
  trackDescActive: { color: 'rgba(255,255,255,0.65)' },
  trackCheck: { fontSize: 16, color: '#FFFFFF', fontWeight: '700' },

  footerBar: {
    paddingHorizontal: 24, paddingTop: 12, paddingBottom: 20,
    borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.06)',
    backgroundColor: '#FFFFFF',
  },
  dndRow: { alignItems: 'center', paddingVertical: 10 },
  dndText: { fontSize: 13, color: '#888' },

  beginBtn: {
    paddingVertical: 18, borderRadius: 16, backgroundColor: '#0A0A0A',
    alignItems: 'center', marginTop: 4,
  },
  beginBtnDisabled: { backgroundColor: '#DDD' },
  beginText: { fontSize: 17, fontWeight: '600', color: '#FFFFFF' },
  skip: { alignItems: 'center', paddingVertical: 16 },
  skipText: { fontSize: 14, color: '#888' },

  // Session
  sessionRoot: { flex: 1, backgroundColor: DARK },
  sessionCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  orbWrap: { width: 240, height: 240, alignItems: 'center', justifyContent: 'center' },
  orbGlow: {
    position: 'absolute', width: 240, height: 240, borderRadius: 120,
    backgroundColor: '#5A8FA3',
  },
  orbCore: {
    position: 'absolute', width: 240, height: 240, borderRadius: 120,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)',
  },
  sessionTime: {
    marginTop: 56, fontSize: 30, fontWeight: '200',
    color: 'rgba(255,255,255,0.65)', letterSpacing: 4,
  },
  sessionQuoteWrap: { marginTop: 52, paddingHorizontal: 40, alignItems: 'center' },
  sessionQuote: {
    fontSize: 16, lineHeight: 26, color: 'rgba(255,255,255,0.62)',
    textAlign: 'center', fontStyle: 'italic',
  },
  sessionQuoteSource: { fontSize: 12, color: 'rgba(255,255,255,0.34)', marginTop: 14 },
  sessionEndQuote: {
    fontSize: 15, lineHeight: 24, color: '#666', fontStyle: 'italic', marginBottom: 6,
  },
  sessionEndSource: { fontSize: 12, color: '#999', marginBottom: 24 },

  sessionControls: {
    position: 'absolute', bottom: 56, left: 0, right: 0,
    flexDirection: 'row', justifyContent: 'center', gap: 12,
  },
  sessionBtn: {
    paddingHorizontal: 28, paddingVertical: 13, borderRadius: 24,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
  },
  sessionBtnText: { fontSize: 15, color: 'rgba(255,255,255,0.85)', fontWeight: '500' },

  // Reflect
  moodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 28 },
  moodChip: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20,
    borderWidth: 1, borderColor: 'rgba(0,0,0,0.1)',
  },
  moodText: { fontSize: 14, color: '#0A0A0A', fontWeight: '500' },
  input: {
    minHeight: 130, borderRadius: 14, backgroundColor: '#F5F5F5',
    padding: 16, fontSize: 15, color: '#0A0A0A', lineHeight: 22, marginBottom: 24,
  },
});
