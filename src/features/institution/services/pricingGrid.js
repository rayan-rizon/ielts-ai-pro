// Groups global price rules into one grid per currency: rows are plan × term, columns are the
// standard rate and each bulk seat threshold in use.
const TIER_ORDER = { pro: 0, premium: 1 };

function rowFor(rows, rule) {
  const key = `${rule.tier}-${rule.months}`;
  if (!rows.has(key)) {
    rows.set(key, { key, tier: rule.tier, months: Number(rule.months), standard: null, bulk: {} });
  }
  return rows.get(key);
}

function addRule(groups, rule) {
  const currency = rule.currency.toUpperCase();
  if (!groups.has(currency))
    groups.set(currency, { currency, rows: new Map(), thresholds: new Set() });
  const group = groups.get(currency);
  const row = rowFor(group.rows, rule);
  if (rule.kind === 'default') {
    row.standard = rule;
    return;
  }
  const seats = Number(rule.quantity);
  group.thresholds.add(seats);
  row.bulk[seats] = rule;
}

export function pricingGrid(rules = []) {
  const groups = new Map();
  rules
    .filter((rule) => !rule.institution_id && ['default', 'bulk'].includes(rule.kind))
    .forEach((rule) => addRule(groups, rule));
  return [...groups.values()]
    .sort((a, b) => a.currency.localeCompare(b.currency))
    .map((group) => ({
      currency: group.currency,
      thresholds: [...group.thresholds].sort((a, b) => a - b),
      rows: [...group.rows.values()].sort(
        (a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || a.months - b.months
      ),
    }));
}
