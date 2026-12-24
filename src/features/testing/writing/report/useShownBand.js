import { useEffect, useState } from 'react';
import { bandGoal } from './bandGoals';

/** Why a stronger version could not be shown, when the reason is known. */
export const MODEL_ERROR_TEXT = {
  rate_limited: 'rateLimited',
  no_comparable_paragraph: 'needParagraphs',
};

/**
 * The band on show: the learner's choice, else the one they are aiming at. Its
 * paragraph is fetched as soon as it is on show; a failure waits for a tap.
 */
export function useShownBand({ bands, overallBand, target, paragraph, models, archived }) {
  const [chosen, setChosen] = useState(null);
  const aim = bandGoal(overallBand, target);
  const goal = bands.includes(aim) ? aim : bands[0];
  const band = chosen ?? goal;
  const { load } = models;
  const shouldLoad = [!archived, paragraph, !models.entry(band)].every(Boolean);
  useEffect(() => {
    if (shouldLoad) load(band);
  }, [shouldLoad, band, load]);
  return { band, goal, setBand: setChosen };
}
