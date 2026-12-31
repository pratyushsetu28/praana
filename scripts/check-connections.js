// Read-only probes. Never reads user rows, sends a push, or deletes an account.
const dns = require('dns').promises;
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
async function main() {
  if (!url || !key) {
    console.error('No backend configured. Copy .env.example to .env.local and add your own Supabase URL and publishable/anon key. Guest mode works without these.');
    process.exitCode = 2;
    return;
  }
  try {
    await dns.lookup(new URL(url).hostname);
    console.log('Supabase DNS: OK');
  } catch (error) {
    console.error(`Supabase DNS: ${error.code}. Check project status in Supabase Dashboard.`);
    process.exitCode = 1;
    return;
  }
  for (const [name, route, method] of [
    ['Auth health', '/auth/v1/health', 'GET'],
    ['Auth providers', '/auth/v1/settings', 'GET'],
    ['Profiles anonymous access', '/rest/v1/profiles?select=id,push_token,notifications_enabled&limit=0', 'GET'],
    ['Delete function route (OPTIONS only)', '/functions/v1/delete-account', 'OPTIONS'],
  ]) {
    try {
      const res = await fetch(url + route, { method, headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) });
      console.log(`${name}: HTTP ${res.status}`);
      if (name === 'Auth providers' && res.ok) {
        const settings = await res.json();
        console.log(`Google provider: ${Boolean(settings.external?.google)}; Apple provider: ${Boolean(settings.external?.apple)}`);
      }
      if (!res.ok && !(name === 'Profiles anonymous access' && res.status === 403)) process.exitCode = 1;
      if (name === 'Profiles anonymous access' && res.status === 403) console.log('Anonymous profile access is restricted; verify signed-in profile access separately.');
    } catch (error) {
      console.error(`${name}: ${error.message}`);
      process.exitCode = 1;
    }
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
