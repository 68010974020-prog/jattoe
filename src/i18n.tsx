/**
 * Languages. The Thai text in the source is the key: tr('ราคารวม {0}', price).
 * - Every language except Thai lives under its own address prefix (/en/designer), so search
 *   engines can index each one. Thai keeps the original addresses.
 * - The dictionary is loaded before the app starts (main.tsx), so tr() also works at module level.
 * - Data files (catalogue, setups, guides) stay in Thai and are translated where they are shown.
 *   Saved designs therefore keep Thai names and read correctly in whichever language is open.
 * Add a language: add it to LANGS, add src/locales/<id>.json, and a flag in LanguageMenu.
 * This file also runs in Node during the build (seo.ts): no browser-only code at module level.
 */
import type { ReactNode } from 'react'

export type Lang = 'th' | 'en' | 'zh' | 'ja' | 'ko' | 'es'

export const LANGS: { id: Lang; label: string; html: string; locale: string; og: string }[] = [
  { id: 'th', label: 'ไทย', html: 'th', locale: 'th-TH', og: 'th_TH' },
  { id: 'en', label: 'English', html: 'en', locale: 'en-US', og: 'en_US' },
  { id: 'zh', label: '简体中文', html: 'zh-Hans', locale: 'zh-CN', og: 'zh_CN' },
  { id: 'ja', label: '日本語', html: 'ja', locale: 'ja-JP', og: 'ja_JP' },
  { id: 'ko', label: '한국어', html: 'ko', locale: 'ko-KR', og: 'ko_KR' },
  { id: 'es', label: 'Español', html: 'es', locale: 'es-ES', og: 'es_ES' },
]

export type Dict = Record<string, string>

let current: Lang = 'th'
let dict: Dict = {}

export const lang = () => current
export const langInfo = (id: Lang = current) => LANGS.find((l) => l.id === id)!
export const locale = () => langInfo().locale
export function setLang(id: Lang, d: Dict) {
  current = id
  dict = d
}

const fill = (a: string | number | null | undefined | false) => (typeof a === 'string' ? tr(a) : typeof a === 'number' ? String(a) : '')

/** Translate Thai source text (arguments too, e.g. product names); {0}, {1}… are replaced by the arguments. Unknown text is returned unchanged. */
export function tr(text: string, ...args: (string | number | null | undefined | false)[]): string {
  const s = current === 'th' ? text : (dict[text] ?? text)
  return args.length ? s.replace(/\{(\d+)\}/g, (m, i) => (Number(i) in args ? fill(args[Number(i)]) : m)) : s
}

/** Like tr(), for sentences with elements inside: word order differs between languages. */
export function trx(text: string, ...args: ReactNode[]): ReactNode {
  return tr(text)
    .split(/(\{\d+\})/)
    .map((part, i) => {
      const m = /^\{(\d+)\}$/.exec(part)
      return <span key={i} className="contents">{m ? args[Number(m[1])] : part}</span>
    })
}

/** Language and page path of an address: /en/guides → en, /guides */
export function splitPath(pathname: string): { lang: Lang; path: string } {
  const m = /^\/([a-z]{2})(?=\/|$)(.*)$/.exec(pathname)
  const hit = m && LANGS.find((l) => l.id === m[1] && l.id !== 'th')
  return hit ? { lang: hit.id, path: m![2] || '/' } : { lang: 'th', path: pathname || '/' }
}

/** Address of a page in a language: ('en', '/guides') → /en/guides */
export const langPath = (id: Lang, path: string) => (id === 'th' ? path : path === '/' ? `/${id}/` : `/${id}${path}`)
export const basename = () => (current === 'th' ? '/' : `/${current}`)
