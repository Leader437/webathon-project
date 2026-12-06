import {
  addDays,
  lastMonthsKarachi,
  toDateString,
  fromDateString,
} from './dates';
import { haversineKm, routeDistanceKm } from './geo';
import { otpCode, referenceCode, safeEqual, trackingToken } from './codes';
import { normalizePhone } from './phone';
import { maskReg } from '../mappers';
import { sniffImage } from '../../modules/delivery/delivery.service';

describe('phone', () => {
  it('normalises local and international formats', () => {
    expect(normalizePhone('03001234567')).toBe('+923001234567');
    expect(normalizePhone('+92 300-1234567')).toBe('+923001234567');
  });
  it('rejects non-mobile numbers', () => {
    expect(() => normalizePhone('0421234567')).toThrow();
    expect(() => normalizePhone('+923001234')).toThrow();
  });
});

describe('geo', () => {
  const lahore = { latitude: 31.5204, longitude: 74.3587 };
  const karachi = { latitude: 24.8607, longitude: 67.0011 };
  it('haversine Lahore→Karachi is ~1030 km', () => {
    expect(haversineKm(lahore, karachi)).toBeGreaterThan(1000);
    expect(haversineKm(lahore, karachi)).toBeLessThan(1060);
  });
  it('route distance applies the road factor and rounds', () => {
    const km = routeDistanceKm([lahore, karachi], 1.2);
    expect(Number.isInteger(km)).toBe(true);
    expect(km).toBe(Math.round(haversineKm(lahore, karachi) * 1.2));
    expect(routeDistanceKm([lahore], 1.2)).toBe(0);
  });
});

describe('codes', () => {
  it('reference codes use an unambiguous alphabet', () => {
    for (let i = 0; i < 200; i++)
      expect(referenceCode()).toMatch(/^WL-[2-9A-HJ-NP-Z]{6}$/);
  });
  it('OTP is always 6 digits', () => {
    for (let i = 0; i < 200; i++) expect(otpCode()).toMatch(/^\d{6}$/);
  });
  it('tracking token is 43 url-safe chars', () => {
    expect(trackingToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
  it('safeEqual compares exactly, including different lengths', () => {
    expect(safeEqual('123456', '123456')).toBe(true);
    expect(safeEqual('123456', '123457')).toBe(false);
    expect(safeEqual('12345', '123456')).toBe(false);
  });
});

describe('dates', () => {
  it('adds days across month ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('round-trips date strings', () => {
    expect(toDateString(fromDateString('2026-12-06'))).toBe('2026-12-06');
  });
  it('last 6 months end with the current month, oldest first', () => {
    const m = lastMonthsKarachi(6);
    expect(m).toHaveLength(6);
    expect([...m].sort()).toEqual(m);
  });
});

describe('maskReg', () => {
  it('hides the middle of a registration number', () => {
    expect(maskReg('LES-1234')).toBe('LES-••34');
    expect(maskReg('AB1')).toBe('••');
  });
});

describe('sniffImage', () => {
  it('detects real JPEG/PNG/WebP signatures and rejects others', () => {
    expect(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe(
      'image/jpeg',
    );
    expect(sniffImage(Buffer.from('89504e470d0a1a0a00', 'hex'))).toBe(
      'image/png',
    );
    expect(sniffImage(Buffer.from('RIFF0000WEBPVP8 ', 'ascii'))).toBe(
      'image/webp',
    );
    expect(sniffImage(Buffer.from('<svg></svg>'))).toBeNull();
    expect(sniffImage(Buffer.alloc(0))).toBeNull();
  });
});
