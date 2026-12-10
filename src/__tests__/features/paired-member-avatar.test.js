import { describe, it, expect } from 'vitest';
import { getMemberAvatarUrl } from '@/features/testing/paired/utils/avatar';
import { profileAvatarUrl } from '@/lib/profileAvatar';

describe('paired member avatars match the sidebar', () => {
  it('uses the same picture as the sidebar for the current student', () => {
    const me = { full_name: 'Alexius Rizon', email: 'a@x.test' };
    expect(getMemberAvatarUrl({ display_name: 'Alexius Rizon' }, true, me)).toBe(
      profileAvatarUrl(me)
    );
    expect(profileAvatarUrl(me)).toContain('seed=Alexius%20Rizon');
  });

  it('prefers a chosen avatar, then a name-seeded one, then initials', () => {
    expect(getMemberAvatarUrl({ avatar_url: 'https://cdn.test/a.png' })).toBe(
      'https://cdn.test/a.png'
    );
    expect(getMemberAvatarUrl({ display_name: 'Sadia Rahman' })).toContain('seed=Sadia%20Rahman');
    expect(getMemberAvatarUrl({ display_name: 'Student' })).toBeNull();
    expect(getMemberAvatarUrl({})).toBeNull();
  });
});
