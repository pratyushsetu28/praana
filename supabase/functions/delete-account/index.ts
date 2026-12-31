/**
 * delete-account — permanently removes the caller's account.
 *
 * Why this exists: deleting a Supabase auth user requires the service-role key,
 * which can never ship inside a mobile app (anyone could extract it and delete
 * any account). So the app calls this function with the user's own JWT; the
 * function verifies that token, then deletes only that user, server-side.
 *
 * Deploy:
 *   supabase functions deploy delete-account
 * The SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars are injected
 * automatically by the platform.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.replace(/^Bearer\s+/i, '');
    if (!token) return json({ error: 'Missing Authorization header' }, 401);

    const url = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // 1. Verify the caller's token and find out who they are.
    //    This is the security boundary: a user can only ever delete themselves.
    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: userData, error: userErr } = await admin.auth.getUser(token);
    if (userErr || !userData?.user) {
      return json({ error: 'Invalid or expired session' }, 401);
    }
    const userId = userData.user.id;

    // 2. Remove application rows first, so nothing is orphaned if step 3 fails.
    const { error: profileErr } = await admin.from('profiles').delete().eq('id', userId);
    if (profileErr) {
      return json({ error: `Could not delete profile: ${profileErr.message}` }, 500);
    }

    // 3. Delete the auth user itself.
    const { error: delErr } = await admin.auth.admin.deleteUser(userId);
    if (delErr) {
      return json({ error: `Could not delete account: ${delErr.message}` }, 500);
    }

    return json({ success: true, deleted: userId });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Unexpected error' }, 500);
  }
});
