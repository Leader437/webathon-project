import { ValidationError, ValidationPipe } from '@nestjs/common';
import { AppException } from './errors';

function collect(
  errors: ValidationError[],
  prefix = '',
  out: Record<string, string[]> = {},
) {
  for (const e of errors) {
    const key = prefix ? `${prefix}.${e.property}` : e.property;
    if (e.constraints) out[key] = Object.values(e.constraints);
    if (e.children?.length) collect(e.children, key, out);
  }
  return out;
}

export const globalValidationPipe = () =>
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => {
      const fields = collect(errors);
      const first = Object.values(fields)[0]?.[0] ?? 'Invalid input.';
      return new AppException('VALIDATION_FAILED', first, { fields });
    },
  });

/** Parses an optional comma-separated enum list from a query string. */
export function parseEnumList<T extends string>(
  raw: string | undefined,
  allowed: readonly T[],
  field: string,
): T[] | undefined {
  if (raw === undefined || raw === '') return undefined;
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const bad = parts.filter((p) => !allowed.includes(p as T));
  if (bad.length) {
    throw new AppException(
      'VALIDATION_FAILED',
      `Unknown ${field}: ${bad.join(', ')}`,
      {
        fields: { [field]: [`must be a comma list of ${allowed.join(', ')}`] },
      },
    );
  }
  return parts as T[];
}
