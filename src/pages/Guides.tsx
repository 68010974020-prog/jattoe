import { Link, useParams } from 'react-router-dom'
import { ArrowRight, BookOpen, Box, ChevronRight } from 'lucide-react'
import { GUIDES, getGuide } from '../data/guides'
import { PageHeader } from '../components/ui'
import { NotFound } from './InfoPages'

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })

/** List of guide articles. */
export function Guides() {
  return (
    <div className="section py-10">
      <PageHeader eyebrow="Guides" title="คู่มือจัดโต๊ะคอม" text="วิธีจัดโต๊ะคอม ไอเดียโต๊ะเกมมิ่ง เลือกจอ และจัดโต๊ะงบน้อย อ่านแล้วลองจัดใน 3D ได้ทันที" />
      <div className="grid gap-4 md:grid-cols-2">
        {GUIDES.map((g) => (
          <Link key={g.slug} to={`/guides/${g.slug}`} className="card group flex flex-col p-5 transition hover:border-primary/40">
            <span className="chip mb-3 w-fit py-0.5"><BookOpen className="h-3.5 w-3.5" /> {g.keyword}</span>
            <h2 className="text-lg font-semibold leading-snug group-hover:text-primary-light">{g.h1}</h2>
            <p className="mt-2 line-clamp-3 text-sm text-slate-400">{g.description}</p>
            <span className="mt-auto flex items-center gap-1 pt-4 text-sm text-primary-light">อ่านต่อ <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></span>
          </Link>
        ))}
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
      <nav aria-label="breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-xs text-slate-400">
        <Link to="/" className="hover:text-white">หน้าแรก</Link><ChevronRight className="h-3 w-3" />
        <Link to="/guides" className="hover:text-white">คู่มือจัดโต๊ะคอม</Link><ChevronRight className="h-3 w-3" />
        <span className="text-slate-300">{g.keyword}</span>
      </nav>
      <h1 className="text-3xl font-bold leading-tight tracking-tight md:text-4xl">{g.h1}</h1>
      <p className="mt-2 text-xs text-slate-500">ทีมงาน JATJOE · อัปเดต {fmtDate(g.updated)}</p>
      <p className="mt-5 text-base leading-relaxed text-slate-300">{g.intro}</p>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/designer" className="btn-primary"><Box className="h-4 w-4" /> ลองจัดโต๊ะคอม 3D ฟรี</Link>
      </div>

      {g.sections.map((s) => (
        <section key={s.h2} className="mt-9">
          <h2 className="text-xl font-semibold">{s.h2}</h2>
          {s.p.map((t, i) => <p key={i} className="mt-3 leading-relaxed text-slate-300">{t}</p>)}
          {s.list && (
            <ul className="mt-3 list-disc space-y-1.5 pl-6 text-slate-300 marker:text-primary-light">
              {s.list.map((t) => <li key={t}>{t}</li>)}
            </ul>
          )}
        </section>
      ))}

      <section className="mt-10">
        <h2 className="text-xl font-semibold">คำถามที่พบบ่อย</h2>
        <div className="mt-3 space-y-2">
          {g.faq.map((f) => (
            <details key={f.q} className="card p-4">
              <summary className="cursor-pointer font-medium">{f.q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="card mt-10 p-5">
        <h2 className="font-semibold">ลิงก์ที่เกี่ยวข้อง</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {g.related.map((r) => <Link key={r.to} to={r.to} className="btn-secondary py-1.5 text-sm">{r.label}</Link>)}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="mb-3 font-semibold">อ่านบทความอื่น</h2>
        <ul className="space-y-2">
          {others.map((o) => (
            <li key={o.slug}><Link to={`/guides/${o.slug}`} className="text-primary-light hover:underline">{o.h1}</Link></li>
          ))}
        </ul>
      </section>
    </article>
  )
}
