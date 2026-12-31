/**
 * PoseDiagram — animated stick figure diagrams for each pranayama pose.
 * Uses react-native-svg for the static skeleton and Reanimated for breath animations.
 */
import { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Circle, Line, Path, Ellipse } from 'react-native-svg';
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat, withTiming,
  Easing, interpolate,
} from 'react-native-reanimated';

// ── Anulom Vilom — seated, right hand rises to nose on each breath ────────────
function AnulomDiagram({ color }: { color: string }) {
  const breathPhase = useSharedValue(0);
  useEffect(() => {
    breathPhase.value = withRepeat(withTiming(1, { duration: 4000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [breathPhase]);

  // Right arm (overlay) lifts upward
  const rightArmStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(breathPhase.value, [0, 1], [0, -18]) }],
    opacity: 1,
  }));
  // Chest glow pulses on inhale
  const chestGlowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(breathPhase.value, [0, 1], [0.1, 0.4]),
    transform: [{ scale: interpolate(breathPhase.value, [0, 1], [1, 1.15]) }],
  }));

  return (
    <View style={{ width: 160, height: 160 }}>
      <Svg width="160" height="160" viewBox="0 0 160 160">
        {/* Lotus seat */}
        <Ellipse cx="80" cy="126" rx="38" ry="8" fill={`${color}22`} stroke={`${color}55`} strokeWidth="1" />
        {/* Crossed legs */}
        <Path d="M 52 112 Q 62 122 80 126 Q 98 122 108 112" stroke={color} strokeWidth="3" fill="none" strokeLinecap="round" />
        <Path d="M 56 116 Q 65 130 80 129" stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" />
        <Path d="M 104 116 Q 95 130 80 129" stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" />
        {/* Spine */}
        <Line x1="80" y1="108" x2="80" y2="52" stroke={color} strokeWidth="3" strokeLinecap="round" />
        {/* Torso */}
        <Ellipse cx="80" cy="78" rx="14" ry="20" fill="none" stroke={`${color}66`} strokeWidth="1" />
        {/* Left arm — resting on knee */}
        <Path d="M 67 62 Q 57 80 54 106" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <Circle cx="54" cy="108" r="4" fill="none" stroke={color} strokeWidth="1.5" />
        {/* Head */}
        <Circle cx="80" cy="39" r="13" fill={`${color}20`} stroke={color} strokeWidth="2" />
        <Path d="M 74 38 Q 77 36 80 38" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
        <Path d="M 80 38 Q 83 36 86 38" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </Svg>

      {/* Animated chest glow */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', top: 40 }, chestGlowStyle]}>
        <View style={{ width: 34, height: 48, borderRadius: 18, backgroundColor: color, top: 18 }} />
      </Animated.View>

      {/* Animated right arm overlay */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 44, left: 0, right: 0 }, rightArmStyle]}>
        <Svg width="160" height="80" viewBox="0 0 160 80">
          <Path d="M 93 18 Q 100 28 92 46" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <Circle cx="92" cy="48" r="4" fill={`${color}50`} stroke={color} strokeWidth="1.5" />
        </Svg>
      </Animated.View>

      {/* Breath flow dots — float upward */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0 }, useAnimatedStyle(() => ({
        opacity: interpolate(breathPhase.value, [0, 0.4, 0.8, 1], [0, 0.8, 0.3, 0]),
        transform: [{ translateY: interpolate(breathPhase.value, [0, 1], [0, -12]) }],
      }))]}>
        <Svg width="160" height="60" viewBox="0 0 160 60">
          <Circle cx="84" cy="52" r="2" fill={color} />
          <Circle cx="80" cy="46" r="1.5" fill={color} />
          <Circle cx="83" cy="40" r="1" fill={color} />
        </Svg>
      </Animated.View>
    </View>
  );
}

// ── Kapalabhati — seated, rapid belly pump animation ──────────────────────────
function KapalabhatiDiagram({ color }: { color: string }) {
  const pump = useSharedValue(0);
  useEffect(() => {
    pump.value = withRepeat(withTiming(1, { duration: 350, easing: Easing.out(Easing.quad) }), -1, true);
  }, [pump]);

  const bellyStyle = useAnimatedStyle(() => ({
    transform: [
      { scaleX: interpolate(pump.value, [0, 1], [1, 1.2]) },
      { scaleY: interpolate(pump.value, [0, 1], [1, 0.7]) },
    ],
    opacity: interpolate(pump.value, [0, 1], [0.3, 0.7]),
  }));
  const forceStyle = useAnimatedStyle(() => ({
    opacity: interpolate(pump.value, [0, 0.4, 1], [0, 1, 0]),
    transform: [{ translateY: interpolate(pump.value, [0, 1], [0, -10]) }],
  }));

  return (
    <View style={{ width: 160, height: 160 }}>
      <Svg width="160" height="160" viewBox="0 0 160 160">
        <Ellipse cx="80" cy="126" rx="36" ry="7" fill={`${color}22`} stroke={`${color}55`} strokeWidth="1" />
        <Path d="M 54 112 Q 62 122 80 126 Q 98 122 106 112" stroke={color} strokeWidth="3" fill="none" strokeLinecap="round" />
        <Line x1="80" y1="108" x2="80" y2="52" stroke={color} strokeWidth="3" strokeLinecap="round" />
        {/* Arms resting */}
        <Path d="M 68 60 Q 56 76 52 100" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <Circle cx="52" cy="102" r="4" fill="none" stroke={color} strokeWidth="1.5" />
        <Path d="M 92 60 Q 104 76 108 100" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <Circle cx="108" cy="102" r="4" fill="none" stroke={color} strokeWidth="1.5" />
        <Circle cx="80" cy="39" r="13" fill={`${color}20`} stroke={color} strokeWidth="2" />
        <Path d="M 74 38 Q 77 36 80 38" stroke={color} strokeWidth="1.5" fill="none" />
        <Path d="M 80 38 Q 83 36 86 38" stroke={color} strokeWidth="1.5" fill="none" />
      </Svg>

      {/* Belly pump */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 72, left: 56, width: 48, height: 32, borderRadius: 16, backgroundColor: color }, bellyStyle]} />

      {/* Force exhale lines */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 10, left: 0, right: 0 }, forceStyle]}>
        <Svg width="160" height="44" viewBox="0 0 160 44">
          <Path d="M 80 44 L 80 30" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <Path d="M 76 44 L 72 30" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
          <Path d="M 84 44 L 88 30" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
          <Path d="M 80 28 L 78 22 M 80 28 L 82 22" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}

// ── Bhastrika — seated, arms sweep overhead on each breath ────────────────────
function BhastrikaDiagram({ color }: { color: string }) {
  const lift = useSharedValue(0);
  useEffect(() => {
    lift.value = withRepeat(withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [lift]);

  const leftArmStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(lift.value, [0, 1], [0, 10]) },
      { translateY: interpolate(lift.value, [0, 1], [0, -40]) },
      { rotate: `${interpolate(lift.value, [0, 1], [0, -30])}deg` },
    ],
  }));
  const rightArmStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(lift.value, [0, 1], [0, -10]) },
      { translateY: interpolate(lift.value, [0, 1], [0, -40]) },
      { rotate: `${interpolate(lift.value, [0, 1], [0, 30])}deg` },
    ],
  }));
  const energyStyle = useAnimatedStyle(() => ({
    opacity: interpolate(lift.value, [0.6, 1], [0, 0.8]),
    transform: [{ translateY: interpolate(lift.value, [0.6, 1], [0, -8]) }],
  }));

  return (
    <View style={{ width: 160, height: 160 }}>
      <Svg width="160" height="160" viewBox="0 0 160 160">
        <Ellipse cx="80" cy="126" rx="36" ry="7" fill={`${color}22`} stroke={`${color}55`} strokeWidth="1" />
        <Path d="M 54 112 Q 62 122 80 126 Q 98 122 106 112" stroke={color} strokeWidth="3" fill="none" strokeLinecap="round" />
        <Line x1="80" y1="108" x2="80" y2="52" stroke={color} strokeWidth="3" strokeLinecap="round" />
        <Circle cx="80" cy="39" r="13" fill={`${color}20`} stroke={color} strokeWidth="2" />
        <Path d="M 74 38 Q 77 36 80 38" stroke={color} strokeWidth="1.5" fill="none" />
        <Path d="M 80 38 Q 83 36 86 38" stroke={color} strokeWidth="1.5" fill="none" />
        {/* Shoulder joints */}
        <Circle cx="67" cy="60" r="3.5" fill={`${color}50`} stroke={color} strokeWidth="1.5" />
        <Circle cx="93" cy="60" r="3.5" fill={`${color}50`} stroke={color} strokeWidth="1.5" />
      </Svg>

      {/* Animated left arm */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 46, left: 0 }, leftArmStyle]}>
        <Svg width="80" height="80" viewBox="0 0 80 80">
          <Path d="M 67 14 Q 54 28 50 54" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <Circle cx="50" cy="56" r="4" fill={`${color}50`} stroke={color} strokeWidth="1.5" />
        </Svg>
      </Animated.View>

      {/* Animated right arm */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 46, right: 0 }, rightArmStyle]}>
        <Svg width="80" height="80" viewBox="0 0 80 80">
          <Path d="M 13 14 Q 26 28 30 54" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <Circle cx="30" cy="56" r="4" fill={`${color}50`} stroke={color} strokeWidth="1.5" />
        </Svg>
      </Animated.View>

      {/* Energy sparks overhead */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0 }, energyStyle]}>
        <Svg width="160" height="32" viewBox="0 0 160 32">
          <Path d="M 72 28 L 68 16 M 80 28 L 80 14 M 88 28 L 92 16" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
          <Circle cx="68" cy="12" r="2" fill={color} />
          <Circle cx="80" cy="10" r="2.5" fill={color} />
          <Circle cx="92" cy="12" r="2" fill={color} />
        </Svg>
      </Animated.View>
    </View>
  );
}

// ── Bhramari — seated, hands at ears (Shanmukhi Mudra), humming vibration ────
function BhramariDiagram({ color }: { color: string }) {
  const hum = useSharedValue(0);
  useEffect(() => {
    hum.value = withRepeat(withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [hum]);

  // Vibration waves emanate from head during exhale/hum
  const waveStyle = useAnimatedStyle(() => ({
    opacity: interpolate(hum.value, [0, 0.3, 0.7, 1], [0, 0.7, 0.7, 0]),
    transform: [{ scale: interpolate(hum.value, [0.3, 1], [0.8, 1.3]) }],
  }));
  const chestGlow = useAnimatedStyle(() => ({
    opacity: interpolate(hum.value, [0, 0.5, 1], [0.1, 0.35, 0.1]),
    transform: [{ scale: interpolate(hum.value, [0, 0.5, 1], [1, 1.1, 1]) }],
  }));

  return (
    <View style={{ width: 160, height: 160 }}>
      <Svg width="160" height="160" viewBox="0 0 160 160">
        {/* Lotus seat */}
        <Ellipse cx="80" cy="126" rx="38" ry="8" fill={`${color}22`} stroke={`${color}55`} strokeWidth="1" />
        <Path d="M 52 112 Q 62 122 80 126 Q 98 122 108 112" stroke={color} strokeWidth="3" fill="none" strokeLinecap="round" />
        <Path d="M 56 116 Q 65 130 80 129" stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" />
        <Path d="M 104 116 Q 95 130 80 129" stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" />
        {/* Spine */}
        <Line x1="80" y1="108" x2="80" y2="52" stroke={color} strokeWidth="3" strokeLinecap="round" />
        <Ellipse cx="80" cy="78" rx="14" ry="20" fill="none" stroke={`${color}66`} strokeWidth="1" />
        {/* Head */}
        <Circle cx="80" cy="39" r="13" fill={`${color}20`} stroke={color} strokeWidth="2" />
        {/* Closed eyes — peaceful */}
        <Path d="M 73 37 Q 76 39 79 37" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
        <Path d="M 81 37 Q 84 39 87 37" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
        {/* Left arm — raised to left ear */}
        <Path d="M 67 60 Q 58 52 62 40" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <Circle cx="62" cy="38" r="4" fill={`${color}50`} stroke={color} strokeWidth="1.5" />
        {/* Right arm — raised to right ear */}
        <Path d="M 93 60 Q 102 52 98 40" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <Circle cx="98" cy="38" r="4" fill={`${color}50`} stroke={color} strokeWidth="1.5" />
      </Svg>

      {/* Vibration waves around head */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 10, left: 0, right: 0, alignItems: 'center' }, waveStyle]}>
        <Svg width="100" height="60" viewBox="0 0 100 60">
          <Path d="M 20 30 Q 30 18 50 16 Q 70 18 80 30" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.6" />
          <Path d="M 14 34 Q 28 14 50 12 Q 72 14 86 34" stroke={color} strokeWidth="1" fill="none" strokeLinecap="round" opacity="0.3" />
          <Path d="M 8 38 Q 26 10 50 8 Q 74 10 92 38" stroke={color} strokeWidth="0.8" fill="none" strokeLinecap="round" opacity="0.15" />
        </Svg>
      </Animated.View>

      {/* Chest glow */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', top: 40 }, chestGlow]}>
        <View style={{ width: 30, height: 44, borderRadius: 15, backgroundColor: color, top: 18 }} />
      </Animated.View>
    </View>
  );
}

// ── Sheetali — seated, tongue curled out, cool air flowing in ─────────────────
function SheetaliDiagram({ color }: { color: string }) {
  const breathIn = useSharedValue(0);
  useEffect(() => {
    breathIn.value = withRepeat(withTiming(1, { duration: 4000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [breathIn]);

  // Cool air particles flowing in through tongue
  const coolAirStyle = useAnimatedStyle(() => ({
    opacity: interpolate(breathIn.value, [0, 0.5, 1], [0.8, 0.2, 0.8]),
    transform: [{ translateY: interpolate(breathIn.value, [0, 1], [4, -12]) }],
  }));
  const chestCool = useAnimatedStyle(() => ({
    opacity: interpolate(breathIn.value, [0, 0.5, 1], [0.15, 0.4, 0.15]),
    transform: [{ scale: interpolate(breathIn.value, [0, 0.5, 1], [1, 1.12, 1]) }],
  }));

  return (
    <View style={{ width: 160, height: 160 }}>
      <Svg width="160" height="160" viewBox="0 0 160 160">
        {/* Lotus seat */}
        <Ellipse cx="80" cy="126" rx="38" ry="8" fill={`${color}22`} stroke={`${color}55`} strokeWidth="1" />
        <Path d="M 52 112 Q 62 122 80 126 Q 98 122 108 112" stroke={color} strokeWidth="3" fill="none" strokeLinecap="round" />
        <Path d="M 56 116 Q 65 130 80 129" stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" />
        <Path d="M 104 116 Q 95 130 80 129" stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" />
        {/* Spine */}
        <Line x1="80" y1="108" x2="80" y2="52" stroke={color} strokeWidth="3" strokeLinecap="round" />
        <Ellipse cx="80" cy="78" rx="14" ry="20" fill="none" stroke={`${color}66`} strokeWidth="1" />
        {/* Arms resting on knees (Gyan Mudra) */}
        <Path d="M 67 62 Q 57 80 54 106" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <Circle cx="54" cy="108" r="4" fill="none" stroke={color} strokeWidth="1.5" />
        <Path d="M 93 62 Q 103 80 106 106" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <Circle cx="106" cy="108" r="4" fill="none" stroke={color} strokeWidth="1.5" />
        {/* Head */}
        <Circle cx="80" cy="39" r="13" fill={`${color}20`} stroke={color} strokeWidth="2" />
        {/* Half-closed eyes */}
        <Path d="M 74 37 Q 77 38 80 37" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
        <Path d="M 80 37 Q 83 38 86 37" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
        {/* Open mouth with curled tongue */}
        <Ellipse cx="80" cy="46" rx="4" ry="2.5" fill="none" stroke={color} strokeWidth="1.5" />
        {/* Curled tongue sticking out */}
        <Path d="M 78 48 Q 80 52 82 48" stroke={color} strokeWidth="2" fill={`${color}30`} strokeLinecap="round" />
      </Svg>

      {/* Cool air particles */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 30, left: 0, right: 0 }, coolAirStyle]}>
        <Svg width="160" height="40" viewBox="0 0 160 40">
          <Circle cx="76" cy="30" r="2" fill={color} opacity="0.6" />
          <Circle cx="80" cy="24" r="1.5" fill={color} opacity="0.5" />
          <Circle cx="84" cy="28" r="1.8" fill={color} opacity="0.4" />
          <Circle cx="78" cy="18" r="1.2" fill={color} opacity="0.3" />
          <Circle cx="82" cy="14" r="1" fill={color} opacity="0.2" />
          {/* Snowflake hints */}
          <Path d="M 72 20 L 70 18 M 72 20 L 74 18 M 72 20 L 72 16" stroke={color} strokeWidth="0.8" opacity="0.4" />
          <Path d="M 88 22 L 86 20 M 88 22 L 90 20 M 88 22 L 88 18" stroke={color} strokeWidth="0.8" opacity="0.3" />
        </Svg>
      </Animated.View>

      {/* Cooling chest glow */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', top: 40 }, chestCool]}>
        <View style={{ width: 30, height: 44, borderRadius: 15, backgroundColor: color, top: 18 }} />
      </Animated.View>
    </View>
  );
}

// ── Ujjayi — seated, hands on knees, throat glow + ocean wave breath ─────────
function UjjayiDiagram({ color }: { color: string }) {
  const breath = useSharedValue(0);
  useEffect(() => {
    breath.value = withRepeat(withTiming(1, { duration: 5000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [breath]);

  // Throat constriction glow
  const throatStyle = useAnimatedStyle(() => ({
    opacity: interpolate(breath.value, [0, 0.5, 1], [0.2, 0.7, 0.2]),
    transform: [{ scale: interpolate(breath.value, [0, 0.5, 1], [0.9, 1.2, 0.9]) }],
  }));
  // Ocean wave at bottom
  const waveStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(breath.value, [0, 1], [-10, 10]) }],
    opacity: interpolate(breath.value, [0, 0.5, 1], [0.3, 0.6, 0.3]),
  }));
  const chestGlow = useAnimatedStyle(() => ({
    opacity: interpolate(breath.value, [0, 0.5, 1], [0.1, 0.35, 0.1]),
    transform: [{ scale: interpolate(breath.value, [0, 0.5, 1], [1, 1.1, 1]) }],
  }));

  return (
    <View style={{ width: 160, height: 160 }}>
      <Svg width="160" height="160" viewBox="0 0 160 160">
        {/* Lotus seat */}
        <Ellipse cx="80" cy="126" rx="38" ry="8" fill={`${color}22`} stroke={`${color}55`} strokeWidth="1" />
        <Path d="M 52 112 Q 62 122 80 126 Q 98 122 108 112" stroke={color} strokeWidth="3" fill="none" strokeLinecap="round" />
        <Path d="M 56 116 Q 65 130 80 129" stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" />
        <Path d="M 104 116 Q 95 130 80 129" stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" />
        {/* Spine */}
        <Line x1="80" y1="108" x2="80" y2="52" stroke={color} strokeWidth="3" strokeLinecap="round" />
        <Ellipse cx="80" cy="78" rx="14" ry="20" fill="none" stroke={`${color}66`} strokeWidth="1" />
        {/* Arms resting on knees (Gyan Mudra) */}
        <Path d="M 67 62 Q 57 80 54 106" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <Circle cx="54" cy="108" r="4" fill="none" stroke={color} strokeWidth="1.5" />
        <Path d="M 93 62 Q 103 80 106 106" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <Circle cx="106" cy="108" r="4" fill="none" stroke={color} strokeWidth="1.5" />
        {/* Head */}
        <Circle cx="80" cy="39" r="13" fill={`${color}20`} stroke={color} strokeWidth="2" />
        {/* Closed eyes — focused */}
        <Path d="M 73 37 Q 76 39 79 37" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
        <Path d="M 81 37 Q 84 39 87 37" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
        {/* Closed mouth */}
        <Path d="M 76 44 Q 80 46 84 44" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
        {/* Throat indicator */}
        <Ellipse cx="80" cy="52" rx="5" ry="3" fill={`${color}30`} stroke={`${color}88`} strokeWidth="1" />
      </Svg>

      {/* Throat glow animation */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 46, left: 71, width: 18, height: 12, borderRadius: 6, backgroundColor: color }, throatStyle]} />

      {/* Chest glow */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', top: 40 }, chestGlow]}>
        <View style={{ width: 30, height: 44, borderRadius: 15, backgroundColor: color, top: 18 }} />
      </Animated.View>

      {/* Ocean wave at bottom */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', bottom: 4, left: 0, right: 0 }, waveStyle]}>
        <Svg width="160" height="20" viewBox="0 0 160 20">
          <Path d="M 10 14 Q 30 6 50 14 Q 70 22 90 14 Q 110 6 130 14 Q 150 22 170 14" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
          <Path d="M 0 18 Q 20 10 40 18 Q 60 26 80 18 Q 100 10 120 18 Q 140 26 160 18" stroke={color} strokeWidth="1" fill="none" strokeLinecap="round" opacity="0.4" />
        </Svg>
      </Animated.View>
    </View>
  );
}

// ── Public export ─────────────────────────────────────────────────────────────
export type PoseId = 'anulom' | 'kapalabhati' | 'bhastrika' | 'bhramari' | 'sheetali' | 'ujjayi';

export default function PoseDiagram({ poseId, color }: { poseId: PoseId; color: string }) {
  return (
    <>
      {poseId === 'anulom'      && <AnulomDiagram color={color} />}
      {poseId === 'kapalabhati' && <KapalabhatiDiagram color={color} />}
      {poseId === 'bhastrika'   && <BhastrikaDiagram color={color} />}
      {poseId === 'bhramari'    && <BhramariDiagram color={color} />}
      {poseId === 'sheetali'    && <SheetaliDiagram color={color} />}
      {poseId === 'ujjayi'      && <UjjayiDiagram color={color} />}
    </>
  );
}
