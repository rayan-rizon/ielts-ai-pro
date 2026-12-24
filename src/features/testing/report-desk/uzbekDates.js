const MONTHS = 'yan fev mar apr may iyn iyl avg sen okt noy dek'.split(' ');

/** "26-noy, 2026". Many browsers have no Uzbek dates and would show English ones. */
export const uzbekDate = (date) =>
  `${date.getDate()}-${MONTHS[date.getMonth()]}, ${date.getFullYear()}`;
