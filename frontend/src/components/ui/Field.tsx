import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { AlertCircle } from 'lucide-react'

const control =
  'w-full rounded-[var(--radius-control)] border bg-sheet px-3 text-base text-ink placeholder:text-muted/70 transition-colors focus:outline-2 focus:outline-cobalt focus:outline-offset-0 disabled:bg-limewash'

function borderFor(error?: string) {
  return error ? 'border-chili' : 'border-dust hover:border-ink/40'
}

interface WrapperProps {
  id: string
  label: string
  hint?: string
  error?: string
  children: ReactNode
  className?: string
}

function FieldWrapper({ id, label, hint, error, children, className = '' }: WrapperProps) {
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
          className={`${control} ${borderFor(error)} min-h-11 ${prefix ? 'pl-12' : ''} ${suffix ? 'pr-12' : ''}`}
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

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  hint?: string
  error?: string
  ref?: Ref<HTMLSelectElement>
  wrapperClassName?: string
  children: ReactNode
}

export function SelectField({
  label,
  hint,
  error,
  wrapperClassName,
  ref,
  children,
  ...rest
}: SelectFieldProps) {
  const id = useId()
  return (
    <FieldWrapper id={id} label={label} hint={hint} error={error} className={wrapperClassName}>
      <select
        id={id}
        ref={ref}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-msg` : undefined}
        className={`${control} ${borderFor(error)} min-h-11 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%235B6B65%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:18px] bg-[right_0.75rem_center] bg-no-repeat pr-10`}
        {...rest}
      >
        {children}
      </select>
    </FieldWrapper>
  )
}
