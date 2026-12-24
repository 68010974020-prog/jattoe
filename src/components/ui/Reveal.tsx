import { locale } from '../../i18n'
import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from 'react'

/** True once the element has scrolled into view (stays true). Visible immediately if IntersectionObserver is missing. */
export function useInView<T extends Element>(options: IntersectionObserverInit = { rootMargin: '0px 0px -10% 0px', threshold: 0.1 }) {
  const ref = useRef<T | null>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || inView) return
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setInView(true)
        io.disconnect()
      }
    }, options)
    io.observe(el)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView])
  return { ref, inView }
}

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/**
 * Fades + slides its content up when it scrolls into view.
 * Disabled automatically for `prefers-reduced-motion: reduce` (see `.reveal` in index.css).
 */
export function Reveal({ as, children, className = '', delay = 0, id }: { as?: ElementType; children: ReactNode; className?: string; delay?: number; id?: string }) {
  const Tag = (as ?? 'div') as ElementType
  const { ref, inView } = useInView<HTMLElement>()
  const style = delay ? ({ '--reveal-delay': `${delay}ms` } as CSSProperties) : undefined
  return (
    <Tag ref={ref} id={id} style={style} className={`reveal ${inView ? 'is-visible' : ''} ${className}`}>
      {children}
    </Tag>
  )
}

/** Counts from 0 up to `value` once visible. Shows the final value straight away when motion is reduced. */
export function CountUp({ value, duration = 1400, format = (n: number) => Math.round(n).toLocaleString(locale()), className = '' }: { value: number; duration?: number; format?: (n: number) => string; className?: string }) {
  const { ref, inView } = useInView<HTMLSpanElement>()
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!inView) return
    if (prefersReducedMotion() || duration <= 0) {
      setN(value)
      return
    }
    let raf = 0
    const start = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration)
      setN(value * (1 - Math.pow(1 - p, 3)))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [inView, value, duration])
  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {/* Screen readers get the final number, not every frame. */}
      <span aria-hidden>{format(n)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  )
}
