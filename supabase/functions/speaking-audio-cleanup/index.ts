// @ts-ignore Deno runtime import
import { createClient } from 'npm:@supabase/supabase-js@2.112.3';
import { createR2Objects, readSpeakingR2Config } from '../_shared/r2Objects.ts';
import { sameSecret } from '../_shared/speakingAudioPolicy.ts';

declare const Deno: any;

Deno.serve(async (req: Request) => {
  const secret = Deno.env.get('SPEAKING_AUDIO_CLEANUP_SECRET');
  if (
    req.method !== 'POST' ||
    !secret ||
    !sameSecret(req.headers.get('authorization'), `Bearer ${secret}`)
  )
    return new Response('Unauthorized', { status: 401 });
  const config = readSpeakingR2Config();
  if (!config) return new Response('Private audio bucket is not configured', { status: 503 });
  const db = createClient(
    Deno.env.get('SUPABASE_URL') || '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  );
  const r2 = createR2Objects(config);
  const extended = await db.rpc('extend_speaking_audio', { p_session_id: null });
  if (extended.error) return new Response('Audio renewal failed', { status: 503 });
  const at = new Date();
  const stale = new Date(at.getTime() - 3_600_000);
  const { data, error } = await db
    .from('speaking_audio_clips')
    .select('id,object_key,delete_reason,status')
    .is('deleted_at', null)
    .or(
      `expires_at.lte.${at.toISOString()},and(status.eq.pending,created_at.lte.${stale.toISOString()})`
    )
    .order('expires_at')
    .limit(200);
  if (error) return new Response('Audio cleanup lookup failed', { status: 503 });
  let removed = 0;
  let failed = 0;
  for (let offset = 0; offset < data.length; offset += 8) {
    await Promise.all(
      data.slice(offset, offset + 8).map(async (clip: any) => {
        try {
          await r2.delete(clip.object_key);
          const result = await db
            .from('speaking_audio_clips')
            .update({
              deleted_at: new Date().toISOString(),
              delete_reason:
                clip.delete_reason ?? (clip.status === 'pending' ? 'pending_timeout' : 'expired'),
            })
            .eq('id', clip.id)
            .is('deleted_at', null);
          if (result.error) throw result.error;
          removed++;
        } catch {
          failed++;
        }
      })
    );
  }
  const purge = await db.rpc('purge_deleted_speaking_audio_markers');
  if (failed || purge.error) return Response.json({ removed, failed }, { status: 503 });
  const health = await db.from('speaking_audio_cleanup_health').upsert({
    singleton: true,
    last_success_at: new Date().toISOString(),
  });
  return Response.json({ removed, failed }, { status: health.error ? 503 : 200 });
});
