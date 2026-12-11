import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { NOT_FOUND, PAGES, headTags, metaFor, robotsTxt, sitemapXml, staticBody } from './src/seo'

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
      for (const page of PAGES) {
        const html = template
          .replace(SEO_BLOCK, `<!--seo-->\n    ${headTags(page)}\n    <!--/seo-->`)
          .replace('<!--app-->', staticBody(page))
        const file = page.path === '/' ? join(outDir, 'index.html') : join(outDir, page.path, 'index.html')
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, html)
      }
      writeFileSync(
        join(outDir, '404.html'),
        template.replace(SEO_BLOCK, `<!--seo-->\n    ${headTags(NOT_FOUND)}\n    <!--/seo-->`).replace('<!--app-->', staticBody(NOT_FOUND)),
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
