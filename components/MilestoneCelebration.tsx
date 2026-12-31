import type { SharedValue } from 'react-native-reanimated';
/**
 * Full-screen milestone celebration overlay.
 * Shows a blooming lotus-like animation with the milestone info.
 */
import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Vibration } from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, withDelay,
  withSequence, withSpring, Easing, interpolate,
} from 'react-native-reanimated';
import { type MilestoneType, MILESTONE_INFO } from '../utils/streakManager';

interface Props {
  milestone: MilestoneType;
  onDismiss: () => void;
}

export default function MilestoneCelebration({ milestone, onDismiss }: Props) {
  const info = MILESTONE_INFO[milestone];
  const bg = useSharedValue(0);
  const symbolScale = useSharedValue(0);
  const ring1 = useSharedValue(0);
  const ring2 = useSharedValue(0);
  const ring3 = useSharedValue(0);
  const textOp = useSharedValue(0);
  const btnOp = useSharedValue(0);

  useEffect(() => {
    Vibration.vibrate([0, 50, 100, 50]);
    bg.value = withTiming(1, { duration: 600 });
    symbolScale.value = withDelay(300, withSpring(1, { damping: 8, stiffness: 80 }));
    ring1.value = withDelay(400, withTiming(1, { duration: 1200, easing: Easing.out(Easing.quad) }));
    ring2.value = withDelay(600, withTiming(1, { duration: 1200, easing: Easing.out(Easing.quad) }));
    ring3.value = withDelay(800, withTiming(1, { duration: 1200, easing: Easing.out(Easing.quad) }));
    textOp.value = withDelay(900, withTiming(1, { duration: 600 }));
    btnOp.value = withDelay(1500, withTiming(1, { duration: 400 }));
  }, []);

  const bgStyle = useAnimatedStyle(() => ({ opacity: bg.value }));
  const symbolStyle = useAnimatedStyle(() => ({
    transform: [{ scale: symbolScale.value }],
    opacity: symbolScale.value,
  }));
  const useRingStyle = (sv: SharedValue<number>, maxScale: number) =>
    useAnimatedStyle(() => ({
      transform: [{ scale: interpolate(sv.value, [0, 1], [0.3, maxScale]) }],
      opacity: interpolate(sv.value, [0, 0.5, 1], [0, 0.4, 0]),
    }));
  const r1Style = useRingStyle(ring1, 2.5);
  const r2Style = useRingStyle(ring2, 3.5);
  const r3Style = useRingStyle(ring3, 4.5);
  const textStyle = useAnimatedStyle(() => ({
    opacity: textOp.value,
    transform: [{ translateY: interpolate(textOp.value, [0, 1], [20, 0]) }],
  }));
  const btnStyle = useAnimatedStyle(() => ({ opacity: btnOp.value }));

  return (
    <Animated.View style={[S.overlay, bgStyle]}>
      <View style={S.center}>
        {/* Expanding rings (lotus bloom effect) */}
        <Animated.View style={[S.ring, r3Style]} />
        <Animated.View style={[S.ring, r2Style]} />
        <Animated.View style={[S.ring, r1Style]} />

        {/* Symbol */}
        <Animated.Text style={[S.symbol, symbolStyle]}>{info.symbol}</Animated.Text>
      </View>

      <Animated.View style={[S.textContainer, textStyle]}>
        <Text style={S.title}>{info.title}</Text>
        <Text style={S.subtitle}>{info.subtitle}</Text>
      </Animated.View>

      <Animated.View style={btnStyle}>
        <TouchableOpacity style={S.btn} onPress={onDismiss} activeOpacity={0.8}>
          <Text style={S.btnText}>Continue</Text>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

const S = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.97)',
    zIndex: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    width: 200, height: 200,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 32,
  },
  ring: {
    position: 'absolute',
    width: 80, height: 80, borderRadius: 40,
    borderWidth: 1.5, borderColor: 'rgba(90,143,163,0.4)',
  },
  symbol: {
    fontSize: 64,
  },
  textContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0A0A0A',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#888',
    letterSpacing: 0.3,
  },
  btn: {
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 24,
    backgroundColor: '#0A0A0A',
  },
  btnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
    letterSpacing: 0.3,
  },
});
