/**
 * SEO data shared by the app (updates <head> on navigation) and by the build
 * (vite.config.ts writes one pre-rendered HTML file per page, sitemap.xml and robots.txt).
 * Keep this file free of browser-only code: it also runs in Node during the build.
 */
import { LANGS, lang, langInfo, langPath, setLang, tr, type Dict, type Lang } from './i18n'
import { SAMPLE_SETUPS } from './data/setups'
import { CATEGORIES, PRODUCTS, similarProduct } from './data/catalog'
import { GUIDES } from './data/guides'
import { HOME_FAQ } from './data/faq'

export const SITE_NAME = 'JATTOE'

/** Public address of the site. Set VITE_SITE_URL when building (defaults to https://jattoe.com). */
const nodeEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
export const SITE_URL = String(
  (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_SITE_URL || nodeEnv?.VITE_SITE_URL || 'https://jattoe.com',
).replace(/\/+$/, '')

export const OG_IMAGE = '/og-image.png'

export interface PageMeta {
  path: string
  title: string
  description: string
  /** Visible text placed in the static HTML for crawlers (React replaces it on load). */
  h1: string
  intro: string
  noindex?: boolean
  /** Extra static HTML (full article text, product list...) for crawlers. */
  body?: string
  /** Extra schema.org objects for this page. */
  schema?: object[]
  /** Breadcrumb trail (name, path). */
  crumbs?: [string, string][]
  priority?: number
  changefreq?: 'daily' | 'weekly' | 'monthly' | 'yearly'
}

const keywords = () =>
  tr('จัดโต๊ะคอม, ออกแบบโต๊ะคอม, ออกแบบโต๊ะคอม 3D, โต๊ะเกมมิ่ง, จัดห้องเกมมิ่ง, desk setup, gaming setup, workspace, จัดโต๊ะทำงาน, คำนวณงบจัดโต๊ะคอม')

/** Address of a page in the current language. */
const to = (path: string) => langPath(lang(), path)

/** Translated and escaped for HTML. */
const esc = (s: string) => tr(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const faqSchema = (faq: { q: string; a: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faq.map((f) => ({ '@type': 'Question', name: tr(f.q), acceptedAnswer: { '@type': 'Answer', text: tr(f.a) } })),
})
const faqHtml = (faq: { q: string; a: string }[]) => `<h2>${tr('คำถามที่พบบ่อย')}</h2>${faq.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}`

/** SEO copy per equipment category (each category has its own page: /equipment/<id>). */
const categorySeo = (): Record<string, { title: string; text: string }> => ({
  desk: { title: tr('โต๊ะคอม โต๊ะเกมมิ่ง โต๊ะทำงาน โต๊ะตัว L'), text: tr('เลือกโต๊ะคอมหลายขนาด ทั้งโต๊ะไม้ โต๊ะท็อปดำ โต๊ะปรับระดับไฟฟ้า โต๊ะเกมมิ่ง และโต๊ะตัว L สำหรับมุมห้อง') },
  monitor: { title: tr('จอคอม จอมอนิเตอร์ จอเกมมิ่ง จอ Ultrawide'), text: tr('จอคอม 22–49 นิ้ว ทั้งจอ Full HD, QHD, 4K, OLED, จอ Hz สูงสำหรับเล่นเกม จอ Ultrawide และโน้ตบุ๊ก') },
  keyboard: { title: tr('คีย์บอร์ด Mechanical คีย์บอร์ดเกมมิ่ง'), text: tr('คีย์บอร์ด 60%, 75%, TKL, 96% และฟูลไซซ์ ทั้งคีย์บอร์ดเมคานิคอล คีย์บอร์ดไร้สาย และคีย์บอร์ด RGB') },
  mouse: { title: tr('เมาส์เกมมิ่ง เมาส์ไร้สาย เมาส์ Ergonomic'), text: tr('เมาส์เกมมิ่งน้ำหนักเบา เมาส์ไร้สาย เมาส์แนวตั้ง และเมาส์ MMO') },
  mousepad: { title: tr('แผ่นรองเมาส์ แผ่นรองโต๊ะ Desk mat'), text: tr('แผ่นรองเมาส์ขนาด M ถึง XXL แผ่นรองเมาส์ RGB แผ่นรองโต๊ะสักหลาด หนัง และกระจก') },
  pccase: { title: tr('เคสคอม เคสกระจก Mid Tower ITX'), text: tr('เคสคอมพิวเตอร์ Mid Tower, Full Tower, Mini-ITX, SFF และเคสกระจกโชว์ไฟ RGB') },
  speaker: { title: tr('ลำโพงคอม ลำโพง Bookshelf ซาวด์บาร์'), text: tr('ลำโพงตั้งโต๊ะ ลำโพง Bookshelf ลำโพงมอนิเตอร์สตูดิโอ และซาวด์บาร์สำหรับคอม') },
  microphone: { title: tr('ไมค์คอม ไมค์ USB ไมค์สตรีม'), text: tr('ไมโครโฟน USB คอนเดนเซอร์ ไมค์ไดนามิก และไมค์ตั้งโต๊ะสำหรับสตรีมและประชุมออนไลน์') },
  headphone: { title: tr('หูฟังเกมมิ่ง หูฟังครอบหู หูฟังไร้สาย'), text: tr('หูฟังครอบหู Closed-back, Open-back, หูฟังไร้สายตัดเสียงรบกวน และหูฟังเกมมิ่ง') },
  chair: { title: tr('เก้าอี้เกมมิ่ง เก้าอี้ Ergonomic เก้าอี้ทำงาน'), text: tr('เก้าอี้ Ergonomic ตาข่าย เก้าอี้เกมมิ่ง และเก้าอี้สำนักงานสำหรับนั่งทำงานนาน') },
  decoration: { title: tr('ของแต่งโต๊ะคอม ไฟแขวนจอ ต้นไม้ ชั้นวางจอ'), text: tr('ของแต่งโต๊ะคอม ทั้งไฟแขวนจอ Light bar โคมไฟ ต้นไม้ ชั้นวางจอ แก้วกาแฟ และกล่องเก็บของ') },
  accessory: { title: tr('อุปกรณ์เสริมโต๊ะคอม เว็บแคม จอยเกม Stream Deck ไฟไลฟ์สด'), text: tr('อุปกรณ์เสริมบนโต๊ะคอม ทั้งเว็บแคม จอยเกม เครื่องเกมคอนโซล เมาส์ปากกา ขาตั้งมือถือ Stream Deck ไฟ Ring light DAC แอมป์หูฟัง ขาแขวนหูฟัง และพัดลมตั้งโต๊ะ') },
  room: { title: tr('ของแต่งห้องเกมมิ่ง ไฟ LED ป้ายนีออน พรม ชั้นวาง'), text: tr('ของแต่งห้อง ทั้งไฟเส้น LED ป้ายไฟนีออน พรม เตียง โซฟา บีนแบ็ก ชั้นหนังสือ ทีวีติดผนัง เพกบอร์ด แผ่นซับเสียง ตู้ลิ้นชัก ตู้เย็นมินิ โปสเตอร์ และผ้าม่าน') },
})

const categoryPages = (): PageMeta[] => CATEGORIES.map((c) => {
  const seo = categorySeo()[c.id] ?? { title: tr(c.label), text: tr(c.label) }
  const items = PRODUCTS.filter((p) => p.category === c.id)
  return {
    path: `/equipment/${c.id}`,
    title: `${seo.title} | JATTOE`,
    description: tr('{0} รวม {1} รายการ ดูโมเดล 3D ลองวางบนโต๊ะ และกดไปดูสินค้าจริงบน Shopee / Lazada', seo.text, items.length),
    h1: tr('{0} สำหรับจัดโต๊ะคอม', c.label),
    intro: seo.text,
    body: `<h2>${tr('{0} ทั้งหมด {1} รายการ', esc(c.label), items.length)}</h2><ul>${items
      .map((p) => `<li>${tr('{0} — ขนาด {1}×{2}×{3} ซม.', esc(p.name), p.size.w, p.size.h, p.size.d)}${similarProduct(p) ? tr(' (ใกล้เคียง {0})', esc(similarProduct(p)!)) : ''}</li>`)
      .join('')}</ul>`,
    crumbs: [[tr('อุปกรณ์'), '/equipment'], [tr(c.label), `/equipment/${c.id}`]],
    priority: 0.7,
    changefreq: 'weekly',
  }
})

const guidePages = (): PageMeta[] => GUIDES.map((g) => ({
  path: `/guides/${g.slug}`,
  title: tr(g.title),
  description: tr(g.description),
  h1: tr(g.h1),
  intro: tr(g.intro),
  body:
    g.sections
      .map((s) => `<h2>${esc(s.h2)}</h2>${s.p.map((t) => `<p>${esc(t)}</p>`).join('')}${s.list ? `<ul>${s.list.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}`)
      .join('') + faqHtml(g.faq),
  schema: [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: tr(g.h1),
      description: tr(g.description),
      inLanguage: langInfo().html,
      datePublished: g.updated,
      dateModified: g.updated,
      author: { '@type': 'Organization', name: 'JATTOE' },
      publisher: { '@type': 'Organization', name: 'JATTOE', logo: { '@type': 'ImageObject', url: '/logo.png' } },
      image: '/og-image.png',
      mainEntityOfPage: to(`/guides/${g.slug}`),
    },
    faqSchema(g.faq),
  ],
  crumbs: [[tr('คู่มือจัดโต๊ะคอม'), '/guides'], [tr(g.keyword), `/guides/${g.slug}`]],
  priority: 0.8,
  changefreq: 'monthly',
}))

const buildPages = (): PageMeta[] => [
  {
    path: '/',
    title: tr('JATTOE — ออกแบบโต๊ะคอม 3D และจัดสเปคคอม ออนไลน์ฟรี'),
    description:
      tr('JATTOE เว็บจัดโต๊ะคอมแบบ 3D ออนไลน์ฟรี ลองวางจอ คีย์บอร์ด เมาส์ เก้าอี้ และตกแต่งห้องเกมมิ่งได้เหมือนจริง จัดสเปคคอมประกอบพร้อมเช็กความเข้ากันได้ คำนวณงบ และลิงก์ไปดูสินค้าจริง'),
    h1: tr('ออกแบบโต๊ะคอม 3D ออนไลน์ฟรี กับ JATTOE'),
    intro: tr('จัดโต๊ะคอม โต๊ะเกมมิ่ง และห้องทำงานในฉาก 3 มิติ เลือกอุปกรณ์กว่า 200 ชิ้น ตกแต่งห้อง คำนวณงบ แล้วแชร์เซ็ตอัปให้เพื่อนดู'),
    body: `<h2>${tr('จัดสเปคคอมประกอบ')}</h2><p>${tr('เลือกซีพียู เมนบอร์ด แรม การ์ดจอ พาวเวอร์ และเคสรุ่นจริง ระบบเช็กความเข้ากันได้และคำนวณราคาให้ หรือเริ่มจากสเปคสำเร็จรูป สายงบน้อย สายเกม สายจัดสวย สายทำงาน')} — <a href="${to('/pc-builder')}">PC Builder</a></p><h2>${tr('คู่มือจัดโต๊ะคอม')}</h2><ul>${GUIDES.map((g) => `<li><a href="${to(`/guides/${g.slug}`)}">${esc(g.h1)}</a></li>`).join('')}</ul>${faqHtml(HOME_FAQ)}`,
    schema: [faqSchema(HOME_FAQ)],
    priority: 1,
    changefreq: 'weekly',
  },
  {
    path: '/designer',
    title: tr('ออกแบบโต๊ะคอม 3D ออนไลน์ — 3D Desk Designer | JATTOE'),
    description:
      tr('เครื่องมือจัดโต๊ะคอม 3D ใช้ฟรีบนเบราว์เซอร์ ลากวางโต๊ะ จอ คีย์บอร์ด เคสคอม ไฟ RGB และของแต่งห้อง ปรับสีผนัง พื้น และแสงได้ บันทึกและแชร์ลิงก์ได้ทันที'),
    h1: tr('ออกแบบโต๊ะคอม 3D ออนไลน์'),
    intro: tr('ลากวางอุปกรณ์ หมุน ปรับขนาด เปลี่ยนสี ตกแต่งห้อง และเลือกโหมดแสงกลางวัน กลางคืน หรือ RGB เกมมิ่ง'),
    priority: 0.9,
    changefreq: 'monthly',
  },
  {
    path: '/equipment',
    title: tr('อุปกรณ์จัดโต๊ะคอม จอ คีย์บอร์ด เมาส์ เก้าอี้เกมมิ่ง | JATTOE'),
    description:
      tr('รวมอุปกรณ์จัดโต๊ะคอมกว่า 200 รายการ ทั้งโต๊ะ จอมอนิเตอร์ คีย์บอร์ด เมาส์ ลำโพง ไมค์ เก้าอี้ อุปกรณ์เสริม และของแต่งห้อง ดูโมเดล 3D แล้วกดไปหาสินค้าจริงบน Shopee และ Lazada'),
    h1: tr('อุปกรณ์จัดโต๊ะคอมและของแต่งห้อง'),
    intro: tr('โต๊ะ จอมอนิเตอร์ คีย์บอร์ด เมาส์ แผ่นรองเมาส์ เคสคอม ลำโพง ไมโครโฟน หูฟัง เก้าอี้ และของตกแต่งห้อง'),
    priority: 0.9,
    changefreq: 'weekly',
  },
  {
    path: '/community',
    title: tr('ไอเดียจัดโต๊ะคอม เซ็ตอัปเกมมิ่ง มินิมอล Work From Home | JATTOE'),
    description:
      tr('รวมไอเดียจัดโต๊ะคอมจากชุมชน JATTOE ทั้งสายเกมมิ่ง มินิมอล Work From Home นักศึกษา และครีเอเตอร์ ดูแบบ 3D และกด Remix ไปแต่งต่อเองได้'),
    h1: tr('ไอเดียจัดโต๊ะคอมจากชุมชน'),
    intro: tr('เซ็ตอัปโต๊ะคอมสายเกมมิ่ง มินิมอล Work From Home นักศึกษา และครีเอเตอร์ เปิดดูแบบ 3D แล้ว Remix ได้ทันที'),
    priority: 0.8,
    changefreq: 'daily',
  },
  {
    path: '/guides',
    title: tr('คู่มือจัดโต๊ะคอม วิธีจัดโต๊ะเกมมิ่ง เลือกจอ จัดโต๊ะงบน้อย | JATTOE'),
    description: tr('รวมคู่มือจัดโต๊ะคอม วิธีจัดโต๊ะให้นั่งสบาย เช็กลิสต์โต๊ะเกมมิ่ง วิธีเลือกจอคอม จัดโต๊ะงบน้อยสำหรับนักศึกษา และไอเดียโต๊ะมินิมอล'),
    h1: tr('คู่มือจัดโต๊ะคอม'),
    intro: tr('บทความแนะนำการจัดโต๊ะคอมและห้องทำงาน อ่านแล้วลองจัดใน 3D ได้ทันที'),
    body: `<ul>${GUIDES.map((g) => `<li><a href="${to(`/guides/${g.slug}`)}">${esc(g.h1)}</a> — ${esc(g.description)}</li>`).join('')}</ul>`,
    crumbs: [[tr('คู่มือจัดโต๊ะคอม'), '/guides']],
    priority: 0.9,
    changefreq: 'weekly',
  },
  ...guidePages(),
  ...categoryPages(),
  {
    path: '/budget',
    title: tr('คำนวณงบจัดโต๊ะคอม วางแผนงบเซ็ตอัป | JATTOE'),
    description: tr('คำนวณงบประมาณจัดโต๊ะคอมและห้องเกมมิ่ง ดูราคารวม งบคงเหลือ และสัดส่วนค่าใช้จ่ายแต่ละหมวด ก่อนซื้อจริง'),
    h1: tr('คำนวณงบจัดโต๊ะคอม'),
    intro: tr('ตั้งงบ ดูยอดรวม และปรับจำนวนอุปกรณ์ได้ในหน้าเดียว'),
    priority: 0.7,
    changefreq: 'monthly',
  },
  {
    path: '/pc-builder',
    title: tr('จัดสเปคคอม PC Builder เช็กความเข้ากันได้ ราคา ร้านค้าไทย | JATTOE'),
    description: tr('จัดสเปคคอมประกอบเอง เลือก CPU เมนบอร์ด แรม การ์ดจอ SSD พาวเวอร์ ชุดระบายความร้อน และเคส ระบบเช็กความเข้ากันได้ คำนวณวัตต์ ราคารวม และลิงก์ร้าน Shopee Lazada JIB Advice Banana iHAVECPU'),
    h1: tr('จัดสเปคคอม (PC Builder)'),
    intro: tr('เลือกชิ้นส่วนรุ่นจริง ระบบเช็กซ็อกเก็ต แรม ขนาดเคส และวัตต์ให้อัตโนมัติ พร้อมลิงก์ไปร้านค้าไทย'),
    priority: 0.9,
    changefreq: 'weekly',
  },
  {
    path: '/custom',
    title: tr('สร้างอุปกรณ์เอง ใส่ขนาดและรูปได้ | JATTOE'),
    description: tr('เพิ่มอุปกรณ์ที่ไม่มีในรายการ กำหนดขนาด สี ราคา และรูป แล้วนำไปวางในฉาก 3D ของ JATTOE'),
    h1: tr('สร้างอุปกรณ์ของคุณเอง'),
    intro: tr('กำหนดชื่อ ขนาด สี ราคา และรูป แล้วนำไปจัดวางใน 3D Designer'),
    priority: 0.5,
    changefreq: 'monthly',
  },
  {
    path: '/about',
    title: tr('เกี่ยวกับ JATTOE — แพลตฟอร์มออกแบบโต๊ะคอม 3D'),
    description: tr('JATTOE คือแพลตฟอร์มที่ช่วยให้การออกแบบโต๊ะคอมพิวเตอร์เป็นเรื่องง่าย สร้าง Workspace ในแบบของตัวเองและวางแผนงบก่อนซื้อจริง'),
    h1: tr('เกี่ยวกับ JATTOE'),
    intro: tr('แพลตฟอร์มออกแบบโต๊ะคอมพิวเตอร์และ Workspace แบบ 3D'),
    priority: 0.5,
    changefreq: 'yearly',
  },
  {
    path: '/contact',
    title: tr('ติดต่อ JATTOE'),
    description: tr('ติดต่อทีมงาน JATTOE ส่งคำถาม ข้อเสนอแนะ หรือติดตามช่องทางโซเชียล'),
    h1: tr('ติดต่อเรา'),
    intro: tr('ส่งข้อความถึงทีมงาน JATTOE'),
    priority: 0.3,
    changefreq: 'yearly',
  },
  { path: '/privacy', title: tr('นโยบายความเป็นส่วนตัว | JATTOE'), description: tr('นโยบายความเป็นส่วนตัวของ JATTOE'), h1: tr('นโยบายความเป็นส่วนตัว'), intro: '', priority: 0.2, changefreq: 'yearly' },
  { path: '/terms', title: tr('ข้อตกลงการใช้งาน | JATTOE'), description: tr('ข้อตกลงการใช้งานของ JATTOE'), h1: tr('ข้อตกลงการใช้งาน'), intro: '', priority: 0.2, changefreq: 'yearly' },
  // Personal pages: keep out of search results.
  { path: '/login', title: tr('เข้าสู่ระบบ | JATTOE'), description: tr('เข้าสู่ระบบ JATTOE'), h1: tr('เข้าสู่ระบบ'), intro: '', noindex: true },
  { path: '/register', title: tr('สมัครสมาชิก | JATTOE'), description: tr('สมัครสมาชิก JATTOE'), h1: tr('สมัครสมาชิก'), intro: '', noindex: true },
  { path: '/admin', title: tr('หลังบ้าน | JATTOE'), description: tr('สถิติการเข้าชมสำหรับผู้ดูแล'), h1: tr('หลังบ้าน'), intro: '', noindex: true },
  { path: '/profile', title: tr('โปรไฟล์ของฉัน | JATTOE'), description: tr('โปรไฟล์ผู้ใช้ JATTOE'), h1: tr('โปรไฟล์'), intro: '', noindex: true },
  // One page per sample community setup.
  ...SAMPLE_SETUPS.map(
    (s): PageMeta => ({
      path: `/community/${s.id}`,
      title: tr('{0} — ไอเดียจัดโต๊ะคอมสาย {1} | JATTOE', s.title, s.style),
      description: tr('{0} ดูแบบ 3D อุปกรณ์ {1} ชิ้น พร้อมลิงก์สินค้าจริง และกด Remix ไปแต่งต่อใน JATTOE', s.description, s.items.length),
      h1: tr(s.title),
      intro: tr(s.description),
      priority: 0.6,
      changefreq: 'monthly',
    }),
  ),
]

const built: Partial<Record<Lang, PageMeta[]>> = {}
/** Every page of the site in the current language. */
export const pages = () => (built[lang()] ??= buildPages())

export const notFound = (): PageMeta => ({
  path: '',
  title: tr('ไม่พบหน้าที่ต้องการ | JATTOE'),
  description: tr('ไม่พบหน้าที่คุณต้องการใน JATTOE'),
  h1: tr('ไม่พบหน้า'),
  intro: '',
  noindex: true,
})

export const metaFor = (path: string) => pages().find((p) => p.path === (path.replace(/\/+$/, '') || '/')) ?? notFound()


/** Structured data (schema.org) for the home page. */
export function jsonLd() {
  return [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, alternateName: 'jattoe', url: SITE_URL + to('/'), inLanguage: langInfo().html },
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'JATTOE 3D Desk Designer',
      url: SITE_URL + to('/designer'),
      applicationCategory: 'DesignApplication',
      operatingSystem: 'Web browser',
      inLanguage: langInfo().html,
      description: pages()[0].description,
      offers: { '@type': 'Offer', price: '0', priceCurrency: lang() === 'th' ? 'THB' : 'USD' },
    },
    { '@context': 'https://schema.org', '@type': 'Organization', name: SITE_NAME, url: `${SITE_URL}/`, logo: `${SITE_URL}/logo.png` },
  ]
}

/** Addresses of a page in every language, for hreflang (x-default = English for the rest of the world). */
export const alternates = (path: string): [string, string][] => [
  ...LANGS.map((l): [string, string] => [l.html, SITE_URL + langPath(l.id, path)]),
  ['x-default', SITE_URL + langPath('en', path)],
]

/** The <head> tags that change per page (between <!--seo--> markers in index.html). */
export function headTags(m: PageMeta) {
  const url = SITE_URL + to(m.path)
  const tags = [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" />`,
    `<meta name="keywords" content="${esc(keywords())}" />`,
    `<meta name="robots" content="${m.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}" />`,
    m.path ? `<link rel="canonical" href="${url}" />` : '',
    ...(m.path && !m.noindex ? alternates(m.path).map(([l, href]) => `<link rel="alternate" hreflang="${l}" href="${href}" />`) : []),
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="${langInfo().og}" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.description)}" />`,
    m.path ? `<meta property="og:url" content="${url}" />` : '',
    `<meta property="og:image" content="${SITE_URL}${OG_IMAGE}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(m.title)}" />`,
    `<meta name="twitter:description" content="${esc(m.description)}" />`,
    `<meta name="twitter:image" content="${SITE_URL}${OG_IMAGE}" />`,
  ]
  const ld: object[] = [...(m.path === '/' ? jsonLd() : []), ...(m.schema ?? [])]
  if (m.crumbs)
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [[tr('หน้าแรก'), '/'] as [string, string], ...m.crumbs].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE_URL + to(path) })),
    })
  // Paths inside schema objects ("/guides/...") become absolute URLs.
  const abs = (o: object) => JSON.stringify(o).replace(/"(\/[^"]*)"/g, (_, p) => `"${SITE_URL}${p}"`)
  for (const o of ld) tags.push(`<script type="application/ld+json">${abs(o).replace(/</g, '\\u003c')}</script>`)
  return tags.filter(Boolean).join('\n    ')
}

/** Static body content for crawlers; React replaces it as soon as the app starts. */
export function staticBody(m: PageMeta) {
  const languages = m.path && !m.noindex ? `<ul>${LANGS.map((l) => `<li><a href="${langPath(l.id, m.path)}" hreflang="${l.html}">${l.label}</a></li>`).join('')}</ul>` : ''
  const links = pages().filter((p) => !p.noindex && !p.path.startsWith('/community/'))
    .map((p) => `<li><a href="${to(p.path)}">${esc(p.h1)}</a></li>`)
    .join('')
  return `<header><a href="${to('/')}">${SITE_NAME}</a></header><main><h1>${esc(m.h1)}</h1>${m.intro ? `<p>${esc(m.intro)}</p>` : ''}${m.body ?? `<p>${esc(m.description)}</p>`}</main><nav><ul>${links}</ul>${languages}</nav>`
}

export function sitemapXml(today = new Date().toISOString().slice(0, 10)) {
  const urls = pages()
    .filter((p) => !p.noindex)
    .flatMap((p) => {
      const alt = alternates(p.path).map(([l, href]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${href}"/>`).join('')
      return LANGS.map(
        (l) =>
          `  <url><loc>${SITE_URL}${langPath(l.id, p.path)}</loc><lastmod>${today}</lastmod>${p.changefreq ? `<changefreq>${p.changefreq}</changefreq>` : ''}${p.priority != null ? `<priority>${p.priority.toFixed(1)}</priority>` : ''}${alt}</url>`,
      )
    })
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`
}

const PRIVATE = ['/login', '/register', '/profile', '/admin']
export const robotsTxt = () =>
  `User-agent: *\nAllow: /\n${LANGS.flatMap((l) => PRIVATE.map((p) => `Disallow: ${langPath(l.id, p)}`)).join('\n')}\nDisallow: /api/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`

/** Build only: run fn with the site switched to a language. */
export function inLang(id: Lang, d: Dict, fn: () => void) {
  setLang(id, d)
  fn()
  setLang('th', {})
}
export { LANGS }
