import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { YogaPalette } from '@/constants/theme';
import { DROPS, type WisdomDrop } from '@/utils/wisdomDrops';
import { setGuest } from '@/utils/preferences';
import { supabase, supabaseConfigured } from '@/utils/supabase';
import { getProfile } from '@/utils/planStorage';
import { signInWithGoogleBrowser } from '@/utils/googleAuth';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

export default function LoginScreen() {
  const router = useRouter();
  // A line of wisdom reads better here than a product tagline. Short quotes
  // only, so it stays one or two lines on a phone.
  const quote = useMemo(() => {
    const short = DROPS.filter((q: WisdomDrop) => q.text.length <= 95);
    return short[Math.floor(Math.random() * short.length)];
  }, []);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android' || !GOOGLE_WEB_CLIENT_ID) return;
    GoogleSignin.configure({
      webClientId: GOOGLE_WEB_CLIENT_ID,
    });
  }, []);

  const signInWithGoogle = async () => {
    try {
      if (!supabaseConfigured) {
        Alert.alert('Sign-in not configured', 'You can continue without an account, or follow the README to connect your own Supabase project.');
        return;
      }
      setLoading(true);
      if (Platform.OS !== 'android' || !GOOGLE_WEB_CLIENT_ID) {
        if (await signInWithGoogleBrowser()) router.replace('/');
        return;
      }
      if (Platform.OS === 'android') await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      const idToken = response.data?.idToken;

      if (!idToken) {
        Alert.alert('Error', 'Could not get ID token from Google');
        setLoading(false);
        return;
      }


      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      });


      setLoading(false);
      if (error) {
        Alert.alert('Sign-In failed', error.message);
      } else if (data?.user) {
        await setGuest(false);
        const profile = await getProfile();
        router.replace(profile ? '/(tabs)' : '/onboarding/welcome');
      }
    } catch (err: any) {
      setLoading(false);
      if (err.code === statusCodes.SIGN_IN_CANCELLED) {
        // User cancelled
      } else if (err.code === statusCodes.IN_PROGRESS) {
        // Already in progress
      } else if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        Alert.alert('Error', 'Google Play Services not available');
      } else {
        Alert.alert('Sign-In error', err.message || 'Something went wrong');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={S.container}>
      <View style={S.inner}>
        <Animated.View entering={FadeIn.duration(600)} style={S.header}>
          <Text style={S.logo}>{'प्र'}</Text>
          <Text style={S.appName}>Praana</Text>
          <Text style={S.quote}>&quot;{quote.text}&quot;</Text>
          <Text style={S.quoteSource}>— {quote.source}</Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(400)} style={S.form}>
          <TouchableOpacity
            style={[S.googleBtn, loading && S.btnDisabled]}
            onPress={signInWithGoogle}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color={YogaPalette.text} size="small" />
            ) : (
              <>
                <Text style={S.googleIcon}>G</Text>
                <Text style={S.googleText}>Continue with Google</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={S.guestBtn}
            onPress={async () => {
              await setGuest(true);
              const profile = await getProfile();
              router.replace(profile ? '/(tabs)' : '/onboarding/welcome');
            }}
            activeOpacity={0.7}
          >
            <Text style={S.guestText}>Continue without an account</Text>
          </TouchableOpacity>
        </Animated.View>

        <Text style={S.terms}>
          You can practise without an account. Your journal and practice history stay on this device.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const S = StyleSheet.create({
  container: { flex: 1, backgroundColor: YogaPalette.bg },
  inner: { flex: 1, justifyContent: 'center', paddingHorizontal: 28 },
  header: { alignItems: 'center', marginBottom: 56 },
  guestBtn: { marginTop: 18, alignItems: 'center', paddingVertical: 12 },
  guestText: { fontSize: 14, color: YogaPalette.textMuted },
  logo: { fontSize: 56, color: YogaPalette.anulomColor, marginBottom: 8 },
  appName: { fontSize: 28, color: YogaPalette.text, fontWeight: '300', letterSpacing: 6, marginBottom: 6 },
  quote: {
    fontSize: 15, color: YogaPalette.textSoft, textAlign: 'center',
    fontStyle: 'italic', lineHeight: 23, paddingHorizontal: 12,
  },
  quoteSource: { fontSize: 12, color: YogaPalette.textMuted, marginTop: 10 },
  form: { marginBottom: 32 },
  googleBtn: {
    height: 54, borderRadius: 14, borderWidth: 1.5, borderColor: YogaPalette.border,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: YogaPalette.bgSubtle,
  },
  btnDisabled: { opacity: 0.6 },
  googleIcon: { fontSize: 22, fontWeight: '700', color: '#4285F4', marginRight: 12 },
  googleText: { fontSize: 16, color: YogaPalette.text, fontWeight: '500' },
  terms: {
    textAlign: 'center', fontSize: 11, color: YogaPalette.textMuted,
    lineHeight: 16, paddingHorizontal: 20, paddingBottom: 20,
  },
});
