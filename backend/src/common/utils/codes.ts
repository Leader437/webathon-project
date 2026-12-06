import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

const REF_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/O/1/I

/** "WL-" + 6 unambiguous characters. */
export function referenceCode(): string {
  let s = '';
  for (let i = 0; i < 6; i++) s += REF_ALPHABET[randomInt(REF_ALPHABET.length)];
  return `WL-${s}`;
}

/** 6-digit delivery OTP. */
export const otpCode = (): string =>
  randomInt(0, 1_000_000).toString().padStart(6, '0');

/** base64url of 32 random bytes (43 chars). */
export const trackingToken = (): string =>
  randomBytes(32).toString('base64url');

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
