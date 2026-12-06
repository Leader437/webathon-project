/** Accepts 03XXXXXXXXX or +923XXXXXXXXX; returns +923XXXXXXXXX. */
export const PHONE_REGEX = /^(?:\+92|0)3\d{9}$/;

export function normalizePhone(input: string): string {
  const s = input.replace(/[\s-]/g, '');
  if (!PHONE_REGEX.test(s)) throw new Error('Invalid phone');
  return s.startsWith('+92') ? s : `+92${s.slice(1)}`;
}
