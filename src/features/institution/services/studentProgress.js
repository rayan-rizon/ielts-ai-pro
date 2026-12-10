import { date } from '../components/institutionUtils';

// Plain helpers for the student progress roster.

export const SKILLS = [
  ['reading', 'R', 'Reading'],
  ['listening', 'L', 'Listening'],
  ['writing', 'W', 'Writing'],
  ['speaking', 'S', 'Speaking'],
];

const DAY = 24 * 60 * 60 * 1000;

export function daysSince(value, now = Date.now()) {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : Math.max(0, Math.floor((now - time) / DAY));
}

export function daysUntil(value, now = Date.now()) {
  if (!value) return null;
  const time = new Date(`${value}T00:00:00`).getTime();
  return Number.isNaN(time) ? null : Math.ceil((time - now) / DAY);
}

// Up, down or flat between a skill's last two scores.
const hasPair = (skill) => skill?.previous != null && skill?.latest != null;

export function trend(skill) {
  if (!hasPair(skill)) return 'none';
  const change = Number(skill.latest) - Number(skill.previous);
  if (change > 0) return 'up';
  if (change < 0) return 'down';
  return 'flat';
}

export const INACTIVE_DAYS = 7;

// A claimed student with no practice or sign-in for a week needs a nudge.
export function isInactive(progress, now = Date.now()) {
  if (!progress) return false;
  const quiet = daysSince(progress.last_active, now);
  return progress.tests_7d === 0 && (quiet === null || quiet >= INACTIVE_DAYS);
}

export function formatBand(value) {
  if (value == null || Number.isNaN(Number(value))) return '–';
  return Number(value).toFixed(1);
}

export function lastActiveLabel(value, now = Date.now()) {
  const days = daysSince(value, now);
  if (days === null) return 'Never';
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

// Rows for the roster: every seat with a student, plus their progress when they have one.
export function rosterRows(seats, students) {
  const bySeat = new Map(students.map((s) => [s.seat_id, s]));
  return seats
    .filter((seat) => seat.recipient_email && seat.status !== 'available')
    .map((seat) => ({ seat, progress: bySeat.get(seat.id) || null }));
}

export function matchesRow({ seat, progress }, { query, status, batch }) {
  if (status === 'inactive' ? !isInactive(progress) : status !== 'all' && seat.status !== status)
    return false;
  if (batch === 'none' ? seat.batch_id : batch !== 'all' && seat.batch_id !== batch) return false;
  if (!query) return true;
  const text = `${seat.recipient_email} ${seat.recipient_name || ''} ${progress?.name || ''}`;
  return text.toLowerCase().includes(query);
}

// What the access column says for a seat that has no running access yet.
export function getAccessUntilLabel(seat) {
  if (seat.status === 'waiting') {
    return 'After current access';
  }
  if (seat.status === 'invited') {
    return `Accept by ${date(seat.activation_deadline)}`;
  }
  return date(seat.access_until);
}

// The exam countdown shown for a batch.
export function examNote(batch) {
  const days = daysUntil(batch.exam_date);
  if (days === null) return 'No exam date';
  if (days < 0) return 'Exam date passed';
  if (days === 0) return 'Exam today';
  return `Exam in ${days} ${days === 1 ? 'day' : 'days'}`;
}
