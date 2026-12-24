const stemsOf = (text) =>
  new Set(
    (
      String(text)
        .toLowerCase()
        .match(/[a-z]{3,}/g) || []
    ).map((word) => word.slice(0, 5))
  );

/**
 * Words from the question and labels from the chart must be repeated exactly
 * ("Very satisfied" can't become "happy"), and words the vocabulary ideas
 * already cover would say the same thing twice. Chart labels come from the
 * marker's own description of the visual, matched on the first five letters so
 * "satisfied" also catches "satisfaction".
 */
export function overusedWords(analysis, vocabulary, chartText) {
  const covered = vocabulary.map((item) => String(item?.original || '').toLowerCase());
  const chartStems = stemsOf(chartText);
  return (analysis?.repeated || []).filter((item) => {
    const word = item.word.toLowerCase();
    const required = item.inPrompt || chartStems.has(word.slice(0, 5));
    return !required && !covered.some((phrase) => phrase.includes(word));
  });
}
