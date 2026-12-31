import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, withSpring,
  withDelay, withRepeat, interpolate, Easing,
} from 'react-native-reanimated';
import { YogaPalette } from '@/constants/theme';
import { onPranayamaSelected } from './(tabs)/index';

const { width: W, height: H } = Dimensions.get('window');

const PRANAYAMAS = [
  { id: 'anulom',      name: 'Anulom\nVilom',   shortName: 'Anulom Vilom',  sanskrit: 'अनुलोम विलोम', symbol: '∞',  color: YogaPalette.anulomColor,    tagline: 'Alternate nostril breathing for harmony', breathIn: 4, breathOut: 8 },
  { id: 'kapalabhati',  name: 'Kapal-\nabhati',  shortName: 'Kapalabhati',   sanskrit: 'कपालभाति',      symbol: '☀',  color: YogaPalette.kapalColor,     tagline: 'Skull-shining breath to ignite inner fire', breathIn: 0.5, breathOut: 0.25 },
  { id: 'bhastrika',    name: 'Bhas-\ntrika',    shortName: 'Bhastrika',     sanskrit: 'भस्त्रिका',     symbol: '◈',  color: YogaPalette.bhastrikaColor, tagline: 'Bellows breath that awakens prana', breathIn: 2, breathOut: 2 },
  { id: 'bhramari',     name: 'Bhra-\nmari',     shortName: 'Bhramari',      sanskrit: 'भ्रामरी',       symbol: '🐝', color: YogaPalette.bhramariColor,  tagline: 'Humming bee breath for inner peace', breathIn: 4, breathOut: 10 },
  { id: 'sheetali',     name: 'Shee-\ntali',     shortName: 'Sheetali',      sanskrit: 'शीतली',        symbol: '❄',  color: YogaPalette.sheetaliColor,  tagline: 'Cooling breath to dissolve heat & anger', breathIn: 4, breathOut: 6 },
  { id: 'ujjayi',       name: 'Ujj-\nayi',       shortName: 'Ujjayi',        sanskrit: 'उज्जायी',      symbol: '🌊', color: YogaPalette.ujjayiColor,    tagline: 'Ocean breath for focus & inner heat', breathIn: 4, breathOut: 6 },
];

const CIRCLE_RADIUS = Math.min(W * 0.32, 130);
const NODE_ICON = 52;
// Each node is icon + label, total ~90px tall
const NODE_AREA = 90;

export default function PranayamaPickerScreen() {
  const router = useRouter();
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  const ringOp = useSharedValue(0);
  const ringScale = useSharedValue(0.5);
  const centerOp = useSharedValue(0);
  const centerScale = useSharedValue(0.8);
  const titleOp = useSharedValue(0);
  const breathe = useSharedValue(0);

  useEffect(() => {
    titleOp.value = withTiming(1, { duration: 500 });
    ringOp.value = withDelay(200, withTiming(1, { duration: 600 }));
    ringScale.value = withDelay(200, withSpring(1, { damping: 14, stiffness: 80 }));
    centerOp.value = withDelay(500, withTiming(1, { duration: 400 }));
    centerScale.value = withDelay(500, withSpring(1, { damping: 12 }));
    breathe.value = withDelay(600, withRepeat(
      withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
      -1, true
    ));
  }, []);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: ringOp.value,
    transform: [{ scale: ringScale.value }],
  }));
  const centerStyle = useAnimatedStyle(() => ({
    opacity: centerOp.value,
    transform: [{ scale: interpolate(breathe.value, [0, 1], [0.92, 1.05]) * centerScale.value }],
  }));
  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOp.value,
    transform: [{ translateY: (1 - titleOp.value) * 20 }],
  }));

  const selected = PRANAYAMAS[selectedIdx];

  const handleBegin = () => {
    router.back();
    setTimeout(() => {
      onPranayamaSelected?.(selected.id, true);
    }, 100);
  };

  // Circle center relative to circleArea
  const circleCenterX = W / 2;
  const circleCenterY = (H * 0.52) / 2; // center of the flex:1 area roughly

  return (
    <View style={S.container}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* Header */}
        <Animated.View style={[S.header, titleStyle]}>
          <Pressable onPress={() => router.back()} style={S.backBtn}>
            <Text style={S.backText}>← Back</Text>
          </Pressable>
          <Text style={S.title}>Choose Your Practice</Text>
          <Text style={S.subtitle}>Select a pranayama to begin</Text>
        </Animated.View>

        {/* Circle arrangement */}
        <Animated.View style={[S.circleArea, ringStyle]}>
          {/* Decorative ring */}
          <View style={[S.decorRing, {
            width: CIRCLE_RADIUS * 2 + NODE_ICON,
            height: CIRCLE_RADIUS * 2 + NODE_ICON,
            borderRadius: CIRCLE_RADIUS + NODE_ICON / 2,
            left: circleCenterX - CIRCLE_RADIUS - NODE_ICON / 2,
            top: circleCenterY - CIRCLE_RADIUS - NODE_ICON / 2,
          }]} />

          {/* Pranayama nodes */}
          {PRANAYAMAS.map((p, i) => {
            const angle = (i / PRANAYAMAS.length) * Math.PI * 2 - Math.PI / 2;
            const cx = circleCenterX + Math.cos(angle) * CIRCLE_RADIUS;
            const cy = circleCenterY + Math.sin(angle) * CIRCLE_RADIUS;
            const isSelected = selectedIdx === i;

            return (
              <PranayamaNode
                key={p.id}
                pranayama={p}
                cx={cx}
                cy={cy}
                index={i}
                isSelected={isSelected}
                onPress={() => setSelectedIdx(i)}
              />
            );
          })}

          {/* Center content */}
          <Animated.View style={[S.centerOrb, {
            left: circleCenterX - 60,
            top: circleCenterY - 50,
          }, centerStyle]}>
            <View style={S.centerContent}>
              <Text style={[S.centerSymbol, { color: selected.color }]}>{selected.symbol}</Text>
              <Text style={[S.centerName, { color: selected.color }]}>{selected.shortName}</Text>
              <Text style={S.centerSanskrit}>{selected.sanskrit}</Text>
            </View>
          </Animated.View>
        </Animated.View>

        {/* Bottom detail panel */}
        <View style={S.bottomPanel}>
          <View style={{ alignItems: 'center' }}>
            <Text style={[S.detailName, { color: selected.color }]}>{selected.shortName}</Text>
            <Text style={S.detailTagline}>{selected.tagline}</Text>

            <View style={S.breathRow}>
              <View style={[S.breathChip, { borderColor: `${selected.color}40` }]}>
                <Text style={S.breathLabel}>Inhale</Text>
                <Text style={[S.breathVal, { color: selected.color }]}>{selected.breathIn}s</Text>
              </View>
              <View style={[S.breathChip, { borderColor: `${selected.color}40` }]}>
                <Text style={S.breathLabel}>Exhale</Text>
                <Text style={[S.breathVal, { color: selected.color }]}>{selected.breathOut}s</Text>
              </View>
            </View>

            <Pressable
              style={[S.beginBtn, { backgroundColor: selected.color }]}
              onPress={handleBegin}
            >
              <Text style={S.beginBtnText}>Begin {selected.shortName}</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

function PranayamaNode({ pranayama, cx, cy, index, isSelected, onPress }: {
  pranayama: typeof PRANAYAMAS[0];
  cx: number; cy: number; index: number;
  isSelected: boolean; onPress: () => void;
}) {
  const nodeOp = useSharedValue(0);
  const nodeScale = useSharedValue(0.3);
  const selScale = useSharedValue(1);

  useEffect(() => {
    nodeOp.value = withDelay(300 + index * 100, withTiming(1, { duration: 400 }));
    nodeScale.value = withDelay(300 + index * 100, withSpring(1, { damping: 12 }));
  }, [index]);

  useEffect(() => {
    selScale.value = withSpring(isSelected ? 1.15 : 1, { damping: 14, stiffness: 120 });
  }, [isSelected]);

  const style = useAnimatedStyle(() => ({
    opacity: nodeOp.value,
    transform: [{ scale: nodeScale.value * selScale.value }],
  }));

  return (
    <Animated.View style={[{
      position: 'absolute',
      left: cx - NODE_ICON / 2,
      top: cy - NODE_ICON / 2,
      alignItems: 'center',
      width: NODE_ICON + 30,
      marginLeft: -15,
    }, style]}>
      <Pressable onPress={onPress} style={{ alignItems: 'center' }}>
        <View style={[S.node, {
          backgroundColor: isSelected ? pranayama.color : '#FFFFFF',
          borderColor: pranayama.color,
          borderWidth: isSelected ? 2.5 : 1.5,
          shadowColor: isSelected ? pranayama.color : '#000',
          shadowOpacity: isSelected ? 0.3 : 0.08,
        }]}>
          <Text style={[S.nodeSymbol, { color: isSelected ? '#FFF' : pranayama.color }]}>
            {pranayama.symbol}
          </Text>
        </View>
        <Text style={[S.nodeLabel, { color: isSelected ? pranayama.color : YogaPalette.textMuted }]}
          numberOfLines={2}>
          {pranayama.name}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const S = StyleSheet.create({
  container: { flex: 1, backgroundColor: YogaPalette.bg },
  header: { alignItems: 'center', paddingTop: 8, paddingBottom: 4 },
  backBtn: { position: 'absolute', left: 20, top: 8, zIndex: 10 },
  backText: { fontSize: 15, color: YogaPalette.textSoft, fontWeight: '500' },
  title: { fontSize: 24, fontWeight: '800', color: YogaPalette.text, letterSpacing: 0.3 },
  subtitle: { fontSize: 13, color: YogaPalette.textMuted, marginTop: 4, letterSpacing: 0.5 },

  circleArea: { flex: 1 },
  decorRing: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: `${YogaPalette.textMuted}18`,
    borderStyle: 'dashed',
  },

  node: {
    width: NODE_ICON, height: NODE_ICON, borderRadius: NODE_ICON / 2,
    alignItems: 'center', justifyContent: 'center',
    shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  nodeSymbol: { fontSize: 20 },
  nodeLabel: {
    fontSize: 10, fontWeight: '700', textAlign: 'center',
    marginTop: 4, lineHeight: 13,
  },

  centerOrb: {
    position: 'absolute', width: 120, height: 100,
    alignItems: 'center', justifyContent: 'center',
  },
  centerContent: { alignItems: 'center' },
  centerSymbol: { fontSize: 32, marginBottom: 2 },
  centerName: { fontSize: 13, fontWeight: '800', letterSpacing: 0.3, textAlign: 'center' },
  centerSanskrit: { fontSize: 10, color: YogaPalette.textMuted, marginTop: 2 },

  bottomPanel: {
    paddingHorizontal: 24, paddingBottom: 30,
    minHeight: 190, justifyContent: 'center',
  },
  detailName: { fontSize: 22, fontWeight: '800', marginBottom: 4 },
  detailTagline: {
    fontSize: 13, color: YogaPalette.textSoft,
    textAlign: 'center', marginBottom: 14, lineHeight: 19,
  },
  breathRow: { flexDirection: 'row', gap: 12, marginBottom: 18 },
  breathChip: {
    paddingHorizontal: 18, paddingVertical: 8, borderRadius: 12,
    borderWidth: 1, alignItems: 'center', backgroundColor: '#FFF',
  },
  breathLabel: {
    fontSize: 8, color: YogaPalette.textMuted,
    letterSpacing: 1, textTransform: 'uppercase', marginBottom: 1,
  },
  breathVal: { fontSize: 18, fontWeight: '800' },
  beginBtn: {
    paddingVertical: 15, paddingHorizontal: 44, borderRadius: 18,
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }, elevation: 5,
  },
  beginBtnText: { fontSize: 16, fontWeight: '700', color: '#FFF', letterSpacing: 0.5 },
});
