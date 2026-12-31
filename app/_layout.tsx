import { useEffect } from 'react';
import { LogBox } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { studentModel } from '@/models/StudentModel';
import { AuthProvider } from '@/contexts/AuthContext';

LogBox.ignoreLogs(['Refreshing', 'Loading', 'RNDevLoadingView', 'Unable to activate keep awake', 'keep awake']);

export default function RootLayout() {
  useEffect(() => {
    studentModel.loadModel().catch(() => {});
  }, []);

  return (
    <AuthProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="auth" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="about-you" />
          <Stack.Screen name="meditate" options={{ animation: 'fade' }} />
          <Stack.Screen name="plan" options={{ presentation: 'modal' }} />
          <Stack.Screen name="pranayama-picker" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack>
      </GestureHandlerRootView>
    </AuthProvider>
  );
}
