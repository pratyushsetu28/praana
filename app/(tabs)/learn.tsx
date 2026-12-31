import { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Linking } from 'react-native';
// useState still used by TutorialCard
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, withSpring,
  withDelay, interpolate,
} from 'react-native-reanimated';
import { YogaPalette } from '@/constants/theme';

const TUTORIALS = [
  {
    id: 'anulom',
    title: 'Anulom Vilom',
    sanskrit: 'अनुलोम विलोम',
    subtitle: 'Alternate Nostril Breathing',
    duration: '12 min',
    difficulty: 'Beginner',
    color: '#5A8FA3',
    symbol: '∞',
    videoId: 'Nhw92icsQ1A',
    keyPoints: [
      'Sit cross-legged, spine tall',
      'Right hand in Nasagra (Vishnu) Mudra',
      'Thumb closes right nostril',
      'Ring finger closes left nostril',
      'Index & middle fingers fold inward',
      'Left hand rests on knee in Chin Mudra',
      'Inhale left 4 counts, Hold 2, Exhale right 8',
      'Inhale right 4, Hold 2, Exhale left 8 = 1 cycle',
    ],
  },
  {
    id: 'kapalabhati',
    title: 'Kapalabhati',
    sanskrit: 'कपालभाति',
    subtitle: 'Skull-Shining Breath',
    duration: '8 min',
    difficulty: 'Intermediate',
    color: '#C4845A',
    symbol: '☀',
    videoId: 'WOw55qnKBSo',
    keyPoints: [
      'Sit tall in Sukhasana or Padmasana',
      'Hands on knees in Gyan Mudra',
      'Sharp, forceful exhale through the nose',
      'Belly snaps inward on each exhale',
      'Inhale is passive — it happens by itself',
      '1 pump per second — stay rhythmic',
      '20-30 rounds per set, 3 sets total',
      'Deep inhale + hold between sets',
    ],
  },
  {
    id: 'bhastrika',
    title: 'Bhastrika',
    sanskrit: 'भस्त्रिका',
    subtitle: 'Bellows Breath',
    duration: '10 min',
    difficulty: 'Advanced',
    color: '#8B7AB8',
    symbol: '◈',
    videoId: 'dlC_9T9W-Oo',
    keyPoints: [
      'Sit in Padmasana or Vajrasana',
      'Both inhale and exhale are forceful',
      'Arms sweep overhead on inhale',
      'Arms sweep down on exhale',
      '1 complete breath every 2 seconds',
      'Chest fully expands and compresses',
      '10 rounds per set, 3 sets',
      'Rest in stillness between sets',
    ],
  },
  {
    id: 'bhramari',
    title: 'Bhramari',
    sanskrit: 'भ्रामरी',
    subtitle: 'Humming Bee Breath',
    duration: '10 min',
    difficulty: 'Beginner',
    color: '#D4A373',
    symbol: '🐝',
    videoId: 'jHAa1B0XctU',
    keyPoints: [
      'Sit comfortably with spine erect',
      'Close your eyes gently',
      'Place index fingers on the tragus (ear cartilage)',
      'Inhale deeply through the nose',
      'Exhale with a steady humming sound',
      'Feel the vibration in your head and chest',
      'Keep the mouth closed throughout',
      '5-7 rounds per set, 3 sets',
    ],
  },
  {
    id: 'sheetali',
    title: 'Sheetali',
    sanskrit: 'शीतली',
    subtitle: 'Cooling Breath',
    duration: '8 min',
    difficulty: 'Beginner',
    color: '#6BA3BE',
    symbol: '❄',
    videoId: 'vthtFd3BUCc',
    keyPoints: [
      'Sit comfortably with spine erect',
      'Roll your tongue into a tube shape',
      'Inhale slowly through the rolled tongue',
      'Close your mouth after inhaling',
      'Exhale gently through the nose',
      'Feel the cooling sensation on your tongue',
      'Calms the mind and reduces body heat',
      '10-15 rounds per set, 3 sets',
    ],
  },
  {
    id: 'ujjayi',
    title: 'Ujjayi',
    sanskrit: 'उज्जायी',
    subtitle: 'Ocean Breath',
    duration: '10 min',
    difficulty: 'Intermediate',
    color: '#7BA69E',
    symbol: '🌊',
    videoId: 'xElhwrANteQ',
    keyPoints: [
      'Sit tall with eyes gently closed',
      'Slightly constrict the back of your throat',
      'Inhale slowly through the nose',
      'Create a soft ocean-like sound',
      'Exhale through the nose with the same constriction',
      'Keep breaths long, smooth, and even',
      'Builds internal heat and focus',
      '10-15 rounds per set, 3 sets',
    ],
  },
];

function openVideo(videoId: string) {
  Linking.openURL(`https://www.youtube.com/watch?v=${videoId}`);
}

function TutorialCard({ tutorial, index, onPlay }: {
  tutorial: typeof TUTORIALS[0]; index: number; onPlay: () => void;
}) {
  const translateY = useSharedValue(50);
  const opacity = useSharedValue(0);
  const [expanded, setExpanded] = useState(false);

  const cardAnim = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  // Animate in
  useState(() => {
    translateY.value = withDelay(index * 120, withSpring(0, { damping: 18, stiffness: 90 }));
    opacity.value = withDelay(index * 120, withTiming(1, { duration: 400 }));
  });

  return (
    <Animated.View style={[T.card, cardAnim]}>
      <View style={[T.accent, { backgroundColor: tutorial.color }]} />

      <View style={T.header}>
        <View style={[T.symbolCircle, { borderColor: tutorial.color }]}>
          <Text style={[T.symbol, { color: tutorial.color }]}>{tutorial.symbol}</Text>
        </View>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={T.title}>{tutorial.title}</Text>
          <Text style={T.sanskrit}>{tutorial.sanskrit}</Text>
          <Text style={T.subtitle}>{tutorial.subtitle}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <View style={[T.badge, { backgroundColor: `${tutorial.color}15`, borderColor: `${tutorial.color}30` }]}>
            <Text style={[T.badgeText, { color: tutorial.color }]}>{tutorial.difficulty}</Text>
          </View>
          <Text style={T.duration}>{tutorial.duration}</Text>
        </View>
      </View>

      <Pressable onPress={onPlay} style={[T.playBtn, { backgroundColor: tutorial.color }]}>
        <Text style={T.playText}>Watch Tutorial</Text>
      </Pressable>

      <Pressable onPress={() => setExpanded(!expanded)} style={T.toggleRow}>
        <Text style={T.toggleLabel}>Key Points</Text>
        <Text style={T.toggleArrow}>{expanded ? '▴' : '▾'}</Text>
      </Pressable>

      {expanded && (
        <View style={T.pointsList}>
          {tutorial.keyPoints.map((point, i) => (
            <View key={i} style={T.pointRow}>
              <View style={[T.pointNum, { borderColor: `${tutorial.color}44` }]}>
                <Text style={[T.pointNumText, { color: tutorial.color }]}>{i + 1}</Text>
              </View>
              <Text style={T.pointText}>{point}</Text>
            </View>
          ))}
        </View>
      )}
    </Animated.View>
  );
}

export default function LearnScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: YogaPalette.bg }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={L.scroll} showsVerticalScrollIndicator={false}>
          <View style={L.header}>
            <Text style={L.headerTitle}>Learn</Text>
            <Text style={L.headerSub}>Watch tutorials before you practice</Text>
          </View>

          <View style={L.introCard}>
            <Text style={L.introTitle}>First time?</Text>
            <Text style={L.introText}>
              Watch these tutorials to learn the correct hand positions, breathing techniques,
              and mudras. Praana will then guide you with real-time corrections as you practice.
            </Text>
          </View>

          {TUTORIALS.map((t, i) => (
            <TutorialCard
              key={t.id}
              tutorial={t}
              index={i}
              onPlay={() => openVideo(t.videoId)}
            />
          ))}

          <View style={{ height: 30 }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const L = StyleSheet.create({
  scroll: { paddingHorizontal: 16, paddingBottom: 40 },
  header: { alignItems: 'center', paddingTop: 8, paddingBottom: 20 },
  headerTitle: { fontSize: 30, fontWeight: '800', color: YogaPalette.text, letterSpacing: 0.5 },
  headerSub: { fontSize: 12, color: YogaPalette.textMuted, marginTop: 4, letterSpacing: 0.8 },
  introCard: {
    backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20,
    borderWidth: 1, borderColor: YogaPalette.border, marginBottom: 20,
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  introTitle: { fontSize: 16, fontWeight: '700', color: YogaPalette.text, marginBottom: 6 },
  introText: { fontSize: 13, color: YogaPalette.textSoft, lineHeight: 20 },
});

const T = StyleSheet.create({
  card: {
    marginBottom: 16, borderRadius: 20, overflow: 'hidden',
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: YogaPalette.border,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 3 },
    elevation: 3, padding: 20,
  },
  accent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  header: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 },
  symbolCircle: {
    width: 48, height: 48, borderRadius: 24,
    borderWidth: 1.5, alignItems: 'center', justifyContent: 'center',
  },
  symbol: { fontSize: 20, fontWeight: '400' },
  title: { fontSize: 18, fontWeight: '800', color: YogaPalette.text },
  sanskrit: { fontSize: 11, color: YogaPalette.textMuted, marginTop: 1 },
  subtitle: { fontSize: 12, color: YogaPalette.textSoft, marginTop: 2, fontStyle: 'italic' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1 },
  badgeText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  duration: { fontSize: 11, color: YogaPalette.textMuted },
  playBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 14, borderRadius: 14, gap: 8, marginBottom: 12,
  },
  playText: { color: '#fff', fontSize: 15, fontWeight: '700', letterSpacing: 0.5 },
  toggleRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8,
  },
  toggleLabel: { fontSize: 11, fontWeight: '700', color: YogaPalette.textMuted, letterSpacing: 1.5, textTransform: 'uppercase' },
  toggleArrow: { fontSize: 16, color: YogaPalette.textMuted },
  pointsList: { marginTop: 8 },
  pointRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10, gap: 10 },
  pointNum: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pointNumText: { fontSize: 10, fontWeight: '700' },
  pointText: { flex: 1, fontSize: 13, color: YogaPalette.textSoft, lineHeight: 20 },
});
