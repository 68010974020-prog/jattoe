import { tr } from '../i18n'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, Heart, LogIn, MessageCircle, Shuffle, Users } from 'lucide-react'
import type { CommunitySetup, SetupStyle } from '../types'
import { communityService } from '../services/communityService'
import { EmptyState, ErrorBox, PageHeader, Spinner } from '../components/ui'
import { SetupPreview } from '../components/ui/SetupPreview'
import { useSetupActions } from '../lib/useSetupActions'
import { formatPrice, itemsTotal } from '../lib/items'
import { useAuth } from '../store/authStore'

// Card action pills: visible border + hover so they read as buttons (44px tall on touch).
const ACTION =
  'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-300 transition duration-200 hover:border-white/25 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-95 motion-reduce:transform-none'

const STYLES: ('ทั้งหมด' | SetupStyle)[] = ['ทั้งหมด', 'Gaming', 'Minimal', 'Work From Home', 'Student', 'Creator', 'Cozy', 'Loft']

export function SetupCard({ setup }: { setup: CommunitySetup }) {
  const a = useSetupActions(setup)!
  return (
    <article className="card group flex flex-col overflow-hidden rounded-3xl p-3 transition duration-200 hover:-translate-y-1 hover:border-white/15 hover:shadow-xl hover:shadow-black/30 motion-reduce:transform-none motion-reduce:transition-none">
      <Link to={`/community/${setup.id}`} aria-label={tr('ดูรายละเอียด {0}', setup.title)} className="block overflow-hidden rounded-xl">
        <SetupPreview items={setup.items} room={setup.room} className="h-44 transition duration-300 group-hover:brightness-110" />
      </Link>
      <div className="flex flex-1 flex-col p-2 pt-3">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="badge">{tr(setup.style)}</span>
          <span className="flex items-center gap-1.5 text-xs text-slate-400"><span className="tabular-nums">{tr('{0} ชิ้น', setup.items.length)}</span><span className="badge tabular-nums text-slate-100">{formatPrice(itemsTotal(setup.items))}</span></span>
        </div>
        <Link to={`/community/${setup.id}`} className="font-semibold text-slate-100 transition hover:text-primary-light">{tr(setup.title)}</Link>
        <div className="text-xs text-slate-400">{tr('โดย {0}', setup.creator)}</div>
        <div className="mt-auto flex items-center gap-1.5 pt-4">
          <button onClick={a.toggleLike} className={`${ACTION} ${a.liked ? 'border-pink-500/40 bg-pink-500/10 text-pink-300 hover:border-pink-400/60 hover:bg-pink-500/15 hover:text-pink-200' : ''}`} aria-pressed={a.liked} aria-label={tr('ถูกใจ ({0})', a.likes)}>
            <Heart className={`h-4 w-4 ${a.liked ? 'fill-current' : ''}`} /> {a.likes}
          </button>
          <Link to={`/community/${setup.id}#comments`} className={ACTION} aria-label={tr('ความคิดเห็น ({0})', a.comments)}>
            <MessageCircle className="h-4 w-4" /> {a.comments}
          </Link>
          <button onClick={a.toggleBookmark} className={`${ACTION} ${a.bookmarked ? 'border-amber-400/40 bg-amber-400/10 text-amber-200 hover:border-amber-300/60 hover:bg-amber-400/15 hover:text-amber-100' : ''}`} aria-pressed={a.bookmarked} aria-label={tr('บุ๊กมาร์ก')}>
            <Bookmark className={`h-4 w-4 ${a.bookmarked ? 'fill-current' : ''}`} />
          </button>
          <button onClick={a.remix} className="btn-secondary ml-auto min-h-10 px-3 py-2 text-xs"><Shuffle className="h-3.5 w-3.5" /> Remix</button>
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
  const user = useAuth((s) => s.user)

  const load = () => {
    setErr('')
    setList(null)
    communityService.list().then(setList).catch(() => setErr(tr('โหลดเซ็ตอัปไม่สำเร็จ')))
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
        title={tr('ชุมชนเซ็ตอัป')}
        text={tr('ดูไอเดียจัดโต๊ะ กดถูกใจ บุ๊กมาร์ก คอมเมนต์ และ Remix ไปแต่งต่อใน Designer (ต้นฉบับไม่ถูกแก้ไข)')}
        actions={
          user ? (
            <Link to="/profile?tab=designs" className="btn-secondary"><Users className="h-4 w-4" />{' '}{tr('แชร์ดีไซน์ของฉัน')}</Link>
          ) : (
            <div className="flex flex-col items-start gap-1.5 sm:items-end">
              <Link to={`/login?next=${encodeURIComponent('/profile?tab=designs')}`} className="btn-secondary" aria-describedby="share-login-hint">
                <LogIn className="h-4 w-4" />{' '}{tr('เข้าสู่ระบบเพื่อแชร์ดีไซน์')}
              </Link>
              <span id="share-login-hint" className="text-xs text-slate-400">{tr('ต้องเข้าสู่ระบบก่อนจึงจะแชร์ดีไซน์ขึ้นชุมชนได้')}</span>
            </div>
          )
        }
      />
      <div className="mb-6 flex flex-col justify-between gap-3 md:flex-row">
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 md:flex-wrap" role="group" aria-label={tr('สไตล์เซ็ตอัป')}>
          {STYLES.map((s) => (
            <button key={s} onClick={() => setStyle(s)} aria-pressed={style === s} className={`shrink-0 rounded-full border px-4 py-2 text-sm transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-95 motion-reduce:transform-none ${style === s ? 'border-slate-100 bg-slate-100 font-medium text-ink-950' : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:bg-white/10 hover:text-white'}`}>
              {tr(s)}
            </button>
          ))}
        </div>
        <select className="input shrink-0 md:w-48" value={sort} onChange={(e) => setSort(e.target.value as 'new' | 'popular')} aria-label={tr('เรียงลำดับ')}>
          <option value="popular">{tr('ยอดนิยม')}</option>
          <option value="new">{tr('ล่าสุด')}</option>
        </select>
      </div>
      {err && <ErrorBox text={err} onRetry={load} />}
      {!list && !err && <Spinner label={tr('กำลังโหลดเซ็ตอัป...')} />}
      {list && shown.length === 0 && <EmptyState title={tr('ยังไม่มีเซ็ตอัปในหมวดนี้')} text={tr('ลองเลือกหมวดอื่น หรือแชร์ดีไซน์ของคุณเป็นคนแรก')} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((s) => <SetupCard key={s.id} setup={s} />)}
      </div>
    </div>
  )
}
