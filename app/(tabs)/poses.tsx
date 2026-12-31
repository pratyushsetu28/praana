import { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, withSpring,
  withDelay, withRepeat, interpolate, Easing,
} from 'react-native-reanimated';
import { YogaPalette } from '@/constants/theme';
import PoseDiagram from '@/components/PoseDiagram';
import type { PoseId } from '@/components/PoseDiagram';

const POSES = [
  {
    id: 'anulom',
    name: 'Anulom Vilom',
    sanskrit: 'अनुलोम विलोम',
    symbol: '∞',
    color: YogaPalette.anulomColor,
    tagline: 'The balancing breath',
    difficulty: 1,
    breathIn: 4, breathOut: 8,
    benefits: [
      'Balances left and right brain hemispheres',
      'Calms the nervous system deeply',
      'Improves respiratory function',
      'Enhances focus and mental clarity',
    ],
    steps: [
      'Sit in comfortable cross-legged position, spine tall',
      'Rest left hand on knee, palm up in Chin Mudra',
      'Raise right hand to Nasagra Mudra position',
      'Close right nostril with thumb — inhale left for 4',
      'Close both — hold for 2 counts (optional)',
      'Release thumb — exhale right slowly for 8',
      'Inhale right for 4 counts',
      'Close right — exhale left for 8. One cycle done.',
      'Repeat 10–20 cycles, eyes softly closed',
    ],
    mudra: 'Nasagra Mudra — right hand, thumb closes right nostril, ring finger closes left',
    videoId: 'eo9zBovLsfI',
  },
  {
    id: 'kapalabhati',
    name: 'Kapalabhati',
    sanskrit: 'कपालभाति',
    symbol: '☀',
    color: YogaPalette.kapalColor,
    tagline: 'The skull-shining breath',
    difficulty: 2,
    breathIn: 0.25, breathOut: 0.25,
    benefits: [
      'Energizes and awakens the mind',
      'Detoxifies lungs and nasal passages',
      'Strengthens the core and diaphragm',
      'Ignites digestive fire (Agni)',
    ],
    steps: [
      'Sit tall in Sukhasana or Padmasana',
      'Place hands on knees in Gyan Mudra',
      'Take one full preparatory inhale',
      'Begin sharp, forceful exhalations through the nose',
      'The belly snaps inward with each exhale',
      'Inhale is passive — it happens by itself',
      'Aim for 1 pump per second — stay rhythmic',
      'Complete 20–30 rounds, then inhale deeply and hold',
      'Exhale slowly. Rest. Repeat 3 sets.',
    ],
    mudra: 'Gyan Mudra — index fingertip touches thumb, remaining fingers extended',
    videoId: 'DsJYHWHGL-U',
  },
  {
    id: 'bhastrika',
    name: 'Bhastrika',
    sanskrit: 'भस्त्रिका',
    symbol: '◈',
    color: YogaPalette.bhastrikaColor,
    tagline: 'The bellows breath',
    difficulty: 3,
    breathIn: 2, breathOut: 2,
    benefits: [
      'Generates powerful body heat and prana',
      'Clears energy channels (nadis)',
      'Elevates oxygen and vitality levels',
      'Stimulates metabolism and alertness',
    ],
    steps: [
      'Sit in Padmasana or Vajrasana, spine erect',
      'Rest hands in Chin Mudra on knees',
      'Both inhale and exhale are deep and forceful',
      'Raise arms overhead on inhale — bring down on exhale',
      'Maintain 1 complete breath every 2 seconds',
      'Feel the chest fully expand and compress each time',
      'Complete 10 rounds — rest in stillness',
      'Observe the energy rising through the body',
      'Repeat 3 sets. Avoid if pregnant or hypertensive.',
    ],
    mudra: 'Chin Mudra — thumb and index finger lightly touching, palms upward',
    videoId: 'YR7NCHVRfls',
  },
  {
    id: 'bhramari',
    name: 'Bhramari',
    sanskrit: 'भ्रामरी',
    symbol: '🐝',
    color: YogaPalette.bhramariColor,
    tagline: 'The humming bee breath',
    difficulty: 1,
    breathIn: 4, breathOut: 10,
    benefits: [
      'Activates the parasympathetic nervous system',
      'Reduces anxiety and calms racing thoughts',
      'Improves sleep quality and eases insomnia',
      'Lowers blood pressure and heart rate naturally',
    ],
    steps: [
      'Sit comfortably with spine erect, eyes closed',
      'Place index fingers gently on the tragus of each ear',
      'Rest remaining fingers lightly on the face (Shanmukhi Mudra)',
      'Inhale deeply through the nose for 4 counts',
      'Exhale slowly while producing a steady humming sound',
      'Feel the vibration resonating through the skull',
      'Keep the hum smooth and continuous for the full exhale',
      'Release fingers, observe the inner silence',
      'Repeat 7–10 rounds. Safe for all practitioners.',
    ],
    mudra: 'Shanmukhi Mudra — index fingers on ear flaps, middle fingers on eyes, ring on nostrils, pinkies near lips',
    videoId: 'zoQwZnW8nD8',
  },
  {
    id: 'sheetali',
    name: 'Sheetali',
    sanskrit: 'शीतली',
    symbol: '❄',
    color: YogaPalette.sheetaliColor,
    tagline: 'The cooling breath',
    difficulty: 1,
    breathIn: 4, breathOut: 6,
    benefits: [
      'Cools the body and reduces excess heat',
      'Soothes anger, irritability, and frustration',
      'Reduces pitta-related conditions (acidity, inflammation)',
      'Calms the mind during hot weather or intense emotions',
    ],
    steps: [
      'Sit in a comfortable position with spine tall',
      'Rest hands on knees in Gyan Mudra',
      'Curl the tongue into a tube (or use Sheetkari if unable)',
      'Inhale slowly through the rolled tongue for 4 counts',
      'Feel the cool air passing over the tongue',
      'Close the mouth — exhale gently through the nose for 6 counts',
      'Notice the cooling sensation spreading through the body',
      'Repeat 10–15 rounds with awareness',
      'Avoid in cold weather or if you have low blood pressure.',
    ],
    mudra: 'Gyan Mudra — index fingertip touches thumb, remaining fingers extended',
    videoId: 'X69POkv2bjo',
  },
  {
    id: 'ujjayi',
    name: 'Ujjayi',
    sanskrit: 'उज्जायी',
    symbol: '🌊',
    color: YogaPalette.ujjayiColor,
    tagline: 'The ocean breath',
    difficulty: 2,
    breathIn: 4, breathOut: 6,
    benefits: [
      'Builds internal heat and energizes the body',
      'Sharpens concentration and mental focus',
      'Regulates thyroid through gentle throat compression',
      'Creates a meditative anchor through the breath sound',
    ],
    steps: [
      'Sit tall in Sukhasana or any comfortable seated posture',
      'Rest hands on knees in Gyan Mudra',
      'Gently constrict the back of the throat (glottis)',
      'Inhale slowly through the nose for 4 counts',
      'You should hear a soft ocean-like sound in the throat',
      'Exhale through the nose for 6 counts, maintaining the constriction',
      'The sound should be audible to you but not across the room',
      'Keep the breath smooth, steady, and controlled',
      'Practice 10–15 rounds. Often paired with yoga asana.',
    ],
    mudra: 'Gyan Mudra — index fingertip touches thumb, remaining fingers extended',
    videoId: 'x_4e-yujMcA',
  },
];

// ── Animated entrance for each card ──────────────────────────────────────────
function PoseCard({ pose, index }: { pose: typeof POSES[0]; index: number }) {
  const [expanded, setExpanded] = useState(false);

  const translateY = useSharedValue(60);
  const opacity = useSharedValue(0);
  const contentH = useSharedValue(0);
  const rotate = useSharedValue(0);
  const ringScale = useSharedValue(0.7);

  useEffect(() => {
    translateY.value = withDelay(index * 140, withSpring(0, { damping: 18, stiffness: 90 }));
    opacity.value = withDelay(index * 140, withTiming(1, { duration: 500 }));
    ringScale.value = withRepeat(
      withTiming(1.0, { duration: pose.breathIn * 1000, easing: Easing.inOut(Easing.sin) }),
      -1, true
    );
  }, [index, pose.breathIn, translateY, opacity, ringScale]);

  const toggleExpand = useCallback(() => {
    const next = !expanded;
    setExpanded(next);
    contentH.value = withSpring(next ? 1 : 0, { damping: 20, stiffness: 120 });
    rotate.value = withTiming(next ? 1 : 0, { duration: 250 });
  }, [expanded, contentH, rotate]);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));
  const arrowStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(rotate.value, [0, 1], [0, 180])}deg` }],
  }));
  const contentStyle = useAnimatedStyle(() => ({
    opacity: contentH.value,
    maxHeight: interpolate(contentH.value, [0, 1], [0, 900]),
    overflow: 'hidden',
  }));
  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ringScale.value }],
    opacity: interpolate(ringScale.value, [0.7, 1.0], [0.5, 0.12]),
  }));

  const RING = 44;

  return (
    <Animated.View style={[P.card, cardStyle]}>
      {/* Colored left border accent */}
      <View style={[P.cardAccent, { backgroundColor: pose.color }]} />

      {/* Header row */}
      <Pressable onPress={toggleExpand} style={P.header}>
        {/* Breathing ring orb */}
        <View style={{ width: RING, height: RING, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[{
            position: 'absolute',
            width: RING, height: RING, borderRadius: RING / 2,
            borderWidth: 1.5, borderColor: pose.color,
          }, ringStyle]} />
          <View style={{
            width: RING * 0.6, height: RING * 0.6, borderRadius: RING,
            backgroundColor: `${pose.color}18`,
            borderWidth: 1.5, borderColor: `${pose.color}55`,
            alignItems: 'center', justifyContent: 'center',
          }}>
            <Text style={{ color: pose.color, fontSize: 16, fontWeight: '400' }}>{pose.symbol}</Text>
          </View>
        </View>

        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={[P.poseName, { color: pose.color }]}>{pose.name}</Text>
          <Text style={P.poseSanskrit}>{pose.sanskrit}</Text>
          <Text style={P.tagline}>{pose.tagline}</Text>
        </View>

        <View style={{ alignItems: 'flex-end', gap: 8 }}>
          <DifficultyDots count={pose.difficulty} color={pose.color} />
          <Animated.Text style={[P.arrow, arrowStyle]}>▾</Animated.Text>
        </View>
      </Pressable>

      {/* Expandable detail */}
      <Animated.View style={contentStyle}>
        {/* Watch Tutorial */}
        <Pressable
          onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${pose.videoId}`)}
          style={[P.videoBtn, { backgroundColor: pose.color }]}
        >
          <Text style={P.videoBtnText}>▶  Watch Tutorial</Text>
        </Pressable>

        {/* Breath rhythm chips */}
        <View style={P.breathRow}>
          <View style={[P.breathChip, { borderColor: `${pose.color}33`, backgroundColor: `${pose.color}08` }]}>
            <Text style={P.breathLabel}>Inhale</Text>
            <Text style={[P.breathVal, { color: pose.color }]}>{pose.breathIn}s</Text>
          </View>
          <View style={[P.breathChip, { borderColor: `${pose.color}33`, backgroundColor: `${pose.color}08` }]}>
            <Text style={P.breathLabel}>Exhale</Text>
            <Text style={[P.breathVal, { color: pose.color }]}>{pose.breathOut}s</Text>
          </View>
          <View style={[P.breathChip, { borderColor: `${pose.color}33`, backgroundColor: `${pose.color}08`, flex: 1.4 }]}>
            <Text style={P.breathLabel}>Ratio</Text>
            <Text style={[P.breathVal, { color: pose.color, fontSize: 13 }]}>
              {pose.breathIn}:{pose.breathOut}
            </Text>
          </View>
        </View>

        <View style={[P.divider, { backgroundColor: `${pose.color}20` }]} />

        {/* Animated stick figure diagram */}
        <View style={P.diagramRow}>
          <PoseDiagram poseId={pose.id as PoseId} color={pose.color} />
          <View style={{ flex: 1, justifyContent: 'center', paddingLeft: 8 }}>
            <Text style={[P.sectionLabel, { color: pose.color, marginBottom: 4 }]}>Breath Rhythm</Text>
            <Text style={P.breathRhythmDetail}>Inhale {pose.breathIn}s · Exhale {pose.breathOut}s</Text>
            <Text style={P.breathRhythmSub}>Follow the figure&apos;s movement with your own breath</Text>
          </View>
        </View>

        <Text style={[P.sectionLabel, { color: pose.color }]}>Benefits</Text>
        {pose.benefits.map((b, i) => (
          <AnimatedBullet key={i} text={b} color={pose.color} delay={i * 60} />
        ))}

        <Text style={[P.sectionLabel, { color: pose.color }]}>How to Practice</Text>
        {pose.steps.map((s, i) => (
          <AnimatedStep key={i} index={i + 1} text={s} color={pose.color} delay={i * 50} />
        ))}

        <View style={[P.mudraBox, { borderColor: `${pose.color}33`, backgroundColor: `${pose.color}08` }]}>
          <Text style={[P.mudraLabel, { color: pose.color }]}>Mudra</Text>
          <Text style={P.mudraText}>{pose.mudra}</Text>
        </View>

      </Animated.View>
    </Animated.View>
  );
}

function DifficultyDots({ count, color }: { count: number; color: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {[1, 2, 3].map(d => (
        <View key={d} style={[P.dot, { backgroundColor: d <= count ? color : YogaPalette.bgDeep }]} />
      ))}
    </View>
  );
}

function AnimatedBullet({ text, color, delay }: { text: string; color: string; delay: number }) {
  const x = useSharedValue(-20);
  const op = useSharedValue(0);
  useEffect(() => {
    x.value = withDelay(delay, withSpring(0, { damping: 20, stiffness: 120 }));
    op.value = withDelay(delay, withTiming(1, { duration: 300 }));
  }, [delay, x, op]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], opacity: op.value }));
  return (
    <Animated.View style={[P.bulletRow, style]}>
      <View style={[P.bulletDot, { backgroundColor: color }]} />
      <Text style={P.bulletText}>{text}</Text>
    </Animated.View>
  );
}

function AnimatedStep({ index, text, color, delay }: { index: number; text: string; color: string; delay: number }) {
  const x = useSharedValue(-24);
  const op = useSharedValue(0);
  useEffect(() => {
    x.value = withDelay(delay, withSpring(0, { damping: 18, stiffness: 100 }));
    op.value = withDelay(delay, withTiming(1, { duration: 300 }));
  }, [delay, x, op]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], opacity: op.value }));
  return (
    <Animated.View style={[P.stepRow, style]}>
      <View style={[P.stepNum, { borderColor: `${color}44` }]}>
        <Text style={[P.stepNumText, { color }]}>{index}</Text>
      </View>
      <Text style={P.stepText}>{text}</Text>
    </Animated.View>
  );
}

export default function PosesScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: YogaPalette.bg }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={P.scroll} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={P.pageHeader}>
            <Text style={P.pageSymbol}>◎</Text>
            <Text style={P.pageTitle}>Pose Library</Text>
            <Text style={P.pageSubtitle}>Tap any card to explore the practice</Text>
          </View>

          {POSES.map((pose, i) => (
            <PoseCard key={pose.id} pose={pose} index={i} />
          ))}
          <View style={{ height: 24 }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const P = StyleSheet.create({
  scroll: { paddingHorizontal: 16, paddingBottom: 40 },

  pageHeader: { alignItems: 'center', paddingTop: 8, paddingBottom: 24 },
  pageSymbol: { fontSize: 36, color: YogaPalette.sage, marginBottom: 4 },
  pageTitle: { fontSize: 30, fontWeight: '800', color: YogaPalette.text, letterSpacing: 0.5 },
  pageSubtitle: { fontSize: 12, color: YogaPalette.textMuted, marginTop: 4, letterSpacing: 0.8 },

  card: {
    marginBottom: 10, borderRadius: 16, overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: YogaPalette.border,
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    padding: 14,
  },
  cardAccent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3 },

  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 0 },
  poseName: { fontSize: 16, fontWeight: '800', letterSpacing: 0.2 },
  poseSanskrit: { fontSize: 10, color: YogaPalette.textMuted, marginTop: 1 },
  tagline: { fontSize: 10, color: YogaPalette.textSoft, marginTop: 2, fontStyle: 'italic' },
  arrow: { fontSize: 16, color: YogaPalette.textMuted },

  dot: { width: 6, height: 6, borderRadius: 3 },

  breathRow: { flexDirection: 'row', gap: 6, marginBottom: 4 },
  breathChip: {
    flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 10, borderWidth: 1,
  },
  breathLabel: { fontSize: 8, color: YogaPalette.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 1 },
  breathVal: { fontSize: 15, fontWeight: '800' },

  divider: { height: 1, marginVertical: 16 },

  sectionLabel: {
    fontSize: 10, fontWeight: '800', letterSpacing: 2,
    textTransform: 'uppercase', marginBottom: 10, marginTop: 4,
  },

  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8, gap: 10 },
  bulletDot: { width: 5, height: 5, borderRadius: 3, marginTop: 6 },
  bulletText: { flex: 1, fontSize: 13, color: YogaPalette.text, lineHeight: 20 },

  stepRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10, gap: 10 },
  stepNum: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { fontSize: 10, fontWeight: '700' },
  stepText: { flex: 1, fontSize: 13, color: YogaPalette.textSoft, lineHeight: 20 },

  mudraBox: { borderRadius: 14, padding: 14, borderWidth: 1, marginTop: 8 },
  mudraLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 4 },
  mudraText: { fontSize: 12, color: YogaPalette.textSoft, lineHeight: 18 },
  videoBtn: {
    marginBottom: 10, paddingVertical: 10, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  videoBtnText: { color: '#fff', fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },

  diagramRow: {
    flexDirection: 'row', alignItems: 'center', marginBottom: 16,
    backgroundColor: YogaPalette.bgSubtle, borderRadius: 16, padding: 8,
  },
  breathRhythmDetail: { fontSize: 15, fontWeight: '700', color: YogaPalette.text, marginBottom: 4 },
  breathRhythmSub: { fontSize: 11, color: YogaPalette.textMuted, lineHeight: 16 },
});
