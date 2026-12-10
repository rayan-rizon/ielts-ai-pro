/**
 * Library order shared by every skill library: official Cambridge papers first,
 * then our own papers (mock tests), each group newest first. Mocks have their
 * own page, so in a skill library they sit after the Cambridge catalogue.
 */
export function officialFirstNewest(a, b) {
  const official = Number(!!b.is_official_cambridge) - Number(!!a.is_official_cambridge);
  return official || new Date(b.created_at) - new Date(a.created_at);
}
