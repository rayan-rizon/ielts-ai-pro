const generated = (seed) =>
  `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
    seed
  )}&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf`;

// The picture that stands for a learner everywhere in the app: the avatar they chose in
// Settings, or the same generated one the sidebar shows, seeded from their name.
export function profileAvatarUrl(person = {}) {
  if (person?.avatar_url) return person.avatar_url;
  const seed = [person?.username, person?.full_name, person?.email].find(Boolean);
  return seed ? generated(seed) : null;
}
