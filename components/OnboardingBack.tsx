/**
 * Back affordance for the onboarding flow.
 *
 * Every onboarding screen was previously a one-way door: no back button, and
 * on Android the hardware back button either exited the flow or did nothing.
 * Answers are saved as you go, so going back is safe — this just makes it
 * reachable.
 */
import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { YogaPalette } from '@/constants/theme';

export default function OnboardingBack({ onPress }: { onPress?: () => void }) {
  const router = useRouter();
  const go = () => {
    if (onPress) return onPress();
    if (router.canGoBack()) router.back();
  };
  return (
    <TouchableOpacity
      onPress={go}
      style={S.btn}
      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
      accessibilityLabel="Go back"
      accessibilityRole="button"
    >
      <Text style={S.text}>‹ Back</Text>
    </TouchableOpacity>
  );
}

const S = StyleSheet.create({
  // Not absolutely positioned: the onboarding containers already have
  // paddingTop, so an absolute button landed on top of the progress dots.
  // Sitting in normal flow above them reads clearly and can't overlap.
  btn: { alignSelf: 'flex-start', paddingVertical: 6, paddingRight: 16, marginBottom: 4 },
  text: { fontSize: 16, color: YogaPalette.textMuted },
});
