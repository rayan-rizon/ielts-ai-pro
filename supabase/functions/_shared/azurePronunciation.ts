/*
 * Recordings are checked as American English, the only English for which Azure
 * names the sounds and documents a rhythm score. IELTS accepts any accent, so an
 * "r" that British-style speakers leave silent ("car") is never called a mistake.
 */
export const AZURE_SPEECH_COST_PER_AUDIO_HOUR_USD = 1;

const LOCALE = 'en-US';
const TIMEOUT_MS = 6_000;
const WEAK_WORD = 75;
const WEAK_SOUND = 65;

/** Azure's own sound names, as the phonetic symbols the report explains. */
const SOUND_SYMBOLS: Record<string, string> = {
  aa: 'ɑː',
  ae: 'æ',
  ah: 'ʌ',
  ao: 'ɔː',
  aw: 'aʊ',
  ay: 'aɪ',
  ch: 'tʃ',
  dh: 'ð',
  eh: 'e',
  er: 'ɜː',
  ey: 'eɪ',
  g: 'ɡ',
  ih: 'ɪ',
  iy: 'iː',
  jh: 'dʒ',
  ng: 'ŋ',
  ow: 'əʊ',
  oy: 'ɔɪ',
  sh: 'ʃ',
  th: 'θ',
  uh: 'ʊ',
  uw: 'uː',
  y: 'j',
  zh: 'ʒ',
};
/** The weak vowel is meant to be hard to hear, so it is never a mistake. */
const WEAK_VOWELS = new Set(['ax', 'ə']);
const startsWithVowel = (name: string) => /^[aeiou]/.test(name);

interface AssessmentParams {
  endpoint: string;
  apiKey: string;
  wavBase64: string;
  transcript: string;
  durationMs: number;
}

interface CheckResult {
  accuracy: number;
  fluency: number;
  pronunciation: number;
  prosody: number | null;
  overall: number;
  words: any[];
}

const round = (value: number) => Math.round(value * 10) / 10;

export function mapAzureScoreToProvisionalIeltsBand(score: number): number {
  const bounded = Math.max(0, Math.min(100, score));
  return Math.max(1, Math.min(9, Math.round((1 + bounded * 0.08) * 2) / 2));
}

export function buildAzurePronunciationUrl(endpoint: string): string {
  const base = endpoint.replace(/\/$/, '');
  const recognitionPath = '/speech/recognition/conversation/cognitiveservices/v1';

  // Regional Speech endpoints already identify the STT service in the host.
  // Multi-service Cognitive endpoints instead require the /stt path prefix.
  return base.includes('.stt.speech.microsoft.com')
    ? `${base}${recognitionPath}`
    : `${base}/stt${recognitionPath}`;
}

export function resolveAzurePronunciationAssessment(node: any): Record<string, any> {
  if (!node || typeof node !== 'object') return {};

  const nested = node.PronunciationAssessment || node.PronAssessment;
  return nested && typeof nested === 'object' ? nested : node;
}

const accuracyOf = (node: any) =>
  Number(resolveAzurePronunciationAssessment(node)?.AccuracyScore ?? NaN);

const wordKey = (word: any) => String(word?.Word || '').toLowerCase();

/** Azure answers 0 when it could not judge the rhythm. That is not a score. */
function readProsody(value: unknown): number | null {
  const score = Number(value);
  return Number.isFinite(score) && score > 0 ? score : null;
}

const keysOf = (value: any) =>
  value && typeof value === 'object' ? Object.keys(value).slice(0, 12).join('|') : 'none';

function incompleteScores(payload: any, best: any, assessment: Record<string, any>) {
  const status = payload?.RecognitionStatus || payload?.recognitionStatus || 'unknown';
  return new Error(
    `Azure pronunciation assessment returned incomplete scores (status=${status}; best=${keysOf(best)}; assessment=${keysOf(assessment)})`
  );
}

type Scores = Pick<CheckResult, 'accuracy' | 'fluency' | 'pronunciation' | 'prosody'>;

/** The lower of Azure's own total and ours, so a sample is never flattered. */
function overallScore({ accuracy, fluency, pronunciation, prosody }: Scores) {
  const weighted =
    prosody === null
      ? accuracy * 0.65 + fluency * 0.35
      : accuracy * 0.5 + fluency * 0.25 + prosody * 0.25;
  return Math.min(pronunciation, weighted);
}

function readResult(payload: any): CheckResult {
  const best = payload?.NBest?.[0];
  const assessment = resolveAzurePronunciationAssessment(best);
  const accuracy = Number(assessment.AccuracyScore);
  const fluency = Number(assessment.FluencyScore);
  const total = Number(assessment.PronScore ?? assessment.PronunciationScore);
  if (![accuracy, fluency, total].every(Number.isFinite)) {
    throw incompleteScores(payload, best, assessment);
  }

  // Azure's total counts a failed rhythm check as 0, so it cannot be used then.
  const rhythmFailed = Number(assessment.ProsodyScore ?? NaN) === 0;
  const scores = {
    accuracy,
    fluency,
    pronunciation: rhythmFailed ? accuracy * 0.65 + fluency * 0.35 : total,
    prosody: readProsody(assessment.ProsodyScore),
  };
  return { ...scores, overall: overallScore(scores), words: best.Words ?? [] };
}

function assessmentHeader(transcript: string) {
  const config = {
    ReferenceText: transcript.slice(0, 2000),
    GradingSystem: 'HundredMark',
    Granularity: 'Phoneme',
    Dimension: 'Comprehensive',
    EnableMiscue: 'False',
    EnableProsodyAssessment: 'True',
  };
  return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(config))));
}

async function checkRecording(params: AssessmentParams): Promise<CheckResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(
      `${buildAzurePronunciationUrl(params.endpoint)}?language=${LOCALE}&format=detailed`,
      {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': params.apiKey,
          'Pronunciation-Assessment': assessmentHeader(params.transcript),
          'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000',
          Accept: 'application/json',
        },
        body: Uint8Array.from(atob(params.wavBase64), (char) => char.charCodeAt(0)),
        signal: controller.signal,
      }
    );
    if (!response.ok) {
      const body = await response.text();
      throw new Error(
        `Azure pronunciation assessment failed (${response.status}): ${body.slice(0, 300)}`
      );
    }
    return readResult(await response.json());
  } finally {
    clearTimeout(timeout);
  }
}

function severityForAccuracy(score: number): 'minor' | 'moderate' | 'major' {
  if (score < 45) return 'major';
  if (score < 65) return 'moderate';
  return 'minor';
}

function unclearWords(words: any[]) {
  return words
    .map((word) => ({ word: String(word?.Word || '').slice(0, 80), accuracy: accuracyOf(word) }))
    .filter(({ word, accuracy }) => word && accuracy < WEAK_WORD)
    .slice(0, 8)
    .map(({ word, accuracy }) => ({
      word,
      issue: `articulation accuracy ${Math.round(accuracy)}/100`,
      severity: severityForAccuracy(accuracy),
    }));
}

/** An "r" with no vowel after it is silent in many accents, as in "car" or "bird". */
const isAccentOnly = (name: string, next: string) =>
  name === 'er' || (name === 'r' && !startsWithVowel(next));

function weakSoundsIn(word: any): string[] {
  const phonemes = Array.isArray(word?.Phonemes) ? word.Phonemes : [];
  const names: string[] = phonemes.map((item: any) => String(item?.Phoneme || '').trim());
  return names
    .filter((name, index) => {
      const weak = accuracyOf(phonemes[index]) < WEAK_SOUND;
      return weak && name && !WEAK_VOWELS.has(name) && !isAccentOnly(name, names[index + 1] ?? '');
    })
    .map((name) => SOUND_SYMBOLS[name] ?? name);
}

/** Sounds to practise, the most often missed first, with the words they were in. */
function unclearSounds(words: any[]) {
  const sounds = new Map<string, Set<string>>();
  for (const word of words) {
    for (const sound of weakSoundsIn(word)) {
      sounds.set(sound, (sounds.get(sound) ?? new Set()).add(wordKey(word).slice(0, 80)));
    }
  }
  return [...sounds]
    .map(([sound, own]) => ({ sound: `/${sound}/`, words: [...own].slice(0, 4) }))
    .sort((a, b) => b.words.length - a.words.length)
    .slice(0, 6);
}

function describeScores({ accuracy, fluency, prosody }: CheckResult) {
  const clarity = `Acoustic clarity ${Math.round(accuracy)}/100`;
  const flow = `fluency ${Math.round(fluency)}/100`;
  return prosody === null
    ? `${clarity} and ${flow} in this sample.`
    : `${clarity}, ${flow}, and intonation/rhythm ${Math.round(prosody)}/100 in this sample.`;
}

export async function assessPronunciationWithAzure(params: AssessmentParams) {
  const startedAt = Date.now();
  const result = await checkRecording(params);
  const sounds = unclearSounds(result.words);
  const audioHours = Math.max(0, params.durationMs) / 3_600_000;

  return {
    provider: 'azure-speech',
    locale: LOCALE,
    calibrationVersion: 'azure-hundred-v3-en-us',
    pronunciationScore: mapAzureScoreToProvisionalIeltsBand(result.overall),
    providerScores: {
      accuracy: round(result.accuracy),
      fluency: round(result.fluency),
      pronunciation: round(result.pronunciation),
      ...(result.prosody === null ? {} : { prosody: round(result.prosody) }),
    },
    fluencyNotes: describeScores(result),
    wordLevelFeedback: unclearWords(result.words),
    problematicSounds: sounds.map(({ sound }) => sound),
    soundWords: sounds,
    overallClarity: `Provisional acoustic estimate from a ${Math.round(params.durationMs / 1000)}-second sample.`,
    latencyMs: Date.now() - startedAt,
    durationMs: params.durationMs,
    estimatedCostUsd: audioHours * AZURE_SPEECH_COST_PER_AUDIO_HOUR_USD,
  };
}
