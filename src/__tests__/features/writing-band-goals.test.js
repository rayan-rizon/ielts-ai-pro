import { describe, expect, it } from 'vitest';
import { bandGoal, goalTextKey } from '@/features/testing/writing/report/bandGoals';
import { reportT } from '@/features/testing/writing/report/reportStrings';

describe('bandGoal', () => {
  it('aims at 7 below 7, at 8 from 7, and nowhere from 8', () => {
    expect(bandGoal(5.5)).toBe(7);
    expect(bandGoal(6.5)).toBe(7);
    expect(bandGoal(7)).toBe(8);
    expect(bandGoal(7.5)).toBe(8);
    expect(bandGoal(8)).toBeNull();
    expect(bandGoal(null)).toBeNull();
  });

  it.each([
    [5.5, 6.5, 7],
    [5.5, 7, 7],
    [5.5, 8, 8],
    [6, 7.5, 8],
    [6, 9, 8],
    [6, 6, 7],
    [7, 7, 8],
    [6, null, 7],
    [8, 9, null],
  ])('from %s with a target of %s aims at %s', (score, target, goal) =>
    expect(bandGoal(score, target)).toBe(goal)
  );

  it.each([
    ['Task Response', 'Task 2', 7, 'goalTask7'],
    ['Task Achievement', 'Task 1', 8, 'goalReport8'],
    ['Coherence & Cohesion', 'Task 2', 7, 'goalCoherence7'],
    ['Lexical Resource', 'Task 2', 8, 'goalVocabulary8'],
    ['Grammatical Range and Accuracy', 'Task 1', 7, 'goalGrammar7'],
  ])('describes %s', (criterion, taskType, band, key) => {
    expect(goalTextKey(criterion, taskType, band)).toBe(key);
    expect(reportT('en')(key).length).toBeGreaterThan(40);
  });

  it('describes nothing it does not recognise', () => {
    expect(goalTextKey('Handwriting', 'Task 2', 7)).toBeNull();
  });
});
