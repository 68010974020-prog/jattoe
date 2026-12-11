/**
 * SEO data shared by the app (updates <head> on navigation) and by the build
 * (vite.config.ts writes one pre-rendered HTML file per page, sitemap.xml and robots.txt).
 * Keep this file free of browser-only code: it also runs in Node during the build.
 */
import { SAMPLE_SETUPS } from './data/setups'

export const SITE_NAME = 'JATJOE'

/** Public address of the site. Set VITE_SITE_URL when building (e.g. https://jatjoe.netlify.app). */
const nodeEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
export const SITE_URL = String(
  (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_SITE_URL || nodeEnv?.VITE_SITE_URL || 'https://jatjoe.netlify.app',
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
  priority?: number
  changefreq?: 'daily' | 'weekly' | 'monthly' | 'yearly'
}

const KEYWORDS =
  'จัดโต๊ะคอม, ออกแบบโต๊ะคอม, ออกแบบโต๊ะคอม 3D, โต๊ะเกมมิ่ง, จัดห้องเกมมิ่ง, desk setup, gaming setup, workspace, จัดโต๊ะทำงาน, คำนวณงบจัดโต๊ะคอม'

export const PAGES: PageMeta[] = [
  {
    path: '/',
    title: 'JATJOE — ออกแบบโต๊ะคอม 3D ออนไลน์ฟรี จัดเซ็ตอัปเกมมิ่ง & Workspace',
    description:
      'JATJOE เว็บจัดโต๊ะคอมแบบ 3D ออนไลน์ฟรี ลองวางจอ คีย์บอร์ด เมาส์ เก้าอี้ และตกแต่งห้องเกมมิ่งได้เหมือนจริง พร้อมคำนวณงบประมาณและลิงก์ไปดูสินค้าจริงบน Shopee / Lazada',
    h1: 'ออกแบบโต๊ะคอม 3D ออนไลน์ฟรี กับ JATJOE',
    intro: 'จัดโต๊ะคอม โต๊ะเกมมิ่ง และห้องทำงานในฉาก 3 มิติ เลือกอุปกรณ์กว่า 100 ชิ้น ตกแต่งห้อง คำนวณงบ แล้วแชร์เซ็ตอัปให้เพื่อนดู',
    priority: 1,
    changefreq: 'weekly',
  },
  {
    path: '/designer',
    title: 'ออกแบบโต๊ะคอม 3D ออนไลน์ — 3D Desk Designer | JATJOE',
    description:
      'เครื่องมือจัดโต๊ะคอม 3D ใช้ฟรีบนเบราว์เซอร์ ลากวางโต๊ะ จอ คีย์บอร์ด เคสคอม ไฟ RGB และของแต่งห้อง ปรับสีผนัง พื้น และแสงได้ บันทึกและแชร์ลิงก์ได้ทันที',
    h1: 'ออกแบบโต๊ะคอม 3D ออนไลน์',
    intro: 'ลากวางอุปกรณ์ หมุน ปรับขนาด เปลี่ยนสี ตกแต่งห้อง และเลือกโหมดแสงกลางวัน กลางคืน หรือ RGB เกมมิ่ง',
    priority: 0.9,
    changefreq: 'monthly',
  },
  {
    path: '/equipment',
    title: 'อุปกรณ์จัดโต๊ะคอม จอ คีย์บอร์ด เมาส์ เก้าอี้เกมมิ่ง | JATJOE',
    description:
      'รวมอุปกรณ์จัดโต๊ะคอมกว่า 100 รายการ ทั้งโต๊ะ จอมอนิเตอร์ คีย์บอร์ด เมาส์ ลำโพง ไมค์ เก้าอี้ และของแต่งห้อง ดูโมเดล 3D แล้วกดไปหาสินค้าจริงบน Shopee และ Lazada',
    h1: 'อุปกรณ์จัดโต๊ะคอมและของแต่งห้อง',
    intro: 'โต๊ะ จอมอนิเตอร์ คีย์บอร์ด เมาส์ แผ่นรองเมาส์ เคสคอม ลำโพง ไมโครโฟน หูฟัง เก้าอี้ และของตกแต่งห้อง',
    priority: 0.9,
    changefreq: 'weekly',
  },
  {
    path: '/community',
    title: 'ไอเดียจัดโต๊ะคอม เซ็ตอัปเกมมิ่ง มินิมอล Work From Home | JATJOE',
    description:
      'รวมไอเดียจัดโต๊ะคอมจากชุมชน JATJOE ทั้งสายเกมมิ่ง มินิมอล Work From Home นักศึกษา และครีเอเตอร์ ดูแบบ 3D และกด Remix ไปแต่งต่อเองได้',
    h1: 'ไอเดียจัดโต๊ะคอมจากชุมชน',
    intro: 'เซ็ตอัปโต๊ะคอมสายเกมมิ่ง มินิมอล Work From Home นักศึกษา และครีเอเตอร์ เปิดดูแบบ 3D แล้ว Remix ได้ทันที',
    priority: 0.8,
    changefreq: 'daily',
  },
  {
    path: '/budget',
    title: 'คำนวณงบจัดโต๊ะคอม วางแผนงบเซ็ตอัป | JATJOE',
    description: 'คำนวณงบประมาณจัดโต๊ะคอมและห้องเกมมิ่ง ดูราคารวม งบคงเหลือ และสัดส่วนค่าใช้จ่ายแต่ละหมวด ก่อนซื้อจริง',
    h1: 'คำนวณงบจัดโต๊ะคอม',
    intro: 'ตั้งงบ ดูยอดรวม และปรับจำนวนอุปกรณ์ได้ในหน้าเดียว',
    priority: 0.7,
    changefreq: 'monthly',
  },
  {
    path: '/custom',
    title: 'สร้างอุปกรณ์เอง ใส่ขนาดและรูปได้ | JATJOE',
    description: 'เพิ่มอุปกรณ์ที่ไม่มีในรายการ กำหนดขนาด สี ราคา และรูป แล้วนำไปวางในฉาก 3D ของ JATJOE',
    h1: 'สร้างอุปกรณ์ของคุณเอง',
    intro: 'กำหนดชื่อ ขนาด สี ราคา และรูป แล้วนำไปจัดวางใน 3D Designer',
    priority: 0.5,
    changefreq: 'monthly',
  },
  {
    path: '/about',
    title: 'เกี่ยวกับ JATJOE — แพลตฟอร์มออกแบบโต๊ะคอม 3D',
    description: 'JATJOE คือแพลตฟอร์มที่ช่วยให้การออกแบบโต๊ะคอมพิวเตอร์เป็นเรื่องง่าย สร้าง Workspace ในแบบของตัวเองและวางแผนงบก่อนซื้อจริง',
    h1: 'เกี่ยวกับ JATJOE',
    intro: 'แพลตฟอร์มออกแบบโต๊ะคอมพิวเตอร์และ Workspace แบบ 3D',
    priority: 0.5,
    changefreq: 'yearly',
  },
  {
    path: '/contact',
    title: 'ติดต่อ JATJOE',
    description: 'ติดต่อทีมงาน JATJOE ส่งคำถาม ข้อเสนอแนะ หรือติดตามช่องทางโซเชียล',
    h1: 'ติดต่อเรา',
    intro: 'ส่งข้อความถึงทีมงาน JATJOE',
    priority: 0.3,
    changefreq: 'yearly',
  },
  { path: '/privacy', title: 'นโยบายความเป็นส่วนตัว | JATJOE', description: 'นโยบายความเป็นส่วนตัวของ JATJOE', h1: 'นโยบายความเป็นส่วนตัว', intro: '', priority: 0.2, changefreq: 'yearly' },
  { path: '/terms', title: 'ข้อตกลงการใช้งาน | JATJOE', description: 'ข้อตกลงการใช้งานของ JATJOE', h1: 'ข้อตกลงการใช้งาน', intro: '', priority: 0.2, changefreq: 'yearly' },
  // Personal pages: keep out of search results.
  { path: '/login', title: 'เข้าสู่ระบบ | JATJOE', description: 'เข้าสู่ระบบ JATJOE', h1: 'เข้าสู่ระบบ', intro: '', noindex: true },
  { path: '/register', title: 'สมัครสมาชิก | JATJOE', description: 'สมัครสมาชิก JATJOE', h1: 'สมัครสมาชิก', intro: '', noindex: true },
  { path: '/profile', title: 'โปรไฟล์ของฉัน | JATJOE', description: 'โปรไฟล์ผู้ใช้ JATJOE', h1: 'โปรไฟล์', intro: '', noindex: true },
  // One page per sample community setup.
  ...SAMPLE_SETUPS.map(
    (s): PageMeta => ({
      path: `/community/${s.id}`,
      title: `${s.title} — ไอเดียจัดโต๊ะคอมสาย ${s.style} | JATJOE`,
      description: `${s.description} ดูแบบ 3D อุปกรณ์ ${s.items.length} ชิ้น พร้อมลิงก์สินค้าจริง และกด Remix ไปแต่งต่อใน JATJOE`,
      h1: s.title,
      intro: s.description,
      priority: 0.6,
      changefreq: 'monthly',
    }),
  ),
]

export const NOT_FOUND: PageMeta = {
  path: '',
  title: 'ไม่พบหน้าที่ต้องการ | JATJOE',
  description: 'ไม่พบหน้าที่คุณต้องการใน JATJOE',
  h1: 'ไม่พบหน้า',
  intro: '',
  noindex: true,
}

export const metaFor = (path: string) => PAGES.find((p) => p.path === (path.replace(/\/+$/, '') || '/')) ?? NOT_FOUND

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Structured data (schema.org) for the home page. */
export function jsonLd() {
  return [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, alternateName: 'jatjoe', url: `${SITE_URL}/`, inLanguage: 'th' },
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'JATJOE 3D Desk Designer',
      url: `${SITE_URL}/designer`,
      applicationCategory: 'DesignApplication',
      operatingSystem: 'Web browser',
      inLanguage: 'th',
      description: PAGES[0].description,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'THB' },
    },
    { '@context': 'https://schema.org', '@type': 'Organization', name: SITE_NAME, url: `${SITE_URL}/`, logo: `${SITE_URL}/favicon.svg` },
  ]
}

/** The <head> tags that change per page (between <!--seo--> markers in index.html). */
export function headTags(m: PageMeta) {
  const url = `${SITE_URL}${m.path === '/' ? '/' : m.path}`
  const tags = [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" />`,
    `<meta name="keywords" content="${esc(KEYWORDS)}" />`,
    `<meta name="robots" content="${m.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}" />`,
    m.path ? `<link rel="canonical" href="${url}" />` : '',
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="th_TH" />`,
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
  if (m.path === '/') tags.push(`<script type="application/ld+json">${JSON.stringify(jsonLd()).replace(/</g, '\\u003c')}</script>`)
  return tags.filter(Boolean).join('\n    ')
}

/** Static body content for crawlers; React replaces it as soon as the app starts. */
export function staticBody(m: PageMeta) {
  const links = PAGES.filter((p) => !p.noindex && !p.path.startsWith('/community/'))
    .map((p) => `<li><a href="${p.path}">${esc(p.h1)}</a></li>`)
    .join('')
  return `<header><a href="/">${SITE_NAME}</a></header><main><h1>${esc(m.h1)}</h1>${m.intro ? `<p>${esc(m.intro)}</p>` : ''}<p>${esc(m.description)}</p></main><nav><ul>${links}</ul></nav>`
}

export function sitemapXml(today = new Date().toISOString().slice(0, 10)) {
  const urls = PAGES.filter((p) => !p.noindex)
    .map(
      (p) =>
        `  <url><loc>${SITE_URL}${p.path === '/' ? '/' : p.path}</loc><lastmod>${today}</lastmod>${p.changefreq ? `<changefreq>${p.changefreq}</changefreq>` : ''}${p.priority != null ? `<priority>${p.priority.toFixed(1)}</priority>` : ''}</url>`,
    )
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

export const robotsTxt = () => `User-agent: *\nAllow: /\nDisallow: /login\nDisallow: /register\nDisallow: /profile\n\nSitemap: ${SITE_URL}/sitemap.xml\n`
