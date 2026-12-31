/**
 * Apple Watch-style completion rings for Journey tab.
 * Three concentric rings: Minutes, Sessions, Journal entries.
 */
import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedProps, withDelay, withTiming, Easing } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { YogaPalette } from '../constants/theme';

interface Props {
  minutesPracticed: number;
  minutesGoal: number;
  sessionsCompleted: number;
  sessionsGoal: number;
  journalEntries: number;
  journalGoal: number;
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function Ring({ progress, color, radius, strokeWidth, delay }: {
  progress: number; color: string; radius: number; strokeWidth: number; delay: number;
}) {
  const anim = useSharedValue(0);
  useEffect(() => {
    anim.value = withDelay(delay, withTiming(Math.max(0, Math.min(progress, 1)), { duration: 1200, easing: Easing.out(Easing.quad) }));
  }, [progress, delay, anim]);

  const circumference = 2 * Math.PI * radius;
  const animStyle = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - anim.value),
  }));

  const center = 70;

  return (
    <Svg width={center * 2} height={center * 2} style={StyleSheet.absoluteFill}>
      {/* Track */}
      <Circle
        cx={center} cy={center} r={radius}
        stroke={`${color}20`} strokeWidth={strokeWidth}
        fill="none"
        strokeLinecap="round"
        transform={`rotate(-90 ${center} ${center})`}
      />
      {/* Fill */}
      <AnimatedCircle
        cx={center} cy={center} r={radius}
        stroke={color} strokeWidth={strokeWidth}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${circumference} ${circumference}`}
        transform={`rotate(-90 ${center} ${center})`}
        animatedProps={animStyle}
      />
    </Svg>
  );
}

export default function CompletionRings({
  minutesPracticed, minutesGoal,
  sessionsCompleted, sessionsGoal,
  journalEntries, journalGoal,
}: Props) {
  const SIZE = 140;
  const OUTER_R = 60;
  const MID_R = 46;
  const INNER_R = 32;
  const SW = 10;

  const minPct = minutesGoal > 0 ? minutesPracticed / minutesGoal : 0;
  const sesPct = sessionsGoal > 0 ? sessionsCompleted / sessionsGoal : 0;
  const journalPct = journalGoal > 0 ? journalEntries / journalGoal : 0;

  return (
    <View style={S.card}>
      <View style={S.ringsRow}>
        <View style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}>
          <Ring progress={minPct} color={YogaPalette.anulomColor} radius={OUTER_R} strokeWidth={SW} delay={0} />
          <Ring progress={sesPct} color={YogaPalette.kapalColor} radius={MID_R} strokeWidth={SW} delay={200} />
          <Ring progress={journalPct} color={YogaPalette.bhastrikaColor} radius={INNER_R} strokeWidth={SW} delay={400} />
        </View>
        <View style={S.labels}>
          <View style={S.labelRow}>
            <View style={[S.dot, { backgroundColor: YogaPalette.anulomColor }]} />
            <View>
              <Text style={S.labelValue}>{minutesPracticed}<Text style={S.labelUnit}>/{minutesGoal} min</Text></Text>
              <Text style={S.labelName}>Practice</Text>
            </View>
          </View>
          <View style={S.labelRow}>
            <View style={[S.dot, { backgroundColor: YogaPalette.kapalColor }]} />
            <View>
              <Text style={S.labelValue}>{sessionsCompleted}<Text style={S.labelUnit}>/{sessionsGoal}</Text></Text>
              <Text style={S.labelName}>Sessions</Text>
            </View>
          </View>
          <View style={S.labelRow}>
            <View style={[S.dot, { backgroundColor: YogaPalette.bhastrikaColor }]} />
            <View>
              <Text style={S.labelValue}>{journalEntries}<Text style={S.labelUnit}>/{journalGoal}</Text></Text>
              <Text style={S.labelName}>Journal</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const S = StyleSheet.create({
  card: {
    marginBottom: 16, padding: 18, borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)',
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  ringsRow: {
    flexDirection: 'row', alignItems: 'center', gap: 16,
  },
  labels: { flex: 1, gap: 12 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  labelValue: { fontSize: 18, fontWeight: '700', color: '#0A0A0A' },
  labelUnit: { fontSize: 12, fontWeight: '400', color: '#888' },
  labelName: { fontSize: 11, color: '#888', marginTop: 1 },
});
