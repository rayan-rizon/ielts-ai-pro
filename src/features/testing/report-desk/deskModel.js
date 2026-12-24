/** Pure figures behind the desktop report's pictures, for Speaking and Writing. */

const TOP_BAND = 9;

/** A missing score and a zero both mean "not measured": no band is 0. */
export const toBand = (value) => {
  const band = Number(value);
  return Number.isFinite(band) && band > 0 ? band : null;
};

export const bandText = (value) => (toBand(value) === null ? '–' : Number(value).toFixed(1));

/** The next half band, never past the target and never past 9. */
export function nextBand(score, target) {
  const now = toBand(score);
  if (now === null || now >= TOP_BAND) return null;
  const step = Math.floor(now * 2 + 1) / 2;
  const goal = toBand(target);
  return goal !== null && goal > now ? Math.min(step, goal) : step;
}

// Tall enough for the band and a label that wraps to two lines.
const LOWEST_STEP = 78;
const HIGHEST_STEP = 154;
// The figure stands on this step, so it needs head room when nothing is above it.
const TOP_WITH_FIGURE = 126;

function stepsFor({ previous, score, target }) {
  const now = toBand(score);
  const goal = toBand(target);
  const next = nextBand(now, goal);
  return [
    { kind: 'last', band: toBand(previous) },
    { kind: 'now', band: now, reached: goal !== null && goal <= now },
    { kind: 'next', band: next === goal ? null : next },
    { kind: 'target', band: goal > now ? goal : null },
  ].filter((step) => step.band !== null);
}

/**
 * Last time, this test, the next step and the target, each as high as its band,
 * so a drop since last time reads as a drop. Steps nobody has are left out.
 */
export function buildStairs(input) {
  if (toBand(input.score) === null) return [];
  const steps = stepsFor(input);
  const bands = steps.map((step) => step.band);
  const low = Math.min(...bands);
  const span = Math.max(...bands) - low;
  const now = steps.find((step) => step.kind === 'now');
  const ceiling = now.band === Math.max(...bands) ? TOP_WITH_FIGURE : HIGHEST_STEP;
  const heightOf = (band) =>
    span ? LOWEST_STEP + ((band - low) / span) * (ceiling - LOWEST_STEP) : 100;
  return steps.map((step) => ({ ...step, height: Math.round(heightOf(step.band)) }));
}

/** Which scores to raise first: the lowest, or the marker's own pick when all are level. */
export function idsToRaise(rows, fallbackId) {
  const scored = rows.filter((row) => toBand(row.score) !== null);
  if (!scored.length) return [];
  const low = Math.min(...scored.map((row) => row.score));
  if (scored.every((row) => row.score === low)) return fallbackId ? [fallbackId] : [];
  return scored.filter((row) => row.score === low).map((row) => row.id);
}

const HIGHEST_JUMP = 1.5;

/** IELTS rounds the mean of the four scores to the nearest half band, halves up. */
const overallOf = (scores) =>
  Math.floor((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 2 + 0.5) / 2;

/** The four bands, or null when one is missing or the saved band is not their mean. */
function fullScores(rows, overall) {
  const scores = rows.map((row) => toBand(row.score));
  if (scores.length !== 4 || scores.includes(null)) return null;
  return overallOf(scores) === toBand(overall) ? scores : null;
}

/** The overall band once every score to work on is at least `to`. */
const liftedOverall = (rows, raise, to) =>
  overallOf(rows.map((row) => (raise.includes(row.id) ? Math.max(to, row.score) : row.score)));

/**
 * The smallest rise in the scores to work on that lifts the overall band, or
 * null when a score is missing, the saved band is not their mean, or no
 * realistic rise is enough.
 */
export function bandInReach(rows, raise, overall) {
  if (!raise.length || !fullScores(rows, overall)) return null;
  const low = Math.min(...rows.filter((row) => raise.includes(row.id)).map((row) => row.score));
  for (let to = nextBand(low); to !== null && to <= low + HIGHEST_JUMP; to = nextBand(to)) {
    const lifted = liftedOverall(rows, raise, to);
    if (lifted > overall) return { to, overall: lifted };
  }
  return null;
}

/**
 * One view per score. `to` is the band to raise it to and is only set for the
 * scores to work on; a score that was not measured keeps `score: null`.
 */
export function buildScoreRows(rows, { target, raise = [], reach = null }) {
  const goal = toBand(target);
  const full = goal ?? TOP_BAND;
  const share = (band) => (band === null ? 0 : Math.min(100, (band / full) * 100));
  return rows.map((row) => {
    const score = toBand(row.score);
    const reached = score !== null && goal !== null && score >= goal;
    const raising = score !== null && !reached && raise.includes(row.id);
    const to = raising ? (reach?.to ?? nextBand(score, goal)) : null;
    return {
      ...row,
      score,
      to,
      arc: share(score),
      gapArc: share(to),
    };
  });
}

const COLUMN_ROOM = 130;
const COLUMN_MIN = 36;

/** Column heights on one scale, from just under the lowest score to the highest. */
export function columnScale(rows, target) {
  const bands = rows.flatMap((row) => [row.score, row.to]).filter((band) => band !== null);
  const top = Math.max(...bands, toBand(target) ?? 0);
  const low = Math.max(0, Math.min(...bands) - 1);
  return (band) =>
    Math.round(COLUMN_MIN + ((band - low) / Math.max(1, top - low)) * (COLUMN_ROOM - COLUMN_MIN));
}

/** Where two tasks' scores sit on one shared scale, in percent. */
export function pairScale(bands) {
  const known = bands.map(toBand).filter((band) => band !== null);
  const low = Math.max(0, Math.floor(Math.min(...known)));
  const high = Math.max(low + 2, Math.ceil(Math.max(...known)));
  const ticks = Array.from({ length: high - low + 1 }, (_, index) => low + index);
  return { ticks, at: (band) => ((band - low) / (high - low)) * 100 };
}
