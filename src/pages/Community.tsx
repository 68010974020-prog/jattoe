import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, Heart, MessageCircle, Shuffle, Users } from 'lucide-react'
import type { CommunitySetup, SetupStyle } from '../types'
import { communityService } from '../services/communityService'
import { EmptyState, ErrorBox, PageHeader, Spinner } from '../components/ui'
import { SetupPreview } from '../components/ui/SetupPreview'
import { useSetupActions } from '../lib/useSetupActions'
import { formatTHB, itemsTotal } from '../lib/items'

const STYLES: ('ทั้งหมด' | SetupStyle)[] = ['ทั้งหมด', 'Gaming', 'Minimal', 'Work From Home', 'Student', 'Creator']

export function SetupCard({ setup }: { setup: CommunitySetup }) {
  const a = useSetupActions(setup)!
  return (
    <article className="card group flex flex-col overflow-hidden p-3 transition hover:border-white/20">
      <Link to={`/community/${setup.id}`} aria-label={`ดูรายละเอียด ${setup.title}`}>
        <SetupPreview items={setup.items} room={setup.room} className="h-44 transition group-hover:brightness-110" />
      </Link>
      <div className="flex flex-1 flex-col p-2 pt-3">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="chip py-0.5">{setup.style}</span>
          <span className="text-xs text-slate-400">{setup.items.length} ชิ้น · {formatTHB(itemsTotal(setup.items))}</span>
        </div>
        <Link to={`/community/${setup.id}`} className="font-semibold hover:text-primary-light">{setup.title}</Link>
        <div className="text-xs text-slate-400">โดย {setup.creator}</div>
        <div className="mt-auto flex items-center gap-1 pt-4">
          <button onClick={a.toggleLike} className={`btn-ghost px-2.5 py-1.5 text-xs ${a.liked ? 'text-pink-400' : ''}`} aria-pressed={a.liked} aria-label="ถูกใจ">
            <Heart className={`h-4 w-4 ${a.liked ? 'fill-current' : ''}`} /> {a.likes}
          </button>
          <Link to={`/community/${setup.id}#comments`} className="btn-ghost px-2.5 py-1.5 text-xs" aria-label="ความคิดเห็น">
            <MessageCircle className="h-4 w-4" /> {a.comments}
          </Link>
          <button onClick={a.toggleBookmark} className={`btn-ghost px-2.5 py-1.5 text-xs ${a.bookmarked ? 'text-amber-300' : ''}`} aria-pressed={a.bookmarked} aria-label="บุ๊กมาร์ก">
            <Bookmark className={`h-4 w-4 ${a.bookmarked ? 'fill-current' : ''}`} />
          </button>
          <button onClick={a.remix} className="btn-secondary ml-auto px-3 py-1.5 text-xs"><Shuffle className="h-3.5 w-3.5" /> Remix</button>
        </div>
      </div>
    </article>
  )
}

export default function Community() {
  const [list, setList] = useState<CommunitySetup[] | null>(null)
  const [err, setErr] = useState('')
  const [style, setStyle] = useState<(typeof STYLES)[number]>('ทั้งหมด')
  const [sort, setSort] = useState<'new' | 'popular'>('popular')

  const load = () => {
    setErr('')
    setList(null)
    communityService.list().then(setList).catch(() => setErr('โหลดเซ็ตอัปไม่สำเร็จ'))
  }
  useEffect(load, [])

  const shown = useMemo(() => {
    if (!list) return []
    const l = style === 'ทั้งหมด' ? list : list.filter((s) => s.style === style)
    return [...l].sort((a, b) => (sort === 'new' ? b.createdAt - a.createdAt : communityService.likeCount(b) - communityService.likeCount(a)))
  }, [list, style, sort])

  return (
    <div className="section py-10">
      <PageHeader
        eyebrow="Setup Community"
        title="ชุมชนเซ็ตอัป"
        text="ดูไอเดียจัดโต๊ะ กดถูกใจ บุ๊กมาร์ก คอมเมนต์ และ Remix ไปแต่งต่อใน Designer (ต้นฉบับไม่ถูกแก้ไข)"
        actions={<Link to="/profile?tab=designs" className="btn-secondary"><Users className="h-4 w-4" /> แชร์ดีไซน์ของฉัน</Link>}
      />
      <div className="mb-6 flex flex-col justify-between gap-3 md:flex-row">
        <div className="scrollbar-thin flex gap-2 overflow-x-auto pb-1">
          {STYLES.map((s) => (
            <button key={s} onClick={() => setStyle(s)} className={`shrink-0 rounded-full border px-4 py-1.5 text-sm transition ${style === s ? 'border-secondary/60 bg-secondary/20 text-white' : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'}`}>
              {s}
            </button>
          ))}
        </div>
        <select className="input md:w-48" value={sort} onChange={(e) => setSort(e.target.value as 'new' | 'popular')} aria-label="เรียงลำดับ">
          <option value="popular">ยอดนิยม</option>
          <option value="new">ล่าสุด</option>
        </select>
      </div>
      {err && <ErrorBox text={err} onRetry={load} />}
      {!list && !err && <Spinner label="กำลังโหลดเซ็ตอัป..." />}
      {list && shown.length === 0 && <EmptyState title="ยังไม่มีเซ็ตอัปในหมวดนี้" text="ลองเลือกหมวดอื่น หรือแชร์ดีไซน์ของคุณเป็นคนแรก" />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((s) => <SetupCard key={s.id} setup={s} />)}
      </div>
    </div>
  )
}
