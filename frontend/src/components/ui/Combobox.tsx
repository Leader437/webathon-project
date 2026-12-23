import { useId, useMemo, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import { Check, ChevronDown } from 'lucide-react'
import { FieldWrapper } from './Field'
import { borderFor, control } from './fieldStyles'
import { filterOptions, fold, type ComboOption } from './comboFilter'

type Value = string | number | null | undefined

export interface ComboboxProps {
  label: string
  options: ComboOption[]
  value: Value
  onChange: (value: string) => void
  onBlur?: () => void
  name?: string
  placeholder?: string
  hint?: string
  error?: string
  disabled?: boolean
  /** Shown when typing matches nothing. */
  emptyText?: string
  /** `field` = full-width form control with a visible label; `pill` = compact filter. */
  variant?: 'field' | 'pill'
  wrapperClassName?: string
  inputRef?: Ref<HTMLInputElement>
}

/**
 * Searchable dropdown: a text input with the option list directly below it.
 * Typing filters the list in real time; arrows + Enter pick, Escape closes.
 * Always resolves to one of `options` — free text is never submitted.
 */
export function Combobox({
  label,
  options,
  value,
  onChange,
  onBlur,
  name,
  placeholder = 'Type to search',
  hint,
  error,
  disabled,
  emptyText = 'No matches',
  variant = 'field',
  wrapperClassName = '',
  inputRef,
}: ComboboxProps) {
  const id = useId()
  const listId = `${id}-list`
  const listRef = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  /** null = not typing; the input shows the selected option's label. */
  const [query, setQuery] = useState<string | null>(null)
  const [active, setActive] = useState(0)

  const selected = options.find((o) => o.value === String(value ?? ''))
  const filtered = useMemo(() => filterOptions(options, query ?? ''), [options, query])
  const shown = query === null ? options : filtered

  const scrollTo = (i: number) =>
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${i}"]`)
      ?.scrollIntoView?.({ block: 'nearest' })

  const openList = () => {
    if (disabled) return
    const i = Math.max(0, selected ? options.indexOf(selected) : 0)
    setOpen(true)
    setActive(i)
    requestAnimationFrame(() => scrollTo(i))
  }

  const close = () => {
    setOpen(false)
    setQuery(null)
  }

  const pick = (o: ComboOption | undefined) => {
    if (o && o.value !== String(value ?? '')) onChange(o.value)
    close()
  }

  const move = (delta: number) => {
    if (!open) return openList()
    if (shown.length === 0) return
    const next = (active + delta + shown.length) % shown.length
    setActive(next)
    scrollTo(next)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        move(1)
        break
      case 'ArrowUp':
        e.preventDefault()
        move(-1)
        break
      case 'Home':
        if (open && query === null) {
          e.preventDefault()
          setActive(0)
          scrollTo(0)
        }
        break
      case 'End':
        if (open && query === null) {
          e.preventDefault()
          setActive(shown.length - 1)
          scrollTo(shown.length - 1)
        }
        break
      case 'Enter':
        if (open) {
          e.preventDefault() // never submit the form while choosing
          pick(shown[active])
        }
        break
      case 'Escape':
        if (open) {
          e.preventDefault()
          close()
        }
        break
      case 'Tab':
        if (open && query) pick(shown[active])
        break
    }
  }

  const onInputBlur = () => {
    if (query !== null) {
      const exact = options.find((o) => fold(o.label) === fold(query))
      if (exact) onChange(exact.value)
    }
    close()
    onBlur?.()
  }

  const pill = variant === 'pill'
  const inputClass = pill
    ? 'h-10 w-full cursor-pointer rounded-full border border-ink/10 bg-sheet pr-9 pl-4 text-sm font-semibold text-ink placeholder:text-ink focus:cursor-text focus:border-lacquer/40 focus:outline-none'
    : `${control} ${borderFor(error)} min-h-11 pr-10`
  const activeId = open && shown[active] ? `${id}-opt-${shown[active].value}` : undefined

  const box = (
    <div className={`relative ${pill ? wrapperClassName : ''}`}>
      <input
        id={id}
        ref={inputRef}
        name={name}
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        aria-label={pill ? label : undefined}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        aria-invalid={error ? true : undefined}
        aria-describedby={!pill && (error || hint) ? `${id}-msg` : undefined}
        disabled={disabled}
        placeholder={selected ? selected.label : placeholder}
        value={query ?? selected?.label ?? ''}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
          setActive(0)
          if (listRef.current) listRef.current.scrollTop = 0
        }}
        onFocus={(e) => {
          e.target.select()
          openList()
        }}
        onClick={() => !open && openList()}
        onBlur={onInputBlur}
        onKeyDown={onKeyDown}
        className={inputClass}
      />
      <ChevronDown
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 right-3 size-[18px] -translate-y-1/2 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
      />
      {open && (
        <ul
          id={listId}
          ref={listRef}
          role="listbox"
          aria-label={label}
          className={`absolute top-full left-0 z-40 mt-1.5 max-h-64 overflow-y-auto overscroll-contain rounded-[var(--radius-control)] border border-dust bg-sheet py-1 shadow-[0_12px_32px_-12px_color-mix(in_srgb,var(--color-ink)_35%,transparent)] ${pill ? 'min-w-full w-max max-w-[18rem]' : 'w-full'}`}
        >
          {shown.length === 0 ? (
            <li className="px-3 py-2.5 text-sm text-muted" role="presentation">
              {emptyText}
            </li>
          ) : (
            shown.map((o, i) => {
              const isSel = o.value === String(value ?? '')
              return (
                <li
                  key={o.value}
                  id={`${id}-opt-${o.value}`}
                  data-index={i}
                  role="option"
                  aria-selected={isSel}
                  // mousedown, not click: keeps focus in the input so blur doesn't close first
                  onMouseDown={(e) => {
                    e.preventDefault()
                    pick(o)
                  }}
                  onMouseMove={() => i !== active && setActive(i)}
                  className={`flex cursor-pointer items-center gap-2 px-3 py-2 text-[15px] ${i === active ? 'bg-ink/[0.06]' : ''} ${isSel ? 'font-semibold' : ''}`}
                >
                  <Check
                    aria-hidden="true"
                    className={`size-4 shrink-0 text-cobalt ${isSel ? '' : 'invisible'}`}
                  />
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {o.hint && <span className="shrink-0 text-xs text-muted">{o.hint}</span>}
                </li>
              )
            })
          )}
        </ul>
      )}
    </div>
  )

  if (pill) return box
  return (
    <FieldWrapper id={id} label={label} hint={hint} error={error} className={wrapperClassName}>
      {box}
    </FieldWrapper>
  )
}

/** Combobox bound to a react-hook-form field (replaces `{...register(name)}` on a select). */
export function FormCombobox<
  T extends FieldValues,
  N extends FieldPath<T> = FieldPath<T>,
  TOut = T,
>({
  control: formControl,
  name,
  onValueChange,
  ...rest
}: {
  control: Control<T, unknown, TOut>
  name: N
  /** Runs after the form value changes (for dependent fields). */
  onValueChange?: (value: string) => void
} & Omit<ComboboxProps, 'value' | 'onChange' | 'onBlur' | 'name' | 'inputRef'>) {
  const { field } = useController<T, N, TOut>({ control: formControl, name })
  return (
    <Combobox
      {...rest}
      name={field.name}
      value={field.value as Value}
      onChange={(v) => {
        field.onChange(v)
        onValueChange?.(v)
      }}
      onBlur={field.onBlur}
      inputRef={field.ref}
    />
  )
}
