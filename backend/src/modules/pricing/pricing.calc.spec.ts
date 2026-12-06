import {
  commission,
  fullTruckEstimatePaisa,
  fullTruckTypeFor,
  quote,
  suggestRate,
} from './pricing.calc';

describe('pricing formulas', () => {
  it('picks the smallest truck whose payload fits the weight', () => {
    expect(fullTruckTypeFor(1)).toBe('SHEHZORE');
    expect(fullTruckTypeFor(1500)).toBe('SHEHZORE');
    expect(fullTruckTypeFor(1501)).toBe('MAZDA');
    expect(fullTruckTypeFor(10000)).toBe('SIX_WHEELER');
    expect(fullTruckTypeFor(18001)).toBe('TRAILER_22_WHEELER');
    expect(fullTruckTypeFor(99999)).toBe('TRAILER_22_WHEELER');
  });

  it('full-truck estimate = km × per-km PKR, in paisa', () => {
    expect(fullTruckEstimatePaisa(100, 'MAZDA')).toBe(100 * 110 * 100);
  });

  it('quote computes freight and saving (never negative)', () => {
    const q = quote({ distanceKm: 1000, weightKg: 800, ratePerKgPaisa: 900 });
    expect(q.freightPaisa).toBe(720000);
    expect(q.fullTruckType).toBe('SHEHZORE');
    expect(q.fullTruckEstimatePaisa).toBe(1000 * 70 * 100);
    expect(q.savingPaisa).toBe(7000000 - 720000);

    const expensive = quote({
      distanceKm: 10,
      weightKg: 1000,
      ratePerKgPaisa: 100000,
    });
    expect(expensive.savingPaisa).toBe(0);
  });

  it('suggested rate follows the formula, rounded to 50 paisa, with ±20 % band', () => {
    // 1000 km × 160 PKR / 10000 kg × 0.6 = 9.6 PKR/kg = 960 paisa → 950
    const s = suggestRate(1000, 'SIX_WHEELER');
    expect(s.suggestedRatePerKgPaisa).toBe(950);
    expect(s.minPaisa).toBe(760);
    expect(s.maxPaisa).toBe(1140);
    expect(s.distanceKm).toBe(1000);
  });

  it('suggested rate is clamped to the allowed trip rate range', () => {
    expect(suggestRate(5, 'TRAILER_22_WHEELER').suggestedRatePerKgPaisa).toBe(
      100,
    );
    expect(suggestRate(5, 'TRAILER_22_WHEELER').minPaisa).toBe(100);
  });

  it('commission is 5 % rounded and payout is the rest', () => {
    expect(commission(720000, 500)).toEqual({
      commissionPaisa: 36000,
      carrierPayoutPaisa: 684000,
    });
    expect(commission(333, 500)).toEqual({
      commissionPaisa: 17,
      carrierPayoutPaisa: 316,
    });
  });
});
