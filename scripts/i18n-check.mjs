// Lists Thai source texts that a language file is missing or no longer needs.
//   node scripts/i18n-check.mjs           summary per language
//   node scripts/i18n-check.mjs --list    every source text as JSON (for translators)
import { parseAst } from 'rolldown/parseAst'
import { readFileSync, readdirSync } from 'node:fs'

const THAI = /[\u0e00-\u0e7f]/
// The admin dashboard is for the site owner and stays in Thai.
const SKIP = /pages\/Admin|^i18n|LanguageHint/
const texts = new Map()
for (const f of readdirSync('src', { recursive: true }).map((x) => x.replace(/\\/g, '/'))) {
  if (!/\.tsx?$/.test(f) || SKIP.test(f)) continue
  const add = (s) => THAI.test(s) && !texts.has(s) && texts.set(s, f)
  const walk = (n) => {
    if (!n || typeof n !== 'object') return
    if (Array.isArray(n)) return n.forEach(walk)
    if (n.type === 'Property' && n.key.name === 'shop') return // words for Thai shops only
    if (n.type === 'Literal' && typeof n.value === 'string') add(n.value)
    if (n.type === 'JSXText' && THAI.test(n.value)) console.error('not translated:', f, n.value.trim())
    for (const k in n) walk(n[k])
  }
  walk(parseAst(readFileSync(`src/${f}`, 'utf8'), { lang: f.endsWith('x') ? 'tsx' : 'ts' }))
}
if (process.argv.includes('--list')) console.log(JSON.stringify([...texts], null, 1))
else {
  const holes = (s) => [...new Set(s.match(/\{\d+\}/g) ?? [])].sort().join()
  for (const id of ['en', 'zh', 'ja', 'ko', 'es']) {
    const dict = JSON.parse(readFileSync(`src/locales/${id}.json`, 'utf8'))
    const missing = [...texts.keys()].filter((t) => !(t in dict))
    const unused = Object.keys(dict).filter((t) => !texts.has(t))
    const broken = Object.keys(dict).filter((t) => holes(t) !== holes(dict[t]) || THAI.test(dict[t]))
    console.log(`${id}: ${texts.size - missing.length}/${texts.size} translated, ${unused.length} unused, ${broken.length} broken`)
    for (const t of [...missing.map((t) => `  missing: ${t}`), ...broken.map((t) => `  broken: ${t} → ${dict[t]}`)].slice(0, 40)) console.log(t)
  }
}
