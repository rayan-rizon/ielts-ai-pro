import type { ReportText } from './writingReportText.ts';

const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);
const improvementFields = [
  'area',
  'tip',
  'criterion',
  'suggestion',
  'title',
  'content',
  'description',
  'improvement',
];
const criteria = ['fluency', 'lexical', 'grammar', 'pronunciation'];
const partNotes = ['keyObservation', 'observation', 'feedback', 'note'];

function cleanString(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return Boolean(trimmed && trimmed.toLowerCase() !== 'null');
}

function textCollector(result: ReportText) {
  const add = (path: string, value: unknown) => {
    if (cleanString(value)) result[path] = value;
  };
  const fields = (path: string, data: any, keys: string[]) => {
    for (const key of keys) add(`${path}.${key}`, data?.[key]);
  };
  return { add, fields };
}

function evaluationText(evaluation: any, { add, fields }: ReturnType<typeof textCollector>) {
  fields('finalEvaluation', evaluation, ['feedback', 'targetBandTips']);
  list(evaluation?.strengths).forEach((value, i) => add(`finalEvaluation.strengths.${i}`, value));
  list(evaluation?.improvements).forEach((item, i) => {
    const path = `finalEvaluation.improvements.${i}`;
    add(path, item);
    fields(path, item, improvementFields);
  });
  fields('finalEvaluation.criterionNotes', evaluation?.criterionNotes, criteria);
  fields('finalEvaluation.analysis', evaluation?.analysis, [
    'fluencyAndCoherence',
    'lexicalResource',
    'grammaticalRangeAndAccuracy',
    'pronunciation',
  ]);
}

function observationText(evaluation: any, fields: ReturnType<typeof textCollector>['fields']) {
  const key = evaluation?.partScores ? 'partScores' : 'part_scores';
  const scores = evaluation?.[key];
  if (!scores || typeof scores !== 'object') return;
  for (const [part, value] of Object.entries(scores)) {
    if (/^(?:part_?|Part )?[0-3]$/.test(part))
      fields(`finalEvaluation.${key}.${part}`, value, partNotes);
  }
}

function answerText(feedback: any, fields: ReturnType<typeof textCollector>['fields']) {
  list(feedback?.questions).forEach((entry, i) => {
    const path = `detailedFeedback.questions.${i}`;
    fields(path, entry, ['why', 'feedback', 'topicDrift']);
    list(entry?.grammaticalErrors).forEach((error, j) =>
      fields(`${path}.grammaticalErrors.${j}`, error, ['explanation'])
    );
    list(entry?.betterWords).forEach((word, j) =>
      fields(`${path}.betterWords.${j}`, word, ['reason'])
    );
  });
}

export function collectSpeakingReportText(report: any): ReportText {
  const result: ReportText = {};
  const collector = textCollector(result);
  evaluationText(report?.finalEvaluation, collector);
  observationText(report?.finalEvaluation, collector.fields);
  answerText(report?.detailedFeedback, collector.fields);
  return result;
}

export function applySpeakingReportText<T>(report: T, translations: ReportText): T {
  if (!report) return report;
  const allowed = collectSpeakingReportText(report);
  const copy = JSON.parse(JSON.stringify(report));
  for (const [path, value] of Object.entries(translations)) {
    if (!Object.prototype.hasOwnProperty.call(allowed, path) || !value) continue;
    const keys = path.split('.');
    const field = keys.pop()!;
    keys.reduce((node, key) => node[key], copy)[field] = value;
  }
  return copy;
}

function rawAnswers(feedback: any): any[] {
  if (Array.isArray(feedback)) return feedback;
  if (Array.isArray(feedback?.questions)) return feedback.questions;
  if (Array.isArray(feedback?.items)) return feedback.items;
  return Object.entries(feedback ?? {})
    .filter(([key]) => /^\d+$/.test(key))
    .sort(([left], [right]) => Number(left) - Number(right))
    .map(([, answer]) => answer);
}

export function speakingTranslationReport<T extends Record<string, any>>(report: T): T {
  const questions = rawAnswers(report.detailedFeedback).filter(
    (item) => typeof item?.question === 'string' && [1, 2, 3].includes(Number(item.part))
  );
  return { ...report, detailedFeedback: { questions } };
}
