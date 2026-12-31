import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, Alert, StyleSheet, TouchableOpacity, ScrollView, Pressable, BackHandler,
} from 'react-native';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat, withTiming,
  interpolate, Easing, cancelAnimation,
} from 'react-native-reanimated';
import * as Device from 'expo-device';
import { Camera, useCameraDevice, useCameraPermission } from 'react-native-vision-camera';
import { YogaPalette } from '@/constants/theme';
import { MEDITATION_QUOTES } from '@/utils/wisdomDrops';
import { studentModel, guidedSession } from '@/models/StudentModel';
import type { PranayamaType, GuidedPhase } from '@/models/StudentModel';
import AsyncStorage from '@react-native-async-storage/async-storage';
import usePoseDetector from '@/components/PoseDetector';
import type { Landmark } from '@/components/PoseDetector';
import { ambientMusic } from '@/models/AmbientMusic';
import { voice } from '@/models/StudentModel';
import { getCoachEnabled, setCoachEnabled, getMusicEnabled, setMusicEnabled, getMusicTrack } from '@/utils/preferences';
import YogaGuide from '@/components/YogaGuide';
import TodayPlanCard from '@/components/TodayPlanCard';
import SkeletonOverlay from '@/components/SkeletonOverlay';
import { useWindowDimensions } from 'react-native';
import { getPlan, getProfile, getTodayDayNumber, getTodayPlan, markExerciseCompleted } from '@/utils/planStorage';
import { getStreakData, recordPractice, type MilestoneType, type StreakData } from '@/utils/streakManager';
import MilestoneCelebration from '@/components/MilestoneCelebration';
import { Vibration } from 'react-native';

// Global callback for pranayama picker to set selected pose + begin
export let onPranayamaSelected: ((id: string, begin: boolean) => void) | null = null;

/** Set when a pose is chosen while this screen isn't mounted (e.g. from the
 *  Plan tab on a cold start); applied as soon as the screen comes up. */
let pendingPose: { id: string; begin: boolean } | null = null;

export function selectPranayama(id: string, begin = false) {
  if (onPranayamaSelected) onPranayamaSelected(id, begin);
  else pendingPose = { id, begin };
}

const POSES = [
  {
    id: 'anulom',
    name: 'Anulom Vilom',
    sanskrit: 'अनुलोम विलोम',
    color: YogaPalette.anulomColor,
    cardBg: YogaPalette.slateBg,
    glow: 'rgba(90,143,163,0.18)',
    breathIn: 4, breathOut: 8,
    desc: 'Alternate nostril breathing for balance & clarity',
    benefit: 'Calms nervous system · Balances hemispheres',
    symbol: '∞',
  },
  {
    id: 'kapalabhati',
    name: 'Kapalabhati',
    sanskrit: 'कपालभाति',
    color: YogaPalette.kapalColor,
    cardBg: YogaPalette.clayBg,
    glow: 'rgba(196,132,90,0.18)',
    breathIn: 0.5, breathOut: 0.25,
    desc: 'Skull-shining breath for energy & focus',
    benefit: 'Ignites inner fire · Clears the mind',
    symbol: '☀',
  },
  {
    id: 'bhastrika',
    name: 'Bhastrika',
    sanskrit: 'भस्त्रिका',
    color: YogaPalette.bhastrikaColor,
    cardBg: 'rgba(139,122,184,0.12)',
    glow: 'rgba(139,122,184,0.18)',
    breathIn: 2, breathOut: 2,
    desc: 'Bellows breath for vitality & purification',
    benefit: 'Energizes body · Awakens prana',
    symbol: '◈',
  },
  {
    id: 'bhramari',
    name: 'Bhramari',
    sanskrit: 'भ्रामरी',
    color: YogaPalette.bhramariColor,
    cardBg: 'rgba(107,158,120,0.12)',
    glow: 'rgba(107,158,120,0.18)',
    breathIn: 4, breathOut: 10,
    desc: 'Humming bee breath for deep calm & sleep',
    benefit: 'Reduces cortisol · Soothes the mind',
    symbol: '🐝',
  },
  {
    id: 'sheetali',
    name: 'Sheetali',
    sanskrit: 'शीतली',
    color: YogaPalette.sheetaliColor,
    cardBg: 'rgba(74,173,173,0.12)',
    glow: 'rgba(74,173,173,0.18)',
    breathIn: 4, breathOut: 6,
    desc: 'Cooling breath to lower heat & anger',
    benefit: 'Cools body · Calms pitta',
    symbol: '❄',
  },
  {
    id: 'ujjayi',
    name: 'Ujjayi',
    sanskrit: 'उज्जायी',
    color: YogaPalette.ujjayiColor,
    cardBg: 'rgba(163,120,90,0.12)',
    glow: 'rgba(163,120,90,0.18)',
    breathIn: 4, breathOut: 6,
    desc: 'Ocean breath for focus & inner heat',
    benefit: 'Builds concentration · Warms the body',
    symbol: '🌊',
  },
];


// ── App Mark (animated breath-wave logo) ─────────────────────────────────────
function AppMark({ color }: { color: string }) {
  const breathe = useSharedValue(0);
  useEffect(() => {
    breathe.value = withRepeat(withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [breathe]);
  const ring1 = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(breathe.value, [0, 1], [0.82, 1.0]) }],
    opacity: interpolate(breathe.value, [0, 1], [0.35, 0.8]),
  }));
  const ring2 = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(breathe.value, [0, 1], [0.92, 1.18]) }],
    opacity: interpolate(breathe.value, [0, 1], [0.12, 0]),
  }));
  const SIZE = 52;
  return (
    <View style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
      <Animated.View style={[{ position: 'absolute', width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 1.5, borderColor: color }, ring2]} />
      <Animated.View style={[{ width: SIZE * 0.78, height: SIZE * 0.78, borderRadius: SIZE, borderWidth: 2, borderColor: color, alignItems: 'center', justifyContent: 'center' }, ring1]}>
        <Text style={{ fontSize: 22, color: color, fontWeight: '200', lineHeight: 26 }}>प्र</Text>
      </Animated.View>
    </View>
  );
}

// ── Animated breathing orb — tappable in pre-session mode ────────────────────
function BreathingOrb({ color, glow, breathIn, breathOut, active, onBegin }: {
  color: string; glow: string; breathIn: number; breathOut: number;
  active: boolean; onBegin?: () => void;
}) {
  const scale = useSharedValue(0.75);
  const borderOpacity = useSharedValue(0.4);
  const press = useSharedValue(1);

  useEffect(() => {
    if (active) {
      scale.value = withRepeat(
        withTiming(1.0, { duration: breathIn * 1000, easing: Easing.inOut(Easing.sin) }),
        -1, true
      );
      borderOpacity.value = withRepeat(
        withTiming(1.0, { duration: breathIn * 1000, easing: Easing.inOut(Easing.sin) }),
        -1, true
      );
    } else {
      cancelAnimation(scale);
      cancelAnimation(borderOpacity);
      scale.value = withTiming(0.75, { duration: 800 });
      borderOpacity.value = withTiming(0.4, { duration: 800 });
    }
  }, [active, breathIn, breathOut, scale, borderOpacity]);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(scale.value, [0.75, 1.0], [1.0, 1.5]) }],
    opacity: interpolate(scale.value, [0.75, 1.0], [0.1, 0.3]),
  }));
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));

  const SIZE = onBegin ? 210 : 180;
  const CORE = SIZE * 0.65;

  const orb = (
    <View style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}>
      {/* Soft glow halo */}
      <Animated.View style={[{ position: 'absolute', width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: glow }, glowStyle]} />
      {/* Main white circle with colored border */}
      <Animated.View style={[{
        width: CORE, height: CORE, borderRadius: CORE / 2,
        backgroundColor: '#FFFFFF',
        borderWidth: 2.5, borderColor: color,
        shadowColor: color,
        shadowOpacity: 0.25,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 0 },
        elevation: 4,
        alignItems: 'center', justifyContent: 'center',
      }, orbStyle]}>
        {onBegin && (
          <View style={{ alignItems: 'center' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: color, letterSpacing: 2, textTransform: 'uppercase' }}>Begin</Text>
            <Text style={{ fontSize: 10, color: YogaPalette.textMuted, letterSpacing: 1, marginTop: 3 }}>tap to start</Text>
          </View>
        )}
      </Animated.View>
    </View>
  );

  if (!onBegin) return orb;

  return (
    <Pressable
      onPressIn={() => { press.value = withTiming(0.93, { duration: 80 }); }}
      onPressOut={() => { press.value = withTiming(1, { duration: 180 }); }}
      onPress={onBegin}
    >
      <Animated.View style={pressStyle}>{orb}</Animated.View>
    </Pressable>
  );
}

function normalizeLandmarks(lm: Landmark[]): number[] {
  // Landmarks are already 0-1 normalized by frame size from PoseDetector.
  // Just flatten into [x0,y0,z0, x1,y1,z1, ...] for StudentModel.
  const result: number[] = [];
  for (let i = 0; i < 33; i++) {
    const p = lm[i] ?? { x: 0, y: 0, z: 0 };
    result.push(p.x, p.y, p.z ?? 0);
  }
  return result;
}


// Maps correction keywords to which landmark index to anchor the pill near
// landmark indices: 0=nose, 11=L-shoulder, 12=R-shoulder, 13=L-elbow, 14=R-elbow,
//   15=L-wrist, 16=R-wrist, 23=L-hip, 24=R-hip
const CORRECTION_ANCHORS: { keywords: string[]; label: string; lmIndex: number; offsetX: number; offsetY: number }[] = [
  { keywords: ['spine', 'lean', 'center', 'sitting bones', 'sternum', 'slump'],
    label: 'Spine', lmIndex: 11, offsetX: -80, offsetY: 20 },
  { keywords: ['shoulder', 'shoulders'],
    label: 'Shoulders', lmIndex: 11, offsetX: -80, offsetY: -10 },
  { keywords: ['wrist', 'right hand', 'hand', 'nostril', 'thumb'],
    label: 'Right hand', lmIndex: 16, offsetX: 12, offsetY: -10 },
  { keywords: ['head', 'chin', 'neck'],
    label: 'Head/neck', lmIndex: 0, offsetX: 12, offsetY: -30 },
  { keywords: ['elbow'],
    label: 'Elbow', lmIndex: 14, offsetX: 12, offsetY: -10 },
  { keywords: ['belly', 'navel', 'pump'],
    label: 'Belly', lmIndex: 23, offsetX: -70, offsetY: -20 },
  { keywords: ['arm', 'arms'],
    label: 'Arms', lmIndex: 15, offsetX: -70, offsetY: -10 },
];

// Maps a 0-1 normalised landmark to screen coords. Mirror x to match front camera preview.
function lmToScreen(lm: Landmark, _frameW: number, _frameH: number, screenW: number, screenH: number): { x: number; y: number } {
  return { x: (1 - lm.x) * screenW, y: lm.y * screenH };
}

function CorrectionOverlay({ feedback, landmarks, frameSize, screenW, screenH }: {
  feedback: string; landmarks: Landmark[];
  frameSize: { width: number; height: number };
  screenW: number; screenH: number;
}) {
  if (!feedback) return null;
  const lower = feedback.toLowerCase();
  const matches = CORRECTION_ANCHORS.filter(a => a.keywords.some(k => lower.includes(k)));
  if (matches.length === 0) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {matches.map(a => {
        const lm = landmarks[a.lmIndex];
        if (!lm || lm.x === 0 || lm.y === 0) return null;
        const { x, y } = lmToScreen(lm, frameSize.width, frameSize.height, screenW, screenH);
        return (
          <View key={a.label} style={{
            position: 'absolute',
            left: Math.max(4, Math.min(screenW - 110, x + a.offsetX)),
            top: Math.max(4, Math.min(screenH - 40, y + a.offsetY)),
            backgroundColor: 'rgba(255,23,68,0.22)',
            borderWidth: 1.5, borderColor: '#FF1744',
            borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4,
          }}>
            <Text style={{ color: '#FF1744', fontSize: 11, fontWeight: '700' }}>↳ {a.label}</Text>
          </View>
        );
      })}
    </View>
  );
}



// ── Meditation invitation — a slow breathing moon, not a list row ───────────
function MeditateInvite({ onPress }: { onPress: () => void }) {
  // A line of wisdom rather than a product description — it changes each time
  // the screen mounts, so the invitation feels alive rather than static.
  const medLine = useMemo(() => {
    // Stillness lines, not pranayama research — this invites you to sit.
    const lines = MEDITATION_QUOTES.filter(q => q.text.length <= 62).map(q => q.text);
    const pool = lines.length ? lines : ['music, and nothing else to do'];
    return pool[Math.floor(Math.random() * pool.length)];
  }, []);
  const breathe = useSharedValue(0);
  const press = useSharedValue(1);

  useEffect(() => {
    // Deliberately slower than the practice orb: this is stillness, not pacing.
    breathe.value = withRepeat(
      withTiming(1, { duration: 6000, easing: Easing.inOut(Easing.sin) }),
      -1, true,
    );
  }, [breathe]);

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(breathe.value, [0, 1], [0.9, 1.16]) }],
    opacity: interpolate(breathe.value, [0, 1], [0.10, 0.22]),
  }));
  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(breathe.value, [0, 1], [0.97, 1.04]) }],
    opacity: interpolate(breathe.value, [0, 1], [0.5, 0.85]),
  }));
  const wrapStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));

  const MOON = 68;
  return (
    <Animated.View style={[S.medWrap, wrapStyle]}>
      <TouchableOpacity
        activeOpacity={1}
        onPressIn={() => { press.value = withTiming(0.97, { duration: 140 }); }}
        onPressOut={() => { press.value = withTiming(1, { duration: 220 }); }}
        onPress={onPress}
        style={S.medTouch}
      >
        <View style={{ width: MOON, height: MOON, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[{
            position: 'absolute', width: MOON, height: MOON, borderRadius: MOON / 2,
            backgroundColor: YogaPalette.anulomColor,
          }, haloStyle]} />
          <Animated.View style={[{
            width: MOON * 0.72, height: MOON * 0.72, borderRadius: MOON,
            borderWidth: 1, borderColor: YogaPalette.anulomColor,
            alignItems: 'center', justifyContent: 'center',
          }, ringStyle]}>
            <Text style={S.medMoon}>☾</Text>
          </Animated.View>
        </View>

        <Text style={S.medTitle}>Meditate</Text>
        <Text style={S.medSub}>{medLine}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

export default function PracticeScreen() {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');
  const cameraRef = useRef<Camera | null>(null);

  // Request camera permission on mount
  useEffect(() => {
    requestPermission().catch(() => {});
  }, []);

  // Restore coach / music preferences, and warm up the audio ahead of time.
  // These tracks stream from the network, so loading them lazily at session
  // start meant several seconds of silence.
  useEffect(() => {
    getCoachEnabled().then(on => {
      setCoachOn(on);
      coachOnRef.current = on;
      if (!on) voice.stop(); else voice.unmute();
    });
    getMusicEnabled().then(on => {
      setMusicOn(on);
      musicOnRef.current = on;
      if (on) getMusicTrack().then(id => ambientMusic.preload(id ?? undefined));
    });
  }, []);

  const toggleCoach = useCallback(() => {
    setCoachOn(prev => {
      const next = !prev;
      coachOnRef.current = next;
      setCoachEnabled(next);
      if (next) voice.unmute(); else voice.stop();
      return next;
    });
  }, []);

  const toggleMusic = useCallback(() => {
    setMusicOn(prev => {
      const next = !prev;
      musicOnRef.current = next;
      setMusicEnabled(next);
      if (!next) ambientMusic.pause().catch(() => {});
      return next;
    });
  }, []);
  const [planRefreshKey, setPlanRefreshKey] = useState(0);
  const [selectedPose, setSelectedPose] = useState(POSES[0]);
  const [isActive, setIsActive] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [feedback, setFeedback] = useState('');
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastFeedbackRef = useRef('');
  const [guidedPhaseLabel, setGuidedPhaseLabel] = useState('');
  const [sessionProgress, setSessionProgress] = useState(0);
  const [detectedPose, setDetectedPose] = useState<PranayamaType | null>(null);
  const [debugError, setDebugError] = useState<string | null>(null);
  const [coachOn, setCoachOn] = useState(true);
  const [musicOn, setMusicOn] = useState(true);
  // handleBegin is a useCallback that does NOT list these as dependencies, so it
  // captured their initial values and music never started. Refs stay current.
  const musicOnRef = useRef(true);
  const coachOnRef = useRef(true);
  const [landmarks, setLandmarks] = useState<Landmark[]>([]);
  const landmarksRef = useRef<Landmark[]>([]);
  const debugErrorRef = useRef<string | null>(null);
  const frameSizeRef = useRef<{ width: number; height: number }>({ width: 1080, height: 1920 });
  const { width: screenW, height: screenH } = useWindowDimensions();

  const router = useRouter();
  const navigation = useNavigation();
  const [showPostSession, setShowPostSession] = useState(false);
  const [lastSessionSeconds, setLastSessionSeconds] = useState(0);
  const [streakData, setStreakData] = useState<StreakData | null>(null);
  const [milestone, setMilestone] = useState<MilestoneType | null>(null);

  // Load streak data on mount
  useEffect(() => {
    getStreakData().then(setStreakData);
  }, []);

  // Register global callback for pranayama picker
  const handleBeginRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    onPranayamaSelected = (id: string, begin: boolean) => {
      const p = POSES.find(p => p.id === id);
      if (p) {
        setSelectedPose(p);
        if (begin) setTimeout(() => handleBeginRef.current?.(), 300);
      }
    };
    // Apply anything chosen before this screen mounted.
    if (pendingPose) {
      const { id, begin } = pendingPose;
      pendingPose = null;
      onPranayamaSelected(id, begin);
    }
    return () => { onPranayamaSelected = null; };
  }, []);
  useEffect(() => {
    navigation.getParent()?.setOptions({ tabBarStyle: isActive ? { display: 'none' } : undefined });
  }, [isActive, navigation]);

  const isActiveRef = useRef(false);
  const secondsRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => { isActiveRef.current = isActive; }, [isActive]);
  useEffect(() => { secondsRef.current = seconds; }, [seconds]);

  useEffect(() => {
    studentModel.setPose(selectedPose.name as PranayamaType);
  }, [selectedPose]);

  useEffect(() => {
    if (isActive) {
      studentModel.reset();
      studentModel.setPose(selectedPose.name as PranayamaType);
      timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000);
      if (!coachOnRef.current) voice.stop();
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      setSeconds(0);
      ambientMusic.pause().catch(() => {});
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isActive]);

  useEffect(() => {
    let cancelled = false;
    if (isActive && musicOn) {
      getMusicTrack().then(id => {
        if (!cancelled) return ambientMusic.play(id ?? undefined);
      }).catch(() => {
        if (!cancelled) Alert.alert('Music unavailable', 'The selected track could not load. Try again when connected, or choose another track in Meditation.');
      });
    } else {
      ambientMusic.pause().catch(() => {});
    }
    return () => { cancelled = true; ambientMusic.pause().catch(() => {}); };
  }, [isActive, musicOn]);

  const onKeypoints = useCallback(async (lms: Landmark[], fs?: { width: number; height: number }) => {
    if (!isActiveRef.current) return;
    if (fs) frameSizeRef.current = fs;
    // setDebugError(null) every frame forced a re-render; only clear when actually set.
    if (debugErrorRef.current !== null) {
      debugErrorRef.current = null;
      setDebugError(null);
    }
    try {
      // Landmarks arrive ~10x/sec. Committing them to state re-renders this whole
      // screen each time, which is what made the session feel laggy. The overlay
      // that consumes them only renders while feedback text is on screen, so keep
      // them in a ref and publish to state only then.
      landmarksRef.current = lms;
      if (lastFeedbackRef.current) setLandmarks(lms);

      // Check if key body parts are detected — ML Kit sets (0,0) for undetected points
      const keyIndices = [0, 11, 12, 15, 16]; // nose, L/R shoulder, L/R wrist
      const missing = keyIndices.filter(i => {
        const lm = lms[i];
        return !lm || (lm.x === 0 && lm.y === 0);
      });
      if (missing.length >= 2) {
        studentModel.flagCameraAdjust();
      } else {
        studentModel.resetCameraAdjust();
      }

      const normalized = normalizeLandmarks(lms);
      studentModel.pushKeypoints(normalized);
      const result = await studentModel.predict();
      if (result) {
        setDetectedPose(result.posture === 'Unknown' ? null : result.posture as PranayamaType);
        // Only show overlay text when there's new non-empty feedback
        if (result.feedback && result.feedback !== lastFeedbackRef.current) {
          lastFeedbackRef.current = result.feedback;
          setLandmarks(landmarksRef.current);
          setFeedback(result.feedback);
          // Auto-clear after 8s so old text doesn't linger
          if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
          feedbackTimerRef.current = setTimeout(() => {
            setFeedback('');
            lastFeedbackRef.current = '';
            setLandmarks([]);
          }, 8000);
        }
      }
    } catch (e: any) {
      debugErrorRef.current = e?.message ?? String(e);
      setDebugError(debugErrorRef.current);
    }
  }, []);

  const onPoseStatus = useCallback((status: string) => {
    if (status === 'no_pose' && isActiveRef.current) {
      studentModel.flagCameraAdjust();
    }
  }, []);

  const formatTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const handleBegin = useCallback(async () => {
    // Permission should already be granted from mount, but re-request if needed
    if (!hasPermission) {
      const granted = await requestPermission();
      if (!granted) {
        console.warn('[Camera] permission denied');
        return;
      }
    }
    setIsActive(true);
    studentModel.startSession();
    setSessionProgress(0);
    guidedSession.onProgress = (pct: number) => setSessionProgress(pct);
    guidedSession.onPhase = (phase: GuidedPhase) => {
      if (phase.type === 'done') {
        setGuidedPhaseLabel('');
        Vibration.vibrate([0, 80, 100, 80]); // completion chime
        return;
      }
      // Haptic feedback on breath transitions
      if (phase.type === 'inhale') {
        setGuidedPhaseLabel(phase.side ? `Inhale ${phase.side}` : 'Inhale');
        Vibration.vibrate(20); // soft tap
      } else if (phase.type === 'exhale') {
        setGuidedPhaseLabel(phase.side ? `Exhale ${phase.side}` : 'Exhale');
        Vibration.vibrate(15);
      } else if (phase.type === 'hold') {
        setGuidedPhaseLabel('Hold');
        Vibration.vibrate(30); // slightly longer
      } else if (phase.type === 'rest') {
        setGuidedPhaseLabel('Rest & breathe');
        Vibration.vibrate([0, 40, 60, 40]); // round complete double-tap
      } else if (phase.type === 'pump') {
        setGuidedPhaseLabel(`Round ${phase.round} of ${phase.total}`);
        Vibration.vibrate(10);
      }
    };
    const p = selectedPose.id;
    if (p === 'anulom') guidedSession.startAnulomVilom(9);
    else if (p === 'kapalabhati') guidedSession.startKapalabhati(3);
    else if (p === 'bhastrika') guidedSession.startBhastrika(3);
  }, [hasPermission, requestPermission, selectedPose.name]);
  handleBeginRef.current = handleBegin;

  const handleStop = useCallback(() => {
    studentModel.stopSession();
    guidedSession.stop();
    setGuidedPhaseLabel('');
    const elapsed = secondsRef.current;
    setSessionProgress(0);
    setSeconds(0);
    secondsRef.current = 0;
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    lastFeedbackRef.current = '';
    setIsActive(false);
    setDetectedPose(null);
    setFeedback('');
    if (elapsed > 10) {
      setLastSessionSeconds(elapsed);
      setShowPostSession(true);
      Vibration.vibrate(50);
      // Record streak + check milestones
      recordPractice().then(({ streak, milestone: m }) => {
        setStreakData(streak);
        if (m) setMilestone(m);
      });
    }
    if (elapsed > 1) {
      AsyncStorage.getItem('yoga_sessions').then(data => {
        const prev = data ? JSON.parse(data) : [];
        const record = {
          id: Date.now().toString(),
          pose: selectedPose.id,
          poseName: selectedPose.name,
          symbol: selectedPose.symbol,
          color: selectedPose.color,
          durationSeconds: elapsed,
          date: new Date().toISOString(),
        };
        AsyncStorage.setItem('yoga_sessions', JSON.stringify([record, ...prev]));
      });
      // Track plan progress
      getPlan().then(plan => {
        if (!plan) return;
        const dayNum = getTodayDayNumber(plan);
        const todayPlan = getTodayPlan(plan);
        if (dayNum && todayPlan) {
          const planEx = todayPlan.exercises.find(e => e.pranayamaId === selectedPose.id);
          markExerciseCompleted(dayNum, selectedPose.id, elapsed, todayPlan.exercises.length, planEx?.minutes).then(() => setPlanRefreshKey(value => value + 1));
        }
      });
    }
  }, [selectedPose]);

  // Stop voice + session when navigating away from this tab
  useEffect(() => {
    const unsubscribe = navigation.addListener('blur', () => {
      if (isActive) {
        studentModel.stopSession();
        guidedSession.stop();
        setGuidedPhaseLabel('');
        setSessionProgress(0);
        setSeconds(0);
        secondsRef.current = 0;
        if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
        lastFeedbackRef.current = '';
        setIsActive(false);
        setDetectedPose(null);
        setFeedback('');
      }
    });
    return unsubscribe;
  }, [navigation, isActive]);

  const [greeting, setGreeting] = useState('');
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getProfile().then(p => {
        if (!alive) return;
        const h = new Date().getHours();
        const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
        const TITLES: Record<string, string> = {
          calm_seeker: 'Calm Seeker',
          energy_awakener: 'Energy Awakener',
          focused_mind: 'Focused Mind',
          peaceful_sleeper: 'Peaceful Sleeper',
          balanced_spirit: 'Balanced Spirit',
        };
        const who = p?.profileType ? TITLES[p.profileType] : null;
        setGreeting(who ? `${part}, ${who}` : part);
      }).catch(() => {});
      return () => { alive = false; };
    }, []),
  );

  const handleCancelRef = useRef<(() => void) | null>(null);

  // Android hardware back during a session used to fall through to the
  // navigator, leaving camera, voice and music running. Treat it as cancel.
  useEffect(() => {
    if (!isActive) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleCancelRef.current?.();
      return true; // we handled it
    });
    return () => sub.remove();
  }, [isActive]);

  const handleCancel = useCallback(() => {
    studentModel.stopSession();
    guidedSession.stop();
    setGuidedPhaseLabel('');
    setSessionProgress(0);
    setSeconds(0);
    secondsRef.current = 0;
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    lastFeedbackRef.current = '';
    setIsActive(false);
    setDetectedPose(null);
    setFeedback('');
  }, []);
  handleCancelRef.current = handleCancel;

  const pose = selectedPose;

  const { frameProcessor } = usePoseDetector({
    cameraRef,
    onKeypoints,
    onStatus: onPoseStatus,
    active: isActive,
    pose: selectedPose.id as 'anulom' | 'kapalabhati' | 'bhastrika',
  });

  return (
    <View style={S.root}>
      {isActive ? (
        /* ═══════════════════════════ ACTIVE SESSION ══════════════════════════ */
        <View style={StyleSheet.absoluteFill}>
          {/* Full-screen camera with frame processor — no takePictureAsync, no flicker */}
          {device && (
            <Camera
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              device={device}
              isActive={isActive}
              frameProcessor={frameProcessor}
              pixelFormat="yuv"
              resizeMode="cover"
              videoHdr={false}
            />
          )}

          {!device && (
            <View style={{ ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: 36 }}>
              <Text style={{ fontSize: 20, fontWeight: '600', textAlign: 'center', marginBottom: 12 }}>
                {Device.isDevice ? 'Camera unavailable' : 'No live camera in Simulator'}
              </Text>
              <Text style={{ fontSize: 15, lineHeight: 23, textAlign: 'center', color: YogaPalette.textMuted }}>
                {Device.isDevice ? 'The front camera is unavailable. Check camera access in Settings.' : 'Use a physical iPhone for live posture feedback. You can follow the breathing guidance here.'}
              </Text>
            </View>
          )}

          {/* TODO: Fix overlay rendering and re-enable */}
          {/* {landmarks.length > 0 && (
            <SkeletonOverlay
              landmarks={landmarks}
              pose={detectedPose ?? selectedPose.name as PranayamaType}
              width={screenW}
              height={screenH}
              frameSize={frameSizeRef.current}
            />
          )}

          <CorrectionOverlay
            feedback={
              feedback && !['good','beautiful','strong','excellent','settling','halfway','almost','wonderful','three','six'].some(w => feedback.toLowerCase().startsWith(w))
                ? feedback : ''
            }
            landmarks={landmarks}
            frameSize={frameSizeRef.current}
            screenW={screenW}
            screenH={screenH}
          /> */}

          {/* ── Yoga guide avatar ── */}
          <YogaGuide
            pose={selectedPose.id as 'anulom' | 'kapalabhati' | 'bhastrika'}
            breathIn={selectedPose.breathIn}
            breathOut={selectedPose.breathOut}
          />

          {/* ── TOP: timer pill (top-center, floating) ── */}
          <SafeAreaView style={{ position: 'absolute', top: 0, left: 0, right: 0 }} pointerEvents="none">
            <View style={S.topCenter}>
              <View style={S.timerPill}>
                <Text style={S.timerPillText}>{formatTime(seconds)}</Text>
              </View>
            </View>
          </SafeAreaView>

          {/* ── BOTTOM: floating coach pill + end button ── */}
          <SafeAreaView style={S.bottomFloat} pointerEvents="box-none">
            {/* Progress bar */}
            {sessionProgress > 0 && (
              <View style={S.progressTrack}>
                <Animated.View style={[S.progressFill, { width: `${sessionProgress}%` as any, backgroundColor: pose.color }]} />
                <Text style={S.progressLabel}>{sessionProgress}%</Text>
              </View>
            )}
            {guidedPhaseLabel ? (
              <View style={S.phasePill}>
                <Text style={S.phasePillText}>{guidedPhaseLabel}</Text>
              </View>
            ) : null}
            {(debugError ?? feedback) ? (
              <View style={S.coachPill}>
                <Text style={S.coachPillText} numberOfLines={2}>
                  {debugError ?? feedback}
                </Text>
              </View>
            ) : null}
            <View style={S.floatBtns}>
              <TouchableOpacity
                onPress={toggleCoach}
                activeOpacity={0.7}
                style={[S.floatToggle, !coachOn && S.floatToggleOff]}
                accessibilityLabel={coachOn ? 'Mute coach voice' : 'Unmute coach voice'}
              >
                <Text style={[S.floatToggleText, !coachOn && S.floatToggleTextOff]}>
                  {coachOn ? '🔊' : '🔇'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={toggleMusic}
                activeOpacity={0.7}
                style={[S.floatToggle, !musicOn && S.floatToggleOff]}
                accessibilityLabel={musicOn ? 'Turn music off' : 'Turn music on'}
              >
                <Text style={[S.floatToggleText, !musicOn && S.floatToggleTextOff]}>
                  {musicOn ? '♪' : '♪̸'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleCancel} activeOpacity={0.7} style={S.floatCancel}>
                <Text style={S.floatCancelText}>✕</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleStop} activeOpacity={0.7} style={S.floatEnd}>
                <Text style={S.floatEndText}>End</Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </View>
      ) : (
        /* ═══════════════════════════ PRE-SESSION ═══════════════════════════ */
        <View style={[S.root, { backgroundColor: YogaPalette.bg }]}>
          <SafeAreaView style={[S.root, { backgroundColor: 'transparent' }]}>
            <ScrollView
              contentContainerStyle={S.scroll}
              showsVerticalScrollIndicator={false}
              contentInset={{ bottom: 40 }}
            >
              {/* Header */}
              <View style={S.header}>
                <AppMark color={pose.color} />
                {greeting ? <Text style={S.greeting}>{greeting}</Text> : null}
              </View>


              {/* Post-session suggestion */}
              {showPostSession && (
                <View style={S.postCard}>
                  <Text style={S.postTitle}>Beautiful practice</Text>
                  <Text style={S.postSubtitle}>
                    {lastSessionSeconds >= 60
                      ? `${Math.floor(lastSessionSeconds / 60)} min ${lastSessionSeconds % 60}s of ${selectedPose.name}`
                      : `${lastSessionSeconds}s of ${selectedPose.name}`}
                  </Text>
                  <View style={S.postActions}>
                    <TouchableOpacity
                      style={S.postBtn}
                      activeOpacity={0.7}
                      onPress={() => { setShowPostSession(false); router.push('/(tabs)/journal'); }}
                    >
                      <Text style={S.postBtnIcon}>✎</Text>
                      <Text style={S.postBtnText}>Write in journal</Text>
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity onPress={() => setShowPostSession(false)} style={S.postDismiss}>
                    <Text style={S.postDismissText}>Continue here</Text>
                  </TouchableOpacity>
                </View>
              )}

              <TodayPlanCard
                refreshKey={planRefreshKey}
                onStartExercise={exercise => {
                  if (exercise.pranayamaId === 'meditation') router.push({ pathname: '/meditate', params: { minutes: String(exercise.minutes) } });
                  else selectPranayama(exercise.pranayamaId, true);
                }}
              />
              <View style={{ marginHorizontal: 24, marginTop: 4 }}>
                <Text style={{ fontSize: 18, color: YogaPalette.text }}>Make a little space</Text>
                <Text style={{ fontSize: 13, color: YogaPalette.textMuted, marginTop: 6 }}>Choose a practice whenever you need it.</Text>
              </View>
              {/* Breathing orb — tap to choose practice */}
              <View style={S.orbContainer}>
                <BreathingOrb
                  color={pose.color}
                  glow={pose.glow}
                  breathIn={pose.breathIn}
                  breathOut={pose.breathOut}
                  active
                  onBegin={() => router.push('/pranayama-picker')}
                />
                <Text style={S.orbCaption}>Choose a breathing practice</Text>
              </View>

              {/* Meditation — a quiet invitation, not a menu item */}
              <MeditateInvite onPress={() => router.push('/meditate')} />



            </ScrollView>
          </SafeAreaView>
        </View>
      )}
      {/* Milestone celebration overlay */}
      {milestone && (
        <MilestoneCelebration milestone={milestone} onDismiss={() => setMilestone(null)} />
      )}
    </View>
  );
}

const S = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FAF9F6' },
  scroll: { paddingBottom: 40, flexGrow: 1 },

  // Header
  header: { alignItems: 'center', paddingTop: 12, paddingBottom: 8 },

  // Breathing orb section
  orbContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 220, paddingTop: 24, paddingBottom: 32 },
  greeting: {
    fontSize: 15, color: YogaPalette.textSoft, marginTop: 10,
    letterSpacing: 0.2, textAlign: 'center',
  },

  medWrap: { alignItems: 'center', marginTop: 28, marginBottom: 8 },
  medTouch: { alignItems: 'center', paddingVertical: 8, paddingHorizontal: 24 },
  medMoon: { fontSize: 22, color: YogaPalette.anulomColor, marginTop: -2 },
  medTitle: {
    fontSize: 15, color: YogaPalette.text, marginTop: 14,
    letterSpacing: 3, textTransform: 'uppercase', fontWeight: '500',
  },
  medSub: { fontSize: 12, color: YogaPalette.textMuted, marginTop: 6, fontStyle: 'italic' },

  orbCaption: { fontSize: 12, color: YogaPalette.textMuted, letterSpacing: 1.5, marginTop: 4 },


  // Chip / status
  chipRow: { alignItems: 'center', marginBottom: 20 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1 },
  chipText: { fontSize: 13, color: YogaPalette.textSoft },
  statusDot: { width: 7, height: 7, borderRadius: 4 },


  // ── Active session ──
  sessionSafe: { flex: 1, justifyContent: 'space-between' },
  centerBreath: { alignItems: 'center', justifyContent: 'center' },
  breathPhaseLabel: { fontSize: 13, fontWeight: '600', letterSpacing: 2, marginTop: 8, textTransform: 'uppercase', opacity: 0.7 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8 },
  lightPill: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 22,
    borderWidth: 1, borderColor: YogaPalette.border,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6,
  },
  symbolSm: { fontSize: 18, fontWeight: '300' },
  pillName: { fontSize: 14, fontWeight: '700', color: YogaPalette.text },
  pillSub: { fontSize: 11, marginTop: 1 },
  timerText: { fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },

  statusStrip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 6 },
  statusLabel: { fontSize: 11, color: YogaPalette.textMuted, letterSpacing: 0.5 },

  bottomStack: { paddingHorizontal: 16, paddingBottom: 16, gap: 10 },
  coachCard: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 18, padding: 18,
    borderWidth: 1, borderColor: YogaPalette.border,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8,
  },
  coachBadge: { fontSize: 10, fontWeight: '800', letterSpacing: 2, color: YogaPalette.textMuted, marginBottom: 6 },
  coachText: { fontSize: 16, color: YogaPalette.text, lineHeight: 24 },

  stopBtn: {
    borderRadius: 16, paddingVertical: 16, alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1, borderColor: YogaPalette.border,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8,
  },
  stopBtnText: { fontSize: 16, fontWeight: '700' },

  // ── Active session ──────────────────────────────────────────────────────────
  topCenter: { alignItems: 'center', paddingTop: 16 },
  timerPill: {
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 20, paddingVertical: 8, borderRadius: 30,
  },
  timerPillText: { fontSize: 22, fontWeight: '700', color: '#fff', fontVariant: ['tabular-nums'], letterSpacing: 1 },

  bottomSheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: 24, paddingTop: 20, paddingBottom: 36,
    gap: 14,
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetPoseName: { fontSize: 18, fontWeight: '700', color: '#0A0A0A' },
  sheetDebug: { fontSize: 11, color: '#999' },
  sheetCoach: { fontSize: 16, color: '#222', lineHeight: 24, minHeight: 48 },
  sheetBtns: { flexDirection: 'row', gap: 10 },

  cancelBtn: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingVertical: 15, borderRadius: 14,
    backgroundColor: '#F0F0F0',
  },
  cancelBtnText: { fontSize: 15, fontWeight: '600', color: '#555' },

  endBtn: {
    flex: 2, alignItems: 'center', justifyContent: 'center',
    paddingVertical: 15, borderRadius: 14,
    backgroundColor: '#0A0A0A',
  },
  endBtnText: { fontSize: 15, fontWeight: '700', color: '#fff', letterSpacing: 0.3 },

  // ── Floating bottom controls (active session) ───────────────────────────────
  bottomFloat: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingHorizontal: 16, paddingBottom: 16, gap: 8,
    pointerEvents: 'box-none',
  } as any,
  coachPill: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10,
    alignSelf: 'center', maxWidth: '88%',
  },
  coachPillText: { color: '#fff', fontSize: 14, lineHeight: 20, textAlign: 'center' },
  floatBtns: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  floatToggle: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center', justifyContent: 'center',
  },
  floatToggleOff: { backgroundColor: 'rgba(0,0,0,0.35)' },
  floatToggleText: { fontSize: 18, color: '#FFFFFF' },
  floatToggleTextOff: { color: 'rgba(255,255,255,0.5)' },
  floatCancel: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  floatCancelText: { color: '#fff', fontSize: 18, fontWeight: '300' },
  floatEnd: {
    flex: 1, height: 48, borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center', justifyContent: 'center',
  },
  floatEndText: { color: '#fff', fontSize: 15, fontWeight: '600', letterSpacing: 0.5 },

  // Guided phase label (Inhale left / Exhale right / Hold / Rest)
  phasePill: {
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)',
    borderRadius: 30, paddingHorizontal: 28, paddingVertical: 10,
    marginBottom: 4,
  },
  phasePillText: {
    color: '#fff', fontSize: 20, fontWeight: '700',
    letterSpacing: 1.5, textAlign: 'center', textTransform: 'uppercase',
  },
  progressTrack: {
    width: '88%', alignSelf: 'center', height: 4,
    backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 2,
    marginBottom: 8, overflow: 'hidden', position: 'relative',
  },
  progressFill: {
    height: 4, borderRadius: 2,
  },
  progressLabel: {
    position: 'absolute', right: 0, top: -14,
    color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '600',
  },

  // ── Post-session suggestion ───────────────────────────────────────────────
  postCard: {
    marginHorizontal: 20, marginBottom: 16, borderRadius: 18, padding: 20,
    backgroundColor: '#F0F7FA',
    borderWidth: 1, borderColor: 'rgba(90,143,163,0.2)',
    alignItems: 'center',
  },
  postTitle: { fontSize: 18, fontWeight: '600', color: YogaPalette.text, marginBottom: 4 },
  postSubtitle: { fontSize: 13, color: YogaPalette.textMuted, marginBottom: 16 },
  postActions: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  postBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 14,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: YogaPalette.border,
    gap: 4,
  },
  postBtnIcon: { fontSize: 20, color: YogaPalette.textSoft },
  postBtnText: { fontSize: 13, fontWeight: '600', color: YogaPalette.text },
  postDismiss: { paddingVertical: 6 },
  postDismissText: { fontSize: 13, color: YogaPalette.textMuted },

  // ── Header with streak ────────────────────────────────────────────────────
  // ── Wisdom drop ───────────────────────────────────────────────────────────
});
