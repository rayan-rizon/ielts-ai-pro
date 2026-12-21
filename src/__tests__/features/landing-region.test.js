import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectLocation, getPriceData } from '@/lib/pricingUtils';
import { resolveSignupCountry } from '@/lib/geo';

vi.mock('@/lib/geo', () => ({ resolveSignupCountry: vi.fn() }));

afterEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/');
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe('landing pricing region', () => {
  it('uses the edge country and the configured Bangladesh price, including a local free plan', async () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone: 'UTC' });
    localStorage.setItem('user_country', 'US');
    resolveSignupCountry.mockResolvedValue('BD');
    const country = await detectLocation();
    expect(country).toBe('BD');
    const settings = {
      pricing_tiers: {
        pro: { price: 10, regional: [{ country: 'BD', price: 650, currency: 'BDT' }] },
      },
    };
    expect(getPriceData('pro', 10, null, settings, country)).toMatchObject({
      price: 650,
      currency: 'BDT',
      symbol: '৳',
    });
    expect(getPriceData('free', 0, null, settings, country)).toMatchObject({
      price: 0,
      currency: 'BDT',
      symbol: '৳',
    });
  });

  it('detects Dhaka without a network lookup', async () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      timeZone: 'Asia/Dhaka',
    });
    expect(await detectLocation()).toBe('BD');
    expect(resolveSignupCountry).not.toHaveBeenCalled();
  });

  it.each([
    ['Bangladesh', 'BD'],
    ['bd', 'BD'],
    ['US', 'US'],
  ])('honors a %s country override', async (name, country) => {
    window.history.replaceState({}, '', '/?country=' + name);
    expect(await detectLocation()).toBe(country);
    expect(resolveSignupCountry).not.toHaveBeenCalled();
  });
});
