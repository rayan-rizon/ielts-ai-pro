import { splitFeedbackSentences } from '../../../../../supabase/functions/_shared/feedbackSentences.ts';

export const compactText = (value, { maxSentences = 3, maxChars = 500 } = {}) => {
  if (typeof value !== 'string') return '';
  const normalized = value
    .trim()
    .replace(/^[`"'“”]+|[`"'“”]+$/g, '')
    .replace(/\s+/g, ' ');
  if (!normalized) return '';

  const sentences = splitFeedbackSentences(normalized);
  const selectedSentences = sentences
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .slice(0, maxSentences);

  const selected = selectedSentences.join(' ');

  if (selected.length <= maxChars) return selected;

  // Prefer returning as many complete sentences as fit within maxChars
  let sentenceCombined = '';
  for (const sentence of selectedSentences) {
    const candidate = sentenceCombined ? `${sentenceCombined} ${sentence}` : sentence;
    if (candidate.length <= maxChars) {
      sentenceCombined = candidate;
    } else {
      break;
    }
  }

  if (sentenceCombined) return sentenceCombined;

  // Fallback if a single sentence is longer than maxChars:
  const clipped = selected.slice(0, maxChars - 3);
  const lastSpace = clipped.lastIndexOf(' ');
  return `${clipped.slice(0, lastSpace > 80 ? lastSpace : clipped.length).trim()}...`;
};

/** Letters and digits of any script, so two Bangla or Russian notes can be compared too. */
const plainWords = (text) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();

export const textKey = (value) =>
  plainWords(compactText(value, { maxSentences: 1, maxChars: 220 }));

const cleanStrengthText = (value) => {
  const normalized = compactText(value, { maxSentences: 2, maxChars: 400 })
    .replace(/^(the\s+)?candidate\s+/i, '')
    .replace(/^(showed|demonstrated|displayed)\s+some\s+/i, '')
    .replace(/^(attempted|tried)\s+to\s+/i, 'Attempted to ')
    .replace(/^(can\s+)/i, 'Can ')
    .replace(/\s*,?\s*(for example|for instance|such as)\b.*$/i, '')
    .replace(/\s+,?\s*even with brief answers.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return '';
  return normalized.charAt(0).toUpperCase() + normalized.slice(1).replace(/[.,;:]+$/, '.');
};

export const compactStrengthList = (items, maxItems = 3) => {
  const seen = new Set();
  return (Array.isArray(items) ? items : [])
    .map(cleanStrengthText)
    .filter((item) => {
      const key = plainWords(item.replace(/\b(parts?|questions?|answers?|responses?)\b/gi, ''));
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, maxItems);
};

/** The title of a tip that was saved without one. */
export const UNTITLED = 'Next step';

const getDevelopmentAreaTitle = (item) => {
  if (typeof item === 'string') return UNTITLED;
  if (!item) return UNTITLED;
  return item.criterion || item.area || UNTITLED;
};

const getDevelopmentAreaContent = (item) => {
  if (typeof item === 'string') return item;
  if (!item) return '';
  return item.tip || item.suggestion || item.feedback || '';
};

const SKILLS = [
  { id: 'fluency', name: /fluency|coherence/i },
  { id: 'lexical', name: /lexical|vocabulary/i },
  { id: 'grammar', name: /gramma/i },
  { id: 'pronunciation', name: /pronunciation/i },
];

const skillOf = (item) =>
  item.skill ?? SKILLS.find(({ name }) => name.test(getDevelopmentAreaTitle(item)))?.id;

/** Names the skill of each tip while its title is still the marker's English one. */
export function withTipSkills(evaluation) {
  if (!Array.isArray(evaluation?.improvements)) return evaluation;
  const improvements = evaluation.improvements.map((item) =>
    item && typeof item === 'object' ? { ...item, skill: skillOf(item) } : item
  );
  return { ...evaluation, improvements };
}

export const compactDevelopmentArea = (item) => {
  return {
    skill: skillOf(item ?? ''),
    title: compactText(getDevelopmentAreaTitle(item), { maxSentences: 1, maxChars: 40 }),
    content: compactText(getDevelopmentAreaContent(item), { maxSentences: 2, maxChars: 300 }),
  };
};
