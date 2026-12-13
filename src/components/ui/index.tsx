import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  Armchair, Box, CircleAlert, Cpu, Headphones, Info, Keyboard, LampDesk, LoaderCircle, Mic, Monitor, Mouse,
  Speaker, Sprout, Square, X, CircleCheck, Sofa, Gamepad2, BedDouble } from 'lucide-react'
import type { Category } from '../../types'
import { useToast } from '../../store/toastStore'
import { useThumbs } from '../../store/thumbStore'
import { lazadaUrl, shopKeyword, shopeeUrl } from '../../lib/shop'
import { trackEvent } from '../../lib/analytics'

/** The JatToe desk mark: the desk's two front faces form the letters J and T. */
export function LogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" stroke="#f26a1b" strokeWidth={3.6} strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      <path d="M22 4 L40 10.5 L40 24.5 L22 18 Z" />
      <path d="M31 21.5 L31 27 M27.5 26 L34.5 28.6" />
      <path d="M4 27 L26 18 L60 31 L38 40 Z" />
      <path d="M4 27 L4 33 L38 46 L38 40 M38 46 L60 37 L60 31" />
      <path d="M28 42.2 L28 55 L25 59 L19 59 L15 56 L15 51" />
      <path d="M49 41.5 L49 60" />
    </svg>
  )
}

export function Logo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label="JatToe หน้าแรก">
      <LogoMark className={size === 'sm' ? 'h-8 w-8' : 'h-10 w-10'} />
      <span className="font-logo text-[1.45rem] leading-none tracking-tight text-white">
        JatT
        <span className="relative inline-block">
          o
          <span className="absolute right-[-0.04em] top-1/2 h-[0.2em] w-[0.2em] -translate-y-1/2 bg-[#f26a1b]" aria-hidden />
        </span>
        e
      </span>
    </Link>
  )
}

const ICONS: Record<Category, typeof Monitor> = {
  desk: LampDesk,
  monitor: Monitor,
  keyboard: Keyboard,
  mouse: Mouse,
  mousepad: Square,
  pccase: Cpu,
  speaker: Speaker,
  microphone: Mic,
  headphone: Headphones,
  chair: Armchair,
  decoration: Sprout,
  accessory: Gamepad2,
  furniture: BedDouble,
  room: Sofa,
}

export function CategoryIcon({ category, className = 'h-4 w-4' }: { category: Category; className?: string }) {
  const Icon = ICONS[category] ?? Box
  return <Icon className={className} />
}

/** Product thumbnail: uploaded image, else the rendered 3D thumbnail, else a gradient + icon placeholder. */
export function ItemThumb({ category, color, image, thumb, className = 'h-32', iconClass = 'h-10 w-10' }: { category: Category; color: string; image?: string; thumb?: string; className?: string; iconClass?: string }) {
  const rendered = useThumbs((s) => (thumb ? s.map[thumb] : undefined))
  if (image)
    return (
      <div className={`${className} overflow-hidden rounded-xl bg-ink-900`}>
        <img src={image} alt="" className="h-full w-full object-cover" />
      </div>
    )
  return (
    <div
      className={`${className} relative grid place-items-center overflow-hidden rounded-xl`}
      style={{ background: `radial-gradient(circle at 50% 35%, ${color}40, transparent 65%), radial-gradient(circle at 80% 90%, rgba(242,106,27,.12), transparent 55%), linear-gradient(135deg, #1f1f1f, #161616)` }}
    >
      <div className="absolute inset-0 opacity-25 [background-image:linear-gradient(rgba(255,255,255,.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.06)_1px,transparent_1px)] [background-size:16px_16px]" />
      <div className="absolute inset-x-[15%] bottom-[10%] h-[12%] rounded-[50%] bg-black/40 blur-md" />
      {rendered ? (
        <img src={rendered} alt="" className="relative h-full w-full object-contain p-1 drop-shadow-[0_8px_16px_rgba(0,0,0,.45)] animate-fade-up" />
      ) : (
        <CategoryIcon category={category} className={`relative ${iconClass} text-white/70 drop-shadow ${thumb ? 'animate-pulse' : ''}`} />
      )}
    </div>
  )
}

export function Spinner({ label = 'กำลังโหลด...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-slate-400" role="status">
      <LoaderCircle className="h-5 w-5 animate-spin text-primary" /> {label}
    </div>
  )
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/5 text-slate-400">{icon ?? <Box className="h-6 w-6" />}</div>
      <h3 className="text-lg font-semibold">{title}</h3>
      {text && <p className="max-w-md text-sm text-slate-400">{text}</p>}
      {action}
    </div>
  )
}

export function ErrorBox({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200" role="alert">
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">{text}</div>
      {onRetry && (
        <button className="-my-1 min-h-8 shrink-0 text-red-100 underline" onClick={onRetry}>
          ลองใหม่
        </button>
      )}
    </div>
  )
}

export function DemoNotice({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/[0.07] px-3.5 py-2.5 text-xs leading-relaxed text-amber-100/90 ${className}`}>
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
      <div>{children}</div>
    </div>
  )
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const panel = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const el = panel.current
    // Focus the first field inside the dialog (or the dialog itself).
    const first = el?.querySelector<HTMLElement>('[autofocus]') ?? el?.querySelector<HTMLElement>(FOCUSABLE)
    ;(first ?? el)?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeRef.current()
        return
      }
      if (e.key !== 'Tab' || !el) return
      const items = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => n.offsetParent !== null)
      if (!items.length) {
        e.preventDefault()
        return
      }
      const firstItem = items[0]
      const lastItem = items[items.length - 1]
      if (e.shiftKey && (document.activeElement === firstItem || document.activeElement === el)) {
        e.preventDefault()
        lastItem.focus()
      } else if (!e.shiftKey && document.activeElement === lastItem) {
        e.preventDefault()
        firstItem.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      // Give focus back to whatever opened the dialog.
      if (previous && document.contains(previous)) previous.focus()
    }
  }, [open])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/70 p-4 animate-fade-up" onMouseDown={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`card w-full ${wide ? 'max-w-2xl' : 'max-w-md'} max-h-[90vh] overflow-y-auto border-white/15 bg-ink-850 p-6 shadow-2xl outline-none`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
          <button className="btn-icon" onClick={onClose} aria-label="ปิด">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
        {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  )
}

export function Toaster() {
  const toasts = useToast((s) => s.toasts)
  const dismiss = useToast((s) => s.dismiss)
  return (
    <div className="toaster pointer-events-none fixed left-1/2 z-[200] flex w-[min(92vw,380px)] -translate-x-1/2 flex-col gap-2" role="status" aria-live="polite">
      {toasts.map((t) => (
        <button
          key={t.id}
          onClick={() => dismiss(t.id)}
          className={`pointer-events-auto flex items-center gap-2 rounded-xl border px-4 py-3 text-left text-sm shadow-xl animate-fade-up ${
            t.kind === 'error'
              ? 'border-red-500/40 bg-red-950 text-red-100'
              : t.kind === 'info'
                ? 'border-primary/40 bg-ink-800 text-slate-100'
                : 'border-emerald-500/40 bg-emerald-950 text-emerald-100'
          }`}
        >
          {t.kind === 'error' ? <CircleAlert className="h-4 w-4 shrink-0" /> : t.kind === 'info' ? <Info className="h-4 w-4 shrink-0" /> : <CircleCheck className="h-4 w-4 shrink-0" />}
          {t.text}
        </button>
      ))}
    </div>
  )
}

export function PageHeader({ eyebrow, title, text, actions }: { eyebrow?: string; title: string; text?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
        <h1 className="heading-lg">{title}</h1>
        {text && <p className="mt-3 max-w-2xl leading-relaxed text-slate-400">{text}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/** "Buy the real thing" links: opens a Shopee / Lazada search for a matching real product in a new tab. */
export function ShopLinks({ item, compact = false, className = '' }: { item: { productId?: string; id?: string; name: string; shop?: string; custom?: boolean }; compact?: boolean; className?: string }) {
  const q = shopKeyword(item)
  const click = (store: string) => () => trackEvent('shop_click', `${store}: ${q}`)
  const base = 'inline-flex items-center justify-center gap-1 rounded-lg font-medium transition hover:brightness-110 active:scale-[0.97]'
  if (compact)
    return (
      <span className={`inline-flex gap-1 ${className}`}>
        <a href={shopeeUrl(q)} onClick={click('Shopee')} target="_blank" rel="noopener noreferrer" title={`ค้นหา "${q}" บน Shopee`} className={`${base} bg-[#ee4d2d] min-h-7 px-2 py-1 text-xs text-snow`}>Shopee</a>
        <a href={lazadaUrl(q)} onClick={click('Lazada')} target="_blank" rel="noopener noreferrer" title={`ค้นหา "${q}" บน Lazada`} className={`${base} bg-[#0f146d] min-h-7 px-2 py-1 text-xs text-snow ring-1 ring-white/20`}>Lazada</a>
      </span>
    )
  return (
    <div className={className}>
      <div className="mb-1.5 text-xs text-slate-400">
        สินค้าจริงที่ใกล้เคียง: <span className="text-slate-200">{q}</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <a href={shopeeUrl(q)} onClick={click('Shopee')} target="_blank" rel="noopener noreferrer" className={`${base} bg-[#ee4d2d] min-h-11 px-3 py-2.5 text-sm text-snow`}>ดูบน Shopee ↗</a>
        <a href={lazadaUrl(q)} onClick={click('Lazada')} target="_blank" rel="noopener noreferrer" className={`${base} bg-[#0f146d] min-h-11 px-3 py-2.5 text-sm text-snow ring-1 ring-white/20`}>ดูบน Lazada ↗</a>
      </div>
      <p className="mt-1.5 text-xs text-slate-400">ลิงก์ค้นหาในร้านค้า ราคาจริงดูได้ในหน้าร้าน (ราคาในเว็บนี้เป็นตัวอย่าง)</p>
    </div>
  )
}

export { Reveal, CountUp, useInView } from './Reveal'
