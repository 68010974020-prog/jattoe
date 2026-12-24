import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { LANGS, headTags, inLang, metaFor, notFound, pages, robotsTxt, sitemapXml, staticBody } from './src/seo'
import { langPath, type Dict } from './src/i18n'

const SEO_BLOCK = /<!--seo-->[\s\S]*?<!--\/seo-->/

/**
 * SEO for a single-page app:
 * - dev & build: fills the <head> block with the home page tags
 * - build: writes one HTML file per page (own title, description, canonical, Open Graph and
 *   static text for crawlers), plus sitemap.xml and robots.txt.
 */
function seo(): Plugin {
  let outDir = 'dist'
  return {
    name: 'jattoe-seo',
    configResolved(c) {
      outDir = c.build.outDir
    },
    transformIndexHtml(html) {
      return html.replace(SEO_BLOCK, `<!--seo-->\n    ${headTags(metaFor('/'))}\n    <!--/seo-->`)
    },
    closeBundle() {
      const template = readFileSync(join(outDir, 'index.html'), 'utf8')
      for (const l of LANGS) {
        const dict: Dict = l.id === 'th' ? {} : JSON.parse(readFileSync(`src/locales/${l.id}.json`, 'utf8'))
        inLang(l.id, dict, () => {
          const base = template.replace('<html lang="th">', `<html lang="${l.html}">`)
          for (const page of pages()) {
            const html = base
              .replace(SEO_BLOCK, () => `<!--seo-->\n    ${headTags(page)}\n    <!--/seo-->`)
              .replace('<!--app-->', () => staticBody(page))
            const file = join(outDir, langPath(l.id, page.path), 'index.html')
            mkdirSync(dirname(file), { recursive: true })
            writeFileSync(file, html)
          }
        })
      }
      writeFileSync(
        join(outDir, '404.html'),
        template.replace(SEO_BLOCK, () => `<!--seo-->\n    ${headTags(notFound())}\n    <!--/seo-->`).replace('<!--app-->', () => staticBody(notFound())),
      )
      writeFileSync(join(outDir, 'sitemap.xml'), sitemapXml())
      writeFileSync(join(outDir, 'robots.txt'), robotsTxt())
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), seo()],
  build: {
    chunkSizeWarningLimit: 2000,
  },
})
