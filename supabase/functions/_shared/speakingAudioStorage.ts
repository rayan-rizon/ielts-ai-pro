import { createR2Objects, readSpeakingR2Config } from './r2Objects.ts';
import {
  readSpeakingAudioPeaks,
  shouldKeepSpeakingAudio,
  sniffSpeakingAudio,
} from './speakingAudioPolicy.ts';

declare const Deno: any;
declare const EdgeRuntime: any;

type Upload = {
  db: any;
  form: FormData;
  userId: string;
  sessionId: string;
  turnId: string;
  part: number;
  audioBytes: Uint8Array;
  audioDurationMs: number;
};

const MAX_CLIP_BYTES = 5_242_880;

async function saveAudio(
  upload: Upload,
  flag: string,
  config: NonNullable<ReturnType<typeof readSpeakingR2Config>>
) {
  const { db, form, userId, sessionId, turnId, part, audioBytes, audioDurationMs } = upload;
  if (flag === 'admin') {
    const { data, error } = await db.from('users').select('role').eq('id', userId).maybeSingle();
    if (error || !shouldKeepSpeakingAudio(flag, form.get('audioKeep'), data?.role === 'admin'))
      return;
  }
  const contentType = sniffSpeakingAudio(audioBytes);
  if (!contentType || audioDurationMs < 1 || audioDurationMs > 120_000) return;
  // The ledger rejects clips over 5 MB; skip them here rather than fail the insert.
  if (audioBytes.byteLength > MAX_CLIP_BYTES) return;
  const { data, error } = await db.rpc('register_speaking_audio_clip', {
    p_user_id: userId,
    p_session_id: sessionId,
    p_turn_id: turnId,
    p_part: part,
    p_content_type: contentType,
    p_byte_size: audioBytes.byteLength,
    p_duration_ms: Math.round(audioDurationMs),
    p_peaks: readSpeakingAudioPeaks(form.get('audioPeaks')),
  });
  if (error) throw new Error('Audio ledger write failed');
  const clip = data?.[0];
  if (!clip) return;
  const storage = createR2Objects(config);
  try {
    await storage.put(clip.object_key, audioBytes, {
      contentType,
      cacheControl: 'private, no-store',
    });
    const update = await db
      .from('speaking_audio_clips')
      .update({ status: 'ready' })
      .eq('id', clip.id)
      .is('deleted_at', null)
      .gt('expires_at', new Date().toISOString())
      .select('id')
      .maybeSingle();
    if (update.error) throw new Error('Audio completion write failed');
    if (!update.data) await storage.delete(clip.object_key);
  } catch (error) {
    await db
      .from('speaking_audio_clips')
      .update({ delete_reason: 'save_failed' })
      .eq('id', clip.id)
      .is('delete_reason', null)
      .is('deleted_at', null);
    throw error;
  }
}

function queueSpeakingAudio(upload: Upload) {
  const flag = Deno.env.get('SPEAKING_AUDIO_ROLLOUT');
  if (!shouldKeepSpeakingAudio(flag, upload.form.get('audioKeep'), true)) return null;
  const config = readSpeakingR2Config();
  if (!config) return null;
  return saveAudio(upload, flag, config).catch(() => {
    console.warn('Speaking audio storage failed');
  });
}

export function retainAcceptedSpeakingAudio(isValidAnswer: boolean, upload: Upload) {
  if (!isValidAnswer || typeof EdgeRuntime === 'undefined' || !EdgeRuntime?.waitUntil) return;
  const job = queueSpeakingAudio(upload);
  if (job) EdgeRuntime.waitUntil(job);
}
