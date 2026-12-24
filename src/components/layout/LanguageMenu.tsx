import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Check, Globe } from 'lucide-react'
import { LANGS, lang, langInfo, langPath, tr, type Lang } from '../../i18n'

export const LANG_KEY = 'jattoe:lang'

const STAR = 'M0-1 .225-.309.951-.309.363.118.588.809 0 .382-.588.809-.363.118-.951-.309-.225-.309z'

/** Small flags drawn here: Windows shows no flag emoji. */
export function Flag({ id, className = 'h-4 w-6' }: { id: Lang; className?: string }) {
  const art = {
    th: <><path fill="#f4f5f8" d="M0 0h24v16H0z" /><path fill="#a51931" d="M0 0h24v2.67H0zM0 13.33h24V16H0z" /><path fill="#2d2a4a" d="M0 5.33h24v5.34H0z" /></>,
    en: (
      <>
        <path fill="#012169" d="M0 0h24v16H0z" />
        <path stroke="#fff" strokeWidth="3.2" d="m0 0 24 16M24 0 0 16" />
        <path stroke="#c8102e" strokeWidth="1.3" d="m0 0 24 16M24 0 0 16" />
        <path stroke="#fff" strokeWidth="5.2" d="M12 0v16M0 8h24" />
        <path stroke="#c8102e" strokeWidth="3" d="M12 0v16M0 8h24" />
      </>
    ),
    zh: (
      <>
        <path fill="#ee1c25" d="M0 0h24v16H0z" />
        <g fill="#ff0">
          <path d={STAR} transform="translate(4 4) scale(2.4)" />
          {[[8, 1.6], [9.6, 3.2], [9.6, 5.6], [8, 7.2]].map(([x, y]) => <path key={y} d={STAR} transform={`translate(${x} ${y}) scale(.8)`} />)}
        </g>
      </>
    ),
    ja: <><path fill="#fff" d="M0 0h24v16H0z" /><circle cx="12" cy="8" r="4.8" fill="#bc002d" /></>,
    ko: (
      <>
        <path fill="#fff" d="M0 0h24v16H0z" />
        <g transform="rotate(33.7 12 8)">
          <path fill="#cd2e3a" d="M8 8a4 4 0 0 1 8 0z" />
          <path fill="#0047a0" d="M8 8a4 4 0 0 0 8 0z" />
          <circle cx="10" cy="8" r="2" fill="#cd2e3a" />
          <circle cx="14" cy="8" r="2" fill="#0047a0" />
        </g>
        <path stroke="#000" strokeWidth=".6" d="m3.6 5 2-3M4.4 5.5l2-3M5.2 6l2-3M18.4 2.4l2 3M17.6 2.9l2 3M16.8 3.4l2 3M3.6 11l2 3M4.4 10.5l2 3M5.2 10l2 3M20.4 11l-2 3M19.6 10.5l-2 3M18.8 10l-2 3" />
      </>
    ),
    es: <><path fill="#aa151b" d="M0 0h24v16H0z" /><path fill="#f1bf00" d="M0 4h24v8H0z" /><path fill="#aa151b" d="M5 6h3v3.4a1.5 1.5 0 0 1-3 0z" /></>,
  }[id]
  return <svg viewBox="0 0 24 16" fill="none" className={`${className} shrink-0 rounded-[3px] ring-1 ring-black/20`} aria-hidden>{art}</svg>
}

/** The same page in another language. A full page load, so every module starts in that language. */
export function useLangHref() {
  const { pathname, search, hash } = useLocation()
  return (id: Lang) => langPath(id, pathname) + search + hash
}

export function rememberLang(id: Lang) {
  try {
    localStorage.setItem(LANG_KEY, id)
  } catch {
    /* private mode: the choice is only for this page */
  }
}

/** Globe button with the current flag; opens the list of languages. */
export default function LanguageMenu({ className = 'h-11' }: { className?: string }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const href = useLangHref()
  const now = lang()

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      btn.current?.focus()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const label = `${tr('เปลี่ยนภาษา')} (${langInfo().label})`
  return (
    <div className="relative" ref={box}>
      <button ref={btn} type="button" className={`btn-icon w-auto gap-1.5 px-2.5 ${className}`} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={label} title={label}>
        <Globe className="hidden h-4 w-4 sm:block" />
        <Flag id={now} />
      </button>
      {open && (
        <ul className="card absolute right-0 z-[60] mt-2 w-48 border-white/15 p-1.5 shadow-2xl shadow-black/50 animate-fade-up">
          {LANGS.map((l) => (
            <li key={l.id}>
              <a
                href={href(l.id)}
                hrefLang={l.html}
                lang={l.html}
                aria-current={l.id === now || undefined}
                onClick={() => rememberLang(l.id)}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm hover:bg-white/5 hover:text-white ${l.id === now ? 'font-semibold text-white' : 'text-slate-200'}`}
              >
                <Flag id={l.id} />
                <span className="flex-1">{l.label}</span>
                {l.id === now && <Check className="h-4 w-4 text-primary-light" />}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
