import { locale, tr } from '../i18n'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, BookOpen, Box, ChevronDown, ChevronRight, Gamepad2, LampDesk, Monitor, PiggyBank, Sparkles, type LucideIcon } from 'lucide-react'
import { GUIDES, getGuide } from '../data/guides'
import { PageHeader, Reveal } from '../components/ui'
import { NotFound } from './InfoPages'

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })

/** Icon + accent per article topic (falls back to a book). */
const GUIDE_ICON: Record<string, { icon: LucideIcon; tint: string }> = {
  'how-to-set-up-computer-desk': { icon: LampDesk, tint: 'text-slate-200 bg-white/[0.05] border-white/10' },
  'gaming-setup-checklist': { icon: Gamepad2, tint: 'text-slate-200 bg-white/[0.05] border-white/10' },
  'how-to-choose-monitor': { icon: Monitor, tint: 'text-slate-200 bg-white/[0.05] border-white/10' },
  'budget-student-desk-setup': { icon: PiggyBank, tint: 'text-slate-200 bg-white/[0.05] border-white/10' },
  'minimal-desk-setup-ideas': { icon: Sparkles, tint: 'text-slate-200 bg-white/[0.05] border-white/10' },
}

/** List of guide articles. */
export function Guides() {
  return (
    <div className="section py-10 md:py-14">
      <PageHeader eyebrow="Guides" title={tr('คู่มือจัดโต๊ะคอม')} text={tr('วิธีจัดโต๊ะคอม ไอเดียโต๊ะเกมมิ่ง เลือกจอ และจัดโต๊ะงบน้อย อ่านแล้วลองจัดใน 3D ได้ทันที')} />
      <div className="grid gap-4 md:grid-cols-2">
        {GUIDES.map((g, i) => {
          const { icon: Icon, tint } = GUIDE_ICON[g.slug] ?? { icon: BookOpen, tint: 'text-slate-200 bg-white/[0.05] border-white/10' }
          return (
            <Reveal key={g.slug} delay={(i % 2) * 80}>
              <Link to={`/guides/${g.slug}`} className="card card-hover group flex h-full flex-col rounded-3xl p-6">
                <div className="mb-4 flex items-center gap-3">
                  <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition duration-300 group-hover:scale-110 group-hover:border-primary/40 group-hover:text-primary-light motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${tint}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="badge">{tr(g.keyword)}</span>
                </div>
                <h2 className="text-lg font-semibold leading-snug transition group-hover:text-primary-light">{tr(g.h1)}</h2>
                <p className="mt-2 mb-5 line-clamp-3 text-sm leading-relaxed text-slate-400">{tr(g.description)}</p>
                <span className="card-footer-link">{tr('อ่านต่อ')}{' '}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1 motion-reduce:transition-none" /></span>
              </Link>
            </Reveal>
          )
        })}
      </div>
    </div>
  )
}

/** One guide article. */
export function GuideDetail() {
  const { slug = '' } = useParams()
  const g = getGuide(slug)
  if (!g) return <NotFound />
  const others = GUIDES.filter((x) => x.slug !== g.slug).slice(0, 3)
  return (
    <article className="section max-w-3xl py-10">
      <nav aria-label="breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-sm text-slate-400">
        <Link to="/" className="hover:text-white">{tr('หน้าแรก')}</Link><ChevronRight className="h-3 w-3" />
        <Link to="/guides" className="hover:text-white">{tr('คู่มือจัดโต๊ะคอม')}</Link><ChevronRight className="h-3 w-3" />
        <span className="text-slate-300">{tr(g.keyword)}</span>
      </nav>
      <h1 className="text-3xl font-bold leading-tight tracking-tight md:text-4xl">{tr(g.h1)}</h1>
      <p className="mt-3 text-sm text-slate-400">{tr('ทีมงาน JATTOE · อัปเดต {0}', fmtDate(g.updated))}</p>
      <p className="mt-5 text-base leading-relaxed text-slate-300">{tr(g.intro)}</p>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/designer" className="btn-primary"><Box className="h-4 w-4" />{' '}{tr('เริ่มจัดโต๊ะ 3D ฟรี')}</Link>
      </div>

      {g.sections.map((s) => (
        <section key={s.h2} className="mt-9">
          <h2 className="text-xl font-semibold">{tr(s.h2)}</h2>
          {s.p.map((t, i) => <p key={i} className="mt-3 leading-relaxed text-slate-300">{tr(t)}</p>)}
          {s.list && (
            <ul className="mt-3 list-disc space-y-1.5 pl-6 text-slate-300 marker:text-primary-light">
              {s.list.map((t) => <li key={t}>{tr(t)}</li>)}
            </ul>
          )}
        </section>
      ))}

      <section className="mt-10">
        <h2 className="text-xl font-semibold">{tr('คำถามที่พบบ่อย')}</h2>
        <div className="mt-3 space-y-2">
          {g.faq.map((f) => (
            <details key={f.q} className="card group overflow-hidden transition hover:border-white/15 open:border-white/15">
              <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 px-5 py-4 font-medium">
                {tr(f.q)}
                <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition-transform duration-300 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
              </summary>
              <p className="px-5 pb-5 leading-relaxed text-slate-300">{tr(f.a)}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="card mt-10 p-5">
        <h2 className="font-semibold">{tr('ลิงก์ที่เกี่ยวข้อง')}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {g.related.map((r) => <Link key={r.to} to={r.to} className="btn-secondary text-sm">{tr(r.label)}</Link>)}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="mb-3 font-semibold">{tr('อ่านบทความอื่น')}</h2>
        <ul className="space-y-2">
          {others.map((o) => (
            <li key={o.slug}><Link to={`/guides/${o.slug}`} className="inline-block py-1 text-primary-light hover:underline">{tr(o.h1)}</Link></li>
          ))}
        </ul>
      </section>
    </article>
  )
}
