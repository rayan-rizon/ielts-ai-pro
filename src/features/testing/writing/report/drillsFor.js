import { buildPractice } from './reportViewModel';

/** What to practise next, from one report's own findings. */
export function drillsFor(content, feedback, revise) {
  return buildPractice({
    criteria: content.criteria,
    fixes: content.fixes,
    essayMap: content.essayMap,
    vocabulary: feedback.vocabularyEnhancements,
    canRevise: Boolean(revise),
    comparable: content.canCompare ? content.comparable.map((paragraph) => paragraph.index) : [],
  });
}
