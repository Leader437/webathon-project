import { AppException } from '../../common/errors';
import {
  LOGIN_LOCK_MINUTES,
  LoginLock,
  MAX_LOGIN_FAILURES,
} from './login-lock';

describe('LoginLock', () => {
  const phone = '+923001234567';

  it('locks one number after the limit and leaves others alone', () => {
    const lock = new LoginLock();
    for (let i = 0; i < MAX_LOGIN_FAILURES - 1; i++) lock.fail(phone);
    expect(() => lock.assertOpen(phone)).not.toThrow();
    lock.fail(phone);
    expect(() => lock.assertOpen(phone)).toThrow(AppException);
    expect(() => lock.assertOpen('+923007654321')).not.toThrow();
  });

  it('opens again after the window, and at once after a success', () => {
    let now = 0;
    const lock = new LoginLock(() => now);
    for (let i = 0; i < MAX_LOGIN_FAILURES; i++) lock.fail(phone);
    now = LOGIN_LOCK_MINUTES * 60_000;
    expect(() => lock.assertOpen(phone)).not.toThrow();

    for (let i = 0; i < MAX_LOGIN_FAILURES; i++) lock.fail(phone);
    expect(() => lock.assertOpen(phone)).toThrow(AppException);
    lock.clear(phone);
    expect(() => lock.assertOpen(phone)).not.toThrow();
  });
});
