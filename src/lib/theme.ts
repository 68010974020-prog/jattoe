import { useEffect, useState } from 'react'

export type Theme = 'dark' | 'light'
const KEY = 'jattoe:theme'
const META = { dark: '#111111', light: '#f5f2ee' }

export function getTheme(): Theme {
  return typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

/** Switch the site theme (and, through useSiteTheme, the 3D room's day / night light). */
export function setTheme(t: Theme) {
  const html = document.documentElement
  if (t === 'light') html.dataset.theme = 'light'
  else delete html.dataset.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[t])
  try {
    localStorage.setItem(KEY, t)
  } catch {
    /* private mode */
  }
}

/** Current site theme; updates when it changes anywhere (toggle, room panel, another tab). */
export function useSiteTheme(): Theme {
  const [theme, set] = useState<Theme>(getTheme)
  useEffect(() => {
    const html = document.documentElement
    const mo = new MutationObserver(() => set(getTheme()))
    mo.observe(html, { attributes: true, attributeFilter: ['data-theme'] })
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setTheme(e.newValue === 'light' ? 'light' : 'dark')
    }
    window.addEventListener('storage', onStorage)
    return () => {
      mo.disconnect()
      window.removeEventListener('storage', onStorage)
    }
  }, [])
  return theme
}
