/**
 * IELTS Answer Validation Utility
 *
 * Centralized answer validation logic for IELTS Reading and Listening tests.
 * Handles the Cambridge IELTS answer format with:
 * - Optional content in parentheses: (£) 115
 * - Inline alternatives: a/one hundred
 * - Main alternatives separated by " / "
 * - Legacy admin alternatives separated by " , " or " ; "
 * - Currency symbol flexibility
 *
 * Includes memoization for performance optimization.
 */

// Cache for expanded answer variations to avoid re-computation
const answerCache = new Map();
const MAX_CACHE_ENTRIES = 500;
const MAX_VARIATIONS = 256;
const MAX_EXPANSION_DEPTH = 12;

function cacheVariations(key, variations) {
  // Map preserves insertion order, so this is a compact LRU cache.
  if (answerCache.has(key)) answerCache.delete(key);
  answerCache.set(key, variations);
  if (answerCache.size > MAX_CACHE_ENTRIES) answerCache.delete(answerCache.keys().next().value);
}

/**
 * Normalize an answer string for comparison
 * @param {string} answer - Answer to normalize
 * @returns {string} Lowercase trimmed answer with normalized whitespace
 */
export const normalizeAnswer = (answer) => {
  if (!answer) return '';
  return String(answer).trim().toLowerCase().replace(/\s+/g, ' ');
};

const OPTION_PREFIX = /^\s*([a-z])\s*[.)]\s+/i;

function optionLetter(option, index) {
  const letter = String(option ?? '').match(OPTION_PREFIX)?.[1] || String.fromCharCode(65 + index);
  return letter.toUpperCase();
}

function optionBody(text) {
  return normalizeAnswer(String(text ?? '').replace(OPTION_PREFIX, ''));
}

/**
 * The letter of the option a value names, whether it is stored as the letter
 * ("B"), the whole option line ("B. cleaning") or the option text alone
 * ("cleaning"). Null when the value names no option.
 * @param {string} value
 * @param {string[]} options - the question's option lines
 * @returns {string|null}
 */
const hasOptions = (options) => Array.isArray(options) && options.length > 0;

export function resolveOptionLetter(value, options) {
  const text = normalizeAnswer(value);
  if (!text || !hasOptions(options)) return null;
  const letters = options.map(optionLetter);
  if (/^[a-z]$/.test(text)) {
    const letter = text.toUpperCase();
    return letters.includes(letter) ? letter : null;
  }
  const index = options.findIndex((option) => normalizeAnswer(option) === text);
  if (index >= 0) return letters[index];
  const body = optionBody(text);
  const bodyIndex = options.findIndex((option) => optionBody(option) === body);
  return bodyIndex >= 0 ? letters[bodyIndex] : null;
}

/**
 * The option line for a letter, as the question shows it, or null.
 */
export function optionForLetter(letter, options) {
  if (!letter || !Array.isArray(options)) return null;
  const index = options.findIndex((option, i) => optionLetter(option, i) === letter);
  return index >= 0 ? String(options[index]) : null;
}

/**
 * Parse IELTS Cambridge answer format and generate all valid variations
 * Handles:
 * - (optional) content in parentheses
 * - a/b alternatives within words/phrases
 * - Combinations of the above
 *
 * Results are cached for performance.
 *
 * @param {string} answerPattern - IELTS answer pattern like "(£) 115 / a/one hundred (and) fifteen"
 * @returns {string[]} Array of all valid answer variations
 */
export const parseIeltsAnswerVariations = (answerPattern) => {
  if (!answerPattern) return [];

  // Check cache first
  const cacheKey = String(answerPattern);
  if (answerCache.has(cacheKey)) {
    return answerCache.get(cacheKey);
  }

  const normalized = String(answerPattern).trim();

  // Split by main "/" separators (answers separated by space-/-space pattern)
  // BUT: Don't split on slashes that are inside parentheses
  // e.g., "(its / huarango / the) branches" should NOT be split
  // but "cat / dog" should be split into ["cat", "dog"]
  const mainAlternatives = splitMainAlternatives(normalized);

  const allVariations = [];

  const expansionState = { remaining: MAX_VARIATIONS };
  mainAlternatives.forEach((alternative) => {
    const variations = expandAnswerVariations(alternative.trim(), expansionState);
    allVariations.push(...variations);
  });

  // Normalize all variations and deduplicate
  const result = [...new Set(allVariations.map((v) => normalizeAnswer(v)))].filter(
    (v) => v.length > 0
  );

  // Cache the result
  cacheVariations(cacheKey, result);

  return result;
};

/**
 * Split answer pattern by main alternatives (separated by " / ", " , ", or " ; ")
 * but ignore slashes that are inside parentheses
 * @param {string} pattern
 * @returns {string[]}
 */
const splitMainAlternatives = (pattern) => {
  const alternatives = [];
  let current = '';
  let parenDepth = 0;

  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i];

    if (char === '(') {
      parenDepth++;
      current += char;
    } else if (char === ')') {
      parenDepth--;
      current += char;
    } else if (
      parenDepth === 0 &&
      ((char === '/' &&
        // Distinguish main alternatives from inline alternatives like "a/one".
        (pattern[i - 1] === ' ' || pattern[i + 1] === ' ')) ||
        // Older admin entries used whitespace-wrapped commas/semicolons.
        // Requiring whitespace on both sides avoids splitting normal punctuation.
        ((char === ',' || char === ';') && pattern[i - 1] === ' ' && pattern[i + 1] === ' '))
    ) {
      // This is a main separator outside parentheses
      if (current.trim()) {
        alternatives.push(current.trim());
      }
      current = '';
      // Skip the separator's trailing space.
      if (pattern[i + 1] === ' ') i++;
    } else {
      current += char;
    }
  }

  // Don't forget the last part
  if (current.trim()) {
    alternatives.push(current.trim());
  }

  return alternatives.length > 0 ? alternatives : [pattern];
};

/**
 * Expand a single answer pattern into all its possible variations
 * Handles IELTS Cambridge format:
 * - (optional) parts in parentheses that can be included or omitted
 * - Alternatives inside parentheses like (its/huarango/the) branches → branches, its branches, huarango branches, the branches
 * - Inline alternatives like a/one → a OR one
 *
 * @param {string} pattern - Single answer pattern like "(its/huarango/the) branches"
 * @returns {string[]} All valid variations
 */
const expandAnswerVariations = (pattern, state = { remaining: MAX_VARIATIONS }, depth = 0) => {
  if (!pattern || state.remaining <= 0) return [];
  if (depth >= MAX_EXPANSION_DEPTH) {
    state.remaining -= 1;
    return [pattern];
  }

  // Find optional parts (content in parentheses)
  const optionalRegex = /\(([^)]+)\)/;
  const optMatch = pattern.match(optionalRegex);

  if (optMatch) {
    const before = pattern.substring(0, optMatch.index);
    const after = pattern.substring(optMatch.index + optMatch[0].length);
    const optionalContent = optMatch[1];

    // Check if the optional content contains alternatives (/)
    if (optionalContent.includes('/')) {
      // Split by / to get alternatives: "its/huarango/the" → ["its", "huarango", "the"]
      const alternatives = optionalContent.split('/').map((a) => a.trim());

      // Generate variations:
      // 1. Without the optional part at all
      const withoutVariations = expandAnswerVariations(
        (before + after).replace(/\s+/g, ' ').trim(),
        state,
        depth + 1
      );

      // 2. With each alternative
      const withVariations = alternatives.flatMap((alt) =>
        expandAnswerVariations((before + alt + after).replace(/\s+/g, ' ').trim(), state, depth + 1)
      );

      return [...withoutVariations, ...withVariations];
    } else {
      // Simple optional content (no alternatives inside)
      const withContent = (before + optionalContent + after).replace(/\s+/g, ' ').trim();
      const withoutContent = (before + after).replace(/\s+/g, ' ').trim();

      return [
        ...expandAnswerVariations(withContent, state, depth + 1),
        ...expandAnswerVariations(withoutContent, state, depth + 1),
      ];
    }
  }

  // Handle inline alternatives (not in parentheses): a/one, carbon/insulating, etc.
  // Match multi-way alternatives: word1/word2/word3
  // Support words with hyphens and apostrophes: e.g. "low-cost/cheap" or "didn't/did not",
  // and clock times written both ways: "9.30/9:30".
  const inlineAltRegex = /\b([\w'-]+(?:[.:][\w'-]+)*(?:\/[\w'-]+(?:[.:][\w'-]+)*)+)\b/;
  const altMatch = pattern.match(inlineAltRegex);

  if (altMatch) {
    // Only treat as alternatives if it's NOT a numeric fraction (e.g., "1/2")
    // and NOT a date-like format (e.g., "12/05")
    const isNumericFraction = /^[\d/]+$/.test(altMatch[1]);

    if (!isNumericFraction) {
      const before = pattern.substring(0, altMatch.index);
      const after = pattern.substring(altMatch.index + altMatch[0].length);
      const alternatives = altMatch[1].split('/').map((a) => a.trim());

      // Generate a variation for each alternative
      return alternatives.flatMap((alt) =>
        expandAnswerVariations((before + alt + after).replace(/\s+/g, ' ').trim(), state, depth + 1)
      );
    }
  }

  // No special patterns, return as-is
  state.remaining -= 1;
  return [pattern];
};

/**
 * Check if a user answer matches any acceptable correct answer
 * Handles IELTS Cambridge answer format:
 * - (optional) parts in parentheses
 * - a/b inline alternatives
 * - Main alternatives separated by " / "
 *
 * @param {string} userAnswer - User's answer
 * @param {string} correctAnswer - Correct answer (IELTS Cambridge format)
 * @returns {boolean} Whether the answer is correct
 */
// IELTS accepts a clock time with either separator: "9.30" and "9:30" (optionally with am/pm).
// Only real times on 5-minute steps count, so dates ("13.01") and prices ("67.50") are untouched.
const CLOCK_TIME = /^(\d{1,2})[.:]([0-5][05])(\s*[ap]\.?m\.?)?$/;
const clockTime = (value) => {
  const match = value.match(CLOCK_TIME);
  if (!match || Number(match[1]) > 23) return null;
  const meridiem = (match[3] || '').replace(/[\s.]/g, '');
  return `${Number(match[1])}:${match[2]}${meridiem}`;
};
const sameClockTime = (a, b) => {
  const timeA = clockTime(a);
  return timeA !== null && timeA === clockTime(b);
};

export const isAnswerCorrect = (userAnswer, correctAnswer) => {
  if (!userAnswer || !correctAnswer) return false;

  const normalizedUser = normalizeAnswer(userAnswer);
  if (!normalizedUser) return false;

  // Parse all valid variations from the IELTS answer pattern (cached)
  const validAnswers = parseIeltsAnswerVariations(correctAnswer);

  // Check if user's answer matches any valid variation
  return validAnswers.some((valid) => {
    // Exact match
    if (normalizedUser === valid) return true;
    if (sameClockTime(normalizedUser, valid)) return true;

    // Match without leading/trailing currency symbols for number answers
    // e.g., user types "115" and valid is "£ 115"
    const userWithoutCurrency = normalizedUser.replace(/^[£$€¥]\s*/, '').replace(/\s*[£$€¥]$/, '');
    const validWithoutCurrency = valid.replace(/^[£$€¥]\s*/, '').replace(/\s*[£$€¥]$/, '');

    if (userWithoutCurrency === validWithoutCurrency) return true;
    if (userWithoutCurrency === valid) return true;
    if (normalizedUser === validWithoutCurrency) return true;

    // Hyphen / space flexibility: e.g. "forty-eight" vs "forty eight" or "wi-fi" vs "wifi"
    const userNoHyphen = normalizedUser.replace(/-/g, ' ').replace(/\s+/g, ' ');
    const validNoHyphen = valid.replace(/-/g, ' ').replace(/\s+/g, ' ');
    if (userNoHyphen === validNoHyphen) return true;

    const userCleanHyphen = normalizedUser.replace(/-/g, '');
    const validCleanHyphen = valid.replace(/-/g, '');
    if (userCleanHyphen === validCleanHyphen) return true;

    // Numeric decimal equivalence: e.g. "67.5" vs "67.50"
    const numUser = Number(userWithoutCurrency);
    const numValid = Number(validWithoutCurrency);
    if (
      !isNaN(numUser) &&
      !isNaN(numValid) &&
      userWithoutCurrency.length > 0 &&
      validWithoutCurrency.length > 0
    ) {
      if (numUser === numValid) return true;
    }

    // Date Month Order Inversion: e.g., "13th January" vs "January 13th"
    const datePattern = /^(\d{1,2}(?:st|nd|rd|th)?)\s+(?:of\s+)?([a-z]+)$/;
    const userDateMatch = normalizedUser.match(datePattern);
    const validDateMatch = valid.match(datePattern);

    if (userDateMatch) {
      const invertedUser = `${userDateMatch[2]} ${userDateMatch[1]}`;
      if (invertedUser === valid) return true;
    }
    if (validDateMatch) {
      const invertedValid = `${validDateMatch[2]} ${validDateMatch[1]}`;
      if (normalizedUser === invertedValid) return true;
    }

    return false;
  });
};

/**
 * A single choice answer is right when it names the same option as the key,
 * however either is written. Values that name no option fall back to the
 * text match.
 */
export const isChoiceAnswerCorrect = (userAnswer, correctAnswer, options) => {
  if (typeof userAnswer === 'string' && typeof correctAnswer === 'string') {
    const userLetter = resolveOptionLetter(userAnswer, options);
    const keyLetter = resolveOptionLetter(correctAnswer, options);
    if (userLetter && keyLetter) return userLetter === keyLetter;
  }
  return isAnswerCorrect(userAnswer, correctAnswer);
};

/**
 * Clear the answer cache (useful for testing or memory management)
 */
export const clearAnswerCache = () => {
  answerCache.clear();
};

/**
 * Get cache statistics for debugging
 * @returns {{ size: number }} Cache statistics
 */
export const getAnswerCacheStats = () => ({
  size: answerCache.size,
});

export default {
  normalizeAnswer,
  parseIeltsAnswerVariations,
  isAnswerCorrect,
  clearAnswerCache,
  getAnswerCacheStats,
};
