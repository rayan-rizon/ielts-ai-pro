import { reportT } from '@/features/testing/writing/report/reportStrings';
import { en } from './strings/en';
import { bn } from './strings/bn';
import { id } from './strings/id';
import { hi } from './strings/hi';
import { uz } from './strings/uz';
import { ru } from './strings/ru';
import { ur } from './strings/ur';
import { fa } from './strings/fa';
import { de } from './strings/de';

export const DESK_STRINGS = { en, bn, id, hi, uz, ru, ur, fa, de };

const translators = new Map();

/** `t(key, values)` for the desk, falling back to the Writing report's shared strings. */
export function deskT(language) {
  const shared = reportT(language);
  if (!translators.has(shared.language)) {
    const strings = DESK_STRINGS[shared.language];
    const t = (key, values = {}) => {
      const text = strings[key] ?? en[key];
      if (text === undefined) return shared(key, values);
      return text.replace(/\{(\w+)\}/g, (match, name) =>
        name in values ? String(values[name]) : match
      );
    };
    t.language = shared.language;
    t.rtl = shared.rtl;
    translators.set(shared.language, t);
  }
  return translators.get(shared.language);
}

/** One practice day's short and full name. Always English, in every report language. */
export function dayNames(key) {
  const date = new Date(`${key}T00:00:00`);
  const name = (options) => new Intl.DateTimeFormat('en-GB', options).format(date);
  return {
    short: name({ weekday: 'short' }),
    full: name({ weekday: 'long', day: 'numeric', month: 'long' }),
  };
}

/** "35 sec" or "1:30", in the report's language. */
export function spokenTime(t, milliseconds) {
  const total = Math.round(milliseconds / 1000);
  if (total < 60) return t('secondsN', { n: total });
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
