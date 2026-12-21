/**
 * Instrument-panel vocabulary for the learner dashboard.
 *
 * Deliberately the same system as `components/admin/ui/primitives` — hairline
 * rules, mono tabular numerals, micro uppercase labels, no shadows, no
 * gradients — but tuned to the learner-facing lavender/white palette instead of
 * the admin panel's graphite.
 *
 * Numbers are the content here, so every number renders in NUM. Weight and
 * position carry hierarchy; colour is reserved for meaning.
 */

export const NUM = 'font-mono tabular-nums tracking-tight';
export const MICRO = 'text-[9px] font-bold uppercase tracking-[0.14em]';

/** Card title — legible on its own, distinct from MICRO meta labels. */
export const TITLE = 'text-[13px] font-extrabold tracking-tight text-slate-800 dark:text-slate-100';

/**
 * Card shell.
 *
 * Dark mode is a flat, solid dark surface — not a top-to-bottom gradient —
 * over a true-black page. Both values are the admin panel's own
 * (#131315 on #08080a): that pairing is the actual reference for "good dark
 * mode contrast" here, so this uses it exactly rather than a lighter
 * approximation. A faint top inner highlight stands in for the gradient's old
 * job of showing where the light hits the panel.
 */
export const PANEL =
  'rounded-xl border border-[#e4e2f0] dark:border-white/[0.07] bg-linear-to-b from-white to-[#faf9ff] dark:from-[#141319] dark:to-[#100f15]';
