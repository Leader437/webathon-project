import { HttpException } from '@nestjs/common';

export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'ALREADY_EXISTS'
  | 'INVALID_STATE'
  | 'CAPACITY_EXCEEDED'
  | 'CAPACITY_BELOW_BOOKED'
  | 'OTP_INCORRECT'
  | 'OTP_LOCKED'
  | 'TOO_MANY_REQUESTS'
  | 'INTERNAL_ERROR';

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  ALREADY_EXISTS: 409,
  INVALID_STATE: 409,
  CAPACITY_EXCEEDED: 409,
  CAPACITY_BELOW_BOOKED: 409,
  OTP_INCORRECT: 422,
  OTP_LOCKED: 423,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_ERROR: 500,
};

/** Domain error carrying the contract's error code (API_CONTRACT.md §0). */
export class AppException extends HttpException {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super({ code, message, details }, STATUS[code]);
  }
}

export const notFound = (what: string) =>
  new AppException('NOT_FOUND', `${what} not found.`);
export const forbidden = (msg = 'You are not allowed to do this.') =>
  new AppException('FORBIDDEN', msg);
export const invalidState = (msg: string) =>
  new AppException('INVALID_STATE', msg);
export const validationFailed = (field: string, msg: string) =>
  new AppException('VALIDATION_FAILED', msg, { fields: { [field]: [msg] } });
