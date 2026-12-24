import { tr } from '../../i18n'
import { flushSync } from 'react-dom'
import { Moon, Sun } from 'lucide-react'
import { getTheme, setTheme, useSiteTheme, type Theme } from '../../lib/theme'

/**
 * Day / night switch. The new theme spreads out as a circle from the button, and the 3D room
 * follows: day = sunlit room, night = desk lamp and screen glow.
 */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const theme = useSiteTheme()

  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next: Theme = getTheme() === 'dark' ? 'light' : 'dark'
    const change = () => flushSync(() => setTheme(next))
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
    if (!doc.startViewTransition || reduce) return change()
    const r = e.currentTarget.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height / 2
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const s = document.documentElement.style
    s.setProperty('--vt-x', `${x}px`)
    s.setProperty('--vt-y', `${y}px`)
    s.setProperty('--vt-r', `${radius}px`)
    doc.startViewTransition(change)
  }

  const label = theme === 'dark' ? tr('เปลี่ยนเป็นโหมดกลางวัน') : tr('เปลี่ยนเป็นโหมดกลางคืน')
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-ink-900 text-slate-200 transition hover:border-primary/60 hover:text-primary-light active:scale-90 ${className}`}
    >
      <Sun className="theme-icon absolute h-[18px] w-[18px]" data-hidden={theme === 'dark'} aria-hidden />
      <Moon className="theme-icon absolute h-[18px] w-[18px]" data-hidden={theme === 'light'} aria-hidden />
    </button>
  )
}
