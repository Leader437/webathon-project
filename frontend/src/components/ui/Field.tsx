import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type TextareaHTMLAttributes,
} from 'react'
import { AlertCircle } from 'lucide-react'
import { borderFor, control } from './fieldStyles'

export interface WrapperProps {
  id: string
  label: string
  hint?: string
  error?: string
  children: ReactNode
  className?: string
}

export function FieldWrapper({ id, label, hint, error, children, className = '' }: WrapperProps) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-msg`} className="flex items-start gap-1.5 text-sm text-chili" role="alert">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-msg`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  hint?: string
  error?: string
  prefix?: string
  suffix?: string
  ref?: Ref<HTMLInputElement>
  wrapperClassName?: string
}

export function TextField({
  label,
  hint,
  error,
  prefix,
  suffix,
  wrapperClassName,
  ref,
  ...rest
}: TextFieldProps) {
  const id = useId()
  const describedBy = error || hint ? `${id}-msg` : undefined
  return (
    <FieldWrapper id={id} label={label} hint={hint} error={error} className={wrapperClassName}>
      <div className="relative flex items-center">
        {prefix && (
          <span
            className="pointer-events-none absolute left-3 text-muted figures"
            aria-hidden="true"
          >
            {prefix}
          </span>
        )}
        <input
          id={id}
          ref={ref}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`${control} ${borderFor(error)} min-h-11 read-only:bg-limewash/60 ${prefix ? 'pl-12' : ''} ${suffix ? 'pr-12' : ''}`}
          {...rest}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3 text-muted" aria-hidden="true">
            {suffix}
          </span>
        )}
      </div>
    </FieldWrapper>
  )
}

interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  hint?: string
  error?: string
  ref?: Ref<HTMLTextAreaElement>
  wrapperClassName?: string
}

export function TextAreaField({
  label,
  hint,
  error,
  wrapperClassName,
  ref,
  ...rest
}: TextAreaFieldProps) {
  const id = useId()
  return (
    <FieldWrapper id={id} label={label} hint={hint} error={error} className={wrapperClassName}>
      <textarea
        id={id}
        ref={ref}
        rows={3}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-msg` : undefined}
        className={`${control} ${borderFor(error)} py-2.5`}
        {...rest}
      />
    </FieldWrapper>
  )
}
