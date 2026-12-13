import { useEffect, useState } from 'react'

/** Numeric input that keeps a local draft and commits on blur / Enter (one undo step per edit). */
export function NumField({
  label,
  value,
  onCommit,
  step = 1,
  min,
  max,
  suffix,
  decimals = 1,
  className = '',
}: {
  label: string
  value: number
  onCommit: (v: number) => void
  step?: number
  min?: number
  max?: number
  suffix?: string
  decimals?: number
  className?: string
}) {
  const fmt = (v: number) => String(+v.toFixed(decimals))
  const [draft, setDraft] = useState(fmt(value))
  useEffect(() => setDraft(fmt(value)), [value]) // eslint-disable-line react-hooks/exhaustive-deps

  const commit = () => {
    let v = parseFloat(draft)
    if (!isFinite(v)) return setDraft(fmt(value))
    if (min !== undefined) v = Math.max(min, v)
    if (max !== undefined) v = Math.min(max, v)
    if (Math.abs(v - value) > 1e-9) onCommit(v)
    setDraft(fmt(v))
  }

  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs text-slate-400">{label}</span>
      <span className="flex items-center rounded-lg border border-white/10 bg-ink-900/80 transition focus-within:border-primary/70 focus-within:ring-2 focus-within:ring-primary/25 hover:border-white/20">
        <input
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
          }}
          className="w-full min-w-0 bg-transparent px-2 py-1.5 text-xs outline-none"
          aria-label={label}
        />
        {suffix && <span className="pr-2 text-xs text-slate-400">{suffix}</span>}
      </span>
    </label>
  )
}
