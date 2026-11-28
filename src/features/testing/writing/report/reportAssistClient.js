import { callEdgeFunction } from '@/utils/api';

// One answer per request for this visit: switching tabs must not ask twice.
const answers = new Map();

export const forgetReportAssist = () => answers.clear();

const keyOf = (request, version) => JSON.stringify([request, version]);
export const forgetReportAssistAnswer = (request, version) =>
  answers.delete(keyOf(request, version));

const KNOWN_CODES = ['rate_limited', 'no_comparable_paragraph', 'credit_required', 'no_credit'];

function assistCode(code, status) {
  if (KNOWN_CODES.includes(code)) return code;
  return status === 429 ? 'rate_limited' : 'unavailable';
}

function assistError({ details, status, message }) {
  const { code, creditCost, creditBalance } = details ?? {};
  return Object.assign(new Error(message || 'Report extras are unavailable'), {
    code: assistCode(code, status),
    creditCost,
    creditBalance,
  });
}

/** `writing-report-assist`: translated explanations or Band 7/8 paragraphs. */
export function requestReportAssist(request, version) {
  const key = keyOf(request, version);
  if (!answers.has(key)) {
    const answer = (async () => {
      try {
        const reply = await callEdgeFunction('writing-report-assist', request);
        if (!reply?.data) throw new Error('Empty answer');
        return reply.data;
      } catch (error) {
        answers.delete(key);
        throw assistError(error ?? {});
      }
    })();
    answers.set(key, answer);
  }
  return answers.get(key);
}
