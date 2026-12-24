import { tr } from '../../i18n'
import { Link } from 'react-router-dom'
import { Camera, CirclePlay, MessageCircle, Music } from 'lucide-react'
import { Logo } from '../ui'
import { GUIDES } from '../../data/guides'

// Brand logos aren't in lucide; generic icons + a visible name keep it clear.
const SOCIALS = [
  { label: 'Facebook', icon: MessageCircle },
  { label: 'Instagram', icon: Camera },
  { label: 'TikTok', icon: Music },
  { label: 'YouTube', icon: CirclePlay },
]

const PLATFORM = [
  { to: '/designer', label: tr('ออกแบบโต๊ะ 3D') },
  { to: '/equipment', label: tr('คลังอุปกรณ์') },
  { to: '/pc-builder', label: tr('จัดสเปคคอม') },
  { to: '/budget', label: tr('วางแผนงบ') },
  { to: '/community', label: tr('ชุมชนเซ็ตอัป') },
  { to: '/custom', label: tr('สร้างอุปกรณ์เอง') },
]
const COMPANY = [
  { to: '/about', label: tr('เกี่ยวกับเรา') },
  { to: '/contact', label: tr('ติดต่อเรา') },
  { to: '/privacy', label: tr('นโยบายความเป็นส่วนตัว') },
  { to: '/terms', label: tr('ข้อกำหนดการใช้งาน') },
]

const linkCls = 'inline-block py-1.5 text-sm text-slate-400 transition hover:text-white'

function Col({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-slate-100">{title}</h3>
      <ul>
        {links.map((l) => (
          <li key={l.to}><Link className={linkCls} to={l.to}>{tr(l.label)}</Link></li>
        ))}
      </ul>
    </div>
  )
}

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-white/[0.06] bg-ink-900/60">
      <div className="section grid grid-cols-2 gap-x-6 gap-y-10 py-14 md:grid-cols-5">
        <div className="col-span-2">
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
            {tr('ออกแบบโต๊ะคอมและ Workspace แบบ 3D พร้อมวางแผนงบก่อนซื้อจริง')}
          </p>
          <div className="mt-5" id="footer-social">
            <div className="mb-2 flex items-center gap-2 text-xs text-slate-400">
              {tr('ติดตามเรา')}{' '}<span className="badge-accent">{tr('เร็วๆ นี้')}</span>
            </div>
            <ul className="flex flex-wrap gap-2" aria-label={tr('โซเชียลมีเดีย (เร็วๆ นี้)')}>
              {SOCIALS.map((s) => (
                <li key={s.label}>
                  <Link
                    to="/contact#social"
                    title={tr('{0} · เร็วๆ นี้', s.label)}
                    aria-label={tr('{0} (เร็วๆ นี้)', s.label)}
                    className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:-translate-y-0.5 hover:border-white/25 hover:text-white motion-reduce:hover:translate-y-0"
                  >
                    <s.icon className="h-[18px] w-[18px]" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <Col title={tr('แพลตฟอร์ม')} links={PLATFORM} />
        <Col title={tr('คู่มือ')} links={GUIDES.map((g) => ({ to: `/guides/${g.slug}`, label: tr(g.keyword) }))} />
        <Col title="JATTOE" links={COMPANY} />
      </div>
      <div className="border-t border-white/[0.06]">
        <div className="section flex flex-col gap-2 py-6 text-xs leading-relaxed text-slate-400 md:flex-row md:items-center md:justify-between">
          <span>{tr('© {0} JATTOE · โปรเจกต์รายวิชา Digital Marketing & E-Commerce', new Date().getFullYear())}</span>
          <span>{tr('เวอร์ชันสาธิต: บัญชีและข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น · ราคาสินค้าทั้งหมดเป็นข้อมูลตัวอย่าง')}</span>
        </div>
      </div>
    </footer>
  )
}
