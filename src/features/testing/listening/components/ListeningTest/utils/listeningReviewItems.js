export function formatReviewAnswer(value, question) {
  const text = String(value ?? '').trim();
  if (!/^[A-Z]$/i.test(text)) return text;
  const letter = text.toUpperCase();
  const options = question.matching_features?.options ?? question.options;
  const option = options?.[letter.charCodeAt(0) - 65];
  if (!option) return text;
  return /^[A-Z][.)]\s/i.test(option) ? option : `${letter}. ${option}`;
}

export function getScoredItems(question, answerMap) {
  const start = question._displayStartNumber;
  const end = question._displayEndNumber ?? start;
  return Object.values(answerMap ?? {})
    .filter((result) => {
      const number = Number(result.questionNumber);
      return (
        number >= start && number <= end && result.correctAnswer && result.correctAnswer !== '—'
      );
    })
    .sort((left, right) => Number(left.questionNumber) - Number(right.questionNumber));
}

function plainText(html) {
  const template = document.createElement('template');
  template.innerHTML = html ?? '';
  return template.content.textContent.trim();
}

function getTablePrompt(table, index) {
  const blanks = table.blank_positions ?? table.blanks ?? [];
  const blank = [...blanks].sort((a, b) => a.blankNumber - b.blankNumber)[index];
  const cell = table.rows?.[blank?.row]?.[blank?.col];
  if (!cell) return null;
  const items = cell.split(/<br\s*\/?>/i);
  const slot = `__BLANK_${blank.blankNumber}__`;
  const line = items.find((item) => item.includes(slot)) ?? cell;
  return line.replace(/__BLANK(?:_\d+)?__/gi, '___');
}

function getGapPrompt(gap, index) {
  const text = gap.text ?? gap.content;
  const rows = String(text ?? '').split(/<\/(?:p|li)>|<br\s*\/?>|\r?\n/gi);
  const gaps = rows.flatMap((row) => {
    const count = (row.match(/\[gap\]|__BLANK(?:_\d+)?__/gi) ?? []).length;
    return Array(count).fill(row);
  });
  const row = gaps[index];
  return row?.replace(/\[gap\]|__BLANK(?:_\d+)?__/gi, '___');
}

const questionPrompts = new Map([
  ['table_completion', (question, index) => getTablePrompt(question.table_data ?? {}, index)],
  ['gap_fill', (question, index) => getGapPrompt(question.gap_fill ?? {}, index)],
  ['matching_features', (question, index) => question.matching_features?.questions?.[index]?.text],
]);

export function getReviewPrompt(question, number) {
  const index = number - question._displayStartNumber;
  const prompt = questionPrompts.get(question.type)?.(question, index);
  return plainText(prompt || question.question_text);
}
