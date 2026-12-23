import { AppException } from '../../common/errors';

export const MAX_LOGIN_FAILURES = 10;
export const LOGIN_LOCK_MINUTES = 15;
const WINDOW_MS = LOGIN_LOCK_MINUTES * 60_000;
const MAX_TRACKED = 10_000;

/**
 * Slows down guessing one number's password. Kept in memory: a restart clears it,
 * which is fine for a brake that only has to make guessing impractical. Unknown
 * numbers are counted the same way, so the lock does not reveal who is registered.
 */
export class LoginLock {
  private readonly failures = new Map<
    string,
    { count: number; until: number }
  >();

  constructor(private readonly now: () => number = Date.now) {}

  assertOpen(phone: string): void {
    const f = this.current(phone);
    if (!f || f.count < MAX_LOGIN_FAILURES) return;
    const minutes = Math.max(1, Math.ceil((f.until - this.now()) / 60_000));
    throw new AppException(
      'TOO_MANY_REQUESTS',
      `Too many wrong passwords for this number. Try again in ${minutes} min, or use "Forgot password".`,
      { retryAfterSeconds: minutes * 60 },
    );
  }

  fail(phone: string): void {
    const count = (this.current(phone)?.count ?? 0) + 1;
    // Re-insert so the map stays ordered by last failure; drop the oldest when full.
    this.failures.delete(phone);
    this.failures.set(phone, { count, until: this.now() + WINDOW_MS });
    if (this.failures.size > MAX_TRACKED) {
      const oldest = this.failures.keys().next();
      if (!oldest.done) this.failures.delete(oldest.value);
    }
  }

  clear(phone: string): void {
    this.failures.delete(phone);
  }

  private current(phone: string) {
    const f = this.failures.get(phone);
    if (f && f.until <= this.now()) {
      this.failures.delete(phone);
      return undefined;
    }
    return f;
  }
}
