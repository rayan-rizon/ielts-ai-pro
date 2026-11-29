// @ts-ignore Deno runtime import
import { createClient } from 'npm:@supabase/supabase-js@2.112.3';
import { checkSharedRateLimit } from '../_shared/aiAdmission.ts';
import { createR2Objects, readSpeakingR2Config } from '../_shared/r2Objects.ts';
import { speakingAudioLinkSeconds } from '../_shared/speakingAudioPolicy.ts';
import { getCorsHeaders, handleCorsPrelight, validateCsrfProtection } from '../_shared/security.ts';

declare const Deno: any;

type Clip = {
  turn_id: string;
  part: number;
  duration_ms: number;
  peaks: number[];
  content_type: string;
  object_key: string;
  expires_at: string;
  deleted_at: string | null;
  status: 'pending' | 'ready';
};

async function playback(
  clips: Clip[],
  config: NonNullable<ReturnType<typeof readSpeakingR2Config>>
) {
  const r2 = createR2Objects(config);
  const now = Date.now();
  const live = clips.filter(
    (clip) => !clip.deleted_at && speakingAudioLinkSeconds(Date.parse(clip.expires_at), now) > 0
  );
  const ready = live.filter((clip) => clip.status === 'ready');
  const signed = await Promise.all(
    ready.map(async (clip) => ({
      turnId: clip.turn_id,
      part: clip.part,
      durationMs: clip.duration_ms,
      peaks: clip.peaks,
      contentType: clip.content_type,
      url: await r2.presignGet(
        clip.object_key,
        speakingAudioLinkSeconds(Date.parse(clip.expires_at), now)
      ),
    }))
  );
  const expiresAt = live.map((clip) => clip.expires_at).sort()[0] ?? null;
  const state = live.length ? 'available' : clips.length ? 'expired' : 'none';
  return { state, expiresAt, clips: signed, pending: live.length > ready.length };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return handleCorsPrelight(req);
  const headers = { ...getCorsHeaders(req), 'Cache-Control': 'private, no-store' };
  const json = (body: unknown, status = 200) => Response.json(body, { status, headers });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
  if (!validateCsrfProtection(req).valid)
    return json({ error: 'Request origin is not allowed' }, 403);
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return json({ error: 'Please sign in' }, 401);
  const db = createClient(
    Deno.env.get('SUPABASE_URL') || '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  );
  try {
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth.user) return json({ error: 'Please sign in' }, 401);
    const limit = await checkSharedRateLimit(db, `speaking-audio:${auth.user.id}`, {
      maxRequests: 40,
      windowMs: 60_000,
    });
    if (!limit.allowed) return json({ error: 'Please wait before retrying' }, 429);
    const raw = await req.text();
    if (raw.length > 512) return json({ error: 'Request too large' }, 413);
    const { sessionId } = JSON.parse(raw) ?? {};
    if (
      typeof sessionId !== 'string' ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(sessionId)
    )
      return json({ error: 'Invalid session' }, 400);
    const profile = await db.from('users').select('id').eq('auth_id', auth.user.id).maybeSingle();
    if (profile.error) throw profile.error;
    if (!profile.data) return json({ error: 'Session not found' }, 404);
    const owned = await db
      .from('test_sessions')
      .select('id')
      .eq('id', sessionId)
      .eq('user_id', profile.data.id)
      .eq('test_type', 'speaking')
      .eq('is_completed', true)
      .maybeSingle();
    if (owned.error) throw owned.error;
    if (!owned.data) return json({ error: 'Session not found' }, 404);
    const config = readSpeakingR2Config();
    if (!config) return json({ state: 'none', clips: [], expiresAt: null, pending: false });
    const extended = await db.rpc('extend_speaking_audio', { p_session_id: sessionId });
    if (extended.error) throw extended.error;
    const clips = await db
      .from('speaking_audio_clips')
      .select('turn_id,part,duration_ms,peaks,content_type,object_key,expires_at,deleted_at,status')
      .eq('test_session_id', sessionId)
      .eq('user_id', profile.data.id)
      .order('created_at')
      .limit(100);
    if (clips.error) throw clips.error;
    return json(await playback(clips.data as Clip[], config));
  } catch (error) {
    if (error instanceof SyntaxError) return json({ error: 'Invalid request' }, 400);
    return json({ error: 'Recording playback is unavailable' }, 503);
  }
});
