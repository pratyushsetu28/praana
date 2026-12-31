import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import { getProfile } from '../utils/planStorage';
import { isGuest } from '@/utils/preferences';
import { useAuth } from '@/contexts/AuthContext';

export default function Index() {
  const { session, isLoading: authLoading } = useAuth();
  const [ready, setReady] = useState(false);
  const [hasProfile, setHasProfile] = useState(false);
  const [guest, setGuestState] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    (async () => {
      const g = await isGuest().catch(() => false);
      setGuestState(g);
      // A guest still has a local profile/plan; check it the same way.
      if (session || g) {
        const p = await getProfile().catch(() => null);
        setHasProfile(p !== null);
      }
      setReady(true);
    })();
  }, [authLoading, session]);

  if (authLoading || !ready) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFF' }}>
        <ActivityIndicator size="small" color="#0A0A0A" />
      </View>
    );
  }

  if (!session && !guest) return <Redirect href="/auth/login" />;
  if (hasProfile) return <Redirect href="/(tabs)" />;
  return <Redirect href="/onboarding/welcome" />;
}
