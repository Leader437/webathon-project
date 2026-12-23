import { useId, useState } from 'react'
import { Star } from 'lucide-react'

const WORD = ['', 'Bad', 'Poor', 'Okay', 'Good', 'Excellent']

/** 1–5 stars as real radio buttons, so arrow keys and screen readers work. */
export function StarInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (n: number) => void
}) {
  const name = useId()
  const [hover, setHover] = useState(0)
  const shown = hover || value
  return (
    <fieldset onMouseLeave={() => setHover(0)}>
      <legend className="mb-1 text-sm font-semibold">{label}</legend>
      <div className="flex items-center">
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            onMouseEnter={() => setHover(n)}
            className="grid size-11 cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-cobalt"
          >
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              className="sr-only"
              aria-label={`${n} out of 5, ${WORD[n]}`}
            />
            <Star
              aria-hidden="true"
              className={`size-7 transition-colors ${n <= shown ? 'fill-marigold text-[#b98f45]' : 'text-[#b9ad95]'}`}
            />
          </label>
        ))}
        <span className="ml-2 text-sm font-semibold text-muted" aria-hidden="true">
          {WORD[shown]}
        </span>
      </div>
    </fieldset>
  )
}
