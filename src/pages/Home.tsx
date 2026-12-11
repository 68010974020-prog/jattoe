import { Link } from 'react-router-dom'
import { ArrowRight, Box, Briefcase, Gamepad2, GraduationCap, Layers, MousePointer2, Save, Sparkles, Users, Wallet } from 'lucide-react'
import { SAMPLE_SETUPS } from '../data/setups'
import { SetupPreview } from '../components/ui/SetupPreview'
import { formatTHB, itemsTotal } from '../lib/items'
import { GUIDES } from '../data/guides'
import { HOME_FAQ } from '../data/faq'

const FEATURES = [
  { icon: Box, title: '3D Desk Designer', th: 'จัดโต๊ะในแบบ 3 มิติ', text: 'ลาก วาง หมุน ปรับขนาดและเปลี่ยนสีอุปกรณ์ได้อิสระ ดูได้ทุกมุมก่อนซื้อจริง', to: '/designer', color: 'from-primary to-sky-400' },
  { icon: Layers, title: 'Equipment Catalog', th: 'คลังอุปกรณ์ครบหมวด', text: 'โต๊ะ จอ คีย์บอร์ด เมาส์ เก้าอี้ และของตกแต่ง ค้นหา กรอง และเพิ่มลงฉากได้ทันที', to: '/equipment', color: 'from-sky-400 to-cyan-300' },
  { icon: Wallet, title: 'Budget Planner', th: 'วางแผนงบประมาณ', text: 'คำนวณราคารวมอัตโนมัติจากของในฉาก ตั้งงบสูงสุดและแจ้งเตือนเมื่อเกินงบ', to: '/budget', color: 'from-secondary to-fuchsia-400' },
  { icon: Users, title: 'Setup Community', th: 'ชุมชนคนรักโต๊ะคอม', text: 'ดูไอเดียจากคนอื่น กดถูกใจ บุ๊กมาร์ก คอมเมนต์ และ Remix มาแต่งต่อในแบบของคุณ', to: '/community', color: 'from-violet-500 to-primary' },
]

const STYLE_ICON = { Gaming: Gamepad2, Minimal: Sparkles, 'Work From Home': Briefcase, Student: GraduationCap, Creator: Sparkles } as const

const STEPS = [
  { icon: MousePointer2, title: 'เลือกอุปกรณ์', text: 'เลือกโต๊ะและอุปกรณ์จากคลัง หรือสร้างอุปกรณ์ของคุณเอง' },
  { icon: Box, title: 'จัดวางแบบ 3D', text: 'ลาก หมุน ปรับขนาด เปลี่ยนสี จนได้โต๊ะที่ใช่' },
  { icon: Wallet, title: 'เช็กงบประมาณ', text: 'ดูราคารวม ปรับจำนวน และคุมให้อยู่ในงบ' },
  { icon: Save, title: 'บันทึกและแชร์', text: 'บันทึก ส่งออกเป็นภาพ หรือแชร์ลิงก์ให้เพื่อน' },
]

export default function Home() {
  const featured = SAMPLE_SETUPS.filter((s) => s.style !== 'Creator')
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[500px] w-[900px] -translate-x-1/2 rounded-full bg-primary/20 blur-[120px]" />
        <div className="section relative grid items-center gap-12 py-16 md:py-24 lg:grid-cols-2">
          <div className="animate-fade-up">
            <span className="chip mb-5 border-primary/30 bg-primary/10 text-primary-light">
              <Sparkles className="h-3.5 w-3.5" /> แพลตฟอร์มออกแบบโต๊ะคอมแบบ 3D
            </span>
            <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              ออกแบบโต๊ะคอม<br />
              <span className="text-gradient">ในฝันของคุณ</span>
            </h1>
            <p className="mt-4 font-display text-xl text-slate-300">Design Your Desk, Create Your Space.</p>
            <p className="mt-4 max-w-lg text-slate-400">
              ทดลองจัดวางโต๊ะ จอ คีย์บอร์ด และของตกแต่งในฉาก 3 มิติ พร้อมคำนวณงบประมาณก่อนซื้อจริง
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/designer" className="btn-primary px-6 py-3 text-base">
                Start Designing <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/community" className="btn-secondary px-6 py-3 text-base">Explore Setups</Link>
            </div>
          </div>
          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-primary/30 to-secondary/30 blur-2xl" />
            <div className="glass relative animate-float rounded-3xl p-3">
              <SetupPreview items={SAMPLE_SETUPS[0].items} room={SAMPLE_SETUPS[0].room} className="h-64 sm:h-80" />
              <div className="flex items-center justify-between px-2 pb-1 pt-3">
                <div>
                  <div className="text-sm font-semibold">{SAMPLE_SETUPS[0].title}</div>
                  <div className="text-xs text-slate-400">{SAMPLE_SETUPS[0].items.length} ชิ้น · ประมาณ {formatTHB(itemsTotal(SAMPLE_SETUPS[0].items))} (ราคาตัวอย่าง)</div>
                </div>
                <Link to={`/community/${SAMPLE_SETUPS[0].id}`} className="btn-secondary px-3 py-1.5 text-xs">ดูแบบ 3D</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="section py-12" id="features">
        <div className="mb-10 text-center">
          <h2 className="text-3xl font-bold">ทุกอย่างที่ต้องใช้ในการจัดโต๊ะ</h2>
          <p className="mt-2 text-slate-400">ครบตั้งแต่ไอเดีย ออกแบบ ไปจนถึงวางแผนงบ</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <Link key={f.title} to={f.to} className="card group p-6 transition hover:-translate-y-1 hover:border-primary/40">
              <span className={`mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${f.color} shadow-lg`}>
                <f.icon className="h-6 w-6 text-white" />
              </span>
              <h3 className="font-semibold">{f.title}</h3>
              <div className="text-sm text-primary-light">{f.th}</div>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">{f.text}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm text-slate-300 group-hover:text-white">
                ลองใช้ <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured setups */}
      <section className="section py-12" id="featured">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold">Featured Setups</h2>
            <p className="mt-2 text-slate-400">เซ็ตอัปตัวอย่างสำหรับแต่ละไลฟ์สไตล์ กด Remix เพื่อนำไปแต่งต่อ</p>
          </div>
          <Link to="/community" className="btn-secondary">ดูทั้งหมด <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((s) => {
            const Icon = STYLE_ICON[s.style]
            return (
              <Link key={s.id} to={`/community/${s.id}`} className="card group overflow-hidden p-3 transition hover:-translate-y-1 hover:border-secondary/40">
                <SetupPreview items={s.items} room={s.room} className="h-40" />
                <div className="p-2 pt-3">
                  <span className="chip mb-2"><Icon className="h-3 w-3" /> {s.style}</span>
                  <h3 className="font-semibold">{s.title}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-400">{s.description}</p>
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      {/* How it works */}
      <section className="section py-12" id="how-it-works">
        <div className="mb-10 text-center">
          <h2 className="text-3xl font-bold">How It Works</h2>
          <p className="mt-2 text-slate-400">เริ่มออกแบบได้ใน 4 ขั้นตอน</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <div key={s.title} className="card relative p-6">
              <span className="absolute right-5 top-4 font-display text-5xl font-extrabold text-white/[0.05]">{i + 1}</span>
              <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-primary/30 bg-primary/10 text-primary-light">
                <s.icon className="h-5 w-5" />
              </span>
              <div className="text-xs text-slate-500">ขั้นตอนที่ {i + 1}</div>
              <h3 className="font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-slate-400">{s.text}</p>
            </div>
          ))}
        </div>
        <div className="glass mt-12 flex flex-col items-center gap-4 rounded-3xl p-8 text-center md:p-12">
          <h2 className="text-2xl font-bold md:text-3xl">พร้อมสร้าง Workspace ของคุณแล้วหรือยัง?</h2>
          <p className="text-slate-400">เริ่มจากเซ็ตอัปตัวอย่าง แล้วปรับให้เป็นสไตล์ของคุณ</p>
          <Link to="/designer" className="btn-primary px-6 py-3">Start Designing <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>

      {/* Guides */}
      <section className="section py-12" id="guides">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold">คู่มือจัดโต๊ะคอม</h2>
            <p className="mt-2 text-slate-400">วิธีจัดโต๊ะคอม ไอเดียโต๊ะเกมมิ่ง และการเลือกอุปกรณ์</p>
          </div>
          <Link to="/guides" className="btn-ghost shrink-0 text-sm">ดูทั้งหมด <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {GUIDES.slice(0, 3).map((g) => (
            <Link key={g.slug} to={`/guides/${g.slug}`} className="card group p-5 transition hover:border-primary/40">
              <span className="chip mb-3 py-0.5">{g.keyword}</span>
              <h3 className="font-semibold leading-snug group-hover:text-primary-light">{g.h1}</h3>
              <p className="mt-2 line-clamp-2 text-sm text-slate-400">{g.description}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="section max-w-3xl py-12" id="faq">
        <h2 className="mb-6 text-center text-3xl font-bold">คำถามที่พบบ่อย</h2>
        <div className="space-y-2">
          {HOME_FAQ.map((f) => (
            <details key={f.q} className="card p-4">
              <summary className="cursor-pointer font-medium">{f.q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  )
}
