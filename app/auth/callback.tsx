import { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { completeGoogleOAuth } from '@/utils/googleAuth';

export default function AuthCallback() {
  const { code, error, error_description: description } = useLocalSearchParams<{ code?: string; error?: string; error_description?: string }>();
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (error || !code) { setMessage(description || error || 'Missing sign-in code. Please try again.'); return; }
    completeGoogleOAuth(code).then(() => router.replace('/')).catch(err => setMessage(err.message));
  }, [code, error, description, router]);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#FFFFFF' }}>
      {message ? <><Text style={{ textAlign: 'center', marginBottom: 20 }}>{message}</Text><TouchableOpacity onPress={() => router.replace('/auth/login')}><Text>Return to sign in</Text></TouchableOpacity></> : <ActivityIndicator accessibilityLabel="Finishing sign-in" />}
    </View>
  );
}
