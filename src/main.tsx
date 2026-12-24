import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { langInfo, setLang, splitPath, type Dict } from './i18n'

const dictionaries = import.meta.glob<{ default: Dict }>('./locales/*.json')

/** The address decides the language. Its dictionary must be ready before the app's modules run (see i18n.tsx). */
async function start() {
  const { lang } = splitPath(location.pathname)
  const load = dictionaries[`./locales/${lang}.json`]
  if (load) {
    // Without its dictionary the page still works at its own address, in the source language.
    const words = await load().catch(() => load()).catch(() => null)
    setLang(lang, words?.default ?? {})
  }
  document.documentElement.lang = langInfo().html
  const { default: App } = await import('./App')
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void start()
