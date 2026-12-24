import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { lang, langPath } from '../i18n'
import { SITE_URL, alternates, metaFor, type PageMeta } from '../seo'
import { trackPageView } from '../lib/analytics'

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = content
}

function setCanonical(href: string | null) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!href) return el?.remove()
  if (!el) {
    el = document.createElement('link')
    el.rel = 'canonical'
    document.head.appendChild(el)
  }
  el.href = href
}

/** Keeps <title>, description, canonical, robots and social tags in step with the current page. */
export default function SeoManager() {
  const { pathname } = useLocation()
  useEffect(() => trackPageView(pathname), [pathname])
  useEffect(() => {
    let m: PageMeta = metaFor(pathname)
    // Setups people publish live only in their browser: give them a sensible title but keep them out of search.
    if (!m.path && pathname.startsWith('/community/')) m = { ...metaFor('/community'), path: '', noindex: true }
    document.title = m.title
    const url = m.path ? SITE_URL + langPath(lang(), m.path) : null
    setMeta('name', 'description', m.description)
    setMeta('name', 'robots', m.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large')
    setMeta('property', 'og:title', m.title)
    setMeta('property', 'og:description', m.description)
    setMeta('name', 'twitter:title', m.title)
    setMeta('name', 'twitter:description', m.description)
    if (url) setMeta('property', 'og:url', url)
    setCanonical(url)
    document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((el) => el.remove())
    if (url && !m.noindex)
      for (const [hreflang, href] of alternates(m.path)) document.head.append(Object.assign(document.createElement('link'), { rel: 'alternate', hreflang, href }))
  }, [pathname])
  return null
}
