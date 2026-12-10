// Reads the savings and the next price step out of a quote from the institutions function.

export function savingsPercent(quote) {
  const standard = Number(quote?.standard_unit_amount) || 0;
  const unit = Number(quote?.unit_amount) || standard;
  return unit < standard ? Math.round((1 - unit / standard) * 100) : 0;
}

function lowersRate(quote, next) {
  const rate = Number(next.unit_amount);
  return rate > 0 && rate < Number(quote.unit_amount);
}

// The next order size that lowers the seat rate or adds free seats, or null.
export function nextOffer(quote) {
  const next = quote?.next_offer;
  if (!next) return null;
  const lowerRate = lowersRate(quote, next);
  const moreFree = next.bonus_seats > (quote.bonus_seats || 0);
  if (!lowerRate && !moreFree) return null;
  return {
    quantity: next.quantity,
    unitAmount: lowerRate ? next.unit_amount : null,
    bonusSeats: moreFree ? next.bonus_seats : 0,
  };
}
