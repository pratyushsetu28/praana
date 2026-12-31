const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('fs');
function auth(result) {
  const events = [];
  let exchanges = 0;
  const module = { exports: {} };
  const js = ts.transpileModule(fs.readFileSync(require.resolve('../utils/googleAuth.ts'), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const fake = {
    './supabase': { supabase: { auth: {
      signInWithOAuth: async options => { events.push(options); return { data: { url: 'https://example.test/oauth' } }; },
      exchangeCodeForSession: async () => { exchanges++; return { error: null }; },
    } } },
    './preferences': { setGuest: async value => events.push({ guest: value }) },
    'expo-web-browser': { openAuthSessionAsync: async () => result },
  };
  new Function('require', 'module', 'exports', js)(name => fake[name], module, module.exports);
  return { ...module.exports, events, exchanges: () => exchanges };
}
test('iOS Google OAuth returns to the app and exchanges a code once', async () => {
  const api = auth({ type: 'success', url: 'realtimeyoga://auth/callback?code=test-code' });
  assert.equal(await api.signInWithGoogleBrowser(), true);
  await api.completeGoogleOAuth('test-code');
  assert.equal(api.exchanges(), 1);
  assert.equal(api.events[0].options.redirectTo, api.GOOGLE_AUTH_CALLBACK);
  assert.deepEqual(api.events[1], { guest: false });
});
test('cancelled Google sign-in leaves the existing session untouched', async () => {
  const api = auth({ type: 'cancel' });
  assert.equal(await api.signInWithGoogleBrowser(), false);
  assert.equal(api.exchanges(), 0);
});
test('unexpected callback and provider errors are surfaced', async () => {
  for (const url of ['otherapp://auth/callback?code=test', 'realtimeyoga://auth/callback?error=access_denied']) {
    const api = auth({ type: 'success', url });
    await assert.rejects(api.signInWithGoogleBrowser());
    assert.equal(api.exchanges(), 0);
  }
});
