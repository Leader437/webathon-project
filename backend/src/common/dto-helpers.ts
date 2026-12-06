import { Transform } from 'class-transformer';

/** Trims strings; leaves other values untouched. */
export const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

/** Empty string → undefined (optional fields from forms). */
export const EmptyToUndefined = () =>
  Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const v = value.trim();
    return v === '' ? undefined : v;
  });

/** Phone in 03XXXXXXXXX / +923XXXXXXXXX (spaces and dashes ignored). */
export const PHONE_PATTERN = /^(?:\+92|0)3\d{9}$/;
export const StripPhone = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/[\s-]/g, '') : value,
  );

/** For PATCH bodies: empty string → null (clears the field); undefined leaves it unchanged. */
export const EmptyToNull = () =>
  Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const v = value.trim();
    return v === '' ? null : v;
  });
