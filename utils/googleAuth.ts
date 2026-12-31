import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';
import { setGuest } from './preferences';

export const GOOGLE_AUTH_CALLBACK = 'realtimeyoga://auth/callback';
let lastCode: string | null = null;
let exchange: Promise<void> | null = null;

// The browser result and a cold-start deep link may reach the app together.
// A PKCE code can be used once, so share the exchange between those handlers.
export function completeGoogleOAuth(code: string): Promise<void> {
  if (code === lastCode && exchange) return exchange;
  lastCode = code;
  exchange = (async () => {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    await setGuest(false);
  })();
  return exchange;
}

export async function signInWithGoogleBrowser(): Promise<boolean> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: GOOGLE_AUTH_CALLBACK, skipBrowserRedirect: true },
  });
  if (error) throw error;
  if (!data.url) throw new Error('Could not start Google sign-in.');
  const result = await WebBrowser.openAuthSessionAsync(data.url, GOOGLE_AUTH_CALLBACK);
  if (result.type !== 'success') return false;
  const callback = new URL(result.url);
  if (callback.protocol !== 'realtimeyoga:' || callback.hostname !== 'auth' || callback.pathname !== '/callback') {
    throw new Error('Unexpected sign-in callback. Please try again.');
  }
  const providerError = callback.searchParams.get('error_description') ?? callback.searchParams.get('error');
  if (providerError) throw new Error(providerError);
  const code = callback.searchParams.get('code');
  if (!code) throw new Error('Google did not return a sign-in code. Please try again.');
  await completeGoogleOAuth(code);
  return true;
}
