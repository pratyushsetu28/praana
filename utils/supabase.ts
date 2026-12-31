import 'react-native-url-polyfill/auto';
import './webCrypto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

// A fresh checkout supports local guest practice without a hosted backend.
// This reserved placeholder never receives a request: the fetch below fails locally.
export const supabase = createClient(SUPABASE_URL || 'https://offline.invalid', SUPABASE_ANON_KEY || 'offline-placeholder', {
  ...(!supabaseConfigured ? { global: { fetch: async () => { throw new Error('Sign-in is not configured. Add your Supabase URL and publishable key to .env.local.'); } } } : {}),
  auth: {
    storage: AsyncStorage,
    flowType: 'pkce',
    autoRefreshToken: supabaseConfigured,
    persistSession: supabaseConfigured,
    detectSessionInUrl: false,
  },
});
