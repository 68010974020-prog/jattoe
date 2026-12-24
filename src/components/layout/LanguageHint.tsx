import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { X } from 'lucide-react'
import { LANGS, lang, type Lang } from '../../i18n'
import { Flag, LANG_KEY, rememberLang, useLangHref } from './LanguageMenu'

const TEXT: Record<Lang, string> = {
  th: 'ดูหน้านี้เป็นภาษาไทย',
  en: 'View this page in English',
  zh: '查看本页简体中文版',
  ja: 'このページを日本語で見る',
  ko: '이 페이지를 한국어로 보기',
  es: 'Ver esta página en español',
}

/** The visitor's own language, when the page is in another one and they have not chosen yet. */
function suggestion(): Lang | null {
  try {
    if (localStorage.getItem(LANG_KEY)) return null
  } catch {
    return null
  }
  for (const l of navigator.languages ?? [navigator.language]) {
    const hit = LANGS.find((x) => x.id === l.slice(0, 2).toLowerCase())
    if (hit) return hit.id === lang() ? null : hit.id
  }
  return null
}

/** Offers the visitor's language. No automatic redirect: search engines must be able to read every version. */
export default function LanguageHint() {
  const [to, setTo] = useState(suggestion)
  const href = useLangHref()
  const { pathname } = useLocation()
  // The designer fills the screen with tools down to the bottom edge; its header has the language menu.
  if (!to || pathname.startsWith('/designer')) return null
  const close = () => {
    rememberLang(lang())
    setTo(null)
  }
  return (
    <div className="card fixed bottom-4 left-4 z-[70] flex items-center gap-1 border-white/15 p-1.5 shadow-2xl shadow-black/50 animate-fade-up" lang={to}>
      <a href={href(to)} onClick={() => rememberLang(to)} className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-100 hover:bg-white/5">
        <Flag id={to} /> {TEXT[to]}
      </a>
      <button type="button" className="btn-icon h-11 w-11" onClick={close} aria-label="Close"><X className="h-4 w-4" /></button>
    </div>
  )
}
