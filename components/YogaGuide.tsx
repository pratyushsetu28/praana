/**
 * YogaGuide — beautiful illustrated yoga figure with glowing breath aura.
 * All animated props computed in one component (no sub-components with hooks)
 * to respect React rules of hooks — hooks must be called unconditionally.
 */
import { useEffect } from 'react';
import { View, Text } from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, useAnimatedProps,
  withRepeat, withTiming, withSequence,
  Easing, interpolate,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import Svg, {
  Path, Circle, Ellipse, Defs,
  RadialGradient, LinearGradient, Stop,
} from 'react-native-svg';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

interface Props {
  pose: 'anulom' | 'kapalabhati' | 'bhastrika' | 'bhramari' | 'sheetali' | 'ujjayi';
  breathIn: number;
  breathOut: number;
}

export default function YogaGuide({ pose, breathIn }: Props) {
  const breathe = useSharedValue(0);
  const aura = useSharedValue(0);
  const pulse = useSharedValue(0);

  useEffect(() => {
    const dur = pose === 'kapalabhati' ? 280 : breathIn * 1000;
    breathe.value = withRepeat(
      withTiming(1, { duration: dur, easing: Easing.inOut(Easing.sin) }),
      -1, true
    );
    aura.value = withRepeat(
      withTiming(1, { duration: dur * 1.5, easing: Easing.inOut(Easing.sin) }),
      -1, true
    );
    if (pose === 'kapalabhati') {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 160, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 200, easing: Easing.in(Easing.quad) }),
        ),
        -1
      );
    } else {
      pulse.value = withTiming(0, { duration: 400 });
    }
  }, [pose, breathIn]);

  const outerAuraStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(aura.value, [0, 1], [0.82, 1.18]) }],
    opacity: interpolate(aura.value, [0, 1], [0.12, 0.32]),
  }));
  const innerAuraStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(aura.value, [0, 1], [0.9, 1.1]) }],
    opacity: interpolate(aura.value, [0, 1], [0.22, 0.48]),
  }));
  const figureStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(breathe.value, [0, 1], [2, -2]) }],
  }));

  // Head glow
  const headGlowProps = useAnimatedProps(() => ({
    r: interpolate(breathe.value, [0, 1], [7, 9]),
    opacity: interpolate(breathe.value, [0, 1], [0.4, 0.8]),
  }));

  // Chest expand on inhale
  const chestProps = useAnimatedProps(() => ({
    rx: interpolate(breathe.value, [0, 1], [6, 8.5]),
    ry: interpolate(breathe.value, [0, 1], [7.5, 10]),
  }));

  // Belly pump (kapalabhati)
  const bellyProps = useAnimatedProps(() => ({
    ry: interpolate(pulse.value, [0, 1], [2.5, 6]),
    opacity: pose === 'kapalabhati' ? interpolate(pulse.value, [0, 1], [0.15, 0.7]) : 0,
  }));

  // ── ANULOM: right arm raised to nose ──
  const anulomRightArmProps = useAnimatedProps(() => ({
    d: `M${50 + 5},36 Q${50 + 20},${interpolate(breathe.value, [0, 1], [26, 23])} ${50 + 16},${interpolate(breathe.value, [0, 1], [22, 19])}`,
  }));
  const anulomRightHandProps = useAnimatedProps(() => ({
    cx: 50 + 16,
    cy: interpolate(breathe.value, [0, 1], [22, 19]),
  }));

  // ── BHASTRIKA: both arms sweep overhead ──
  const bhastrikaLeftArmProps = useAnimatedProps(() => ({
    d: `M${50 - 5},36 Q${50 - 20},${interpolate(breathe.value, [0, 1], [32, 18])} ${50 - 16},${interpolate(breathe.value, [0, 1], [18, 8])}`,
  }));
  const bhastrikaRightArmProps = useAnimatedProps(() => ({
    d: `M${50 + 5},36 Q${50 + 20},${interpolate(breathe.value, [0, 1], [32, 18])} ${50 + 16},${interpolate(breathe.value, [0, 1], [18, 8])}`,
  }));
  const bhastrikaLeftHandProps = useAnimatedProps(() => ({
    cx: 50 - 16,
    cy: interpolate(breathe.value, [0, 1], [18, 8]),
  }));
  const bhastrikaRightHandProps = useAnimatedProps(() => ({
    cx: 50 + 16,
    cy: interpolate(breathe.value, [0, 1], [18, 8]),
  }));

  const W = 100, H = 148, cx = 50;
  const AURA = 74;

  const isAnulom = pose === 'anulom';
  const isKapal = pose === 'kapalabhati';
  const isBhastrika = pose === 'bhastrika';

  return (
    <View style={{ position: 'absolute', bottom: 148, right: 10, width: W, alignItems: 'center' }}>
      {/* Outer aura */}
      <Animated.View style={[{
        position: 'absolute', bottom: 10,
        width: AURA, height: AURA, borderRadius: AURA / 2,
        backgroundColor: 'rgba(160,210,255,0.2)',
      }, outerAuraStyle]} />
      {/* Inner aura */}
      <Animated.View style={[{
        position: 'absolute', bottom: 10,
        width: AURA * 0.65, height: AURA * 0.65, borderRadius: AURA,
        backgroundColor: 'rgba(200,230,255,0.35)',
      }, innerAuraStyle]} />

      {/* Card */}
      <View style={{
        width: W, height: H,
        backgroundColor: 'rgba(255,255,255,0.11)',
        borderRadius: 24,
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
        overflow: 'hidden', alignItems: 'center',
      }}>
        <Animated.View style={[{ width: W, height: H - 24 }, figureStyle]}>
          <Svg width={W} height={H - 24} viewBox="0 0 100 124">
            <Defs>
              <RadialGradient id="skin" cx="50%" cy="35%" r="60%">
                <Stop offset="0%" stopColor="#FFE8D6" stopOpacity="0.95" />
                <Stop offset="100%" stopColor="#FFCBA4" stopOpacity="0.85" />
              </RadialGradient>
              <LinearGradient id="cloth" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="rgba(255,255,255,0.88)" />
                <Stop offset="100%" stopColor="rgba(200,220,255,0.65)" />
              </LinearGradient>
              <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="rgba(180,220,255,0.9)" />
                <Stop offset="100%" stopColor="rgba(180,220,255,0)" />
              </RadialGradient>
            </Defs>

            {/* Head glow */}
            <AnimatedCircle animatedProps={headGlowProps} cx={cx} cy={17} fill="url(#glow)" />
            {/* Head */}
            <Ellipse cx={cx} cy={17} rx={8} ry={9.5} fill="url(#skin)" />
            {/* Hair */}
            <Path d={`M${cx-8},16 Q${cx-9},7 ${cx},6.5 Q${cx+9},7 ${cx+8},16 Z`}
              fill="rgba(50,25,8,0.8)" />
            {/* Eyes */}
            <Circle cx={cx-3} cy={17} r={0.9} fill="rgba(50,25,8,0.65)" />
            <Circle cx={cx+3} cy={17} r={0.9} fill="rgba(50,25,8,0.65)" />
            {/* Smile */}
            <Path d={`M${cx-2.5},20.5 Q${cx},22.2 ${cx+2.5},20.5`}
              stroke="rgba(50,25,8,0.45)" strokeWidth={0.9} fill="none" strokeLinecap="round" />
            {/* Neck */}
            <Path d={`M${cx-3},26 L${cx-3},29 Q${cx},30.5 ${cx+3},29 L${cx+3},26 Z`}
              fill="url(#skin)" />

            {/* Chest */}
            <AnimatedEllipse animatedProps={chestProps} cx={cx} cy={39} fill="url(#cloth)" />
            {/* Belly pump */}
            <AnimatedEllipse animatedProps={bellyProps} cx={cx} cy={52} rx={5}
              fill="rgba(160,200,255,0.7)" />

            {/* ══ ANULOM VILOM ══ seated lotus, right hand at nose */}
            {isAnulom && <>
              <Path d={`M${cx-8},47 Q${cx},52 ${cx+8},47 L${cx+6},56 Q${cx},58 ${cx-6},56 Z`}
                fill="url(#cloth)" />
              {/* Left arm resting on knee */}
              <Path d={`M${cx-5},36 Q${cx-18},44 ${cx-20},58`}
                stroke="url(#skin)" strokeWidth={5} fill="none" strokeLinecap="round" />
              <Circle cx={cx-20} cy={58} r={3} fill="url(#skin)" />
              {/* Right arm raised */}
              <AnimatedPath animatedProps={anulomRightArmProps}
                stroke="url(#skin)" strokeWidth={5} fill="none" strokeLinecap="round" />
              <AnimatedCircle animatedProps={anulomRightHandProps} r={3} fill="url(#skin)" />
              {/* Lotus legs */}
              <Path d={`M${cx},57 Q${cx-14},66 ${cx-18},74`}
                stroke="url(#cloth)" strokeWidth={7} fill="none" strokeLinecap="round" />
              <Path d={`M${cx},57 Q${cx+14},66 ${cx+18},74`}
                stroke="url(#cloth)" strokeWidth={7} fill="none" strokeLinecap="round" />
              <Path d={`M${cx-18},74 Q${cx},72 ${cx+18},74`}
                stroke="url(#cloth)" strokeWidth={4.5} fill="none" strokeLinecap="round" />
              <Path d={`M${cx-12},78 Q${cx},76 ${cx+12},78`}
                stroke="rgba(255,255,255,0.3)" strokeWidth={3} fill="none" strokeLinecap="round" />
            </>}

            {/* ══ KAPALABHATI ══ seated, hands on knees */}
            {isKapal && <>
              <Path d={`M${cx-8},47 Q${cx},52 ${cx+8},47 L${cx+6},60 Q${cx},62 ${cx-6},60 Z`}
                fill="url(#cloth)" />
              <Path d={`M${cx-5},36 Q${cx-16},50 ${cx-18},64`}
                stroke="url(#skin)" strokeWidth={5} fill="none" strokeLinecap="round" />
              <Path d={`M${cx+5},36 Q${cx+16},50 ${cx+18},64`}
                stroke="url(#skin)" strokeWidth={5} fill="none" strokeLinecap="round" />
              <Circle cx={cx-18} cy={64} r={3.2} fill="url(#skin)" />
              <Circle cx={cx+18} cy={64} r={3.2} fill="url(#skin)" />
              <Path d={`M${cx},61 Q${cx-14},70 ${cx-18},78`}
                stroke="url(#cloth)" strokeWidth={7} fill="none" strokeLinecap="round" />
              <Path d={`M${cx},61 Q${cx+14},70 ${cx+18},78`}
                stroke="url(#cloth)" strokeWidth={7} fill="none" strokeLinecap="round" />
              <Path d={`M${cx-18},78 Q${cx},76 ${cx+18},78`}
                stroke="url(#cloth)" strokeWidth={4.5} fill="none" strokeLinecap="round" />
            </>}

            {/* ══ BHASTRIKA ══ standing, arms sweep overhead */}
            {isBhastrika && <>
              <Path d={`M${cx-8},47 Q${cx},52 ${cx+8},47 L${cx+5},62 Q${cx},64 ${cx-5},62 Z`}
                fill="url(#cloth)" />
              <AnimatedPath animatedProps={bhastrikaLeftArmProps}
                stroke="url(#skin)" strokeWidth={5} fill="none" strokeLinecap="round" />
              <AnimatedPath animatedProps={bhastrikaRightArmProps}
                stroke="url(#skin)" strokeWidth={5} fill="none" strokeLinecap="round" />
              <AnimatedCircle animatedProps={bhastrikaLeftHandProps} r={3} fill="url(#skin)" />
              <AnimatedCircle animatedProps={bhastrikaRightHandProps} r={3} fill="url(#skin)" />
              {/* Standing legs */}
              <Path d={`M${cx-3},63 Q${cx-8},80 ${cx-9},92`}
                stroke="url(#cloth)" strokeWidth={7} fill="none" strokeLinecap="round" />
              <Path d={`M${cx+3},63 Q${cx+8},80 ${cx+9},92`}
                stroke="url(#cloth)" strokeWidth={7} fill="none" strokeLinecap="round" />
              <Path d={`M${cx-9},92 Q${cx-14},94 ${cx-16},93`}
                stroke="url(#skin)" strokeWidth={3.5} fill="none" strokeLinecap="round" />
              <Path d={`M${cx+9},92 Q${cx+14},94 ${cx+16},93`}
                stroke="url(#skin)" strokeWidth={3.5} fill="none" strokeLinecap="round" />
            </>}
          </Svg>
        </Animated.View>

        <Text style={{
          fontSize: 8.5, fontWeight: '700',
          color: 'rgba(255,255,255,0.8)',
          letterSpacing: 0.5, textAlign: 'center',
          paddingBottom: 7, textTransform: 'uppercase',
        }} numberOfLines={1}>
          {isAnulom ? 'Anulom Vilom' : isKapal ? 'Kapalabhati' : 'Bhastrika'}
        </Text>
      </View>
    </View>
  );
}
