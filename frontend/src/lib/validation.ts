import { z } from 'zod'
import { normalizePkPhone } from './format'
import { ApiError } from './http'
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'

/** Pakistani mobile, normalised to +923XXXXXXXXX (matches API_CONTRACT). */
export const pkPhone = z
  .string()
  .trim()
  .min(1, 'Enter a mobile number')
  .transform((v, ctx) => {
    const normalized = normalizePkPhone(v)
    if (!normalized) {
      ctx.addIssue({
        code: 'custom',
        message: 'Enter a Pakistani mobile number, like 0300 1234567',
      })
      return z.NEVER
    }
    return normalized
  })

export const password = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Use 72 characters or fewer')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/\d/, 'Include at least one number')

export const text = (label: string, min = 2, max = 200) =>
  z
    .string()
    .trim()
    .min(min, `${label} needs at least ${min} characters`)
    .max(max, `${label} must be ${max} characters or fewer`)

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer`)
    .optional()
    .transform((v) => (v ? v : undefined))

/** Map a VALIDATION_FAILED response onto form fields. Returns true when field errors were applied. */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
): boolean {
  if (!(error instanceof ApiError)) return false
  const entries = Object.entries(error.fieldErrors)
  for (const [field, messages] of entries) {
    setError(field as Path<T>, { type: 'server', message: messages[0] })
  }
  return entries.length > 0
}

/** Today's date in Asia/Karachi as YYYY-MM-DD. */
export function todayPk(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date())
}
