import { speakingBandComparison } from './speakingBandModel.ts';
import { normalizeReportLanguage } from './reportLanguages.ts';
import { collectSpeakingReportText, speakingTranslationReport } from './speakingReportText.ts';
import {
  AssistError,
  failureResponse,
  hashOf,
  readCompletedTranslation,
  translateText,
  type AssistDependencies,
  type AssistResponse,
} from './writingReportAssist.ts';
import { REPORT_TRANSLATION_CREDITS, withCredit } from './writingReportCredit.ts';

export const SPEAKING_TRANSLATION_ENDPOINT = 'speakingReportTranslation';
const SESSION_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const invalid = (message: string) => new AssistError(400, message, 'invalid_request');
const missing = () => new AssistError(404, 'Speaking report not found', 'not_found');
const success = (data: unknown): AssistResponse => ({ status: 200, body: { success: true, data } });

function modelTarget(band: unknown, index: unknown): Pick<ModelRequest, 'band' | 'index'> {
  if (band !== 7 && band !== 8) throw invalid('Invalid Band comparison');
  if (typeof index !== 'number') throw invalid('Invalid answer index');
  if (![Number.isInteger(index), index >= 0, index <= 50].every(Boolean))
    throw invalid('Invalid answer index');
  return { band, index };
}

type LanguageRequest = { operation: 'language'; sessionId: string };
type TranslateRequest = {
  operation: 'translate';
  sessionId: string;
  language: string;
  useCredit: boolean;
  cachedOnly: boolean;
};
type ModelRequest = {
  operation: 'model';
  sessionId: string;
  language: string;
  band: 7 | 8;
  index: number;
};

function parseRequest(body: unknown): LanguageRequest | TranslateRequest | ModelRequest {
  const { sessionId, operation, language, useCredit, cachedOnly, band, index } = (body ??
    {}) as Record<string, unknown>;
  if (typeof sessionId !== 'string') throw invalid('Invalid session');
  if (!SESSION_ID.test(sessionId)) throw invalid('Invalid session');
  if (operation === 'language') return { sessionId, operation };
  const code = normalizeReportLanguage(language);
  if (operation === 'model')
    return { sessionId, operation, language: code, ...modelTarget(band, index) };
  if (operation !== 'translate') throw invalid('Choose a supported report operation');
  if (![code === language, code !== 'en'].every(Boolean))
    throw invalid('Choose a supported translation language');
  return {
    sessionId,
    operation,
    language: code,
    useCredit: useCredit === true,
    cachedOnly: cachedOnly === true,
  };
}

async function getProfileId(db: any, authId: string) {
  const profile = await db.from('users').select('id').eq('auth_id', authId).maybeSingle();
  if (profile.error) throw profile.error;
  if (!profile.data) throw missing();
  return String(profile.data.id);
}

async function ownedReport(db: any, authId: string, sessionId: string) {
  const profileId = await getProfileId(db, authId);
  const session = await db
    .from('test_sessions')
    .select('content_data,evaluated_at,evaluation_version')
    .eq('id', sessionId)
    .eq('user_id', profileId)
    .eq('test_type', 'speaking')
    .eq('is_completed', true)
    .eq('evaluation_status', 'complete')
    .maybeSingle();
  if (session.error) throw session.error;
  const report = session.data?.content_data;
  const evaluation = report?.finalEvaluation;
  if (!evaluation) throw missing();
  if (evaluation.assessmentStatus === 'insufficient_evidence') throw missing();
  const version = await hashOf([
    evaluation.generatedAt ?? session.data.evaluated_at,
    evaluation.evaluationVersion ?? session.data.evaluation_version,
  ]);
  return { profileId, report: speakingTranslationReport(report), version };
}

async function assignLanguage(deps: AssistDependencies, sessionId: string, context: OwnedReport) {
  const result = await deps.db.rpc('assign_speaking_report_language', {
    p_profile_id: context.profileId,
    p_session_id: sessionId,
    p_version: context.version,
  });
  if (result.error) throw result.error;
  return result.data;
}

function translationItems(report: any) {
  const items = collectSpeakingReportText(report);
  const texts = Object.values(items);
  const fits = [
    texts.length <= 90,
    texts.join('').length <= 20_000,
    texts.every((value) => value.length <= 1_500),
  ].every(Boolean);
  if (!fits) throw invalid('This report is too long');
  return items;
}

type OwnedReport = Awaited<ReturnType<typeof ownedReport>>;

async function translateOwnedReport(
  request: TranslateRequest,
  context: OwnedReport,
  caller: { deps: AssistDependencies; authId: string },
  includedLanguage?: string
) {
  const { language, sessionId, useCredit } = request;
  const { deps, authId } = caller;
  const { profileId, report, version } = context;
  const included = language === includedLanguage;
  const items = translationItems(report);
  const ownership = {
    db: deps.db,
    profileId,
    key: `speaking-report-translate:${sessionId}:${language}:${version}`,
    endpoint: SPEAKING_TRANSLATION_ENDPOINT,
  };
  if (request.cachedOnly) {
    const translations = await readCompletedTranslation(ownership, { items, language }, 'speaking');
    return { operation: 'translate', language, translations };
  }
  const translated = Object.keys(items).length
    ? await withCredit(
        {
          ...ownership,
          credits: deps.credits,
          authId,
          skill: 'Speaking',
          included,
          agreed: useCredit,
          metadata: {
            operation: 'report_translation',
            language,
            speakingCreditHundredths: included ? 0 : Math.round(REPORT_TRANSLATION_CREDITS * 100),
          },
        },
        () => translateText({ deps, authId, skill: 'speaking' }, { items, language })
      )
    : { result: {}, cached: false };
  return {
    operation: 'translate',
    language,
    translations: translated.result,
    cached: translated.cached,
  };
}

export async function handleSpeakingReportAssist(
  body: unknown,
  authId: string,
  deps: AssistDependencies
): Promise<AssistResponse> {
  try {
    const request = parseRequest(body);
    const context = await ownedReport(deps.db, authId, request.sessionId);
    if (request.operation === 'model') {
      return success(
        await speakingBandComparison({ deps, authId, report: context.report, ...request })
      );
    }
    if (request.operation === 'translate' && request.cachedOnly)
      return success(await translateOwnedReport(request, context, { deps, authId }));
    const included = await assignLanguage(deps, request.sessionId, context);
    if (request.operation === 'language') return success({ includedLanguage: included });
    return success(await translateOwnedReport(request, context, { deps, authId }, included));
  } catch (error) {
    return failureResponse(error);
  }
}
