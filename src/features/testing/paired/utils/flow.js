/** Pure helpers for the paired-test flow (kept out of component files for fast refresh). */
import { firstName } from './avatar';

export const STEPS = [
  { label: 'Invite', hint: 'Share the link' },
  { label: 'Lobby', hint: 'Get ready together' },
  { label: 'Test', hint: 'Same clock for both' },
  { label: 'Results', hint: 'Compare your bands' },
];

/** Which step a room is on. No room yet (the entry page) is the invite step. */
export function stepForRoom(room) {
  if (!room) return 0;
  if (room.state === 'lobby') return (room.members?.length || 0) >= 2 ? 1 : 0;
  if (room.state === 'running') return 2;
  return 3;
}

export function memberStatus(member, roomState) {
  if (member.submitted_at) return { label: 'Submitted', tone: 'ok' };
  if (roomState === 'running') return { label: 'Taking test', tone: 'accent', live: true };
  if (roomState === 'grading') return { label: 'Locking score', tone: 'warn', live: true };
  if (member.ready) return { label: 'Ready', tone: 'ok' };
  return { label: 'Not ready', tone: 'warn', live: true };
}

export const TARGET = 0.6;

/** Accuracy (0-100) for one question type, or null when there is nothing to compare. */
function typeAccuracy(summary, type) {
  const stat = summary?.typeStats?.[type];
  return stat?.total ? (stat.correct / stat.total) * 100 : null;
}

/** Question types where both students are under the 60% practice target, weakest first. */
export function sharedWeakTypes(mineSummary, partnerSummary) {
  if (!mineSummary || !partnerSummary) return [];
  const limit = TARGET * 100;
  return Object.keys(mineSummary.typeStats || {})
    .map((type) => ({
      type,
      a: typeAccuracy(mineSummary, type),
      b: typeAccuracy(partnerSummary, type),
    }))
    .filter(({ a, b }) => a !== null && b !== null && a < limit && b < limit)
    .map(({ type, a, b }) => {
      const mine = Math.round(a);
      const partner = Math.round(b);
      return { type, mine, partner, average: (mine + partner) / 2 };
    })
    .sort((x, y) => x.average - y.average);
}

export function roomStatus(room) {
  if (!room) return { label: 'Not started', tone: 'neutral', live: false };
  if (room.state === 'lobby') {
    return room.members.length < 2
      ? { label: 'Waiting for friend', tone: 'accent', live: true }
      : { label: 'In the lobby', tone: 'accent', live: true };
  }
  if (room.state === 'running') return { label: 'In progress', tone: 'warn', live: true };
  if (room.state === 'grading') return { label: 'Locking scores', tone: 'warn', live: true };
  return { label: 'Results ready', tone: 'ok', live: false };
}

export function duoCopy(room, partner, onlineCount) {
  if (!room) return { title: 'You', sub: 'Your friend joins with your link' };
  const name = firstName(partner, 'your friend');
  if (!partner) return { title: 'Waiting for your friend', sub: 'Your invite link is open' };
  if (room.state === 'lobby') return { title: `You and ${name}`, sub: `${onlineCount}/2 online` };
  if (room.state === 'running') {
    return {
      title: `You and ${name}`,
      sub: partner.submitted_at ? `${name} has submitted` : `${name} is taking the test`,
    };
  }
  if (room.state === 'grading') return { title: 'Both submitted', sub: 'Locking both scores' };
  return { title: 'Results are in', sub: 'Scores are locked' };
}
