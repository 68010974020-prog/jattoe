import { Link } from 'react-router-dom'
import { Logo } from '../ui'
import { GUIDES } from '../../data/guides'

const SOCIALS = [
  { label: 'Facebook', short: 'f' },
  { label: 'Instagram', short: 'ig' },
  { label: 'TikTok', short: 'tt' },
  { label: 'YouTube', short: 'yt' },
]

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-white/[0.06] bg-ink-950/60">
      <div className="section grid gap-10 py-12 md:grid-cols-5">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
            Design Your Desk, Create Your Space. แพลตฟอร์มออกแบบโต๊ะคอมและ Workspace แบบ 3D
            พร้อมวางแผนงบประมาณก่อนซื้อจริง
          </p>
          <div className="mt-5 flex gap-2" aria-label="โซเชียลมีเดีย">
            {SOCIALS.map((s) => (
              <Link
                key={s.label}
                to="/contact#social"
                title={s.label}
                aria-label={s.label}
                className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-xs font-semibold uppercase text-slate-300 transition hover:border-primary/50 hover:text-white"
              >
                {s.short}
              </Link>
            ))}
          </div>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold">แพลตฟอร์ม</h3>
          <ul className="space-y-2 text-sm text-slate-400">
            <li><Link className="hover:text-white" to="/designer">3D Desk Designer</Link></li>
            <li><Link className="hover:text-white" to="/equipment">Equipment Catalog</Link></li>
            <li><Link className="hover:text-white" to="/budget">Budget Planner</Link></li>
            <li><Link className="hover:text-white" to="/community">Setup Community</Link></li>
            <li><Link className="hover:text-white" to="/custom">Custom Equipment</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold">คู่มือ</h3>
          <ul className="space-y-2 text-sm text-slate-400">
            {GUIDES.map((g) => (
              <li key={g.slug}><Link className="hover:text-white" to={`/guides/${g.slug}`}>{g.keyword}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold">บริษัท</h3>
          <ul className="space-y-2 text-sm text-slate-400">
            <li><Link className="hover:text-white" to="/about">About Us · เกี่ยวกับเรา</Link></li>
            <li><Link className="hover:text-white" to="/contact">Contact · ติดต่อเรา</Link></li>
            <li><Link className="hover:text-white" to="/privacy">Privacy Policy</Link></li>
            <li><Link className="hover:text-white" to="/terms">Terms of Service</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/[0.06]">
        <div className="section flex flex-col gap-2 py-5 text-xs text-slate-500 md:flex-row md:items-center md:justify-between">
          <span>© {new Date().getFullYear()} JATJOE · โปรเจกต์รายวิชา Digital Marketing & E-Commerce</span>
          <span>เวอร์ชันสาธิต: บัญชีและข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น · ราคาสินค้าทั้งหมดเป็นข้อมูลตัวอย่าง</span>
        </div>
      </div>
    </footer>
  )
}
