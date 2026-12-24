import { tr } from '../i18n'
import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, BookOpen, Box, Briefcase, ChevronDown, Gamepad2, GitFork, GraduationCap, MousePointer2, Ruler, Share2, Sparkles, TriangleAlert, Wallet,
  Building2,
  Sprout, Cpu, ShieldCheck, Store, Boxes,
} from 'lucide-react'
import { SAMPLE_SETUPS } from '../data/setups'
import { SetupPreview } from '../components/ui/SetupPreview'
import { CountUp, Reveal } from '../components/ui'
import { calcBudget, formatPrice, itemsTotal } from '../lib/items'
import { GUIDES } from '../data/guides'
import { HOME_FAQ } from '../data/faq'

// The PC section's data (all parts) loads after the page, so the first paint stays light.
const HomePcBuilds = lazy(() => import('../components/HomePcBuilds'))

const STYLE_ICON = { Gaming: Gamepad2, Minimal: Sparkles, 'Work From Home': Briefcase, Student: GraduationCap, Creator: Sparkles, Cozy: Sprout, Loft: Building2 } as const

const STEPS = [
  { icon: MousePointer2, title: tr('เลือกอุปกรณ์'), text: tr('หยิบโต๊ะ จอ คีย์บอร์ด เก้าอี้ จากคลัง หรือสร้างอุปกรณ์ของคุณเอง') },
  { icon: Box, title: tr('จัดวางแบบ 3D'), text: tr('ลาก หมุน ปรับขนาด เปลี่ยนสี ดูได้ทุกมุมจนได้โต๊ะที่ใช่') },
  { icon: Share2, title: tr('เช็กงบ แล้วแชร์'), text: tr('ดูราคารวม คุมให้อยู่ในงบ บันทึก ส่งออกภาพ หรือแชร์ลิงก์ให้เพื่อน') },
]

const hero = SAMPLE_SETUPS.find((s) => s.id === 'setup-master-suite') ?? SAMPLE_SETUPS[0]
// Illustration for the budget card: a sample budget set a little below the sample setup's total.
const demoTotal = itemsTotal(hero.items)
const demoMax = Math.floor((demoTotal * 0.88) / 1000) * 1000
const demoBudget = calcBudget(hero.items, demoMax)

function SectionHead({ eyebrow, title, text, center, action }: { eyebrow: string; title: string; text?: string; center?: boolean; action?: React.ReactNode }) {
  return (
    <div className={`mb-10 flex flex-col gap-4 md:mb-12 ${center ? 'items-center text-center' : 'md:flex-row md:items-end md:justify-between'}`}>
      <div className="max-w-2xl">
        <div className="eyebrow mb-3">{eyebrow}</div>
        <h2 className="heading-lg">{title}</h2>
        {text && <p className="lead mt-3">{text}</p>}
      </div>
      {action}
    </div>
  )
}

export default function Home() {
  // Six complete rooms in different styles: the starting points people remix.
  const featured = ['setup-gamer-suite', 'setup-master-suite', 'setup-loft', 'setup-cozy-wood', 'setup-pastel', 'setup-gaming-neon']
    .map((id) => SAMPLE_SETUPS.find((s) => s.id === id)!)
    .filter(Boolean)
  return (
    <>
      {/* Hero */}
      <section className="relative">
        <div className="section grid items-center gap-12 pb-16 pt-12 md:pb-24 md:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          <div className="animate-fade-up">
            <span className="chip mb-6 border-white/10 bg-white/[0.04] text-slate-300">
              <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden />{' '}{tr('ออกแบบโต๊ะคอม 3D บนเบราว์เซอร์')}
            </span>
            <h1 className="heading-xl">
              {tr('จัดโต๊ะคอมในฝัน')}
              <br />
              <span className="text-gradient">{tr('ให้เห็นภาพก่อนซื้อจริง')}</span>
            </h1>
            <p className="lead mt-5 max-w-xl">
              {tr('ลองวางโต๊ะ จอ คีย์บอร์ด และของแต่งห้องในฉาก 3 มิติ พร้อมคำนวณงบให้อัตโนมัติ ไม่ต้องเดาว่าของจะพอดีหรือเกินงบ')}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/designer" className="btn-gradient px-7 py-3.5 text-base">
                {tr('เริ่มจัดโต๊ะ')}{' '}<ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/community" className="btn-secondary px-7 py-3.5 text-base">{tr('ดูเซ็ตอัปจากชุมชน')}</Link>
            </div>
            <p className="mt-5 text-sm text-slate-400">
              {tr('ฟรี · ไม่ต้องสมัคร · ใช้บนเบราว์เซอร์ ·')}{' '}
              <Link to="/pc-builder" className="font-medium text-primary-light underline-offset-4 hover:underline">
                {tr('จัดสเปคคอมได้ด้วย')}{' '}<ArrowRight className="inline h-3.5 w-3.5" />
              </Link>
            </p>
          </div>
          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div className="pointer-events-none absolute -inset-4 rounded-[2rem] bg-primary/10 blur-3xl" aria-hidden />
            <div className="card relative animate-float rounded-3xl border-white/10 p-3 shadow-2xl shadow-black/50">
              <SetupPreview items={hero.items} room={hero.room} className="h-64 sm:h-80" priority />
              <div className="flex items-center justify-between gap-3 px-2 pb-1 pt-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{tr(hero.title)}</div>
                  <div className="text-xs text-slate-400">{tr('{0} ชิ้น · ประมาณ {1} (ราคาตัวอย่าง)', hero.items.length, formatPrice(demoTotal))}</div>
                </div>
                <Link to={`/community/${hero.id}`} className="btn-secondary shrink-0 px-3 py-2 text-xs">{tr('ดูแบบ 3D')}</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Highlights: what makes JATTOE different */}
      <section className="section section-y" id="features">
        <Reveal>
          <SectionHead eyebrow="Why JATTOE" title={tr('มากกว่าแค่จัดวาง')} text={tr('วางแผนครบตั้งแต่ไอเดียจนถึงงบ ในที่เดียว')} />
        </Reveal>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Budget planner, the hero feature */}
          <Reveal className="md:col-span-2 lg:row-span-2">
            {/* The one orange card on the page. */}
            <Link to="/budget" className="card-accent group flex h-full flex-col p-6 transition duration-300 ease-out hover:-translate-y-1 hover:shadow-2xl hover:shadow-primary/25 motion-reduce:transition-none motion-reduce:hover:translate-y-0 md:p-8">
              <span className="mb-5 grid h-11 w-11 place-items-center rounded-xl bg-ink-950/15"><Wallet className="h-5 w-5" /></span>
              <h3 className="text-xl font-bold md:text-2xl">{tr('วางแผนงบ พร้อมเตือนเมื่อเกินงบ')}</h3>
              <p className="mt-2 max-w-lg leading-relaxed text-ink-950/80">
                {tr('ราคารวมอัปเดตทันทีที่เพิ่มหรือเปลี่ยนอุปกรณ์ ตั้งงบสูงสุดไว้ แล้วระบบจะบอกเองเมื่อเริ่มเกิน')}
              </p>
              <div className="mt-8 rounded-2xl bg-ink-950 p-5 text-slate-100 shadow-xl shadow-black/20 md:mt-auto">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <div className="stat-label">{tr('ราคารวม (ตัวอย่าง)')}</div>
                    <div className="stat-value mt-2 md:text-5xl">
                      <CountUp value={demoBudget.used} format={formatPrice} />
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="stat-label">{tr('งบที่ตั้งไว้')}</div>
                    <div className="mt-2 font-display text-lg font-semibold tabular-nums text-slate-300">
                      <CountUp value={demoMax} format={formatPrice} />
                    </div>
                  </div>
                </div>
                <div className="bar-track mt-4 h-2.5" aria-hidden>
                  <div className="h-full w-full rounded-full bg-red-500" />
                </div>
                {demoBudget.over && (
                  <div className="mt-4 flex items-center gap-2 text-sm text-slate-300">
                    <span className="badge-down badge-pop">
                      <TriangleAlert className="h-3.5 w-3.5 shrink-0" />
                      {tr('เกินงบ')}{' '}<CountUp value={-demoBudget.remaining} format={formatPrice} />
                    </span>
                    <span className="text-xs text-slate-400">{tr('ระบบเตือนทันที')}</span>
                  </div>
                )}
              </div>
              <span className="mt-6 flex min-h-11 items-center justify-between border-t border-ink-950/15 pt-4 text-sm font-semibold">
                {tr('ดูรายละเอียด')}{' '}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1 motion-reduce:transition-none" />
              </span>
            </Link>
          </Reveal>
          {[
            { icon: GitFork, title: tr('Remix เซ็ตอัปจากชุมชน'), text: tr('เจอโต๊ะที่ชอบ กด Remix แล้วแต่งต่อในแบบของคุณได้ทันที'), to: '/community' },
            { icon: Ruler, title: tr('สร้างอุปกรณ์เอง'), text: tr('ของไม่มีในคลัง? ใส่ขนาดจริงเป็นเซนติเมตร แล้ววางในฉากได้เลย'), to: '/custom' },
          ].map((f, i) => (
            <Reveal key={f.to} delay={(i + 1) * 80}>
              <Link to={f.to} className="card card-hover group flex h-full flex-col rounded-3xl p-6">
                <span className="icon-box mb-5"><f.icon className="h-4 w-4" /></span>
                <h3 className="text-lg font-semibold">{tr(f.title)}</h3>
                <p className="mt-2 mb-5 text-sm leading-relaxed text-slate-400">{tr(f.text)}</p>
                <span className="card-footer-link">
                  {tr('ลองเลย')}{' '}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1 motion-reduce:transition-none" />
                </span>
              </Link>
            </Reveal>
          ))}
          <Reveal className="md:col-span-2 lg:col-span-3" delay={120}>
            <Link to="/guides" className="card card-hover group flex flex-col gap-4 rounded-3xl p-6 sm:flex-row sm:items-center">
              <span className="icon-box"><BookOpen className="h-4 w-4" /></span>
              <div className="flex-1">
                <h3 className="text-lg font-semibold">{tr('คู่มือจัดโต๊ะคอม อ่านจบแล้วลองจัดต่อได้เลย')}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-400">{tr('วิธีจัดโต๊ะ เลือกจอ จัดโต๊ะเกมมิ่ง และจัดโต๊ะงบน้อย')}</p>
              </div>
              <span className="inline-flex items-center gap-1 text-sm text-slate-300 group-hover:text-white">
                {tr('อ่านคู่มือ')}{' '}<ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1 motion-reduce:transition-none" />
              </span>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Community setups */}
      <section className="section section-y border-t border-white/[0.05]" id="featured">
        <Reveal>
          <SectionHead
            eyebrow={tr('แนะนำจาก JATTOE')}
            title={tr('ห้องสำเร็จรูป พร้อมแต่งต่อ')}
            text={tr('จัดไว้ให้ครบทั้งห้อง ทั้งเตียง ตู้ โต๊ะคอม และไฟ เลือกห้องที่ชอบ เปิดดู 3D แล้วกด Remix ไปปรับเป็นของคุณ')}
            action={<Link to="/community" className="btn-secondary self-start md:self-auto">{tr('ดูทั้งหมด')}{' '}<ArrowRight className="h-4 w-4" /></Link>}
          />
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((s, i) => {
            const Icon = STYLE_ICON[s.style]
            return (
              <Reveal key={s.id} delay={i * 70}>
                <Link to={`/community/${s.id}`} className="card card-hover group block h-full overflow-hidden p-3">
                  <SetupPreview items={s.items} room={s.room} className="h-40" />
                  <div className="p-2 pt-3">
                    <span className="badge mb-2"><Icon className="h-3 w-3" /> {tr(s.style)}</span>
                    <h3 className="font-semibold">{tr(s.title)}</h3>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-400">{tr(s.description)}</p>
                  </div>
                </Link>
              </Reveal>
            )
          })}
        </div>
      </section>

      {/* PC Builder: let people know the site also builds PCs */}
      <section className="section section-y border-t border-white/[0.05]" id="pc-builder">
        <Reveal>
          <SectionHead
            eyebrow="PC Builder"
            title={tr('จัดสเปคคอมได้ด้วย เข้ากันได้ทุกชิ้น')}
            text={tr('เลือกซีพียู การ์ดจอ แรม เคส รุ่นจริงที่ขายในไทย ระบบเช็กให้ว่าใส่กันได้ไหม คำนวณราคา แล้วยกเครื่องไปวางในห้อง 3D ต่อได้เลย หรือเริ่มจากสเปคที่จัดไว้ให้')}
            action={<Link to="/pc-builder" className="btn-secondary self-start md:self-auto">{tr('จัดสเปคเอง')}{' '}<ArrowRight className="h-4 w-4" /></Link>}
          />
        </Reveal>
        <Reveal>
          <ul className="mb-6 flex flex-wrap gap-2 text-sm text-slate-300">
            {[
              { icon: ShieldCheck, text: tr('เช็กซ็อกเก็ต แรม ขนาดเคส วัตต์ให้อัตโนมัติ') },
              { icon: Store, text: tr('ลิงก์ร้านไทย Shopee Lazada JIB Advice') },
              { icon: Boxes, text: tr('ดูเครื่องแบบ 3D แล้ววางในห้องได้') },
              { icon: Cpu, text: tr('สเปคสำเร็จรูป 16 ชุด') },
            ].map((f) => (
              <li key={f.text} className="chip border-white/10 bg-white/[0.04]">
                <f.icon className="h-3.5 w-3.5 text-primary-light" /> {tr(f.text)}
              </li>
            ))}
          </ul>
        </Reveal>
        <Suspense fallback={<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="card h-80 animate-pulse" />)}</div>}>
          <HomePcBuilds />
        </Suspense>
      </section>

      {/* How it works */}
      <section className="section section-y border-t border-white/[0.05]" id="how-it-works">
        <Reveal>
          <SectionHead eyebrow="How it works" title={tr('เริ่มได้ใน 3 ขั้นตอน')} center />
        </Reveal>
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 90} className="card relative p-6 md:p-7">
              <span className="absolute right-6 top-5 font-display text-5xl font-extrabold tabular-nums text-white/[0.07]" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
              <span className="icon-tile mb-5"><s.icon className="h-5 w-5" /></span>
              <div className="text-xs font-medium text-slate-400">{tr('ขั้นที่ {0}', i + 1)}</div>
              <h3 className="mt-1 text-lg font-semibold">{tr(s.title)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{tr(s.text)}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* Guides */}
      <section className="section section-y border-t border-white/[0.05]" id="guides">
        <Reveal>
          <SectionHead
            eyebrow="Guides"
            title={tr('คู่มือจัดโต๊ะคอม')}
            text={tr('วิธีจัดโต๊ะคอม ไอเดียโต๊ะเกมมิ่ง และการเลือกอุปกรณ์')}
            action={<Link to="/guides" className="btn-secondary self-start md:self-auto">{tr('ดูคู่มือทั้งหมด')}{' '}<ArrowRight className="h-4 w-4" /></Link>}
          />
        </Reveal>
        <div className="grid gap-4 md:grid-cols-3">
          {GUIDES.slice(0, 3).map((g, i) => (
            <Reveal key={g.slug} delay={i * 70}>
              <Link to={`/guides/${g.slug}`} className="card card-hover group flex h-full flex-col p-6">
                <span className="badge mb-3 w-fit">{tr(g.keyword)}</span>
                <h3 className="font-semibold leading-snug transition group-hover:text-primary-light">{tr(g.h1)}</h3>
                <p className="mt-2 line-clamp-2 text-sm text-slate-400">{tr(g.description)}</p>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="section section-y max-w-3xl border-t border-white/[0.05]" id="faq">
        <Reveal>
          <SectionHead eyebrow="FAQ" title={tr('คำถามที่พบบ่อย')} center />
        </Reveal>
        <Reveal className="space-y-3">
          {HOME_FAQ.map((f) => (
            <details key={f.q} className="card group overflow-hidden transition hover:border-white/15 open:border-white/15">
              <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 px-5 py-4 font-medium">
                {tr(f.q)}
                <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition-transform duration-300 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
              </summary>
              <p className="px-5 pb-5 leading-relaxed text-slate-300">{tr(f.a)}</p>
            </details>
          ))}
        </Reveal>
      </section>

      {/* Closing CTA: last section before the footer */}
      <section className="section pb-4 pt-8 md:pt-12">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-ink-850 px-6 py-14 text-center md:px-12 md:py-20">
            <div className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-48 max-w-xl rounded-full bg-primary/15 blur-3xl" aria-hidden />
            <h2 className="heading-lg relative">{tr('พร้อมจัดโต๊ะของคุณหรือยัง?')}</h2>
            <p className="lead relative mx-auto mt-3 max-w-xl">{tr('เริ่มจากโต๊ะเปล่าหรือเซ็ตอัปตัวอย่าง แล้วปรับให้เป็นสไตล์ของคุณ')}</p>
            <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/designer" className="btn-gradient px-7 py-3.5 text-base">{tr('เริ่มจัดโต๊ะ')}{' '}<ArrowRight className="h-4 w-4" /></Link>
              <Link to="/community" className="btn-secondary px-7 py-3.5 text-base">{tr('ดูเซ็ตอัปจากชุมชน')}</Link>
            </div>
            <p className="relative mt-5 text-sm text-slate-400">{tr('ฟรี · ไม่ต้องสมัคร · ใช้บนเบราว์เซอร์')}</p>
          </div>
        </Reveal>
      </section>
    </>
  )
}
