import { useId, useMemo, useState, type ReactNode } from 'react'
import { useElementWidth } from './hooks'
import { PALETTE } from './palette'

/** Rounds up to 1 / 2 / 2.5 / 5 × 10^k so gridlines land on readable numbers. */
function niceMax(v: number) {
  if (v <= 0) return 1
  const exp = Math.pow(10, Math.floor(Math.log10(v)))
  const f = v / exp
  const step = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10
  return step * exp
}

/** Smooth line through points without overshooting (horizontal-tangent cubic segments). */
function smoothPath(pts: [number, number][]) {
  if (pts.length === 0) return ''
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    const mx = (x0 + x1) / 2
    d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`
  }
  return d
}

interface AreaTrendProps {
  data: { label: string; value: number }[]
  formatValue: (n: number) => string
  formatLabel?: (label: string) => string
  color?: string
  height?: number
  ariaLabel: string
}

/** Area chart with gridlines, axis labels and a hover readout. Draws at the container's pixel width. */
export function AreaTrend({
  data,
  formatValue,
  formatLabel = (l) => l,
  color = PALETTE[0],
  height = 240,
  ariaLabel,
}: AreaTrendProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const gid = useId().replace(/:/g, '')
  const pad = { l: 68, r: 16, t: 14, b: 28 }
  const innerW = Math.max(0, width - pad.l - pad.r)
  const innerH = height - pad.t - pad.b
  const max = niceMax(Math.max(...data.map((d) => d.value), 0))
  const step = data.length > 1 ? innerW / (data.length - 1) : 0

  const pts = useMemo(
    () =>
      data.map(
        (d, i) => [pad.l + i * step, pad.t + innerH * (1 - d.value / max)] as [number, number],
      ),
    [data, step, innerH, max, pad.l, pad.t],
  )
  const line = smoothPath(pts)
  const area = pts.length
    ? `${line} L${pts[pts.length - 1][0]},${pad.t + innerH} L${pts[0][0]},${pad.t + innerH} Z`
    : ''
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(innerW / 72))))
  const total = data.reduce((a, d) => a + d.value, 0)

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`${ariaLabel}. Total ${formatValue(total)}.`}
          onPointerLeave={() => setHover(null)}
          onPointerMove={(e) => {
            const x = e.clientX - e.currentTarget.getBoundingClientRect().left - pad.l
            const i = step ? Math.round(x / step) : 0
            setHover(Math.min(data.length - 1, Math.max(0, i)))
          }}
        >
          <defs>
            <linearGradient id={`g${gid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const y = pad.t + innerH * (1 - f)
            return (
              <g key={f}>
                <line
                  x1={pad.l}
                  x2={width - pad.r}
                  y1={y}
                  y2={y}
                  stroke="var(--color-ink)"
                  strokeOpacity={f === 0 ? 0.14 : 0.06}
                  strokeDasharray={f === 0 ? undefined : '3 5'}
                />
                <text
                  x={pad.l - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-muted"
                  style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatValue(max * f)}
                </text>
              </g>
            )
          })}
          {data.map((d, i) =>
            (i % labelEvery === 0 && data.length - 1 - i >= labelEvery * 0.6) ||
            i === data.length - 1 ? (
              <text
                key={d.label}
                x={pad.l + i * step}
                y={height - 8}
                textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}
                className="fill-muted"
                style={{ fontSize: 11 }}
              >
                {formatLabel(d.label)}
              </text>
            ) : null,
          )}
          <path d={area} fill={`url(#g${gid})`} style={{ transition: 'd 0.5s ease' }} />
          <path
            d={line}
            fill="none"
            stroke={color}
            strokeWidth={2.5}
            strokeLinecap="round"
            style={{ transition: 'd 0.5s ease' }}
          />
          {hover !== null && pts[hover] && (
            <g pointerEvents="none">
              <line
                x1={pts[hover][0]}
                x2={pts[hover][0]}
                y1={pad.t}
                y2={pad.t + innerH}
                stroke="var(--color-ink)"
                strokeOpacity={0.18}
              />
              <circle
                cx={pts[hover][0]}
                cy={pts[hover][1]}
                r={5.5}
                fill="#fff"
                stroke={color}
                strokeWidth={2.5}
              />
            </g>
          )}
        </svg>
      )}
      {hover !== null && pts[hover] && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl bg-night px-3 py-2 text-xs whitespace-nowrap text-white shadow-[var(--shadow-float)]"
          style={{
            left: Math.min(Math.max(pts[hover][0], 70), width - 70),
            top: pts[hover][1] - 12,
          }}
        >
          <p className="text-white/60">{formatLabel(data[hover].label)}</p>
          <p className="adm-num mt-0.5 text-sm text-amber-soft">{formatValue(data[hover].value)}</p>
        </div>
      )}
    </div>
  )
}

/** Tiny trend line for hero cards. */
export function Sparkline({
  values,
  color = 'var(--color-amber-soft)',
  height = 44,
}: {
  values: number[]
  color?: string
  height?: number
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const max = Math.max(...values, 1)
  const step = values.length > 1 ? width / (values.length - 1) : 0
  const pts = values.map((v, i) => [i * step, 3 + (height - 6) * (1 - v / max)] as [number, number])
  const d = smoothPath(pts)
  return (
    <div ref={ref} className="w-full" style={{ height }} aria-hidden="true">
      {width > 0 && (
        <svg width={width} height={height}>
          <path d={`${d} L${width},${height} L0,${height} Z`} fill={color} fillOpacity={0.12} />
          <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
        </svg>
      )}
    </div>
  )
}

interface Slice {
  key: string
  label: string
  value: number
  color: string
}

/** Donut with a centre total and a legend; hovering either highlights the slice. */
export function Donut({
  slices,
  centerLabel,
  formatValue = (n) => String(n),
  onSelect,
}: {
  slices: Slice[]
  centerLabel: string
  formatValue?: (n: number) => string
  onSelect?: (key: string) => void
}) {
  const [active, setActive] = useState<string | null>(null)
  const total = slices.reduce((a, s) => a + s.value, 0)
  const r = 62
  const c = 2 * Math.PI * r
  const gap = slices.filter((s) => s.value > 0).length > 1 ? 3 : 0
  const lengths = slices.map((s) => (total ? (s.value / total) * c : 0))
  const offsets = lengths.map((_, i) => lengths.slice(0, i).reduce((a, b) => a + b, 0))
  const shown = slices.find((s) => s.key === active)

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative shrink-0">
        <svg width={164} height={164} viewBox="0 0 164 164" role="img" aria-label={centerLabel}>
          <circle
            cx={82}
            cy={82}
            r={r}
            fill="none"
            stroke="var(--color-ink)"
            strokeOpacity={0.06}
            strokeWidth={18}
          />
          {total > 0 &&
            slices.map((s, i) => (
              <circle
                key={s.key}
                cx={82}
                cy={82}
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={active === s.key ? 22 : 18}
                strokeDasharray={`${Math.max(0, lengths[i] - gap)} ${c}`}
                strokeDashoffset={-offsets[i]}
                transform="rotate(-90 82 82)"
                opacity={active && active !== s.key ? 0.35 : 1}
                style={{
                  transition: 'opacity .2s, stroke-width .2s',
                  cursor: onSelect ? 'pointer' : undefined,
                }}
                onPointerEnter={() => setActive(s.key)}
                onPointerLeave={() => setActive(null)}
                onClick={() => onSelect?.(s.key)}
              />
            ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="adm-num text-2xl text-ink">
            {formatValue(shown ? shown.value : total)}
          </span>
          <span className="mt-1 max-w-24 truncate text-[11px] text-muted">
            {shown ? shown.label : centerLabel}
          </span>
        </div>
      </div>
      <ul className="flex w-full min-w-0 flex-col gap-1">
        {slices.map((s) => (
          <li key={s.key}>
            <button
              type="button"
              disabled={!onSelect}
              onPointerEnter={() => setActive(s.key)}
              onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(s.key)}
              onBlur={() => setActive(null)}
              onClick={() => onSelect?.(s.key)}
              className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition-colors enabled:hover:bg-ink/[0.04] disabled:cursor-default ${active === s.key ? 'bg-ink/[0.04]' : ''}`}
            >
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
              <span className="min-w-0 flex-1 truncate text-ink/80">{s.label}</span>
              <span className="figures text-ink">{formatValue(s.value)}</span>
              <span className="figures w-10 text-right text-xs text-muted">
                {total ? Math.round((s.value / total) * 100) : 0}%
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** One horizontal bar split into segments (e.g. shipments by status) with a clickable legend. */
export function StackedBar({
  segments,
  onSelect,
}: {
  segments: Slice[]
  onSelect?: (key: string) => void
}) {
  const [active, setActive] = useState<string | null>(null)
  const total = segments.reduce((a, s) => a + s.value, 0)
  return (
    <div className="flex flex-col gap-4">
      <div
        className="flex h-4 w-full overflow-hidden rounded-full bg-ink/[0.06]"
        role="img"
        aria-label={segments.map((s) => `${s.label} ${s.value}`).join(', ')}
      >
        {total > 0 &&
          segments
            .filter((s) => s.value > 0)
            .map((s) => (
              <div
                key={s.key}
                className="h-full border-r-2 border-sheet transition-opacity duration-200 last:border-r-0"
                style={{
                  width: `${(s.value / total) * 100}%`,
                  background: s.color,
                  opacity: active && active !== s.key ? 0.3 : 1,
                }}
              />
            ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
        {segments.map((s) => (
          <li key={s.key}>
            <button
              type="button"
              disabled={!onSelect}
              onPointerEnter={() => setActive(s.key)}
              onPointerLeave={() => setActive(null)}
              onClick={() => onSelect?.(s.key)}
              className="flex w-full flex-col items-start rounded-lg px-2 py-1.5 text-left transition-colors enabled:hover:bg-ink/[0.04]"
            >
              <span className="flex items-center gap-1.5 text-xs text-muted">
                <span className="size-2 rounded-full" style={{ background: s.color }} />
                {s.label}
              </span>
              <span className="adm-num mt-1 text-lg text-ink">{s.value}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Ranked rows with proportional bars (top routes, top carriers, fleet mix). */
export function BarList({
  rows,
  color = PALETTE[0],
  empty,
}: {
  rows: { key: string; label: ReactNode; value: number; display: string; sub?: string }[]
  color?: string
  empty: string
}) {
  const max = Math.max(...rows.map((r) => r.value), 1)
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted">{empty}</p>
  return (
    <ol className="flex flex-col gap-3">
      {rows.map((r, i) => (
        <li key={r.key} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="figures w-4 shrink-0 text-xs text-muted">{i + 1}</span>
              <span className="min-w-0 truncate font-semibold text-ink">{r.label}</span>
            </span>
            <span className="figures shrink-0 text-ink">{r.display}</span>
          </div>
          <div className="ml-6 h-1.5 overflow-hidden rounded-full bg-ink/[0.06]">
            <div
              className="h-full rounded-full transition-[width] duration-700 ease-out"
              style={{
                width: `${(r.value / max) * 100}%`,
                background: color,
                opacity: 1 - i * 0.12,
              }}
            />
          </div>
          {r.sub && <p className="ml-6 text-xs text-muted">{r.sub}</p>}
        </li>
      ))}
    </ol>
  )
}
